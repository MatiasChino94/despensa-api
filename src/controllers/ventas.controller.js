const ventasService = require('../services/ventas.service');
const { responderError } = require('../utils/error');
const {
  leerId,
  leerPaginacion,
  leerRangoFechas,
} = require('../utils/validar');

function crearVenta(req, res) {
  try {
    const body = req.body || {};
    const resultado = ventasService.crear({
      usuarioId: req.usuario.id,
      items: body.items,
      pagos: body.pagos,
      idempotency_key: body.idempotency_key,
      // Ojo: body.total NO se pasa. Si el cliente lo manda, se ignora.
    });

    return res.status(resultado.creada ? 201 : 200).json(resultado.venta);
  } catch (err) {
    return responderError(err, res);
  }
}

function listarVentas(req, res) {
  try {
    const paginacion = leerPaginacion(req.query, 50, 100);
    if (paginacion.error) return res.status(400).json({ error: paginacion.error });

    const rango = leerRangoFechas(req.query);
    if (rango.error) return res.status(400).json({ error: rango.error });

    const resultado = ventasService.listar({
      desde: rango.desde,
      hasta: rango.hasta,
      metodo_pago: req.query.metodo_pago,
      incluirAnuladas: req.query.incluir_anuladas === '1',
      pagina: paginacion.pagina,
      limite: paginacion.limite,
      offset: paginacion.offset,
    });

    return res.json(resultado);
  } catch (err) {
    return responderError(err, res);
  }
}

function obtenerVenta(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    return res.json(ventasService.obtener(id));
  } catch (err) {
    return responderError(err, res);
  }
}

function anularVenta(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    return res.json(ventasService.anular(id));
  } catch (err) {
    return responderError(err, res);
  }
}

module.exports = { crearVenta, listarVentas, obtenerVenta, anularVenta };