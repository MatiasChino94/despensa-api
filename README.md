# API Despensa (`post-backend`)

Backend local para punto de venta: autenticación con JWT, catálogo de productos (por unidad y por kilogramo, con fotos), registro de ventas (pagos simples y mixtos con idempotencia), control de caja y reportes.

## Tecnologías

- **Node.js** (CommonJS, test runner nativo `node --test`)
- **Express 5**
- **SQLite** con `better-sqlite3` (modo WAL y foreign keys activas)
- **Autenticación:** `jsonwebtoken` (JWT) + `bcryptjs`
- **Subida de imágenes:** `multer` (JPEG, PNG y WEBP hasta 2 MB)
- **Documentación interactiva:** `swagger-ui-express` (OpenAPI 3.0.3)
- **Utilidades y testing:** `cors`, `dotenv`, `morgan`, `supertest`, `nodemon`

## Requisitos previos

- **Node.js** (compatible con `node --test` integrado) y **npm**.

## Instalación y puesta en marcha

1. Instalar dependencias:

```bash
npm install
```

2. Crear el archivo `.env` a partir de `.env.example` y definir un `JWT_SECRET` seguro (mínimo **32 caracteres**; si falta o es más corto, el servidor no arranca):

```bash
cp .env.example .env
```

3. Levantar el servidor:

```bash
# Modo desarrollo (recarga automática con nodemon)
npm run dev

# Modo normal
npm start
```

El servidor escucha **solo en local** en `http://127.0.0.1:3000` (puerto configurable vía `PORT`).

## Variables de entorno

| Variable | Obligatoria | Default | Descripción |
|---|---|---|---|
| `JWT_SECRET` | Sí | — | Secreto para firmar/verificar JWT (mínimo 32 caracteres). |
| `PORT` | No | `3000` | Puerto HTTP en `127.0.0.1`. |
| `JWT_EXPIRES_IN` | No | `8h` | Tiempo de expiración del token JWT. |
| `NODE_ENV` | No | — | Entorno (`development`, `test`). En `test` se desactiva `morgan`. |
| `DB_PATH` | No | `./database.db` | Ruta al archivo SQLite (en tests se usa `:memory:`). |
| `UPLOADS_DIR` | No | `./uploads` | Carpeta base donde se guardan las fotos de productos. |
| `FRONTEND_DIR` | No | — | Si apunta a un build con `index.html`, Express sirve el frontend y aplica fallback SPA fuera de `/api` y `/uploads`. |

## Documentación interactiva (Swagger)

Con el servidor corriendo:

- **Swagger UI:** `http://127.0.0.1:3000/api/docs`
- **Especificación OpenAPI 3.0.3 (JSON):** `http://127.0.0.1:3000/api/docs.json`

### Primeros pasos rápidos

1. Crear el único usuario administrador con `POST /api/auth/registro` (solo funciona si la tabla `usuarios` está vacía).
2. Iniciar sesión con `POST /api/auth/login` y copiar el `token`.
3. En Swagger UI, hacer clic en **Authorize** y pegar el token para probar los endpoints protegidos (`persistAuthorization` lo mantiene al recargar).

## Resumen de endpoints (27)

Todas las rutas bajo `/api` requieren `Authorization: Bearer <token>`, excepto las marcadas como públicas.

| Módulo | Método y ruta | Acceso |
|---|---|---|
| **Sistema** | `GET /` | Público |
| | `GET /api/health` | Público |
| **Autenticación** | `POST /api/auth/registro` | Público (solo primer usuario) |
| | `POST /api/auth/login` | Público |
| | `GET /api/auth/me` | JWT |
| **Productos** | `GET /api/productos` | JWT |
| | `GET /api/productos/codigo/:codigo` | JWT |
| | `GET /api/productos/:id` | JWT |
| | `POST /api/productos` | JWT |
| | `PUT /api/productos/:id` | JWT |
| | `PATCH /api/productos/:id/activo` | JWT |
| | `DELETE /api/productos/:id` | JWT (baja lógica) |
| | `POST /api/productos/:id/foto` | JWT (`multipart/form-data`, campo `foto`) |
| | `DELETE /api/productos/:id/foto` | JWT |
| **Ventas** | `POST /api/ventas` | JWT |
| | `GET /api/ventas` | JWT |
| | `GET /api/ventas/:id` | JWT |
| | `POST /api/ventas/:id/anular` | JWT |
| **Caja** | `GET /api/caja/actual` | JWT |
| | `POST /api/caja/abrir` | JWT |
| | `GET /api/caja/movimientos` | JWT |
| | `POST /api/caja/movimientos` | JWT |
| | `POST /api/caja/cerrar` | JWT |
| | `GET /api/caja/historial` | JWT |
| **Reportes** | `GET /api/reportes/resumen` | JWT |
| | `GET /api/reportes/por-dia` | JWT |
| | `GET /api/reportes/top-productos` | JWT |

Las fotos de productos se sirven públicamente en `GET /uploads/productos/:archivo`.

## Reglas de negocio clave

- **El backend es la autoridad del dinero:** subtotales, total, vuelto y diferencia de cierre se calculan siempre en el servidor. El `total` enviado por el cliente se ignora.
- **Snapshot histórico:** cada renglón de venta congela nombre, precio y `unidad_venta`. Cambios posteriores en el producto no alteran ventas ni reportes pasados.
- **Sin borrados destructivos:** los productos usan baja lógica (`activo = false`) y las ventas se anulan (solo mientras su caja siga abierta).
- **Una sola caja abierta:** no se pueden registrar ventas ni movimientos sin una caja abierta.
- **Pagos mixtos acotados:** solo se admite `efectivo` + `transferencia` (tarjeta únicamente como pago único).
- **Idempotencia:** reintentar `POST /api/ventas` con la misma `idempotency_key` devuelve la venta original con `200` en lugar de duplicarla.
- **Sin control de stock:** no se descuenta ni valida existencia; solo que el producto exista y esté activo.

## Estructura del proyecto

```text
post-backend/
├── scripts/
│   └── backup.js          # Copia consistente de SQLite + uploads (retención: 30)
├── src/
│   ├── controllers/       # Manejo de req/res HTTP
│   ├── docs/              # Especificación OpenAPI 3.0.3 modular
│   │   ├── openapi.js
│   │   ├── schemas.js
│   │   └── paths/
│   ├── middleware/        # Auth JWT y subida de imágenes (multer)
│   ├── repositories/      # Consultas SQLite (better-sqlite3)
│   ├── routes/            # Definición de rutas Express
│   ├── services/          # Lógica de negocio y transacciones
│   ├── utils/             # Dinero, errores, rutas y validaciones
│   ├── app.js             # Configuración de Express y Swagger UI
│   ├── db.js              # Conexión SQLite, pragmas y migraciones
│   └── server.js          # Punto de entrada y validación de JWT_SECRET
├── tests/                 # Suite de pruebas con node:test + supertest
├── .env.example
├── backup.bat             # Ejecuta backup en Windows y guarda log en logs/
├── iniciar.bat            # Inicia el servidor en Windows y guarda log en logs/
└── package.json
```

## Pruebas

La suite corre con `DB_PATH=:memory:` sin tocar la base local:

```bash
npm test
```

Incluye **60 pruebas** en 7 suites: `auth`, `caja`, `docs`, `migracion`, `productos`, `reportes` y `ventas`.

## Ejecución y backups en Windows

- **`iniciar.bat`:** inicia `node src\server.js` y redirige la salida a `logs\server.log`.
- **`backup.bat` (o `node scripts/backup.js`):** genera un backup consistente de `database.db` y copia la carpeta `uploads/` dentro de `backups/<YYYY-MM-DD_HH-MM-SS>/`, conservando los últimos **30 backups**.

## Licencia

ISC
