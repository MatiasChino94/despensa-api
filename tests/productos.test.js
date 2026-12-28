const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  request,
  app,
  limpiar,
  crearAdminYToken,
  crearProducto,
} = require('./helpers');

const yerba = {
  nombre: 'Yerba 1 kg',
  precio: 3450,
  codigo_barras: '7791234567890',
  categoria: 'Almacén',
};

describe('productos', () => {
  let token;

  beforeEach(async () => {
    limpiar();
    token = await crearAdminYToken();
  });

  it('sin token responde 401', async () => {
    await request(app).get('/api/productos').expect(401);
  });

  it('crea un producto activo con imagen_url null', async () => {
    const producto = await crearProducto(token, yerba);

    assert.equal(producto.activo, true);
    assert.equal(producto.imagen_url, null);
    assert.equal(producto.precio, 3450);
    assert.equal(producto.unidad_venta, 'unidad');
  });

  it('crea un producto por kilogramo con precio por kg', async () => {
    const producto = await crearProducto(token, {
      nombre: 'Jamón cocido',
      precio: 12500,
      unidad_venta: 'kg',
    });

    assert.equal(producto.unidad_venta, 'kg');
    assert.equal(producto.precio, 12500);

    const porCodigo = await request(app)
      .get(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(porCodigo.body.unidad_venta, 'kg');
  });

  it('rechaza una unidad de venta inválida', async () => {
    await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Producto raro', precio: 100, unidad_venta: 'gramo' })
      .expect(400);

    await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Producto raro', precio: 100, unidad_venta: 1 })
      .expect(400);
  });

  it('al editar conserva la unidad si no se envía y permite cambiarla', async () => {
    const producto = await crearProducto(token, {
      nombre: 'Jamón cocido',
      precio: 12500,
      unidad_venta: 'kg',
    });

    const sinUnidad = await request(app)
      .put(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Jamón cocido', precio: 13000 })
      .expect(200);
    assert.equal(sinUnidad.body.unidad_venta, 'kg');
    assert.equal(sinUnidad.body.precio, 13000);

    const cambiado = await request(app)
      .put(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Jamón cocido', precio: 13000, unidad_venta: 'unidad' })
      .expect(200);
    assert.equal(cambiado.body.unidad_venta, 'unidad');
  });

  it('rechaza código de barras duplicado con 409', async () => {
    await crearProducto(token, yerba);

    await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...yerba, nombre: 'Otra yerba' })
      .expect(409);
  });

  it('valida nombre obligatorio y precio', async () => {
    await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: '', precio: 100 })
      .expect(400);

    await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'X', precio: -5 })
      .expect(400);
  });

  it('busca por q y pagina el listado', async () => {
    await crearProducto(token, yerba);
    await crearProducto(token, { ...yerba, nombre: 'Azúcar 1 kg', codigo_barras: '7790000000002' });
    await crearProducto(token, { ...yerba, nombre: 'Harina 1 kg', codigo_barras: '7790000000003' });

    const porQ = await request(app)
      .get('/api/productos?q=yerba')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(porQ.body.total, 1);

    const pagina = await request(app)
      .get('/api/productos?pagina=1&limite=2')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(pagina.body.total, 3);
    assert.equal(pagina.body.productos.length, 2);
    assert.equal(pagina.body.limite, 2);
  });

  it('busca por código de barras solo si está activo', async () => {
    const producto = await crearProducto(token, yerba);

    const encontrado = await request(app)
      .get('/api/productos/codigo/7791234567890')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(encontrado.body.id, producto.id);

    await request(app)
      .patch(`/api/productos/${producto.id}/activo`)
      .set('Authorization', `Bearer ${token}`)
      .send({ activo: false })
      .expect(200);

    await request(app)
      .get('/api/productos/codigo/7791234567890')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('actualiza con PUT y valida el body del PATCH activo', async () => {
    const producto = await crearProducto(token, yerba);

    const actualizado = await request(app)
      .put(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...yerba, precio: 3600 })
      .expect(200);
    assert.equal(actualizado.body.precio, 3600);

    await request(app)
      .patch(`/api/productos/${producto.id}/activo`)
      .set('Authorization', `Bearer ${token}`)
      .send({ activo: 'sí' })
      .expect(400);
  });

  it('la baja es lógica: 204, sigue por id, no aparece en el listado', async () => {
    const producto = await crearProducto(token, yerba);

    await request(app)
      .delete(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const porId = await request(app)
      .get(`/api/productos/${producto.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(porId.body.activo, false);

    const listado = await request(app)
      .get('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(listado.body.total, 0);

    const conInactivos = await request(app)
      .get('/api/productos?incluir_inactivos=1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(conInactivos.body.total, 1);
  });
});