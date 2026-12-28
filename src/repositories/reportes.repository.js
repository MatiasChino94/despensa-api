const db = require('../db')


function resumen({ desde, hasta }) {
    const desdeCompleto = `${desde} 00:00:00`;

    const totales = db
        .prepare(
            `SELECT COUNT(*) AS cantidad_ventas, COALESCE(SUM(total), 0) AS total
         FROM ventas
        WHERE anulada = 0 AND fecha >= ? AND fecha < date(?, '+1 day')`
        )
        .get(desdeCompleto, hasta);

    const por_metodo = { efectivo: 0, tarjeta: 0, transferencia: 0 };
    const filasPorMetodo = db
        .prepare(
            `SELECT vp.metodo AS metodo, SUM(vp.monto) AS total
         FROM venta_pagos vp
         JOIN ventas v ON v.id = vp.venta_id
        WHERE v.anulada = 0 AND v.fecha >= ? AND v.fecha < date(?, '+1 day')
        GROUP BY vp.metodo`
        )
        .all(desdeCompleto, hasta);

    for (const fila of filasPorMetodo) {
        por_metodo[fila.metodo] = Number(fila.total || 0);
    }
    const anuladas = db
        .prepare(
            `SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
         FROM ventas
        WHERE anulada = 1 AND fecha >= ? AND fecha < date(?, '+1 day')`
        )
        .get(desdeCompleto, hasta);

    return {
        cantidad_ventas: totales.cantidad_ventas,
        total: Number(totales.total || 0),
        por_metodo,
        anuladas: {
            cantidad: anuladas.cantidad,
            total: Number(anuladas.total || 0),
        },
    };
}

function listarPorDia({ desde, hasta }) {
    const desdeCompleto = `${desde} 00:00:00`;

    const dias = db
        .prepare(
            `SELECT date(fecha) AS dia,
              COUNT(*) AS cantidad_ventas,
              COALESCE(SUM(total), 0) AS total
         FROM ventas
        WHERE anulada = 0 AND fecha >= ? AND fecha < date(?, '+1 day')
        GROUP BY date(fecha)
        ORDER BY dia ASC`
        )
        .all(desdeCompleto, hasta);

    const pagos = db
        .prepare(
            `SELECT date(v.fecha) AS dia, vp.metodo AS metodo, SUM(vp.monto) AS total
         FROM venta_pagos vp
         JOIN ventas v ON v.id = vp.venta_id
        WHERE v.anulada = 0 AND v.fecha >= ? AND v.fecha < date(?, '+1 day')
        GROUP BY date(v.fecha), vp.metodo`
        )
        .all(desdeCompleto, hasta);

    const porDia = new Map(
        dias.map((fila) => [
            fila.dia,
            {
                dia: fila.dia,
                cantidad_ventas: fila.cantidad_ventas,
                total: Number(fila.total || 0),
                por_metodo: { efectivo: 0, tarjeta: 0, transferencia: 0 },
            },
        ])
    )

    for (const pago of pagos) {
        const filaDia = porDia.get(pago.dia);
        if (filaDia) {
            filaDia.por_metodo[pago.metodo] = Number(pago.total || 0);
        }
    }

    return [...porDia.values()];
}

function listarTopProductos({ desde, hasta, limite }) {
    const desdeCompleto = `${desde} 00:00:00`;

    return db
        .prepare(
            `SELECT vd.producto_id,
              (SELECT vd2.nombre_producto
                 FROM venta_detalle vd2
                 JOIN ventas v2 ON v2.id = vd2.venta_id
                WHERE vd2.producto_id = vd.producto_id
                  AND vd2.unidad_venta = vd.unidad_venta
                  AND v2.anulada = 0
                  AND v2.fecha >= ? AND v2.fecha < date(?, '+1 day')
                ORDER BY v2.fecha DESC, vd2.id DESC
                LIMIT 1) AS nombre_producto,
              vd.unidad_venta,
              SUM(vd.cantidad) AS cantidad,
              SUM(vd.subtotal) AS total
         FROM venta_detalle vd
         JOIN ventas v ON v.id = vd.venta_id
        WHERE v.anulada = 0 AND v.fecha >= ? AND v.fecha < date(?, '+1 day')
        GROUP BY vd.producto_id, vd.unidad_venta
        ORDER BY total DESC, vd.producto_id ASC, vd.unidad_venta ASC
        LIMIT ?`
        )
        .all(desdeCompleto, hasta, desdeCompleto, hasta, limite);
}

module.exports = { resumen, listarPorDia, listarTopProductos };