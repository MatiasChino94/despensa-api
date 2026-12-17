const productosRepository = require('../repositories/productos.repository');
const { ErrorAplicacion } = require('../utils/error');

function normalizarProducto(fila) {
  return { ...fila, activo: fila.activo === 1 };
}

function obtenerOExcepcion(id) {
  const producto = productosRepository.obtenerPorId(id);
  if (!producto) {
    throw new ErrorAplicacion(404, 'Producto no encontrado');
  }
  return producto;
}

function traducirErrorUnico(err) {
  if (err.message.includes('UNIQUE')) {
    throw new ErrorAplicacion(409, 'Ya existe un producto con ese código de barras');
  }
  throw err;
}

function listar({ q, categoria, incluirInactivos, pagina, limite, offset }) {
  const { filas, total } = productosRepository.listar({
    q,
    categoria,
    incluirInactivos,
    limite,
    offset,
  });

  return {
    productos: filas.map(normalizarProducto),
    total,
    pagina,
    limite,
  };
}

function obtener(id) {
  return normalizarProducto(obtenerOExcepcion(id));
}

function obtenerPorCodigo(codigo) {
  if (!codigo) {
    throw new ErrorAplicacion(400, 'El código de barras es obligatorio');
  }
  const producto = productosRepository.obtenerPorCodigo(codigo);
  if (!producto) {
    throw new ErrorAplicacion(404, 'Producto no encontrado');
  }
  return normalizarProducto(producto);
}

function crear(datos) {
  try {
    return normalizarProducto(productosRepository.insertar(datos));
  } catch (err) {
    traducirErrorUnico(err);
  }
}

function actualizar(id, datos) {
  obtenerOExcepcion(id);
  try {
    return normalizarProducto(productosRepository.actualizar(id, datos));
  } catch (err) {
    traducirErrorUnico(err);
  }
}

function actualizarActivo(id, activo) {
  obtenerOExcepcion(id);
  const fila = productosRepository.actualizarActivo(id, activo);
  return { id, activo: fila.activo === 1 };
}

function eliminar(id) {
  obtenerOExcepcion(id);
  productosRepository.actualizarActivo(id, false);
}

module.exports = {
  listar,
  obtener,
  obtenerPorCodigo,
  crear,
  actualizar,
  actualizarActivo,
  eliminar,
};