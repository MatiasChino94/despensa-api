const productosService = require('../services/productos.service');
const { responderError } = require('../utils/error');
const {
  leerId,
  leerProducto,
  leerActivo,
  leerPaginacion,
} = require('../utils/validar');

function listarProductos(req, res) {
  try {
    const paginacion = leerPaginacion(req.query, 50, 100);
    if (paginacion.error) return res.status(400).json({ error: paginacion.error });

    const resultado = productosService.listar({
      q: req.query.q,
      categoria: req.query.categoria,
      incluirInactivos: req.query.incluir_inactivos === '1',
      pagina: paginacion.pagina,
      limite: paginacion.limite,
      offset: paginacion.offset,
    });

    return res.json(resultado);
  } catch (err) {
    return responderError(err, res);
  }
}

function obtenerProducto(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    return res.json(productosService.obtener(id));
  } catch (err) {
    return responderError(err, res);
  }
}

function obtenerPorCodigo(req, res) {
  try {
    return res.json(productosService.obtenerPorCodigo(req.params.codigo.trim()));
  } catch (err) {
    return responderError(err, res);
  }
}

function crearProducto(req, res) {
  try {
    const datos = leerProducto(req.body);
    if (datos.error) return res.status(400).json({ error: datos.error });

    return res.status(201).json(productosService.crear(datos));
  } catch (err) {
    return responderError(err, res);
  }
}

function actualizarProducto(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    const datos = leerProducto(req.body);
    if (datos.error) return res.status(400).json({ error: datos.error });

    return res.json(productosService.actualizar(id, datos));
  } catch (err) {
    return responderError(err, res);
  }
}

function actualizarActivo(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    const { activo, error } = leerActivo(req.body);
    if (error) return res.status(400).json({ error });

    return res.json(productosService.actualizarActivo(id, activo));
  } catch (err) {
    return responderError(err, res);
  }
}

function eliminarProducto(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    productosService.eliminar(id);
    return res.status(204).end();
  } catch (err) {
    return responderError(err, res);
  }
}

function guardarFoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se envió ninguna foto' });
    }
    const id = leerId(req.params.id);
    return res.status(201).json(productosService.guardarFoto(id, req.file));
  } catch (err) {
    return responderError(err, res);
  }
}

function eliminarFoto(req, res) {
  try {
    const id = leerId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido' });

    productosService.eliminarFoto(id);
    return res.status(204).end();
  } catch (err) {
    return responderError(err, res);
  }
}

module.exports = {
  listarProductos,
  obtenerProducto,
  obtenerPorCodigo,
  crearProducto,
  actualizarProducto,
  actualizarActivo,
  eliminarProducto,
  guardarFoto,
  eliminarFoto
};