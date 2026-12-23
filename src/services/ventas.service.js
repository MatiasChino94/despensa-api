const productosRepository = require('../repositories/productos.repository');
const ventasRepository = require('../repositories/ventas.repository');
const cajaRepository = require('../repositories/caja.repository');
const { ErrorAplicacion } = require('../utils/error');
const { redondear2, redondear3 } = require('../utils/dinero');

const METODOS_PAGO = ['efectivo', 'tarjeta', 'transferencia'];
const METODOS_VENTA = [...METODOS_PAGO, 'mixto'];

// --- Normalización de salida ---

function normalizarVenta(venta) {
  const pagoEfectivo = venta.pagos?.find((p) => p.metodo === 'efectivo');
  return {
    ...venta,
    anulada: venta.anulada === 1,
    vuelto: pagoEfectivo ? pagoEfectivo.vuelto : null,
  };
}

function normalizarResumen(fila) {
  return { ...fila, anulada: fila.anulada === 1 };
}

// --- Validaciones de entrada (400 = request mal armada, 422 = plata) ---

function leerIdempotencyKey(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string') {
    throw new ErrorAplicacion(400, 'idempotency_key debe ser texto');
  }
  const key = valor.trim();
  if (!key) return null;
  if (key.length > 100) {
    throw new ErrorAplicacion(400, 'idempotency_key debe tener como máximo 100 caracteres');
  }
  return key;
}

function agruparItems(itemsCrudos) {
  if (!Array.isArray(itemsCrudos) || itemsCrudos.length === 0) {
    throw new ErrorAplicacion(400, 'items es obligatorio y debe tener al menos 1 elemento');
  }

  const porProducto = new Map();

  for (const item of itemsCrudos) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ErrorAplicacion(400, 'Cada ítem debe ser un objeto { producto_id, cantidad }');
    }

    const productoId = Number(item.producto_id);
    if (!Number.isInteger(productoId) || productoId <= 0) {
      throw new ErrorAplicacion(400, 'producto_id debe ser un entero positivo');
    }

    if (typeof item.cantidad !== 'number' || !Number.isFinite(item.cantidad) || item.cantidad <= 0) {
      throw new ErrorAplicacion(400, 'cantidad debe ser un número mayor a 0');
    }

    const cantidad = redondear3(item.cantidad);
    if (cantidad <= 0) {
      throw new ErrorAplicacion(400, 'cantidad debe tener hasta 3 decimales y ser mayor a 0');
    }

    const anterior = porProducto.get(productoId) || 0;
    porProducto.set(productoId, redondear3(anterior + cantidad));
  }

  return [...porProducto.entries()].map(([producto_id, cantidad]) => ({
    producto_id,
    cantidad,
  }));
}

function leerPagos(pagosCrudos) {
  if (!Array.isArray(pagosCrudos) || pagosCrudos.length < 1 || pagosCrudos.length > 2) {
    throw new ErrorAplicacion(400, 'pagos es obligatorio y debe tener 1 o 2 elementos');
  }

  const metodosVistos = new Set();

  const pagos = pagosCrudos.map((pago) => {
    if (!pago || typeof pago !== 'object' || Array.isArray(pago)) {
      throw new ErrorAplicacion(400, 'Cada pago debe ser un objeto { metodo, monto, ... }');
    }

    const { metodo } = pago;
    if (!METODOS_PAGO.includes(metodo)) {
      throw new ErrorAplicacion(400, `Método de pago inválido: ${metodo}`);
    }
    if (metodosVistos.has(metodo)) {
      throw new ErrorAplicacion(400, 'No se puede repetir el mismo método de pago');
    }
    metodosVistos.add(metodo);

    if (typeof pago.monto !== 'number' || !Number.isFinite(pago.monto) || pago.monto <= 0) {
      throw new ErrorAplicacion(400, 'monto debe ser un número mayor a 0');
    }
    const monto = redondear2(pago.monto);
    if (monto <= 0) {
      throw new ErrorAplicacion(400, 'monto debe ser mayor a 0');
    }

    let monto_recibido = null;
    let vuelto = null;

    if (metodo === 'efectivo') {
      if (typeof pago.monto_recibido !== 'number' || !Number.isFinite(pago.monto_recibido)) {
        throw new ErrorAplicacion(400, 'monto_recibido es obligatorio en pagos en efectivo');
      }
      monto_recibido = redondear2(pago.monto_recibido);
      if (monto_recibido < monto) {
        throw new ErrorAplicacion(
          422,
          'El efectivo recibido no puede ser menor al monto aplicado en efectivo'
        );
      }
      vuelto = redondear2(monto_recibido - monto);
    } else if (pago.monto_recibido != null || pago.vuelto != null) {
      throw new ErrorAplicacion(
        400,
        'monto_recibido y vuelto solo corresponden a pagos en efectivo'
      );
    }

    return { metodo, monto, monto_recibido, vuelto };
  });

  if (pagos.length === 2 && !(metodosVistos.has('efectivo') && metodosVistos.has('transferencia'))) {
    throw new ErrorAplicacion(400, 'La única combinación mixta permitida es efectivo + transferencia');
  }

  return pagos;
}

// --- Operaciones ---

function crear({ usuarioId, items, pagos, idempotency_key }) {
  const key = leerIdempotencyKey(idempotency_key);

  // Reintento con la misma clave: devolver la venta existente sin crear otra
  if (key) {
    const existente = ventasRepository.obtenerPorIdempotencyKey(key);
    if (existente) {
      return { venta: normalizarVenta(existente), creada: false };
    }
  }

  const itemsAgrupados = agruparItems(items);
  const pagosNormalizados = leerPagos(pagos);

  const cajaAbierta = cajaRepository.obtenerAbierta();
  if (!cajaAbierta) {
    throw new ErrorAplicacion(409, 'No hay una caja abierta. Abrí la caja antes de vender.');
  }

  const detalles = itemsAgrupados.map((item) => {
    const producto = productosRepository.obtenerPorId(item.producto_id);
    if (!producto) {
      throw new ErrorAplicacion(404, `Producto no encontrado: ${item.producto_id}`);
    }
    if (producto.activo !== 1) {
      throw new ErrorAplicacion(409, `El producto ${item.producto_id} está dado de baja`);
    }

    // Para productos por kg, cantidad está en kilogramos y el precio es por kg.
    const precio_unitario = redondear2(producto.precio);
    return {
      producto_id: producto.id,
      nombre_producto: producto.nombre,
      cantidad: item.cantidad,
      unidad_venta: producto.unidad_venta,
      precio_unitario,
      subtotal: redondear2(precio_unitario * item.cantidad),
    };
  });

  const total = redondear2(detalles.reduce((suma, d) => suma + d.subtotal, 0));
  const sumaPagos = redondear2(pagosNormalizados.reduce((suma, p) => suma + p.monto, 0));

  if (sumaPagos < total) {
    throw new ErrorAplicacion(422, `Faltan $${(total - sumaPagos).toFixed(2)} para cubrir el total`);
  }
  if (sumaPagos > total) {
    throw new ErrorAplicacion(422, `Los pagos superan el total en $${(sumaPagos - total).toFixed(2)}`);
  }

  const metodo_pago = pagosNormalizados.length === 2 ? 'mixto' : pagosNormalizados[0].metodo;

  const ventaId = ventasRepository.crear({
    metodo_pago,
    total,
    caja_apertura_id: cajaAbierta.id,
    idempotency_key: key,
    usuario_id: usuarioId,
    detalles,
    pagos: pagosNormalizados,
  });

  return { venta: normalizarVenta(ventasRepository.obtenerPorId(ventaId)), creada: true };
}

function listar({ desde, hasta, metodo_pago, incluirAnuladas, pagina, limite, offset }) {
  if (metodo_pago && !METODOS_VENTA.includes(metodo_pago)) {
    throw new ErrorAplicacion(400, `Método de pago inválido: ${metodo_pago}`);
  }

  const { filas, total } = ventasRepository.listar({
    desde,
    hasta,
    metodo_pago,
    incluirAnuladas,
    limite,
    offset,
  });

  return {
    ventas: filas.map(normalizarResumen),
    total,
    pagina,
    limite,
    desde,
    hasta,
  };
}

function obtener(id) {
  const venta = ventasRepository.obtenerPorId(id);
  if (!venta) throw new ErrorAplicacion(404, 'Venta no encontrada');
  return normalizarVenta(venta);
}

function anular(id) {
  const venta = ventasRepository.obtenerPorId(id);
  if (!venta) throw new ErrorAplicacion(404, 'Venta no encontrada');
  if (venta.anulada === 1) {
    throw new ErrorAplicacion(409, 'La venta ya está anulada');
  }

  const caja = cajaRepository.obtenerPorId(venta.caja_apertura_id);
  if (!caja || caja.estado !== 'abierta') {
    throw new ErrorAplicacion(409, 'Solo se pueden anular ventas con la caja abierta');
  }

  ventasRepository.anular(id);
  return normalizarVenta(ventasRepository.obtenerPorId(id));
}

module.exports = { crear, listar, obtener, anular };