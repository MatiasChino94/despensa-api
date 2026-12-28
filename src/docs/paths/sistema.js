module.exports = {
  '/': {
    get: {
      tags: ['Sistema'],
      summary: 'Verificar que la API está levantada',
      description: 'Endpoint público de bienvenida (cuando no se sirve un frontend estático desde FRONTEND_DIR).',
      security: [],
      responses: {
        200: {
          description: 'API funcionando',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  mensaje: { type: 'string', example: 'API Despensa funcionando' },
                },
              },
            },
          },
        },
      },
    },
  },
  '/api/health': {
    get: {
      tags: ['Sistema'],
      summary: 'Estado del servicio y conexión a SQLite',
      description: 'Ejecuta un SELECT 1 contra SQLite y devuelve el uptime del proceso.',
      security: [],
      responses: {
        200: {
          description: 'Servicio y base de datos operativos',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/HealthResponse' },
            },
          },
        },
        500: {
          description: 'Error en la conexión a la base de datos',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  estado: { type: 'string', example: 'error' },
                  db: { type: 'string', example: 'error' },
                },
              },
            },
          },
        },
      },
    },
  },
};
