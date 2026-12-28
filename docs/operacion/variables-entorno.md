# Variables de entorno

Fuentes: `README.md`, `docker-compose.yml` y el uso de `process.env` en `backend/src`. No se registran valores secretos.

Nota: `.env.example` no pudo leerse al redactar este documento; compare esta lista con ese archivo. Estado: Pendiente de verificación.

## Backend (`backend/.env`)

| Variable | Obligatoria | Uso |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión de PostgreSQL para Prisma. |
| `JWT_SECRET` | Sí | Firma de tokens JWT. El backend no arranca sin ella (`backend/src/core/config/security.ts`). Debe ser un valor largo y aleatorio. |
| `PORT` | No | Puerto del servidor; por defecto `3000`. |
| `FRONTEND_URL` | No | Origen permitido por CORS y destino de redirecciones; por defecto `http://localhost:5173`. |
| `BACKEND_URL` | Solo para cobrar | URL pública del backend; se usa para `notification_url` del webhook. En desarrollo requiere un túnel público (Mercado Pago no puede llamar a `localhost`). |
| `MERCADOPAGO_CLIENT_ID` | Solo para cobrar | `Client ID` de la aplicación de la plataforma en Mercado Pago. Sirve para que cada negocio conecte su cuenta con OAuth (ver "Mercado Pago por negocio"). |
| `MERCADOPAGO_CLIENT_SECRET` | Solo para cobrar | `Client secret` de la misma aplicación. Se usa para canjear y renovar los tokens de cada negocio. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Solo para cobrar | Clave para validar la firma del webhook. Sin ella el webhook responde 401. Es la clave secreta que Mercado Pago muestra al configurar las notificaciones; es una por aplicación, no por negocio. |
| `MERCADOPAGO_CLAVE_CIFRADO` | Solo para cobrar | Clave de 32 bytes en base64 con la que se cifran en la base los tokens de cada negocio (AES-256-GCM). Si está definida y no es válida, el backend no arranca. |
| `NODE_ENV` | No | Lo lee `backend/src/core/config/prisma.ts`. |
| `DATABASE_URL_PRUEBA` | Solo para pruebas de base | Base descartable, **distinta** de `DATABASE_URL`. Las pruebas del proyecto `db` (`test:db` y `npm test`) borran reservas: nunca debe apuntar a la base de desarrollo ni a una con datos reales. `test:unit` no la necesita. Ver "Base descartable para pruebas". |
| `TRUST_PROXY` | No | Saltos de proxy de confianza para obtener la IP real del cliente (límite por IP de la API pública). Sin definir vale `false`; un número indica la cantidad de saltos. Nunca se acepta `true`. Mal configurada anula el límite por IP. |
| `LIMITE_CREACION_PUBLICA_MAXIMO` | No | Máximo de solicitudes a `POST /api/v1/negocios/:slug/bookings` (reserva de invitado) por IP y ventana. Por defecto `10`. Cuenta todas las solicitudes. |
| `LIMITE_CREACION_PUBLICA_VENTANA_MS` | No | Ventana, en milisegundos, de los limitadores públicos. Por defecto `900000` (15 minutos). |
| `LIMITE_LECTURA_PUBLICA_MAXIMO` | No | Máximo de consultas por token (`GET /api/v1/public/bookings/:token`) por IP y ventana. Por defecto `120`. Tiene su propio contador: el sondeo de la página del invitado no consume el cupo de cancelar y pagar. |
| `LIMITE_CONSULTA_PUBLICA_MAXIMO` | No | Máximo de solicitudes por IP y ventana a la cancelación y el reintento de pago por token, que comparten contador. No cubre la consulta, a pesar del nombre. Por defecto `60`. |
| `TOPE_PENDIENTES_POR_TELEFONO` | No | Máximo de reservas `PENDING` vigentes por titular (cuenta o teléfono de invitado, contados por separado) y negocio, en un negocio con política online; el exceso responde 429. Por defecto `2`. A pesar del nombre, rige también para la cuenta. |
| `TOPE_FUTURAS_POR_TITULAR` | No | Máximo de reservas futuras activas (`CONFIRMED` o `PENDING` no vencida que todavía no empezó) por titular y negocio, en un negocio con pago en el lugar; el exceso responde 429. Por defecto `2`. Independiente de `TOPE_PENDIENTES_POR_TELEFONO`. |

## Frontend (`frontend/.env`)

| Variable | Obligatoria | Uso |
|---|---|---|
| `VITE_API_URL` | Sí | URL base de la API, por ejemplo `http://localhost:3000/api/v1`. |

## Docker Compose (`.env` en la raíz)

`docker-compose.yml` toma `JWT_SECRET` (obligatoria), `BACKEND_URL`, `FRONTEND_URL`, `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` del entorno. La conexión a la base y `VITE_API_URL` están fijadas en el propio archivo.

## Producción (Render)

Los valores públicos están en `render.yaml`; los secretos se escriben solo en el panel de Render. Los pasos están en la [guía de despliegue](despliegue.md).

| Variable | Servicio | Secreta | Cómo se carga |
|---|---|---|---|
| `DATABASE_URL` | `turnos-canchas-api` | Sí | A mano al crear el blueprint: conexión directa de Neon. |
| `JWT_SECRET` | `turnos-canchas-api` | Sí | La genera Render. Es distinta de la local. |
| `BACKEND_URL` | `turnos-canchas-api` | No | `render.yaml`, sin barra final. |
| `FRONTEND_URL` | `turnos-canchas-api` | No | `render.yaml`, sin barra final. |
| `TRUST_PROXY` | `turnos-canchas-api` | No | `render.yaml`: `3`, medido el 2026-12-28. |
| `VITE_API_URL` | `turnos-canchas-web` | No | `render.yaml`, termina en `/api/v1`. Cambiarla exige recompilar la web. |
| `MERCADOPAGO_CLIENT_ID` | `turnos-canchas-api` | No | A mano, opcional. |
| `MERCADOPAGO_CLIENT_SECRET` | `turnos-canchas-api` | Sí | A mano, opcional. |
| `MERCADOPAGO_WEBHOOK_SECRET` | `turnos-canchas-api` | Sí | A mano, opcional. |
| `MERCADOPAGO_CLAVE_CIFRADO` | `turnos-canchas-api` | Sí | A mano, opcional. Clave nueva y respaldada. |

`render.yaml` fija además `NODE_VERSION` en `24` en los dos servicios; la usa Render, no el código. No se define `DATABASE_URL_PRUEBA` en producción. Las variables de límites y topes son opcionales y sin definirlas rigen los valores por defecto.

## Base descartable para pruebas

Las pruebas del proyecto `db` (`npm run test:db` y `npm test`) borran reservas y deben apuntar a una base **distinta** de la de desarrollo. Tres de sus archivos tienen un gate (`describe.skipIf`) que depende de `DATABASE_URL_PRUEBA`; los otros tres (`integration.test.ts`, `secretosJwt.test.ts` y el primer `describe` de `rutasAdminReservas.test.ts`) usan la base sin ese gate y fallan sin base. Por eso `test:db` y `npm test` exigen la base descartable. `npm run test:unit` no usa la base y no necesita ninguna de las dos variables.

- Contenedor local de Docker: `reservas_prueba`, en el puerto `5434`.
- URL: `postgresql://prueba:prueba@localhost:5434/reservas_prueba` (credenciales locales de la base descartable, no secretas).
- Las pruebas y las migraciones contra esa base se ejecutan con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea con esa URL, para que no se use `backend/.env`. Antes de las pruebas se aplican las migraciones y se carga la semilla (`npx prisma db seed`), y la semilla se recarga antes de cada corrida de `db`:

```bash
cd backend
DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba" DATABASE_URL_PRUEBA="postgresql://prueba:prueba@localhost:5434/reservas_prueba" npx prisma migrate deploy

DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba" DATABASE_URL_PRUEBA="postgresql://prueba:prueba@localhost:5434/reservas_prueba" npx prisma db seed

DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba" DATABASE_URL_PRUEBA="postgresql://prueba:prueba@localhost:5434/reservas_prueba" npm test
```

Aquí `DATABASE_URL` y `DATABASE_URL_PRUEBA` coinciden solo porque ambas apuntan a la base descartable. Con la base de desarrollo, `DATABASE_URL_PRUEBA` nunca debe tener su valor.

## Cuentas de la semilla (solo desarrollo)

`npx prisma db seed` borra todas las tablas y carga datos de desarrollo; con `NODE_ENV=production` se aborta (guarda en `backend/prisma/guardaSemilla.ts`). Crea el negocio `principal` (slug `principal`) y estas cuentas, con contraseñas fijas de desarrollo que se cambian antes de cualquier despliegue real:

| Cuenta | Rol | Negocio | Contraseña |
|---|---|---|---|
| `admin@sportsbooking.com` | `DUENO` | `principal` | `AdminPass123` |
| `jugador@example.com` | `JUGADOR` | ninguno | `UserPass123` |
| `plataforma@sportsbooking.com` | `SUPER_ADMIN` | ninguno | `PlataformaPass123` |

## Mercado Pago por negocio

Cada negocio cobra con su propia cuenta de Mercado Pago, que el dueño conecta desde la sección "Mercado Pago" de la pestaña "Configuración" del panel (OAuth, cambio `mercadopago-por-negocio`). La plataforma solo tiene una aplicación en Mercado Pago; las cuatro variables `MERCADOPAGO_*` de arriba son las de esa aplicación. **`MERCADOPAGO_ACCESS_TOKEN` se retiró**: ya no existe una cuenta global, y definirla no tiene ningún efecto (ni evita el aviso de arranque ni sirve para cobrar). Si queda en tu `backend/.env` o en el `.env` de la raíz, se puede borrar.

Sin alguna de las cuatro variables el backend arranca igual, avisa en la consola con el texto "Mercado Pago no está configurado (faltan: ...). Los pagos online responderán 503." y los pagos online responden 503.

### Clave de cifrado (`MERCADOPAGO_CLAVE_CIFRADO`)

- Generarla con `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
- Respaldarla **fuera del repositorio** (por ejemplo, en un gestor de contraseñas). No se versiona ni se copia en la documentación.
- Si se pierde, los tokens guardados quedan ilegibles: los cobros responden 502 y cada negocio debe desconectar y volver a conectar su cuenta desde el panel.
- Rotarla no está soportado todavía (los tokens llevan el prefijo `v1`).

### Aplicación en el panel de desarrolladores

1. En `developers.mercadopago.com`, crear una aplicación (Tus integraciones) con el modelo de cobro por marketplace u OAuth.
2. Cargar como `redirect_uri` exactamente `<BACKEND_URL>/api/v1/mercadopago/callback`. Mercado Pago exige que coincida carácter por carácter con la que envía el backend; una diferencia (barra final, `http` en vez de `https`) rompe la conexión.
3. Habilitar el scope `offline_access`, para recibir el refresh token.
4. Configurar el webhook (evento "Pagos") con la URL `<BACKEND_URL>/api/v1/payments/webhook`. El secreto que muestra es `MERCADOPAGO_WEBHOOK_SECRET`: es uno por aplicación y firma las notificaciones de todos los negocios.
5. Copiar `Client ID` y `Client secret` de la aplicación en `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET`.

### Túnel con dominio fijo

La `redirect_uri` registrada no puede cambiar. Un túnel rápido de cloudflared cambia de URL en cada arranque y obligaría a actualizar la aplicación cada vez, así que para conectar cuentas se usa un túnel con dominio fijo (decisión D7) y su URL va en `BACKEND_URL`. Las preferencias ya creadas conservan la `notification_url` con la que se generaron.

### Vendedor de prueba

Para probar la conexión con una cuenta real de Mercado Pago, crear en el panel de desarrolladores una cuenta de prueba de tipo vendedor y conectar el negocio con ella. Un comprador de prueba (o la tarjeta de prueba `APRO` sin sesión de comprador) paga la seña.

### Riesgo aceptado: renovación con commit fallido

Mercado Pago rota el refresh token en cada renovación. Si la renovación tiene éxito pero falla el guardado en la base, el refresh token anterior queda inválido y la conexión pasa a `REVOCADA`: el dueño debe reconectar. Se acepta porque la renovación ocurre cada varios meses (el access token dura unos 180 días) y no se reintenta para no gastar un token ya rotado.

## Credenciales de prueba de Mercado Pago

Todas se obtienen en `developers.mercadopago.com`. Nunca se versionan ni se copian en la documentación.

| Variable | Dónde se obtiene |
|---|---|
| `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET` | Tus integraciones, aplicación, Credenciales de producción o de prueba: `Client ID` y `Client secret`. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Tus integraciones, aplicación, Webhooks, Configurar notificaciones: clave secreta del webhook. |
| `MERCADOPAGO_CLAVE_CIFRADO` | Se genera localmente (ver "Clave de cifrado"); no la entrega Mercado Pago. |
| `BACKEND_URL` | Un túnel público hacia el backend local; la ruta de notificación es `POST /api/v1/payments/webhook`. |

## Rotación de `JWT_SECRET`

1. Generar un secreto largo y aleatorio, por ejemplo con `node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"`.
2. Reemplazar el valor a mano en `backend/.env` (ejecución local) y en el `.env` de la raíz (Docker Compose).
3. Reiniciar el backend o el contenedor.
4. Impacto: los tokens de acceso (JWT) firmados con el secreto anterior dejan de servir, pero las sesiones **no** se cierran. El token de refresco no depende de `JWT_SECRET`: ante el primer 401 el cliente renueva la sesión, recibe un token de acceso firmado con el secreto nuevo y reintenta el pedido sin que el usuario lo note.
5. El valor anterior sigue en el historial de git: rotar lo vuelve inútil, pero no lo borra. No se vuelve nunca a un secreto anterior; ante un problema se genera otro nuevo.

## Cierre de todas las sesiones

Si además de rotar el secreto hay que obligar a todos a ingresar de nuevo (por ejemplo, ante la sospecha de que se filtraron tokens de refresco), se revocan las sesiones en la base:

```sql
UPDATE sesiones_usuario SET revocada_en = now() WHERE revocada_en IS NULL;
```

- Desde ese momento ninguna sesión se puede renovar: `POST /api/v1/auth/refresh` responde 401 y el cliente cierra la sesión local; en una ruta protegida, redirige a la página de ingreso.
- Un token de acceso ya emitido sigue valiendo hasta su vencimiento, como mucho 15 minutos, porque el backend no consulta la base para validarlo. Para invalidarlo de inmediato hay que rotar además `JWT_SECRET`.
- Para un solo usuario, agregar `AND usuario_id = '<id del usuario>'` a la condición.
