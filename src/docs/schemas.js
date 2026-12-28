const securitySchemes = {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Token JWT obtenido en POST /api/auth/login. Usar: Bearer <token>.',
  },
};

const schemas = {
  ErrorResponse: {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'string',
        example: 'Descripción del problema',
      },
    },
  },

  HealthResponse: {
    type: 'object',
    properties: {
      estado: { type: 'string', example: 'ok' },
      db: { type: 'string', example: 'ok' },
      uptime: { type: 'integer', example: 1234 },
      fecha: { type: 'string', format: 'date-time', example: '2026-12-17T12:00:00.000Z' },
    },
  },

  CredencialesRequest: {
    type: 'object',
    required: ['usuario', 'password'],
    properties: {
      usuario: {
        type: 'string',
        minLength: 3,
        maxLength: 50,
        description: 'Se recorta y pasa a minúsculas.',
        example: 'admin',
      },
      password: {
        type: 'string',
        format: 'password',
        minLength: 6,
        maxLength: 72,
        example: 'Admin1234',
      },
    },
  },

  UsuarioPublico: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      usuario: { type: 'string', example: 'admin' },
    },
  },

  UsuarioMe: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      usuario: { type: 'string', example: 'admin' },
      created_at: { type: 'string', example: '2026-12-17 09:00:00' },
    },
  },

  LoginResponse: {
    type: 'object',
    properties: {
      token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
      usuario: { $ref: '#/components/schemas/UsuarioPublico' },
    },
  },

  Producto: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      nombre: { type: 'string', example: 'Yerba 1 kg' },
      precio: { type: 'number', example: 3450 },
      unidad_venta: { type: 'string', enum: ['unidad', 'kg'], example: 'unidad' },
      codigo_barras: { type: 'string', nullable: true, example: '7791234567890' },
      categoria: { type: 'string', nullable: true, example: 'Almacén' },
      imagen_url: { type: 'string', nullable: true, example: null },
      activo: { type: 'boolean', example: true },
      created_at: { type: 'string', example: '2026-12-17 09:00:00' },
      updated_at: { type: 'string', example: '2026-12-17 09:00:00' },
    },
  },

  ProductoInput: {
    type: 'object',
    required: ['nombre', 'precio'],
    properties: {
      nombre: { type: 'string', minLength: 1, maxLength: 120, example: 'Yerba 1 kg' },
      precio: { type: 'number', minimum: 0, example: 3450 },
      unidad_venta: {
        type: 'string',
        enum: ['unidad', 'kg'],
        description: 'Default "unidad" en alta. En PUT, si se omite o es null/"", conserva la unidad actual.',
        example: 'unidad',
      },
      codigo_barras: {
        type: 'string',
        nullable: true,
        maxLength: 60,
        description: 'Único entre todos los productos (activos e inactivos).',
        example: '7791234567890',
      },
      categoria: {
        type: 'string',
        nullable: true,
        maxLength: 60,
        example: 'Almacén',
      },
    },
  },

  ProductoActivoInput: {
    type: 'object',
    required: ['activo'],
    properties: {
      activo: { type: 'boolean', example: false },
    },
  },

  ProductoActivoResponse: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      activo: { type: 'boolean', example: false },
    },
  },

  ProductoFotoResponse: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      imagen_url: { type: 'string', example: '/uploads/productos/producto-1-1797980089952.jpg' },
    },
  },

  ProductosPaginados: {
    type: 'object',
    properties: {
      productos: {
        type: 'array',
        items: { $ref: '#/components/schemas/Producto' },
      },
      total: { type: 'integer', example: 1 },
      pagina: { type: 'integer', example: 1 },
      limite: { type: 'integer', example: 50 },
    },
  },

  VentaItemInput: {
    type: 'object',
    required: ['producto_id', 'cantidad'],
    properties: {
      producto_id: { type: 'integer', minimum: 1, example: 1 },
      cantidad: {
        type: 'number',
        exclusiveMinimum: 0,
        description: 'Redondeada a 9 decimales. Para unidad_venta "kg", expresar en kilogramos.',
        example: 2,
      },
    },
  },

  VentaPagoInput: {
    type: 'object',
    required: ['metodo', 'monto'],
    properties: {
      metodo: {
        type: 'string',
        enum: ['efectivo', 'tarjeta', 'transferencia'],
        example: 'efectivo',
      },
      monto: { type: 'number', exclusiveMinimum: 0, example: 7900 },
      monto_recibido: {
        type: 'number',
        nullable: true,
        description: 'Obligatorio en efectivo (>= monto). Omitir o enviar null en tarjeta o transferencia.',
        example: 8000,
      },
    },
  },

  CrearVentaRequest: {
    type: 'object',
    required: ['items', 'pagos'],
    properties: {
      items: {
        type: 'array',
        minItems: 1,
        items: { $ref: '#/components/schemas/VentaItemInput' },
      },
      pagos: {
        type: 'array',
        minItems: 1,
        maxItems: 2,
        description: '1 pago (efectivo, tarjeta o transferencia) o 2 pagos (solo efectivo + transferencia).',
        items: { $ref: '#/components/schemas/VentaPagoInput' },
      },
      idempotency_key: {
        type: 'string',
        nullable: true,
        maxLength: 100,
        description: 'Evita duplicar ventas en reintentos. Si ya existe, responde 200 con la venta original.',
        example: 'venta-2026-12-17-0001',
      },
    },
  },

  VentaDetalleItem: {
    type: 'object',
    properties: {
      producto_id: { type: 'integer', example: 1 },
      nombre_producto: { type: 'string', example: 'Yerba 1 kg' },
      cantidad: { type: 'number', example: 2 },
      unidad_venta: { type: 'string', enum: ['unidad', 'kg'], example: 'unidad' },
      precio_unitario: { type: 'number', example: 3450 },
      subtotal: { type: 'number', example: 6900 },
    },
  },

  VentaPagoDetalle: {
    type: 'object',
    properties: {
      metodo: { type: 'string', enum: ['efectivo', 'tarjeta', 'transferencia'], example: 'efectivo' },
      monto: { type: 'number', example: 7900 },
      monto_recibido: { type: 'number', nullable: true, example: 8000 },
      vuelto: { type: 'number', nullable: true, example: 100 },
    },
  },

  VentaResumen: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 15 },
      fecha: { type: 'string', example: '2026-12-17 10:30:00' },
      metodo_pago: { type: 'string', enum: ['efectivo', 'tarjeta', 'transferencia', 'mixto'], example: 'mixto' },
      total: { type: 'number', example: 9900 },
      anulada: { type: 'boolean', example: false },
      caja_apertura_id: { type: 'integer', example: 4 },
      usuario_id: { type: 'integer', example: 1 },
      usuario: { type: 'string', example: 'admin' },
    },
  },

  VentaCompleta: {
    allOf: [
      { $ref: '#/components/schemas/VentaResumen' },
      {
        type: 'object',
        properties: {
          vuelto: { type: 'number', nullable: true, example: 100 },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/VentaDetalleItem' },
          },
          pagos: {
            type: 'array',
            items: { $ref: '#/components/schemas/VentaPagoDetalle' },
          },
        },
      },
    ],
  },

  VentasPaginadas: {
    type: 'object',
    properties: {
      ventas: {
        type: 'array',
        items: { $ref: '#/components/schemas/VentaResumen' },
      },
      total: { type: 'integer', example: 1 },
      pagina: { type: 'integer', example: 1 },
      limite: { type: 'integer', example: 50 },
      desde: { type: 'string', format: 'date', example: '2026-12-01' },
      hasta: { type: 'string', format: 'date', example: '2026-12-17' },
    },
  },

  PorMetodo: {
    type: 'object',
    properties: {
      efectivo: { type: 'number', example: 50000 },
      tarjeta: { type: 'number', example: 4500 },
      transferencia: { type: 'number', example: 30000 },
    },
  },

  Caja: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 4 },
      fecha_apertura: { type: 'string', example: '2026-12-17 08:00:00' },
      fecha_cierre: { type: 'string', nullable: true, example: null },
      estado: { type: 'string', enum: ['abierta', 'cerrada'], example: 'abierta' },
      monto_inicial: { type: 'number', example: 10000 },
      monto_cierre_real: { type: 'number', nullable: true, example: null },
      usuario_apertura_id: { type: 'integer', example: 1 },
      usuario_cierre_id: { type: 'integer', nullable: true, example: null },
      observaciones: { type: 'string', nullable: true, example: null },
    },
  },

  ResumenCaja: {
    type: 'object',
    properties: {
      cantidad_ventas: { type: 'integer', example: 12 },
      total: { type: 'number', example: 84500 },
      por_metodo: { $ref: '#/components/schemas/PorMetodo' },
      vuelto_entregado: { type: 'number', example: 1200 },
      movimientos: {
        type: 'object',
        properties: {
          cantidad: { type: 'integer', example: 2 },
          ingresos: { type: 'number', example: 5000 },
          egresos: { type: 'number', example: 1500 },
        },
      },
      efectivo_esperado: { type: 'number', example: 63500 },
    },
  },

  CajaActualResponse: {
    type: 'object',
    properties: {
      caja: {
        nullable: true,
        allOf: [{ $ref: '#/components/schemas/Caja' }],
      },
      resumen: {
        nullable: true,
        allOf: [{ $ref: '#/components/schemas/ResumenCaja' }],
      },
    },
  },

  AbrirCajaRequest: {
    type: 'object',
    properties: {
      monto_inicial: {
        type: 'number',
        nullable: true,
        minimum: 0,
        default: 0,
        example: 10000,
      },
    },
  },

  AbrirCajaResponse: {
    type: 'object',
    properties: {
      caja: { $ref: '#/components/schemas/Caja' },
      resumen: { $ref: '#/components/schemas/ResumenCaja' },
    },
  },

  MovimientoCaja: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 7 },
      fecha: { type: 'string', example: '2026-12-17 12:10:00' },
      tipo: { type: 'string', enum: ['ingreso', 'egreso'], example: 'egreso' },
      concepto: { type: 'string', example: 'Pago proveedor' },
      monto: { type: 'number', example: 1500 },
      usuario: { type: 'string', example: 'admin' },
    },
  },

  MovimientoCajaInput: {
    type: 'object',
    required: ['tipo', 'concepto', 'monto'],
    properties: {
      tipo: { type: 'string', enum: ['ingreso', 'egreso'], example: 'egreso' },
      concepto: { type: 'string', minLength: 1, maxLength: 200, example: 'Pago proveedor' },
      monto: { type: 'number', exclusiveMinimum: 0, example: 1500 },
    },
  },

  CerrarCajaRequest: {
    type: 'object',
    required: ['monto_cierre_real'],
    properties: {
      monto_cierre_real: { type: 'number', minimum: 0, example: 63000 },
      observaciones: { type: 'string', nullable: true, maxLength: 500, example: 'Faltaron $500' },
    },
  },

  CerrarCajaResponse: {
    type: 'object',
    properties: {
      caja: { $ref: '#/components/schemas/Caja' },
      resumen: { $ref: '#/components/schemas/ResumenCaja' },
      diferencia: { type: 'number', example: -500 },
    },
  },

  CajaHistorialItem: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 4 },
      fecha_apertura: { type: 'string', example: '2026-12-17 08:00:00' },
      fecha_cierre: { type: 'string', example: '2026-12-17 21:05:00' },
      monto_inicial: { type: 'number', example: 10000 },
      monto_cierre_real: { type: 'number', example: 63000 },
      observaciones: { type: 'string', nullable: true, example: 'Faltaron $500' },
      usuario_apertura: { type: 'string', example: 'admin' },
      usuario_cierre: { type: 'string', example: 'admin' },
      cantidad_ventas: { type: 'integer', example: 12 },
      total_vendido: { type: 'number', example: 84500 },
      efectivo: { type: 'number', example: 50000 },
      ingresos: { type: 'number', example: 5000 },
      egresos: { type: 'number', example: 1500 },
      efectivo_esperado: { type: 'number', example: 63500 },
      diferencia: { type: 'number', example: -500 },
    },
  },

  CajaHistorialPaginado: {
    type: 'object',
    properties: {
      cajas: {
        type: 'array',
        items: { $ref: '#/components/schemas/CajaHistorialItem' },
      },
      total: { type: 'integer', example: 1 },
      pagina: { type: 'integer', example: 1 },
      limite: { type: 'integer', example: 20 },
    },
  },

  ReporteResumen: {
    type: 'object',
    properties: {
      desde: { type: 'string', format: 'date', example: '2026-12-01' },
      hasta: { type: 'string', format: 'date', example: '2026-12-17' },
      cantidad_ventas: { type: 'integer', example: 12 },
      total: { type: 'number', example: 84500 },
      ticket_promedio: { type: 'number', example: 7041.67 },
      por_metodo: { $ref: '#/components/schemas/PorMetodo' },
      anuladas: {
        type: 'object',
        properties: {
          cantidad: { type: 'integer', example: 1 },
          total: { type: 'number', example: 2300 },
        },
      },
    },
  },

  ReportePorDia: {
    type: 'object',
    properties: {
      desde: { type: 'string', format: 'date', example: '2026-12-16' },
      hasta: { type: 'string', format: 'date', example: '2026-12-17' },
      dias: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            dia: { type: 'string', format: 'date', example: '2026-12-16' },
            cantidad_ventas: { type: 'integer', example: 5 },
            total: { type: 'number', example: 32000 },
            por_metodo: { $ref: '#/components/schemas/PorMetodo' },
          },
        },
      },
    },
  },

  ReporteTopProductos: {
    type: 'object',
    properties: {
      desde: { type: 'string', format: 'date', example: '2026-12-01' },
      hasta: { type: 'string', format: 'date', example: '2026-12-17' },
      productos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            producto_id: { type: 'integer', example: 1 },
            nombre_producto: { type: 'string', example: 'Yerba 1 kg' },
            unidad_venta: { type: 'string', enum: ['unidad', 'kg'], example: 'unidad' },
            cantidad: { type: 'number', example: 24 },
            total: { type: 'number', example: 82800 },
          },
        },
      },
    },
  },
};

module.exports = { securitySchemes, schemas };
