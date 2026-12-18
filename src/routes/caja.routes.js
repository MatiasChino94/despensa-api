const express = require('express');
const { verificarToken } = require('../middleware/auth');
const {
  obtenerActual,
  abrirCaja,
  listarMovimientos,
  crearMovimiento,
  cerrarCaja,
  listarHistorial,
} = require('../controllers/caja.controller');

const router = express.Router();

router.use(verificarToken);

router.get('/actual', obtenerActual);
router.post('/abrir', abrirCaja);
router.get('/movimientos', listarMovimientos);
router.post('/movimientos', crearMovimiento);
router.post('/cerrar', cerrarCaja);
router.get('/historial', listarHistorial);

module.exports = router;