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

  it('vende un producto por kg: 250 g se envían como 0.25 kg', async () => {
    const jamon = await crearProducto(token, {
      nombre: 'Jamón cocido',
      precio: 12500,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: jamon.id, cantidad: 0.25 }],
        pagos: [{ metodo: 'transferencia', monto: 3125 }],
      })
      .expect(201);

    assert.equal(res.body.total, 3125);
    assert.equal(res.body.items[0].unidad_venta, 'kg');
    assert.equal(res.body.items[0].cantidad, 0.25);
    assert.equal(res.body.items[0].precio_unitario, 12500);
    assert.equal(res.body.items[0].subtotal, 3125);
  });

  it('redondea el subtotal por kg recién al final, no por gramo', async () => {
    const productoPorKg = await crearProducto(token, {
      nombre: 'Queso rallado',
      precio: 3499.99,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    // 333 g = 0.333 kg -> 3499.99 * 0.333 = 1165.49667 -> 1165.50
    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: productoPorKg.id, cantidad: 0.333 }],
        pagos: [{ metodo: 'transferencia', monto: 1165.5 }],
      })
      .expect(201);

    assert.equal(res.body.items[0].subtotal, 1165.5);
    assert.equal(res.body.total, 1165.5);
  });

  it('venta por monto: cantidad de 6 decimales con subtotal igual al monto pedido', async () => {
    const productoPorKg = await crearProducto(token, {
      nombre: 'Mercadería por kg',
      precio: 7000,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: productoPorKg.id, cantidad: 0.142857 }],
        pagos: [{ metodo: 'transferencia', monto: 1000 }],
      })
      .expect(201);

    assert.equal(res.body.items[0].cantidad, 0.142857);
    assert.equal(res.body.items[0].subtotal, 1000);
    assert.equal(res.body.total, 1000);
  });

  it('conserva cantidades de hasta 9 decimales en la respuesta y en la base', async () => {
    const productoPorKg = await crearProducto(token, {
      nombre: 'Mercadería por kg',
      precio: 7000,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const venta = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: productoPorKg.id, cantidad: 0.142857143 }],
        pagos: [{ metodo: 'transferencia', monto: 1000 }],
      })
      .expect(201);

    assert.equal(venta.body.items[0].cantidad, 0.142857143);
    assert.equal(venta.body.items[0].subtotal, 1000);
    assert.equal(venta.body.total, 1000);

    const consultada = await request(app)
      .get(`/api/ventas/${venta.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.equal(consultada.body.items[0].cantidad, 0.142857143);
  });

  it('agrupa cantidades repetidas conservando hasta 9 decimales', async () => {
    const productoPorKg = await crearProducto(token, {
      nombre: 'Mercadería por kg',
      precio: 7000,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [
          { producto_id: productoPorKg.id, cantidad: 0.071428571 },
          { producto_id: productoPorKg.id, cantidad: 0.071428572 },
        ],
        pagos: [{ metodo: 'transferencia', monto: 1000 }],
      })
      .expect(201);

    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].cantidad, 0.142857143);
    assert.equal(res.body.items[0].subtotal, 1000);
    assert.equal(res.body.total, 1000);
  });

  it('vende en la misma venta productos por unidad y por kg', async () => {
    const jamon = await crearProducto(token, {
      nombre: 'Jamón cocido',
      precio: 12000,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [
          { producto_id: producto.id, cantidad: 2 },
          { producto_id: jamon.id, cantidad: 0.25 },
        ],
        pagos: [{ metodo: 'transferencia', monto: precio * 2 + 3000 }],
      })
      .expect(201);

    const porUnidad = res.body.items.find((item) => item.producto_id === producto.id);
    const porKg = res.body.items.find((item) => item.producto_id === jamon.id);
    assert.equal(porUnidad.unidad_venta, 'unidad');
    assert.equal(porUnidad.subtotal, precio * 2);
    assert.equal(porKg.unidad_venta, 'kg');
    assert.equal(porKg.subtotal, 3000);
    assert.equal(res.body.total, precio * 2 + 3000);
  });

  it('el detalle conserva la unidad aunque el producto cambie después', async () => {
    const jamon = await crearProducto(token, {
      nombre: 'Jamón cocido',
      precio: 12500,
      unidad_venta: 'kg',
    });
    await abrirCaja(token);

    const venta = await request(app)
      .post('/api/ventas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ producto_id: jamon.id, cantidad: 0.25 }],
        pagos: [{ metodo: 'transferencia', monto: 3125 }],
      })
      .expect(201);

    await request(app)
      .put(`/api/productos/${jamon.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Jamón cocido', precio: 500, unidad_venta: 'unidad' })
      .expect(200);

    const consultada = await request(app)
      .get(`/api/ventas/${venta.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.equal(consultada.body.items[0].unidad_venta, 'kg');
    assert.equal(consultada.body.items[0].precio_unitario, 12500);
    assert.equal(consultada.body.items[0].subtotal, 3125);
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