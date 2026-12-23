const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Database = require('better-sqlite3');

const RAIZ = path.join(__dirname, '..');

describe('migración de esquema', () => {
  it('agrega unidad_venta con valor unidad y conserva los datos existentes', () => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'post-backend-migracion-'));
    const dbPath = path.join(carpeta, 'vieja.db');

    try {
      const vieja = new Database(dbPath);
      vieja.exec(`
        CREATE TABLE productos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nombre TEXT NOT NULL,
          precio REAL NOT NULL CHECK (precio >= 0),
          codigo_barras TEXT UNIQUE,
          categoria TEXT,
          imagen_url TEXT,
          activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE ventas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          fecha TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
          metodo_pago TEXT NOT NULL CHECK (metodo_pago IN ('efectivo', 'tarjeta', 'transferencia', 'mixto')),
          total REAL NOT NULL CHECK (total >= 0),
          anulada INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1)),
          caja_apertura_id INTEGER,
          idempotency_key TEXT UNIQUE,
          usuario_id INTEGER,
          created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE venta_detalle (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          venta_id INTEGER NOT NULL,
          producto_id INTEGER NOT NULL,
          nombre_producto TEXT NOT NULL,
          cantidad REAL NOT NULL CHECK (cantidad > 0),
          precio_unitario REAL NOT NULL CHECK (precio_unitario >= 0),
          subtotal REAL NOT NULL CHECK (subtotal >= 0)
        );

        INSERT INTO productos (nombre, precio) VALUES ('Yerba 1 kg', 3450);
        INSERT INTO ventas (metodo_pago, total) VALUES ('transferencia', 3450);
        INSERT INTO venta_detalle
          (venta_id, producto_id, nombre_producto, cantidad, precio_unitario, subtotal)
        VALUES (1, 1, 'Yerba 1 kg', 1, 3450, 3450);
      `);
      vieja.close();

      const codigo = `
        const db = require('./src/db');
        const productos = db.prepare('SELECT id, nombre, unidad_venta FROM productos ORDER BY id').all();
        const detalles = db.prepare('SELECT id, unidad_venta FROM venta_detalle ORDER BY id').all();
        const nuevo = db.prepare(
          "INSERT INTO productos (nombre, precio, unidad_venta) VALUES ('Jamón cocido', 12500, 'kg')"
        ).run();
        const productoKg = db.prepare('SELECT unidad_venta FROM productos WHERE id = ?')
          .get(Number(nuevo.lastInsertRowid));
        console.log('__RESULT__' + JSON.stringify({ productos, detalles, productoKg }));
        db.close();
      `;

      const resultado = spawnSync(process.execPath, ['-e', codigo], {
        cwd: RAIZ,
        env: { ...process.env, DB_PATH: dbPath },
        encoding: 'utf8',
      });

      assert.equal(resultado.status, 0, resultado.stderr);

      const linea = resultado.stdout
        .split(/\r?\n/)
        .find((texto) => texto.startsWith('__RESULT__'));
      assert.ok(linea, `No se encontró el resultado de la migración: ${resultado.stdout}`);

      const datos = JSON.parse(linea.slice('__RESULT__'.length));
      assert.deepEqual(datos.productos, [
        { id: 1, nombre: 'Yerba 1 kg', unidad_venta: 'unidad' },
      ]);
      assert.deepEqual(datos.detalles, [{ id: 1, unidad_venta: 'unidad' }]);
      assert.equal(datos.productoKg.unidad_venta, 'kg');
    } finally {
      fs.rmSync(carpeta, { recursive: true, force: true });
    }
  });
});
