const jwt = require('jsonwebtoken')

function verificarToken(req, res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Falta el token. Usa el header: Authorization: Bearer <token>' })
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET)
        req.usuario = {
            id: payload.id,
            usuario: payload.usuario
        }

        next()
    } catch (error) {
        if(error.name === 'TokenExpiredError'){
            return res.status(401).json({ error:'Token vencido, inicia sesion de nuevo' });
        }
        return res.status(401).json({ error: 'Token invalido' })
    }
}

module.exports = { verificarToken }