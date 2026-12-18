const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const authRoutes = require('./routes/auth.routes')
const productosRoutes = require('./routes/productos.routes');
const ventasRoutes = require('./routes/ventas.routes');
const reportesRoutes = require('./routes/reportes.routes');
const cajaRoutes = require('./routes/caja.routes');
const db = require('./db')
const path = require('path');



const app = express();


app.use(cors());          // permite que un front (otro puerto/origen) llame a la API
app.use(express.json({ limit: '1mb' }));  // convierte el body JSON (req.body) en objeto JS
app.use(morgan('dev'));   // loguea cada request en consola: método, ruta, status

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/', (req, res) => {
  res.json({ mensaje: 'API Despensa funcionando' });
});

app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get(); // ping mínimo a SQLite
    return res.json({
      estado: 'ok',
      db: 'ok',
      uptime: Math.floor(process.uptime()),
      fecha: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ estado: 'error', db: 'error' });
  }
});

app.use('/api/auth', authRoutes)
app.use('/api/productos', productosRoutes)
app.use('/api/ventas', ventasRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/caja', cajaRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

module.exports = app;
