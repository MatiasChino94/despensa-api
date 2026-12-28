const productosRepository = require('../repositories/productos.repository');
const { ErrorAplicacion } = require('../utils/error');
const fs = require('fs')
const path = require('path')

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
    return normalizarProducto(
      productosRepository.insertar({
        ...datos,
        unidad_venta: datos.unidad_venta ?? 'unidad',
      })
    );
  } catch (err) {
    traducirErrorUnico(err);
  }
}

function actualizar(id, datos) {
  const actual = obtenerOExcepcion(id);
  try {
    return normalizarProducto(
      productosRepository.actualizar(id, {
        ...datos,
        // Editar sin enviar unidad_venta no debe convertir un producto por kg en uno por unidad.
        unidad_venta: datos.unidad_venta ?? actual.unidad_venta,
      })
    );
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

const { UPLOADS_PRODUCTOS_DIR } = require('../utils/rutas');
const CARPETA_UPLOADS = UPLOADS_PRODUCTOS_DIR;

function borrarArchivoPorUrl(url) {
  if (!url) return;
  try {
    // basename: nunca salimos de la carpeta de uploads aunque el valor esté corrupto
    fs.unlinkSync(path.join(CARPETA_UPLOADS, path.basename(url)));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(err);
  }
}

function borrarArchivoSubido(ruta) {
  if (!ruta) return;
  try {
    fs.unlinkSync(ruta);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(err);
  }
}

function guardarFoto(id, archivo) {
  try {
    const producto = obtenerOExcepcion(id);
    const imagenAnterior = producto.imagen_url;
    const imagen_url = `/uploads/productos/${archivo.filename}`;

    productosRepository.actualizarImagen(id, imagen_url);
    borrarArchivoPorUrl(imagenAnterior);

    return { id, imagen_url };
  } catch (err) {
    // Producto inexistente u otro error: que no quede el archivo recién subido
    borrarArchivoSubido(archivo?.path);
    throw err;
  }
}

function eliminarFoto(id) {
  const producto = obtenerOExcepcion(id);
  productosRepository.actualizarImagen(id, null);
  borrarArchivoPorUrl(producto.imagen_url);
}



module.exports = {
  listar,
  obtener,
  obtenerPorCodigo,
  crear,
  actualizar,
  actualizarActivo,
  eliminar,
  guardarFoto,
  eliminarFoto
};