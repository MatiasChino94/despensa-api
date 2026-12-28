const cajaRepository = require('../repositories/caja.repository');
const { ErrorAplicacion } = require('../utils/error');
const { redondear2 } = require('../utils/dinero');

function obtenerActual() {
  const caja = cajaRepository.obtenerAbierta();
  if (!caja) return { caja: null, resumen: null };
  return { caja, resumen: cajaRepository.calcularResumen(caja) };
}

function abrir({ monto_inicial, usuarioId }) {
  let monto = 0;

  if (monto_inicial !== undefined && monto_inicial !== null) {
    if (typeof monto_inicial !== 'number' || !Number.isFinite(monto_inicial) || monto_inicial < 0) {
      throw new ErrorAplicacion(400, 'monto_inicial debe ser un número mayor o igual a 0');
    }
    monto = redondear2(monto_inicial);
  }

  if (cajaRepository.obtenerAbierta()) {
    throw new ErrorAplicacion(409, 'Ya hay una caja abierta');
  }

  try {
    const caja = cajaRepository.abrir({ monto_inicial: monto, usuario_apertura_id: usuarioId });
    return { caja, resumen: cajaRepository.calcularResumen(caja) };
  } catch (err) {
    // El índice único parcial es la red de seguridad ante una doble apertura
    if (err.message.includes('UNIQUE')) {
      throw new ErrorAplicacion(409, 'Ya hay una caja abierta');
    }
    throw err;
  }
}

function listarMovimientos({ cajaId }) {
  if (cajaId !== undefined && cajaId !== null && cajaId !== '') {
    const id = Number(cajaId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ErrorAplicacion(400, 'caja_id debe ser un entero positivo');
    }
    return { movimientos: cajaRepository.listarMovimientos(id) };
  }

  const caja = cajaRepository.obtenerAbierta();
  if (!caja) return { movimientos: [] };
  return { movimientos: cajaRepository.listarMovimientos(caja.id) };
}

function crearMovimiento({ usuarioId, tipo, concepto, monto }) {
  if (!['ingreso', 'egreso'].includes(tipo)) {
    throw new ErrorAplicacion(400, 'tipo debe ser ingreso o egreso');
  }

  const conceptoLimpio = typeof concepto === 'string' ? concepto.trim() : '';
  if (!conceptoLimpio) {
    throw new ErrorAplicacion(400, 'concepto es obligatorio');
  }
  if (conceptoLimpio.length > 200) {
    throw new ErrorAplicacion(400, 'concepto debe tener como máximo 200 caracteres');
  }

  if (typeof monto !== 'number' || !Number.isFinite(monto) || monto <= 0) {
    throw new ErrorAplicacion(400, 'monto debe ser un número mayor a 0');
  }
  const montoRedondeado = redondear2(monto);
  if (montoRedondeado <= 0) {
    throw new ErrorAplicacion(400, 'monto debe ser mayor a 0');
  }

  const caja = cajaRepository.obtenerAbierta();
  if (!caja) {
    throw new ErrorAplicacion(409, 'No hay una caja abierta');
  }

  return cajaRepository.insertarMovimiento({
    caja_apertura_id: caja.id,
    tipo,
    concepto: conceptoLimpio,
    monto: montoRedondeado,
    usuario_id: usuarioId,
  });
}

function cerrar({ usuarioId, monto_cierre_real, observaciones }) {
  if (typeof monto_cierre_real !== 'number' || !Number.isFinite(monto_cierre_real) || monto_cierre_real < 0) {
    throw new ErrorAplicacion(400, 'monto_cierre_real es obligatorio y debe ser mayor o igual a 0');
  }
  const montoCierre = redondear2(monto_cierre_real);

  let observacionesLimpias = null;
  if (observaciones !== undefined && observaciones !== null) {
    if (typeof observaciones !== 'string') {
      throw new ErrorAplicacion(400, 'observaciones debe ser texto');
    }
    observacionesLimpias = observaciones.trim() || null;
    if (observacionesLimpias && observacionesLimpias.length > 500) {
      throw new ErrorAplicacion(400, 'observaciones debe tener como máximo 500 caracteres');
    }
  }

  const caja = cajaRepository.obtenerAbierta();
  if (!caja) {
    throw new ErrorAplicacion(409, 'No hay una caja abierta');
  }

  // El resumen se calcula ANTES de cerrar, con la caja todavía abierta
  const resumen = cajaRepository.calcularResumen(caja);
  const diferencia = redondear2(montoCierre - resumen.efectivo_esperado);

  const cajaCerrada = cajaRepository.cerrar(caja.id, {
    monto_cierre_real: montoCierre,
    usuario_cierre_id: usuarioId,
    observaciones: observacionesLimpias,
  });

  return { caja: cajaCerrada, resumen, diferencia };
}

function listarHistorial({ pagina, limite, offset }) {
  const { filas, total } = cajaRepository.listarHistorial({ limite, offset });

  const cajas = filas.map((fila) => {
    const efectivoEsperado = redondear2(
      fila.monto_inicial + fila.efectivo + fila.ingresos - fila.egresos
    );
    return {
      id: fila.id,
      fecha_apertura: fila.fecha_apertura,
      fecha_cierre: fila.fecha_cierre,
      monto_inicial: fila.monto_inicial,
      monto_cierre_real: fila.monto_cierre_real,
      observaciones: fila.observaciones,
      usuario_apertura: fila.usuario_apertura,
      usuario_cierre: fila.usuario_cierre,
      cantidad_ventas: fila.cantidad_ventas,
      total_vendido: redondear2(Number(fila.total_vendido || 0)),
      efectivo: redondear2(Number(fila.efectivo || 0)),
      ingresos: redondear2(Number(fila.ingresos || 0)),
      egresos: redondear2(Number(fila.egresos || 0)),
      efectivo_esperado: efectivoEsperado,
      diferencia:
        fila.monto_cierre_real === null
          ? null
          : redondear2(fila.monto_cierre_real - efectivoEsperado),
    };
  });

  return { cajas, total, pagina, limite };
}

module.exports = {
  obtenerActual,
  abrir,
  listarMovimientos,
  crearMovimiento,
  cerrar,
  listarHistorial,
};