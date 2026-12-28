const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { request, app, limpiar, crearAdminYToken } = require('./helpers');

describe('auth', () => {
  beforeEach(limpiar);

  it('registra el primer usuario sin devolver la contraseña', async () => {
    const res = await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'admin', password: 'Admin1234' })
      .expect(201);

    assert.equal(res.body.usuario, 'admin');
    assert.equal(res.body.password_hash, undefined);
    assert.equal(res.body.password, undefined);
  });

  it('rechaza un segundo registro con 403', async () => {
    await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'admin', password: 'Admin1234' })
      .expect(201);

    await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'otro', password: 'Admin1234' })
      .expect(403);
  });

  it('login con usuario inexistente y con clave mala da el mismo 401', async () => {
    await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'admin', password: 'Admin1234' })
      .expect(201);

    const resInexistente = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'nadie123', password: 'Admin1234' })
      .expect(401);

    const resClaveMala = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'admin', password: 'clave-mala' })
      .expect(401);

    assert.equal(resInexistente.body.error, resClaveMala.body.error);
  });

  it('/me sin token da 401 y con token devuelve el usuario', async () => {
    const token = await crearAdminYToken();

    await request(app).get('/api/auth/me').expect(401);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.equal(res.body.usuario, 'admin');
  });

  it('valida los topes de usuario (50) y password (72)', async () => {
    await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'a'.repeat(51), password: 'Admin1234' })
      .expect(400);

    await request(app)
      .post('/api/auth/registro')
      .send({ usuario: 'admin', password: 'a'.repeat(73) })
      .expect(400);
  });

  it('un JSON inválido responde 400 con { error } (handler central)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{esto no es json')
      .expect(400);

    assert.equal(res.body.error, 'JSON inválido');
  });
});