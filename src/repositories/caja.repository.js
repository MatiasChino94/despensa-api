const db = require('../db');
const { redondear2 } = require('../utils/dinero')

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

function abrir({ monto_inicial, usuario_apertura_id }) {
  const resultado = db
    .prepare(
      'INSERT INTO caja_aperturas (monto_inicial, usuario_apertura_id) VALUES (?, ?)'
    )
    .run(monto_inicial, usuario_apertura_id);

  return obtenerPorId(Number(resultado.lastInsertRowid));
}

function calcularResumen(caja) {
  const totales = db
    .prepare(
      `SELECT COUNT(*) AS cantidad_ventas, COALESCE(SUM(total), 0) AS total
         FROM ventas
        WHERE caja_apertura_id = ? AND anulada = 0`
    )
    .get(caja.id);

  const por_metodo = { efectivo: 0, tarjeta: 0, transferencia: 0 };
  const filasPorMetodo = db
    .prepare(
      `SELECT vp.metodo AS metodo, SUM(vp.monto) AS total
         FROM venta_pagos vp
         JOIN ventas v ON v.id = vp.venta_id
        WHERE v.caja_apertura_id = ? AND v.anulada = 0
        GROUP BY vp.metodo`
    )
    .all(caja.id);

  for (const fila of filasPorMetodo) {
    por_metodo[fila.metodo] = redondear2(Number(fila.total || 0));
  }

  const vuelto = db
    .prepare(
      `SELECT COALESCE(SUM(vp.vuelto), 0) AS total
         FROM venta_pagos vp
         JOIN ventas v ON v.id = vp.venta_id
        WHERE v.caja_apertura_id = ? AND v.anulada = 0`
    )
    .get(caja.id);

  const mov = db
    .prepare(
      `SELECT COUNT(*) AS cantidad,
              COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE 0 END), 0) AS ingresos,
              COALESCE(SUM(CASE WHEN tipo = 'egreso' THEN monto ELSE 0 END), 0) AS egresos
         FROM caja_movimientos
        WHERE caja_apertura_id = ?`
    )
    .get(caja.id);

  const movimientos = {
    cantidad: mov.cantidad,
    ingresos: redondear2(Number(mov.ingresos || 0)),
    egresos: redondear2(Number(mov.egresos || 0)),
  };

  return {
    cantidad_ventas: totales.cantidad_ventas,
    total: redondear2(Number(totales.total || 0)),
    por_metodo,
    vuelto_entregado: redondear2(Number(vuelto.total || 0)),
    movimientos,
    efectivo_esperado: redondear2(
      caja.monto_inicial + por_metodo.efectivo + movimientos.ingresos - movimientos.egresos
    ),
  };
}

function obtenerMovimientoPorId(id) {
  return (
    db
      .prepare(
        `SELECT m.id, m.fecha, m.tipo, m.concepto, m.monto, u.usuario AS usuario
           FROM caja_movimientos m
           LEFT JOIN usuarios u ON u.id = m.usuario_id
          WHERE m.id = ?`
      )
      .get(id) || null
  );
}

function listarMovimientos(cajaId) {
  return db
    .prepare(
      `SELECT m.id, m.fecha, m.tipo, m.concepto, m.monto, u.usuario AS usuario
         FROM caja_movimientos m
         LEFT JOIN usuarios u ON u.id = m.usuario_id
        WHERE m.caja_apertura_id = ?
        ORDER BY m.fecha DESC, m.id DESC`
    )
    .all(cajaId);
}

function insertarMovimiento({ caja_apertura_id, tipo, concepto, monto, usuario_id }) {
  const resultado = db
    .prepare(
      `INSERT INTO caja_movimientos (caja_apertura_id, tipo, concepto, monto, usuario_id)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(caja_apertura_id, tipo, concepto, monto, usuario_id);

  return obtenerMovimientoPorId(Number(resultado.lastInsertRowid));
}

function cerrar(id, { monto_cierre_real, usuario_cierre_id, observaciones }) {
  db.prepare(
    `UPDATE caja_aperturas
        SET estado = 'cerrada',
            fecha_cierre = datetime('now', 'localtime'),
            monto_cierre_real = ?,
            usuario_cierre_id = ?,
            observaciones = ?
      WHERE id = ? AND estado = 'abierta'`
  ).run(monto_cierre_real, usuario_cierre_id, observaciones, id);

  return obtenerPorId(id);
}

function listarHistorial({ limite, offset }) {
  const total = db
    .prepare("SELECT COUNT(*) AS total FROM caja_aperturas WHERE estado = 'cerrada'")
    .get().total;

  const filas = db
    .prepare(
      `SELECT c.id, c.fecha_apertura, c.fecha_cierre, c.monto_inicial,
              c.monto_cierre_real, c.observaciones,
              ua.usuario AS usuario_apertura,
              uc.usuario AS usuario_cierre,
              (SELECT COUNT(*) FROM ventas v
                WHERE v.caja_apertura_id = c.id AND v.anulada = 0) AS cantidad_ventas,
              (SELECT COALESCE(SUM(v.total), 0) FROM ventas v
                WHERE v.caja_apertura_id = c.id AND v.anulada = 0) AS total_vendido,
              (SELECT COALESCE(SUM(vp.monto), 0)
                 FROM venta_pagos vp
                 JOIN ventas v ON v.id = vp.venta_id
                WHERE v.caja_apertura_id = c.id AND v.anulada = 0
                  AND vp.metodo = 'efectivo') AS efectivo,
              (SELECT COALESCE(SUM(m.monto), 0) FROM caja_movimientos m
                WHERE m.caja_apertura_id = c.id AND m.tipo = 'ingreso') AS ingresos,
              (SELECT COALESCE(SUM(m.monto), 0) FROM caja_movimientos m
                WHERE m.caja_apertura_id = c.id AND m.tipo = 'egreso') AS egresos
         FROM caja_aperturas c
         LEFT JOIN usuarios ua ON ua.id = c.usuario_apertura_id
         LEFT JOIN usuarios uc ON uc.id = c.usuario_cierre_id
        WHERE c.estado = 'cerrada'
        ORDER BY c.fecha_cierre DESC, c.id DESC
        LIMIT ? OFFSET ?`
    )
    .all(limite, offset);

  return { filas, total };
}

module.exports = {
  obtenerAbierta,
  obtenerPorId,
  abrir,
  calcularResumen,
  listarMovimientos,
  insertarMovimiento,
  cerrar,
  listarHistorial,
};
