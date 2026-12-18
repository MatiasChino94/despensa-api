const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  request,
  app,
  db,
  limpiar,
  crearAdminYToken,
  crearProducto,
  abrirCaja,
} = require('./helpers');

const precio = 3450;
const productoBase = {
  nombre: 'Yerba 1 kg',
  precio,
  codigo_barras: '7791234567890',
  categoria: 'Almacén',
};

describe('ventas', () => {
  let token;
  let producto;

  beforeEach(async () => {
    limpiar();
    token = await crearAdminYToken();
    producto = await crearProducto(token, productoBase);
  });

  function vender(pagos, cantidad = 1, extra = {}) {
    return request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: producto.id, cantidad }],
        pagos,
        ...extra,
      });
  }

  it('sin caja abierta responde 409', async () => {
    await vender([{ metodo: 'transferencia', monto: precio }]).expect(409);
  });

  it('venta simple en efectivo con vuelto', async () => {
    await abrirCaja(token);

    const res = await vender([
      { metodo: 'efectivo', monto: precio, monto_recibido: precio + 1000 },
    ]).expect(201);

    assert.equal(res.body.metodo_pago, 'efectivo');
    assert.equal(res.body.total, precio);
    assert.equal(res.body.vuelto, 1000);
    assert.equal(res.body.items[0].precio_unitario, precio);
    assert.equal(res.body.items[0].nombre_producto, 'Yerba 1 kg');
    assert.equal(res.body.pagos[0].vuelto, 1000);
  });

  it('venta simple por transferencia no lleva vuelto', async () => {
    await abrirCaja(token);

    const res = await vender([{ metodo: 'transferencia', monto: precio }]).expect(201);

    assert.equal(res.body.metodo_pago, 'transferencia');
    assert.equal(res.body.vuelto, null);
    assert.equal(res.body.pagos[0].monto_recibido, null);
  });

  it('venta mixta efectivo + transferencia', async () => {
    await abrirCaja(token);

    const res = await vender(
      [
        { metodo: 'transferencia', monto: 2000 },
        { metodo: 'efectivo', monto: precio * 2 - 2000, monto_recibido: precio * 2 - 1900 },
      ],
      2
    ).expect(201);

    assert.equal(res.body.metodo_pago, 'mixto');
    assert.equal(res.body.total, precio * 2);
    assert.equal(res.body.vuelto, 100);
  });

  it('pagos que no cubren el total responden 422', async () => {
    await abrirCaja(token);

    const res = await vender([{ metodo: 'transferencia', monto: precio - 100 }]).expect(422);
    assert.match(res.body.error, /Faltan \$100\.00/);
  });

  it('pagos que superan el total responden 422', async () => {
    await abrirCaja(token);

    const res = await vender([
      { metodo: 'efectivo', monto: precio + 100, monto_recibido: precio + 100 },
    ]).expect(422);
    assert.match(res.body.error, /superan el total en \$100\.00/);
  });

  it('efectivo recibido menor al monto imputado responde 422', async () => {
    await abrirCaja(token);

    await vender([
      { metodo: 'efectivo', monto: precio, monto_recibido: precio - 1 },
    ]).expect(422);
  });

  it('metodo_recibido en transferencia y combo efectivo+tarjeta responden 400', async () => {
    await abrirCaja(token);

    await vender([
      { metodo: 'transferencia', monto: precio, monto_recibido: precio },
    ]).expect(400);

    await vender([
      { metodo: 'efectivo', monto: 100, monto_recibido: 100 },
      { metodo: 'tarjeta', monto: precio - 100 },
    ]).expect(400);
  });

  it('producto inexistente responde 404', async () => {
    await abrirCaja(token);

    await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: 999999, cantidad: 1 }],
        pagos: [{ metodo: 'transferencia', monto: 1 }],
      })
      .expect(404);
  });

  it('producto dado de baja responde 409', async () => {
    await abrirCaja(token);

    await request(app)
      .patch(`/api/productos/${producto.id}/activo`)
      .set('Authorization', `Bearer ${token}`)
      .send({ activo: false })
      .expect(200);

    await vender([{ metodo: 'transferencia', monto: precio }]).expect(409);
  });

  it('el total del body se ignora: manda el precio de la base', async () => {
    await abrirCaja(token);

    const res = await vender([{ metodo: 'transferencia', monto: precio }], 1, {
      total: 1,
    }).expect(201);

    assert.equal(res.body.total, precio);
  });

  it('ítems repetidos se agrupan en un solo renglón', async () => {
    await abrirCaja(token);

    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [
          { producto_id: producto.id, cantidad: 1 },
          { producto_id: producto.id, cantidad: 2 },
        ],
        pagos: [{ metodo: 'transferencia', monto: precio * 3 }],
      })
      .expect(201);

    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].cantidad, 3);
    assert.equal(res.body.items[0].subtotal, precio * 3);
  });

  it('idempotencia: reintentar con la misma key devuelve la misma venta', async () => {
    await abrirCaja(token);

    const payload = {
      items: [{ producto_id: producto.id, cantidad: 1 }],
      pagos: [{ metodo: 'transferencia', monto: precio }],
      idempotency_key: 'test-idem-1',
    };

    const primera = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);

    const segunda = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(200);

    assert.equal(segunda.body.id, primera.body.id);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ventas').get().n, 1);
  });

  it('anular marca la venta y la excluye del listado por defecto', async () => {
    await abrirCaja(token);
    const venta = (await vender([{ metodo: 'transferencia', monto: precio }]).expect(201)).body;

    const anulada = await request(app)
      .post(`/api/ventas/${venta.id}/anular`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(anulada.body.anulada, true);

    await request(app)
      .post(`/api/ventas/${venta.id}/anular`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409);

    const listado = await request(app)
      .get('/api/ventas?desde=2020-01-01&hasta=2030-01-01')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(listado.body.total, 0);

    const conAnuladas = await request(app)
      .get('/api/ventas?desde=2020-01-01&hasta=2030-01-01&incluir_anuladas=1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(conAnuladas.body.total, 1);
  });

  it('no se puede anular una venta de una caja cerrada', async () => {
    await abrirCaja(token);
    const venta = (await vender([{ metodo: 'transferencia', monto: precio }]).expect(201)).body;

    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', `Bearer ${token}`)
      .send({ monto_cierre_real: 10000 })
      .expect(200);

    await request(app)
      .post(`/api/ventas/${venta.id}/anular`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409);
  });
});