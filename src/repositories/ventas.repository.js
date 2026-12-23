const db = require('../db');

// Inserta venta + detalle + pagos en UNA transacción. Devuelve el id de la venta.
function crear({ metodo_pago, total, caja_apertura_id, idempotency_key, usuario_id, detalles, pagos }) {
  const insertarVenta = db.prepare(
    `INSERT INTO ventas (metodo_pago, total, caja_apertura_id, idempotency_key, usuario_id)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insertarDetalle = db.prepare(
    `INSERT INTO venta_detalle
       (venta_id, producto_id, nombre_producto, cantidad, unidad_venta, precio_unitario, subtotal)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertarPago = db.prepare(
    `INSERT INTO venta_pagos (venta_id, metodo, monto, monto_recibido, vuelto)
     VALUES (?, ?, ?, ?, ?)`
  );

  const transaccion = db.transaction(() => {
    const resultado = insertarVenta.run(
      metodo_pago,
      total,
      caja_apertura_id,
      idempotency_key,
      usuario_id
    );
    const ventaId = Number(resultado.lastInsertRowid);

    for (const detalle of detalles) {
      insertarDetalle.run(
        ventaId,
        detalle.producto_id,
        detalle.nombre_producto,
        detalle.cantidad,
        detalle.unidad_venta,
        detalle.precio_unitario,
        detalle.subtotal
      );
    }

    for (const pago of pagos) {
      insertarPago.run(ventaId, pago.metodo, pago.monto, pago.monto_recibido, pago.vuelto);
    }

    return ventaId;
  });

  return transaccion();
}

// Venta completa con items y pagos (filas tal cual salen de SQLite), o null
function obtenerPorId(id) {
  const venta = db
    .prepare(
      `SELECT v.id, v.fecha, v.metodo_pago, v.total, v.anulada,
              v.caja_apertura_id, v.usuario_id, u.usuario AS usuario
         FROM ventas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id
        WHERE v.id = ?`
    )
    .get(id);

  if (!venta) return null;

  const items = db
    .prepare(
      `SELECT producto_id, nombre_producto, cantidad, unidad_venta, precio_unitario, subtotal
         FROM venta_detalle
        WHERE venta_id = ?
        ORDER BY id`
    )
    .all(venta.id);

  const pagos = db
    .prepare(
      `SELECT metodo, monto, monto_recibido, vuelto
         FROM venta_pagos
        WHERE venta_id = ?
        ORDER BY id`
    )
    .all(venta.id);

  return { ...venta, items, pagos };
}

function obtenerPorIdempotencyKey(key) {
  if (!key) return null;
  const fila = db
    .prepare('SELECT id FROM ventas WHERE idempotency_key = ?')
    .get(key);
  if (!fila) return null;
  return obtenerPorId(fila.id);
}

function listar({ desde, hasta, metodo_pago, incluirAnuladas, limite, offset }) {
  const condiciones = ['v.fecha >= ?', "v.fecha < date(?, '+1 day')"];
  const params = [`${desde} 00:00:00`, hasta];

  if (metodo_pago) {
    condiciones.push('v.metodo_pago = ?');
    params.push(metodo_pago);
  }
  if (!incluirAnuladas) {
    condiciones.push('v.anulada = 0');
  }

  const where = `WHERE ${condiciones.join(' AND ')}`;

  const total = db
    .prepare(`SELECT COUNT(*) AS total FROM ventas v ${where}`)
    .get(...params).total;

  const filas = db
    .prepare(
      `SELECT v.id, v.fecha, v.metodo_pago, v.total, v.anulada,
              v.caja_apertura_id, v.usuario_id, u.usuario AS usuario
         FROM ventas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id
         ${where}
        ORDER BY v.fecha DESC, v.id DESC
        LIMIT ? OFFSET ?`
    )
    .all(...params, limite, offset);

  return { filas, total };
}

function anular(id) {
  const resultado = db
    .prepare('UPDATE ventas SET anulada = 1 WHERE id = ? AND anulada = 0')
    .run(id);
  return resultado.changes > 0;
}

module.exports = { crear, obtenerPorId, obtenerPorIdempotencyKey, listar, anular };