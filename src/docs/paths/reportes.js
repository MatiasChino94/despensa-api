const errorContent = {
  'application/json': {
    schema: { $ref: '#/components/schemas/ErrorResponse' },
  },
};

const rangoFechasParams = [
  { name: 'desde', in: 'query', schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD (default: hoy local)' },
  { name: 'hasta', in: 'query', schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD (default: desde)' },
];

module.exports = {
  '/api/reportes/resumen': {
    get: {
      tags: ['Reportes'],
      summary: 'Resumen general de ventas en un rango de fechas',
      description: 'Totales, ticket promedio y desglose por método de ventas no anuladas, más el bloque de anuladas por separado.',
      parameters: rangoFechasParams,
      responses: {
        200: {
          description: 'Resumen del período',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ReporteResumen' } } },
        },
        400: { description: 'Fechas inválidas o desde > hasta', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
  '/api/reportes/por-dia': {
    get: {
      tags: ['Reportes'],
      summary: 'Totales de ventas agrupados por día',
      description: 'Solo incluye días con ventas no anuladas, ordenados ascendentemente.',
      parameters: rangoFechasParams,
      responses: {
        200: {
          description: 'Ventas por día',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ReportePorDia' } } },
        },
        400: { description: 'Fechas inválidas o desde > hasta', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
  '/api/reportes/top-productos': {
    get: {
      tags: ['Reportes'],
      summary: 'Ranking de productos más vendidos por monto',
      description: 'Agrupa por producto_id y unidad_venta en ventas no anuladas.',
      parameters: [
        ...rangoFechasParams,
        { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } },
      ],
      responses: {
        200: {
          description: 'Top de productos',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ReporteTopProductos' } } },
        },
        400: { description: 'Fechas o límite inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
  },
};
