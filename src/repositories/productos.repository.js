const db = require('../db')

const COLUMNAS = 'id, nombre, precio, unidad_venta, codigo_barras, categoria, imagen_url, activo, created_at, updated_at';

function listar({ q, categoria, incluirInactivos, limite, offset }) {
    const condiciones = []
    const params = []

    if (!incluirInactivos) {
        condiciones.push('activo = 1')
    }
    if (q) {
        condiciones.push('(nombre LIKE ? OR categoria LIKE ? OR codigo_barras LIKE ?)')
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (categoria) {
        condiciones.push('categoria = ?');
        params.push(categoria);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const total = db
        .prepare(`SELECT COUNT(*) AS total FROM productos ${where}`)
        .get(...params).total;

    const filas = db
        .prepare(
            `SELECT ${COLUMNAS}
         FROM productos ${where}
        ORDER BY nombre COLLATE NOCASE
        LIMIT ? OFFSET ?`
        )
        .all(...params, limite, offset);

    return { filas, total };
}

function obtenerPorId(id) {
  return (
    db.prepare(`SELECT ${COLUMNAS} FROM productos WHERE id = ?`).get(id) || null
  );
}

function obtenerActivoPorId(id) {
  return (
    db
      .prepare(`SELECT ${COLUMNAS} FROM productos WHERE id = ? AND activo = 1`)
      .get(id) || null
  );
}

function obtenerPorCodigo(codigo) {
  return (
    db
      .prepare(`SELECT ${COLUMNAS} FROM productos WHERE codigo_barras = ? AND activo = 1`)
      .get(codigo) || null
  );
}

function insertar({ nombre, precio, unidad_venta, codigo_barras, categoria }) {
  const resultado = db
    .prepare(
      `INSERT INTO productos (nombre, precio, unidad_venta, codigo_barras, categoria)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(nombre, precio, unidad_venta, codigo_barras, categoria);

  return obtenerPorId(Number(resultado.lastInsertRowid));
}

function actualizar(id, { nombre, precio, unidad_venta, codigo_barras, categoria }) {
  db.prepare(
    `UPDATE productos
        SET nombre = ?, precio = ?, unidad_venta = ?, codigo_barras = ?, categoria = ?
      WHERE id = ?`
  ).run(nombre, precio, unidad_venta, codigo_barras, categoria, id);

  return obtenerPorId(id);
}

function actualizarActivo(id, activo) {
  db.prepare('UPDATE productos SET activo = ? WHERE id = ?').run(activo ? 1 : 0, id);
  return obtenerPorId(id);
}

function actualizarImagen(id, imagenUrl) {
  db.prepare('UPDATE productos SET imagen_url = ? WHERE id = ?').run(imagenUrl, id);
  return obtenerPorId(id);
}


module.exports = {
  listar,
  obtenerPorId,
  obtenerActivoPorId,
  obtenerPorCodigo,
  insertar,
  actualizar,
  actualizarActivo,
  actualizarImagen
};
