const express = require('express');
const { verificarToken } = require('../middleware/auth');
const {
  crearVenta,
  listarVentas,
  obtenerVenta,
  anularVenta,
} = require('../controllers/ventas.controller');

const router = express.Router();


router.use(verificarToken);

router.post('/', crearVenta);
router.get('/', listarVentas);
router.get('/:id', obtenerVenta);
router.post('/:id/anular', anularVenta);

module.exports = router