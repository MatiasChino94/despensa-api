const express = require('express');
const { verificarToken } = require('../middleware/auth');
const {
  listarProductos,
  obtenerProducto,
  obtenerPorCodigo,
  crearProducto,
  actualizarProducto,
  actualizarActivo,
  eliminarProducto,
  guardarFoto,
  eliminarFoto
} = require('../controllers/productos.controller');
const { subirFoto } = require('../middleware/upload')


const router = express.Router();

// Todas las rutas de productos requieren token (guía 6.1)
router.use(verificarToken);

// Antes de /:id, para evitar ambigüedad con el escáner
router.get('/codigo/:codigo', obtenerPorCodigo);

router.get('/', listarProductos);
router.get('/:id', obtenerProducto);
router.post('/', crearProducto);
router.put('/:id', actualizarProducto);
router.patch('/:id/activo', actualizarActivo);
router.delete('/:id', eliminarProducto);
router.post('/:id/foto', subirFoto, guardarFoto);
router.delete('/:id/foto', eliminarFoto);

module.exports = router;