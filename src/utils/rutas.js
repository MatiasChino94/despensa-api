const path = require('path');

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, '..', '..', 'uploads');
const UPLOADS_PRODUCTOS_DIR = path.join(UPLOADS_DIR, 'productos');

module.exports = { UPLOADS_DIR, UPLOADS_PRODUCTOS_DIR };
