const errorContent = {
  'application/json': {
    schema: { $ref: '#/components/schemas/ErrorResponse' },
  },
};

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'integer', minimum: 1 },
  description: 'ID de la venta',
};

module.exports = {
  '/api/ventas': {
    post: {
      tags: ['Ventas'],
      summary: 'Registrar una venta',
      description: 'Calcula subtotales, total y vuelto en el backend dentro de una transacción. Requiere caja abierta. El campo total del cliente se ignora.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CrearVentaRequest' },
          },
        },
      },
      responses: {
        201: {
          description: 'Venta creada',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/VentaCompleta' } } },
        },
        200: {
          description: 'Venta existente devuelta por idempotency_key repetida',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/VentaCompleta' } } },
        },
        400: { description: 'items, pagos o idempotency_key inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Algún producto_id no existe', content: errorContent },
        409: { description: 'No hay caja abierta o algún producto está inactivo', content: errorContent },
        422: { description: 'Pagos insuficientes, excedentes o efectivo recibido insuficiente', content: errorContent },
      },
    },
    get: {
      tags: ['Ventas'],
      summary: 'Listar ventas paginadas',
      description: 'Por defecto devuelve ventas no anuladas del día actual. Cada elemento es un resumen sin items ni pagos.',
      parameters: [
        { name: 'desde', in: 'query', schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD (default: hoy local)' },
        { name: 'hasta', in: 'query', schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD (default: desde)' },
        { name: 'metodo_pago', in: 'query', schema: { type: 'string', enum: ['efectivo', 'tarjeta', 'transferencia', 'mixto'] } },
        { name: 'incluir_anuladas', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Si vale "1", incluye ventas anuladas' },
        { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
      ],
      responses: {
        200: {
          description: 'Listado paginado de ventas',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/VentasPaginadas' } } },
        },
        400: { description: 'Fechas, metodo_pago o paginación inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
  '/api/ventas/{id}': {
    get: {
      tags: ['Ventas'],
      summary: 'Obtener venta completa por ID',
      description: 'Incluye items, pagos y también ventas anuladas.',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Venta encontrada',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/VentaCompleta' } } },
        },
        400: { description: 'ID inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Venta no encontrada', content: errorContent },
      },
    },
  },
  '/api/ventas/{id}/anular': {
    post: {
      tags: ['Ventas'],
      summary: 'Anular una venta',
      description: 'No lleva body. Solo se puede anular si no está anulada y su caja sigue abierta.',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Venta anulada',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/VentaCompleta' } } },
        },
        400: { description: 'ID inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Venta no encontrada', content: errorContent },
        409: { description: 'La venta ya está anulada o su caja no está abierta', content: errorContent },
      },
    },
  },
};
