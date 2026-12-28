const reportesRepository = require('../repositories/reportes.repository');
const { redondear2, redondear9 } = require('../utils/dinero');

function resumen({ desde, hasta }) {
  const datos = reportesRepository.resumen({ desde, hasta });

  const total = redondear2(datos.total);
  const ticket_promedio =
    datos.cantidad_ventas > 0 ? redondear2(total / datos.cantidad_ventas) : 0;

  return {
    desde,
    hasta,
    cantidad_ventas: datos.cantidad_ventas,
    total,
    ticket_promedio,
    por_metodo: {
      efectivo: redondear2(datos.por_metodo.efectivo),
      tarjeta: redondear2(datos.por_metodo.tarjeta),
      transferencia: redondear2(datos.por_metodo.transferencia),
    },
    anuladas: {
      cantidad: datos.anuladas.cantidad,
      total: redondear2(datos.anuladas.total),
    },
  };
}

function porDia({ desde, hasta }) {
  const filas = reportesRepository.listarPorDia({ desde, hasta });

  return {
    desde,
    hasta,
    dias: filas.map((fila) => ({
      dia: fila.dia,
      cantidad_ventas: fila.cantidad_ventas,
      total: redondear2(fila.total),
      por_metodo: {
        efectivo: redondear2(fila.por_metodo.efectivo),
        tarjeta: redondear2(fila.por_metodo.tarjeta),
        transferencia: redondear2(fila.por_metodo.transferencia),
      },
    })),
  };
}

function topProductos({ desde, hasta, limite }) {
  const filas = reportesRepository.listarTopProductos({ desde, hasta, limite });

  return {
    desde,
    hasta,
    productos: filas.map((fila) => ({
      producto_id: fila.producto_id,
      nombre_producto: fila.nombre_producto,
      unidad_venta: fila.unidad_venta,
      cantidad: redondear9(Number(fila.cantidad || 0)),
      total: redondear2(Number(fila.total || 0)),
    })),
  };
}

module.exports = { resumen, porDia, topProductos };