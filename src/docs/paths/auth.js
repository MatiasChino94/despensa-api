module.exports = {
  '/api/auth/registro': {
    post: {
      tags: ['Autenticación'],
      summary: 'Registrar el primer usuario administrador',
      description: 'Solo funciona si la tabla usuarios está vacía. No devuelve token.',
      security: [],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CredencialesRequest' },
          },
        },
      },
      responses: {
        201: {
          description: 'Usuario creado',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UsuarioPublico' },
            },
          },
        },
        400: {
          description: 'Campos faltantes o largos inválidos',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        403: {
          description: 'Ya existe un usuario; el registro está deshabilitado',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
      },
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Autenticación'],
      summary: 'Iniciar sesión y obtener JWT',
      description: 'Valida credenciales y devuelve un token JWT junto con los datos públicos del usuario.',
      security: [],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CredencialesRequest' },
          },
        },
      },
      responses: {
        200: {
          description: 'Sesión iniciada correctamente',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginResponse' },
            },
          },
        },
        400: {
          description: 'Campos faltantes o largos inválidos',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        401: {
          description: 'Usuario o contraseña incorrectos',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
      },
    },
  },
  '/api/auth/me': {
    get: {
      tags: ['Autenticación'],
      summary: 'Obtener el usuario autenticado',
      description: 'Devuelve los datos del usuario asociado al token Bearer.',
      responses: {
        200: {
          description: 'Datos del usuario',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UsuarioMe' },
            },
          },
        },
        401: {
          description: 'Sin token, token inválido o vencido',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        404: {
          description: 'El usuario del token ya no existe',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
      },
    },
  },
};
