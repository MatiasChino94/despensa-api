const { version } = require('../../package.json');
const { securitySchemes, schemas } = require('./schemas');
const sistemaPaths = require('./paths/sistema');
const authPaths = require('./paths/auth');
const productosPaths = require('./paths/productos');
const ventasPaths = require('./paths/ventas');
const cajaPaths = require('./paths/caja');
const reportesPaths = require('./paths/reportes');

const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'API Despensa',
    version,
    description:
      'Backend local para punto de venta: autenticación JWT, productos, ventas, caja y reportes.',
  },
  servers: [
    {
      url: '/',
      description: 'Servidor actual',
    },
  ],
  tags: [
    { name: 'Sistema', description: 'Estado del servicio' },
    { name: 'Autenticación', description: 'Registro inicial, login JWT y sesión actual' },
    { name: 'Productos', description: 'Catálogo, búsqueda por código de barras y fotos' },
    { name: 'Ventas', description: 'Registro con idempotencia, listado, detalle y anulación' },
    { name: 'Caja', description: 'Apertura, movimientos, cierre e historial de turnos' },
    { name: 'Reportes', description: 'Resumen, ventas por día y ranking de productos' },
  ],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes,
    schemas,
  },
  paths: {
    ...sistemaPaths,
    ...authPaths,
    ...productosPaths,
    ...ventasPaths,
    ...cajaPaths,
    ...reportesPaths,
  },
};

module.exports = openapiSpec;
