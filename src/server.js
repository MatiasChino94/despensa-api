require('dotenv').config();

// Sin un secreto fuerte, el servidor no arranca (guía: mínimo 32 caracteres)
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('Falta JWT_SECRET (mínimo 32 caracteres) en el .env. El servidor no puede arrancar.');
  process.exit(1);
}

const app = require('./app');
require('./db');

const PORT = process.env.PORT || 3000;
const HOST = '127.0.0.1'; // solo esta máquina, no exponer a la red

app.listen(PORT, HOST, () => {
  console.log(`Servidor corriendo en http://${HOST}:${PORT}`);
});