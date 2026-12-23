const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database.db');

const db = new Database(DB_PATH);

db.pragma('foreign_keys = ON');      // que se cumplan las FK (ojo: "foreign", no "foreing")
db.pragma('journal_mode = WAL');     // permite leer mientras se escribe
db.pragma('synchronous = NORMAL');   // equilibrio seguridad/rendimiento en modo WAL
db.pragma('busy_timeout = 5000');    // esperar 5s si la base está ocupada, en vez de fallar

// --- Migración desde el esquema anterior (guía, sección 5.10) ---

function tablaExiste(nombre) {
  return Boolean(
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre)
  );
}

function columnasDe(tabla) {
  // OJO: `tabla` siempre es un texto fijo de nuestro código, nunca un valor del usuario.
  // Los valores del usuario van con ? (parametrizados), como venimos haciendo.
  return db.prepare(`PRAGMA table_info(${tabla})`).all().map((c) => c.name);
}

function contarFilas(tabla) {
  return db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get().n;
}

function agregarColumnaSiFalta(tabla, columna, definicion) {
  if (!columnasDe(tabla).includes(columna)) {
    db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
  }
}

if (tablaExiste('ventas')) {
  const columnas = columnasDe('ventas');
  const esquemaViejo =
    !columnas.includes('caja_apertura_id') || !columnas.includes('idempotency_key');

  if (esquemaViejo) {
    if (contarFilas('ventas') > 0) {
      // No reconstruimos con datos reales: eso exige backup y migración manual (Anexo B)
      throw new Error(
        'Migración detenida: hay ventas con el esquema viejo. Hacer backup y migración manual.'
      );
    }
    db.exec(`
      PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS venta_detalle;
      DROP TABLE IF EXISTS ventas;
      PRAGMA foreign_keys = ON;
    `);
  }
}

if (tablaExiste('productos')) {
  agregarColumnaSiFalta('productos', 'imagen_url', 'TEXT');
  agregarColumnaSiFalta(
    'productos',
    'unidad_venta',
    "TEXT NOT NULL DEFAULT 'unidad' CHECK (unidad_venta IN ('unidad', 'kg'))"
  );
}

if (tablaExiste('venta_detalle')) {
  agregarColumnaSiFalta(
    'venta_detalle',
    'unidad_venta',
    "TEXT NOT NULL DEFAULT 'unidad' CHECK (unidad_venta IN ('unidad', 'kg'))"
  );
}


db.exec(`
   CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  precio REAL NOT NULL CHECK (precio >= 0),
  unidad_venta TEXT NOT NULL DEFAULT 'unidad' CHECK (unidad_venta IN ('unidad', 'kg')),
  codigo_barras TEXT UNIQUE,
  categoria TEXT,
  imagen_url TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS caja_aperturas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha_apertura TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  fecha_cierre TEXT,
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
  monto_inicial REAL NOT NULL DEFAULT 0 CHECK (monto_inicial >= 0),
  monto_cierre_real REAL CHECK (monto_cierre_real IS NULL OR monto_cierre_real >= 0),
  usuario_apertura_id INTEGER REFERENCES usuarios(id),
  usuario_cierre_id INTEGER REFERENCES usuarios(id),
  observaciones TEXT
);

CREATE TABLE IF NOT EXISTS ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  metodo_pago TEXT NOT NULL CHECK (metodo_pago IN ('efectivo', 'tarjeta', 'transferencia', 'mixto')),
  total REAL NOT NULL CHECK (total >= 0),
  anulada INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1)),
  caja_apertura_id INTEGER REFERENCES caja_aperturas(id),
  idempotency_key TEXT UNIQUE,
  usuario_id INTEGER REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS venta_detalle (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  nombre_producto TEXT NOT NULL,
  cantidad REAL NOT NULL CHECK (cantidad > 0),
  unidad_venta TEXT NOT NULL DEFAULT 'unidad' CHECK (unidad_venta IN ('unidad', 'kg')),
  precio_unitario REAL NOT NULL CHECK (precio_unitario >= 0),
  subtotal REAL NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE IF NOT EXISTS venta_pagos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  metodo TEXT NOT NULL CHECK (metodo IN ('efectivo', 'tarjeta', 'transferencia')),
  monto REAL NOT NULL CHECK (monto > 0),
  monto_recibido REAL,
  vuelto REAL,
  CONSTRAINT chk_pago_efectivo CHECK (
    (metodo = 'efectivo' AND monto_recibido IS NOT NULL AND vuelto IS NOT NULL)
    OR (metodo <> 'efectivo' AND monto_recibido IS NULL AND vuelto IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS caja_movimientos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  caja_apertura_id INTEGER NOT NULL REFERENCES caja_aperturas(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso', 'egreso')),
  concepto TEXT NOT NULL,
  monto REAL NOT NULL CHECK (monto > 0),
  usuario_id INTEGER REFERENCES usuarios(id)
);

-- Índices (sección 5.9). El primero es único y parcial: una sola caja abierta.
CREATE UNIQUE INDEX IF NOT EXISTS idx_caja_abierta_unica
  ON caja_aperturas(estado) WHERE estado = 'abierta';
CREATE INDEX IF NOT EXISTS idx_productos_nombre ON productos(nombre);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria) WHERE activo = 1;
CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_caja ON ventas(caja_apertura_id);
CREATE INDEX IF NOT EXISTS idx_ventas_metodo ON ventas(metodo_pago);
CREATE INDEX IF NOT EXISTS idx_detalle_venta ON venta_detalle(venta_id);
CREATE INDEX IF NOT EXISTS idx_detalle_producto ON venta_detalle(producto_id);
CREATE INDEX IF NOT EXISTS idx_pagos_venta ON venta_pagos(venta_id);
CREATE INDEX IF NOT EXISTS idx_pagos_metodo ON venta_pagos(metodo);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja ON caja_movimientos(caja_apertura_id);

-- Cada vez que se actualiza un producto, updated_at se refresca solo
CREATE TRIGGER IF NOT EXISTS trg_productos_updated_at
AFTER UPDATE ON productos
FOR EACH ROW
BEGIN
  UPDATE productos SET updated_at = datetime('now', 'localtime') WHERE id = NEW.id;
END;
`
)

console.log(`SQLite conectado en: ${DB_PATH}`);

module.exports = db;