const reportesService = require('../services/reportes.service');
const { responderError } = require('../utils/error');
const { leerRangoFechas, leerLimite } = require('../utils/validar');

function resumen(req, res) {
  try {
    const rango = leerRangoFechas(req.query);
    if (rango.error) return res.status(400).json({ error: rango.error });

    return res.json(reportesService.resumen(rango));
  } catch (err) {
    return responderError(err, res);
  }
}

function porDia(req, res) {
  try {
    const rango = leerRangoFechas(req.query);
    if (rango.error) return res.status(400).json({ error: rango.error });

    return res.json(reportesService.porDia(rango));
  } catch (err) {
    return responderError(err, res);
  }
}

function topProductos(req, res) {
  try {
    const rango = leerRangoFechas(req.query);
    if (rango.error) return res.status(400).json({ error: rango.error });

    const limiteResult = leerLimite(req.query, 10, 50);
    if (limiteResult.error) return res.status(400).json({ error: limiteResult.error });

    return res.json(
      reportesService.topProductos({ ...rango, limite: limiteResult.limite })
    );
  } catch (err) {
    return responderError(err, res);
  }
}

module.exports = { resumen, porDia, topProductos };