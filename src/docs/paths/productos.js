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
  description: 'ID del producto',
};

module.exports = {
  '/api/productos': {
    get: {
      tags: ['Productos'],
      summary: 'Listar productos paginados',
      description: 'Por defecto devuelve solo productos activos, ordenados alfabéticamente por nombre.',
      parameters: [
        { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Búsqueda parcial en nombre, categoría y código de barras' },
        { name: 'categoria', in: 'query', schema: { type: 'string' }, description: 'Coincidencia exacta con la categoría' },
        { name: 'incluir_inactivos', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Si vale "1", incluye productos dados de baja' },
        { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
      ],
      responses: {
        200: {
          description: 'Listado paginado de productos',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductosPaginados' } } },
        },
        400: { description: 'Parámetros de paginación inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
      },
    },
    post: {
      tags: ['Productos'],
      summary: 'Crear producto',
      description: 'Crea un producto activo. Los campos desconocidos se ignoran.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ProductoInput' },
          },
        },
      },
      responses: {
        201: {
          description: 'Producto creado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } },
        },
        400: { description: 'Datos inválidos', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        409: { description: 'Código de barras repetido', content: errorContent },
      },
    },
  },
  '/api/productos/codigo/{codigo}': {
    get: {
      tags: ['Productos'],
      summary: 'Buscar producto activo por código de barras',
      description: 'Pensado para el escáner. Solo encuentra productos activos.',
      parameters: [
        { name: 'codigo', in: 'path', required: true, schema: { type: 'string' }, description: 'Código de barras' },
      ],
      responses: {
        200: {
          description: 'Producto encontrado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } },
        },
        400: { description: 'Código vacío', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'No existe un producto activo con ese código', content: errorContent },
      },
    },
  },
  '/api/productos/{id}': {
    get: {
      tags: ['Productos'],
      summary: 'Obtener producto por ID',
      description: 'Devuelve el producto esté activo o inactivo.',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Producto encontrado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } },
        },
        400: { description: 'ID inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
      },
    },
    put: {
      tags: ['Productos'],
      summary: 'Actualizar producto',
      description: 'Reemplaza los datos editables. Si codigo_barras o categoria se omiten, se guardan como null. No modifica activo ni imagen_url.',
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ProductoInput' },
          },
        },
      },
      responses: {
        200: {
          description: 'Producto actualizado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } },
        },
        400: { description: 'ID o body inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
        409: { description: 'Código de barras repetido por otro producto', content: errorContent },
      },
    },
    delete: {
      tags: ['Productos'],
      summary: 'Dar de baja lógica un producto',
      description: 'Setea activo = false. No elimina la fila, la foto ni altera ventas históricas.',
      parameters: [idParam],
      responses: {
        204: { description: 'Baja lógica realizada (sin body)' },
        400: { description: 'ID inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
      },
    },
  },
  '/api/productos/{id}/activo': {
    patch: {
      tags: ['Productos'],
      summary: 'Activar o desactivar un producto',
      description: 'Única forma de reactivar un producto dado de baja.',
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ProductoActivoInput' },
          },
        },
      },
      responses: {
        200: {
          description: 'Estado actualizado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductoActivoResponse' } } },
        },
        400: { description: 'ID inválido o activo no booleano', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
      },
    },
  },
  '/api/productos/{id}/foto': {
    post: {
      tags: ['Productos'],
      summary: 'Subir o reemplazar la foto de un producto',
      description: 'Acepta JPEG, PNG o WEBP hasta 2 MB en el campo multipart "foto". Si ya tenía foto, elimina la anterior.',
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: ['foto'],
              properties: {
                foto: {
                  type: 'string',
                  format: 'binary',
                  description: 'Imagen JPEG, PNG o WEBP (máximo 2 MB)',
                },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: 'Foto guardada',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductoFotoResponse' } } },
        },
        400: { description: 'ID inválido, archivo ausente, formato no permitido o mayor a 2 MB', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
      },
    },
    delete: {
      tags: ['Productos'],
      summary: 'Eliminar la foto de un producto',
      description: 'Borra el archivo si existe y setea imagen_url = null.',
      parameters: [idParam],
      responses: {
        204: { description: 'Foto eliminada (sin body)' },
        400: { description: 'ID inválido', content: errorContent },
        401: { description: 'No autorizado', content: errorContent },
        404: { description: 'Producto inexistente', content: errorContent },
      },
    },
  },
};
