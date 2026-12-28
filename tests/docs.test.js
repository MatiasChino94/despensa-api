const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { request, app } = require('./helpers');

const OPERACIONES_ESPERADAS = [
  ['get', '/'],
  ['get', '/api/health'],
  ['post', '/api/auth/registro'],
  ['post', '/api/auth/login'],
  ['get', '/api/auth/me'],
  ['get', '/api/productos'],
  ['get', '/api/productos/codigo/{codigo}'],
  ['get', '/api/productos/{id}'],
  ['post', '/api/productos'],
  ['put', '/api/productos/{id}'],
  ['patch', '/api/productos/{id}/activo'],
  ['delete', '/api/productos/{id}'],
  ['post', '/api/productos/{id}/foto'],
  ['delete', '/api/productos/{id}/foto'],
  ['post', '/api/ventas'],
  ['get', '/api/ventas'],
  ['get', '/api/ventas/{id}'],
  ['post', '/api/ventas/{id}/anular'],
  ['get', '/api/caja/actual'],
  ['post', '/api/caja/abrir'],
  ['get', '/api/caja/movimientos'],
  ['post', '/api/caja/movimientos'],
  ['post', '/api/caja/cerrar'],
  ['get', '/api/caja/historial'],
  ['get', '/api/reportes/resumen'],
  ['get', '/api/reportes/por-dia'],
  ['get', '/api/reportes/top-productos'],
];

const OPERACIONES_PUBLICAS = [
  ['get', '/'],
  ['get', '/api/health'],
  ['post', '/api/auth/registro'],
  ['post', '/api/auth/login'],
];

describe('docs (Swagger / OpenAPI)', () => {
  it('GET /api/docs.json devuelve OpenAPI 3.0.3 con los 27 endpoints', async () => {
    const res = await request(app)
      .get('/api/docs.json')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    assert.equal(res.body.openapi, '3.0.3');
    assert.ok(res.body.components?.securitySchemes?.bearerAuth);

    const registradas = [];
    for (const [ruta, metodos] of Object.entries(res.body.paths || {})) {
      for (const metodo of Object.keys(metodos)) {
        registradas.push([metodo.toLowerCase(), ruta]);
      }
    }

    assert.equal(registradas.length, OPERACIONES_ESPERADAS.length);
    for (const [metodo, ruta] of OPERACIONES_ESPERADAS) {
      assert.ok(
        res.body.paths?.[ruta]?.[metodo],
        `Falta documentar ${metodo.toUpperCase()} ${ruta}`
      );
    }

    for (const [metodo, ruta] of OPERACIONES_PUBLICAS) {
      assert.deepEqual(
        res.body.paths[ruta][metodo].security,
        [],
        `${metodo.toUpperCase()} ${ruta} debe declararse público (security: [])`
      );
    }
  });

  it('GET /api/docs/ sirve la interfaz HTML de Swagger UI', async () => {
    const res = await request(app)
      .get('/api/docs/')
      .expect(200)
      .expect('Content-Type', /text\/html/);

    assert.match(res.text, /swagger/i);
  });
});
