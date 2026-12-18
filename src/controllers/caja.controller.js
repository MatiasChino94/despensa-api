const cajaService = require('../services/caja.service');
const { responderError } = require('../utils/error');
const { leerPaginacion } = require('../utils/validar');

function obtenerActual(req, res) {
  try {
    return res.json(cajaService.obtenerActual());
  } catch (err) {
    return responderError(err, res);
  }
}

function abrirCaja(req, res) {
  try {
    const body = req.body || {};
    const resultado = cajaService.abrir({
      monto_inicial: body.monto_inicial,
      usuarioId: req.usuario.id,
    });
    return res.status(201).json(resultado);
  } catch (err) {
    return responderError(err, res);
  }
}

function listarMovimientos(req, res) {
  try {
    return res.json(cajaService.listarMovimientos({ cajaId: req.query.caja_id }));
  } catch (err) {
    return responderError(err, res);
  }
}

function crearMovimiento(req, res) {
  try {
    const body = req.body || {};
    const movimiento = cajaService.crearMovimiento({
      usuarioId: req.usuario.id,
      tipo: body.tipo,
      concepto: body.concepto,
      monto: body.monto,
    });
    return res.status(201).json(movimiento);
  } catch (err) {
    return responderError(err, res);
  }
}

function cerrarCaja(req, res) {
  try {
    const body = req.body || {};
    const resultado = cajaService.cerrar({
      usuarioId: req.usuario.id,
      monto_cierre_real: body.monto_cierre_real,
      observaciones: body.observaciones,
    });
    return res.json(resultado);
  } catch (err) {
    return responderError(err, res);
  }
}

function listarHistorial(req, res) {
  try {
    const paginacion = leerPaginacion(req.query, 20, 100);
    if (paginacion.error) return res.status(400).json({ error: paginacion.error });

    return res.json(
      cajaService.listarHistorial({
        pagina: paginacion.pagina,
        limite: paginacion.limite,
        offset: paginacion.offset,
      })
    );
  } catch (err) {
    return responderError(err, res);
  }
}

module.exports = {
  obtenerActual,
  abrirCaja,
  listarMovimientos,
  crearMovimiento,
  cerrarCaja,
  listarHistorial,
};