const express = require('express');
const { verificarToken } = require('../middleware/auth');
const { resumen, porDia, topProductos } = require('../controllers/reportes.controller');

const router = express.Router();

router.use(verificarToken);

router.get('/resumen', resumen);
router.get('/por-dia', porDia);
router.get('/top-productos', topProductos);

module.exports = router;