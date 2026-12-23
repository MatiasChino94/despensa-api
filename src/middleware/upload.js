const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { leerId } = require('../utils/validar');

const { UPLOADS_PRODUCTOS_DIR } = require('../utils/rutas');

const DESTINO = UPLOADS_PRODUCTOS_DIR;
fs.mkdirSync(DESTINO, { recursive: true });

const EXTENSIONES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: DESTINO,
  // Nombre generado, nunca el original del usuario (guía 7.2)
  filename: (req, file, cb) => {
    const id = leerId(req.params.id) || 'sin-id';
    const ext = EXTENSIONES[file.mimetype] || '';
    cb(null, `producto-${id}-${Date.now()}${ext}`);
  },
});

function filtro(req, file, cb) {
  if (EXTENSIONES[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new Error('Formato de imagen inválido. Solo JPG, PNG o WEBP'));
  }
}

const upload = multer({
  storage,
  fileFilter: filtro,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

// Se usa como middleware de ruta: valida el id ANTES de guardar el archivo,
// y traduce cualquier error de multer a 400 (nunca 500).
function subirFoto(req, res, next) {
  const id = leerId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID inválido' });

  upload.single('foto')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'La imagen supera el máximo de 2 MB' });
      }
      return res.status(400).json({ error: err.message || 'No se pudo subir la imagen' });
    }
    next();
  });
}

module.exports = { subirFoto };