const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  request,
  app,
  limpiar,
  crearAdminYToken,
  crearProducto,
  abrirCaja,
} = require('./helpers');

const RANGO = 'desde=2020-01-01&hasta=2030-01-01';

describe('reportes', () => {
  let token;
  let producto;

  beforeEach(async () => {
    limpiar();
    token = await crearAdminYToken();
    producto = await crearProducto(token, {
      nombre: 'Yerba 1 kg',
      precio: 3450,
      codigo_barras: '7791234567890',
      categoria: 'Almacén',
    });
    await abrirCaja(token, 10000);
  });

  function auth() {
    return `Bearer ${token}`;
  }

  async function vender(pagos, cantidad = 1) {
    const res = await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({ items: [{ producto_id: producto.id, cantidad }], pagos })
      .expect(201);
    return res.body;
  }

  // Siembra: transferencia $3450, efectivo $6900 (x2), mixta $3450 y una anulada $3450.
  async function sembrar() {
    await vender([{ metodo: 'transferencia', monto: 3450 }]);
    await vender([{ metodo: 'efectivo', monto: 6900, monto_recibido: 6900 }], 2);
    await vender([
      { metodo: 'transferencia', monto: 2000 },
      { metodo: 'efectivo', monto: 1450, monto_recibido: 1450 },
    ]);

    const anulada = await vender([{ metodo: 'tarjeta', monto: 3450 }]);
    await request(app)
      .post(`/api/ventas/${anulada.id}/anular`)
      .set('Authorization', auth())
      .expect(200);
  }

  it('resumen: totales coherentes y anuladas aparte', async () => {
    await sembrar();

    const res = await request(app)
      .get(`/api/reportes/resumen?${RANGO}`)
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.cantidad_ventas, 3);
    assert.equal(res.body.total, 13800);
    assert.equal(res.body.ticket_promedio, 4600);
    assert.deepEqual(res.body.por_metodo, {
      efectivo: 8350,
      tarjeta: 0,
      transferencia: 5450,
    });
    assert.equal(
      res.body.por_metodo.efectivo +
        res.body.por_metodo.tarjeta +
        res.body.por_metodo.transferencia,
      res.body.total
    );
    assert.deepEqual(res.body.anuladas, { cantidad: 1, total: 3450 });
  });

  it('por-dia: agrupa por día y cada día suma sus medios', async () => {
    await sembrar();

    const res = await request(app)
      .get(`/api/reportes/por-dia?${RANGO}`)
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.dias.length, 1);
    const dia = res.body.dias[0];
    assert.equal(dia.cantidad_ventas, 3);
    assert.equal(dia.total, 13800);
    assert.equal(
      dia.por_metodo.efectivo + dia.por_metodo.tarjeta + dia.por_metodo.transferencia,
      dia.total
    );
  });

  it('top-productos: cantidad y monto de ventas no anuladas', async () => {
    await sembrar();

    const res = await request(app)
      .get(`/api/reportes/top-productos?${RANGO}`)
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.productos.length, 1);
    assert.equal(res.body.productos[0].producto_id, producto.id);
    assert.equal(res.body.productos[0].nombre_producto, 'Yerba 1 kg');
    assert.equal(res.body.productos[0].unidad_venta, 'unidad');
    assert.equal(res.body.productos[0].cantidad, 4);
    assert.equal(res.body.productos[0].total, 13800);
  });

  it('top-productos separa las ventas por unidad y por kg del mismo producto', async () => {
    await vender([{ metodo: 'transferencia', monto: 6900 }], 2);

    await request(app)
      .put(`/api/productos/${producto.id}`)
      .set('Authorization', auth())
      .send({ nombre: 'Yerba 1 kg', precio: 10000, unidad_venta: 'kg' })
      .expect(200);

    await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({
        items: [{ producto_id: producto.id, cantidad: 0.25 }],
        pagos: [{ metodo: 'transferencia', monto: 2500 }],
      })
      .expect(201);

    const res = await request(app)
      .get(`/api/reportes/top-productos?${RANGO}`)
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.productos.length, 2);

    const porUnidad = res.body.productos.find((fila) => fila.unidad_venta === 'unidad');
    const porKg = res.body.productos.find((fila) => fila.unidad_venta === 'kg');

    assert.equal(porUnidad.producto_id, producto.id);
    assert.equal(porUnidad.cantidad, 2);
    assert.equal(porUnidad.total, 6900);

    assert.equal(porKg.producto_id, producto.id);
    assert.equal(porKg.cantidad, 0.25);
    assert.equal(porKg.total, 2500);
  });

  it('top-productos conserva cantidades de hasta 9 decimales', async () => {
    const productoPorKg = await crearProducto(token, {
      nombre: 'Mercadería por kg',
      precio: 7000,
      unidad_venta: 'kg',
    });

    await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({
        items: [{ producto_id: productoPorKg.id, cantidad: 0.142857143 }],
        pagos: [{ metodo: 'transferencia', monto: 1000 }],
      })
      .expect(201);

    const res = await request(app)
      .get(`/api/reportes/top-productos?${RANGO}`)
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.productos.length, 1);
    assert.equal(res.body.productos[0].producto_id, productoPorKg.id);
    assert.equal(res.body.productos[0].cantidad, 0.142857143);
    assert.equal(res.body.productos[0].total, 1000);
  });

  it('top-productos respeta limite y lo acota a 50', async () => {
    await sembrar();

    const uno = await request(app)
      .get(`/api/reportes/top-productos?${RANGO}&limite=1`)
      .set('Authorization', auth())
      .expect(200);
    assert.equal(uno.body.productos.length, 1);

    await request(app)
      .get(`/api/reportes/top-productos?${RANGO}&limite=0`)
      .set('Authorization', auth())
      .expect(400);
  });

  it('valida fechas del rango', async () => {
    await request(app)
      .get('/api/reportes/resumen?desde=2026-13-01')
      .set('Authorization', auth())
      .expect(400);

    await request(app)
      .get('/api/reportes/resumen?desde=2026-12-31&hasta=2026-01-01')
      .set('Authorization', auth())
      .expect(400);
  });

  it('sin parámetros usa el día de hoy como rango', async () => {
    const res = await request(app)
      .get('/api/reportes/resumen')
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.desde, res.body.hasta);
    assert.equal(res.body.desde.length, 10);
  });
});