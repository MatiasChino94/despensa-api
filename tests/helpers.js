process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'secreto-de-prueba-solo-para-tests-123456';
process.env.JWT_EXPIRES_IN = '8h';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

// Vacía todas las tablas y reinicia los IDs. Se llama antes de cada test.
function limpiar() {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM venta_pagos;
    DELETE FROM venta_detalle;
    DELETE FROM ventas;
    DELETE FROM caja_movimientos;
    DELETE FROM caja_aperturas;
    DELETE FROM productos;
    DELETE FROM usuarios;
    DELETE FROM sqlite_sequence;
    PRAGMA foreign_keys = ON;
  `);
}

// Crea el admin y devuelve un token válido. Útil solo con la base limpia.
async function crearAdminYToken() {
  await request(app)
    .post('/api/auth/registro')
    .send({ usuario: 'admin', password: 'Admin1234' })
    .expect(201);

  const res = await request(app)
    .post('/api/auth/login')
    .send({ usuario: 'admin', password: 'Admin1234' })
    .expect(200);

  return res.body.token;
}

async function crearProducto(token, datos) {
  const res = await request(app)
    .post('/api/productos')
    .set('Authorization', `Bearer ${token}`)
    .send(datos)
    .expect(201);

  return res.body;
}

async function abrirCaja(token, monto_inicial = 10000) {
  const res = await request(app)
    .post('/api/caja/abrir')
    .set('Authorization', `Bearer ${token}`)
    .send({ monto_inicial })
    .expect(201);

  return res.body.caja;
}

module.exports = { request, app, db, limpiar, crearAdminYToken, crearProducto, abrirCaja };