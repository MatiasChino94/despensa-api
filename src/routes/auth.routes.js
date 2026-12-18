const express = require('express')
const { verificarToken } = require('../middleware/auth')
const { iniciarSesion, obtenerMiUsuario, registrarPrimerUsuario } = require('../controllers/auth.controller')

 
const router = express.Router()

router.post('/registro', registrarPrimerUsuario);
router.post('/login', iniciarSesion)
router.get('/me', verificarToken, obtenerMiUsuario)



module.exports = router