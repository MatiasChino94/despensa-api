const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const db = require('../db')

function leerCredenciales(body) {
    const datos = body || {};
    const usuario = typeof datos.usuario === 'string' ? datos.usuario.trim().toLowerCase() : '';
    const password = typeof datos.password === 'string' ? datos.password : '';

    if (!usuario || !password) {
        return {
            error: 'usuario y password son obligatorios'
        }
    }

    if (usuario.length < 3) {
        return {
            error: 'El usuario debe tener al menos 3 caracteres'
        }
    }

    if (password.length < 6) {
        return {
            error: 'La password debe tener al menos 6 caracteres'
        }
    }

     if (usuario.length > 50) {
        return {
            error: 'El usuario debe tener como máximo 50 caracteres'
        }
    }

    if (password.length > 72) {
        return {
            error: 'La password debe tener como máximo 72 caracteres'
        }
    }

    return { usuario, password }
}

async function registrarPrimerUsuario(req, res) {
    try {
        const { usuario, password, error } = leerCredenciales(req.body)

        if (error) return res.status(400).json({ error })

        const total = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total

        if (total > 0) {
            return res.status(403).json({
                error: 'Ya existe un usuario. El registro está deshabilitado'
            })
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const resultado = db.prepare('INSERT INTO usuarios (usuario, password_hash) VALUES (?,?)').run(usuario, passwordHash)

        return res.status(201).json({ id: resultado.lastInsertRowid, usuario })

    } catch (err) {
        console.log(err)
        return res.status(500).json({ error: 'Error interno del servidor' })
    }
}

async function iniciarSesion(req, res) {
    try {
        const { usuario, password, error } = leerCredenciales(req.body)
        if (error) return res.status(400).json({ error })

        const user = db.prepare('SELECT id, usuario, password_hash FROM usuarios WHERE usuario = ?').get(usuario)

        if (!user) {
            return res.status(401).json({ error: 'Usuario o contraseña incorrectos' })
        }

        const passwordValido = await bcrypt.compare(password, user.password_hash)

        if (!passwordValido) {
            return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
        }

        const token = jwt.sign(
            { id: user.id, usuario: user.usuario },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
        )

        return res.json({ token, usuario: { id: user.id, usuario: user.usuario } })
    } catch (err) {
        console.log(err)
        return res.status(500).json({ error: 'Error interno del servidor' })
    }
}

function obtenerMiUsuario(req, res) {
    try {
        const user = db.prepare('SELECT id,usuario,created_at FROM usuarios WHERE id = ?').get(req.usuario.id)

        if (!user) return res.status(404).json({ error: 'Usuario no encontrado' })

        return res.json(user)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Error interno del servidor' })

    }
}

module.exports = { registrarPrimerUsuario, iniciarSesion, obtenerMiUsuario }