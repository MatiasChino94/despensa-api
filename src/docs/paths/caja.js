const errorContent = {
  'application/json': {
    schema: { $ref: '#/components/schemas/ErrorResponse' },
  },
};

module.exports = {
  '/api/caja/actual': {
    get: {
      tags: ['Caja'],
      summary: 'Obtener la caja abierta y su resumen',
      description: 'Si no hay caja abierta, devuelve { caja: null, resumen: null }.',
      responses: {
        200: {
          description: 'Estado actual de la caja',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CajaActualResponse' } } },
        },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
  '/api/caja/abrir': {
    post: {
      tags: ['Caja'],
      summary: 'Abrir una caja nueva',
      description: 'Solo puede existir una caja abierta a la vez.',
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AbrirCajaRequest' },
          },
        },
      },
      responses: {
        201: {
          description: 'Caja abierta',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/AbrirCajaResponse' } } },
        },
        400: { description: 'monto_inicial inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        409: { description: 'Ya hay una caja abierta', content: errorContent },
      },
    },
  },
  '/api/caja/movimientos': {
    get: {
      tags: ['Caja'],
      summary: 'Listar movimientos de caja',
      description: 'Sin caja_id devuelve los movimientos de la caja abierta (o lista vacía si no hay).',
      parameters: [
        { name: 'caja_id', in: 'query', schema: { type: 'integer', minimum: 1 }, description: 'ID de una caja abierta o cerrada' },
      ],
      responses: {
        200: {
          description: 'Listado de movimientos',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  movimientos: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/MovimientoCaja' },
                  },
                },
              },
            },
          },
        },
        400: { description: 'caja_id inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
    post: {
      tags: ['Caja'],
      summary: 'Registrar un ingreso o egreso de efectivo',
      description: 'Se registra en la caja abierta usando el usuario del token.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/MovimientoCajaInput' },
          },
        },
      },
      responses: {
        201: {
          description: 'Movimiento registrado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/MovimientoCaja' } } },
        },
        400: { description: 'tipo, concepto o monto inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        409: { description: 'No hay caja abierta', content: errorContent },
      },
    },
  },
  '/api/caja/cerrar': {
    post: {
      tags: ['Caja'],
      summary: 'Cerrar la caja abierta',
      description: 'Calcula el resumen final y la diferencia: monto_cierre_real - efectivo_esperado.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CerrarCajaRequest' },
          },
        },
      },
      responses: {
        200: {
          description: 'Caja cerrada',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CerrarCajaResponse' } } },
        },
        400: { description: 'monto_cierre_real u observaciones inválidas', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        409: { description: 'No hay caja abierta', content: errorContent },
      },
    },
  },
  '/api/caja/historial': {
    get: {
      tags: ['Caja'],
      summary: 'Listar historial paginado de cajas cerradas',
      description: 'Ordenado por fecha_cierre descendente e ID descendente.',
      parameters: [
        { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
      ],
      responses: {
        200: {
          description: 'Historial de cajas cerradas',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CajaHistorialPaginado' } } },
        },
        400: { description: 'Parámetros de paginación inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
};
