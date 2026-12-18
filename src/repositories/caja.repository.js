const db = require('../db');

const COLUMNAS =
  'id, fecha_apertura, fecha_cierre, estado, monto_inicial, monto_cierre_real, usuario_apertura_id, usuario_cierre_id, observaciones';

function obtenerAbierta() {
  return (
    db
      .prepare(`SELECT ${COLUMNAS} FROM caja_aperturas WHERE estado = 'abierta'`)
      .get() || null
  );
}

function obtenerPorId(id) {
  return (
    db.prepare(`SELECT ${COLUMNAS} FROM caja_aperturas WHERE id = ?`).get(id) || null
  );
}

module.exports = { obtenerAbierta, obtenerPorId };
  