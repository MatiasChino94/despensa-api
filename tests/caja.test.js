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

const yerba = {
  nombre: 'Yerba 1 kg',
  precio: 3450,
  codigo_barras: '7791234567890',
  categoria: 'Almacén',
};

describe('caja', () => {
  let token;

  beforeEach(async () => {
    limpiar();
    token = await crearAdminYToken();
  });

  function auth() {
    return `Bearer ${token}`;
  }

  it('sin caja abierta, /actual devuelve nulls', async () => {
    const res = await request(app)
      .get('/api/caja/actual')
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.caja, null);
    assert.equal(res.body.resumen, null);
  });

  it('abrir crea la caja con resumen en cero', async () => {
    const res = await request(app)
      .post('/api/caja/abrir')
      .set('Authorization', auth())
      .send({ monto_inicial: 10000 })
      .expect(201);

    assert.equal(res.body.caja.estado, 'abierta');
    assert.equal(res.body.caja.monto_inicial, 10000);
    assert.equal(res.body.resumen.cantidad_ventas, 0);
    assert.equal(res.body.resumen.efectivo_esperado, 10000);
  });

  it('no permite abrir dos veces (409) ni monto inválido (400)', async () => {
    await abrirCaja(token, 10000);

    await request(app)
      .post('/api/caja/abrir')
      .set('Authorization', auth())
      .send({ monto_inicial: 5000 })
      .expect(409);

    limpiar();
    token = await crearAdminYToken();

    await request(app)
      .post('/api/caja/abrir')
      .set('Authorization', auth())
      .send({ monto_inicial: -5 })
      .expect(400);
  });

  it('movimiento sin caja abierta responde 409', async () => {
    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: 'Pago proveedor', monto: 100 })
      .expect(409);
  });

  it('valida tipo, concepto y monto del movimiento', async () => {
    await abrirCaja(token);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'gasto', concepto: 'X', monto: 100 })
      .expect(400);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: '', monto: 100 })
      .expect(400);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: 'X', monto: 0 })
      .expect(400);
  });

  it('el resumen combina ventas mixtas, simples y movimientos', async () => {
    const yerbaCreada = await crearProducto(token, yerba);
    await abrirCaja(token, 10000);

    await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({
        items: [{ producto_id: yerbaCreada.id, cantidad: 2 }],
        pagos: [
          { metodo: 'transferencia', monto: 2000 },
          { metodo: 'efectivo', monto: 4900, monto_recibido: 5000 },
        ],
      })
      .expect(201);

    await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({
        items: [{ producto_id: yerbaCreada.id, cantidad: 1 }],
        pagos: [{ metodo: 'efectivo', monto: 3450, monto_recibido: 3450 }],
      })
      .expect(201);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: 'Pago proveedor de prueba', monto: 100 })
      .expect(201);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'ingreso', concepto: 'Ingreso de prueba', monto: 500 })
      .expect(201);

    const res = await request(app)
      .get('/api/caja/actual')
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.resumen.cantidad_ventas, 2);
    assert.equal(res.body.resumen.total, 10350);
    assert.deepEqual(res.body.resumen.por_metodo, {
      efectivo: 8350,
      tarjeta: 0,
      transferencia: 2000,
    });
    assert.equal(res.body.resumen.vuelto_entregado, 100);
    assert.deepEqual(res.body.resumen.movimientos, {
      cantidad: 2,
      ingresos: 500,
      egresos: 100,
    });
    assert.equal(res.body.resumen.efectivo_esperado, 18750);
  });

  it('cerrar calcula la diferencia contra el efectivo esperado', async () => {
    await abrirCaja(token, 10000);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: 'Pago proveedor', monto: 100 })
      .expect(201);

    const res = await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 9400, observaciones: 'Faltaron $500' })
      .expect(200);

    assert.equal(res.body.caja.estado, 'cerrada');
    assert.ok(res.body.caja.fecha_cierre);
    assert.equal(res.body.resumen.efectivo_esperado, 9900);
    assert.equal(res.body.diferencia, -500);
  });

  it('cerrar sin monto responde 400 y sin caja responde 409', async () => {
    await abrirCaja(token, 10000);

    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({})
      .expect(400);

    limpiar();
    token = await crearAdminYToken();

    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 10000 })
      .expect(409);
  });

  it('tras el cierre no se vende, no hay movimientos y no se vuelve a cerrar', async () => {
    const yerbaCreada = await crearProducto(token, yerba);
    await abrirCaja(token, 10000);

    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 10000 })
      .expect(200);

    await request(app)
      .post('/api/ventas')
      .set('Authorization', auth())
      .send({
        items: [{ producto_id: yerbaCreada.id, cantidad: 1 }],
        pagos: [{ metodo: 'efectivo', monto: 3450, monto_recibido: 3450 }],
      })
      .expect(409);

    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'ingreso', concepto: 'X', monto: 100 })
      .expect(409);

    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 10000 })
      .expect(409);
  });

  it('el historial lista las cajas cerradas con su diferencia', async () => {
    await abrirCaja(token, 10000);
    await request(app)
      .post('/api/caja/movimientos')
      .set('Authorization', auth())
      .send({ tipo: 'egreso', concepto: 'Pago proveedor', monto: 100 })
      .expect(201);
    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 9400 })
      .expect(200);

    const segunda = await abrirCaja(token, 10000);
    await request(app)
      .post('/api/caja/cerrar')
      .set('Authorization', auth())
      .send({ monto_cierre_real: 9500 })
      .expect(200);

    const res = await request(app)
      .get('/api/caja/historial')
      .set('Authorization', auth())
      .expect(200);

    assert.equal(res.body.total, 2);
    assert.equal(res.body.cajas.length, 2);

    const [primeraDelHistorial, segundaDelHistorial] = res.body.cajas;
    assert.equal(primeraDelHistorial.id, segunda.id);
    assert.equal(primeraDelHistorial.diferencia, -500);
    assert.equal(primeraDelHistorial.usuario_apertura, 'admin');
    assert.equal(primeraDelHistorial.usuario_cierre, 'admin');

    assert.equal(segundaDelHistorial.egresos, 100);
    assert.equal(segundaDelHistorial.efectivo_esperado, 9900);
    assert.equal(segundaDelHistorial.diferencia, -500);
  });
});