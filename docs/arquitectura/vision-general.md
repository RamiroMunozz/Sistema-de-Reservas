# Visión general de la arquitectura

Describe el **estado actual** (multi-tenant desde el cambio `multi-tenant-negocios`). Las decisiones y el detalle están en el [ADR 0002](adr/0002-multi-tenant.md).

## Componentes

- Base de datos PostgreSQL, accedida con Prisma 5 (`backend/prisma/schema.prisma`).
- Backend Express 5 con TypeScript ESM (`backend/src`).
- Frontend React 19 con Vite (`frontend/src`).
- Integración con Mercado Pago mediante su SDK oficial (`backend/src/modules/payments`).

## Backend

`backend/src/app.ts` monta los middlewares de seguridad (`helmet`, CORS restringido a `FRONTEND_URL`) y las rutas bajo `/api/v1`:

| Prefijo | Módulo | Contenido |
|---|---|---|
| `/auth` | `modules/auth` | Registro e inicio de sesión (con limitador de intentos). |
| `/public` | `modules/public` | Reserva de invitado por código: consulta, cancelación y pago. |
| `/bookings` | `modules/bookings` | Reservas del jugador y operaciones de administrador (`/admin/*`). |
| `/admin` | `modules/admin` | Canchas, métricas, recaudación, ocupación, política de cobro, seña, tema y datos del negocio (`/admin/negocio`). |
| `/admin/empleados` | `modules/empleados` | Cuentas de empleado, solo del dueño (rutas declaradas en `admin.routes.ts`). |
| `/negocios/:slug` | `modules/negocios` | Rutas públicas del negocio, por slug vigente o anterior (tabla `negocio_direcciones_anteriores`). |
| `/payments` | `modules/payments` | Creación de preferencia de pago, reembolso y webhook. |
| `/plataforma` | `modules/negocios` | Alta de un negocio y su dueño (`SUPER_ADMIN`). |
| `/negocio/mercadopago` | `modules/mercadopago` | Conexión de Mercado Pago del negocio, solo del dueño. |
| `/mercadopago` | `modules/mercadopago` | Retorno de OAuth (`/callback`). |
| `/perfil` | `modules/perfil` | Perfil propio, de cualquier rol: `GET /perfil`, `PATCH /perfil` (nombre, apellido y teléfono) y `PUT /perfil/contrasena` (cambia la contraseña y cierra las demás sesiones, con límite de intentos por usuario). |

Además existe `GET /health`.

### Empleados

`modules/empleados` expone cinco rutas, todas solo del `DUENO`:

| Ruta | Efecto |
|---|---|
| `GET /admin/empleados` | Lista los empleados del negocio, sin las cuentas eliminadas. |
| `POST /admin/empleados` | Crea la cuenta con sus accesos (201). |
| `PATCH /admin/empleados/:id` | Desactiva o reactiva; desactivar cierra sus sesiones. |
| `PUT /admin/empleados/:id` | Edita datos, correo, contraseña y accesos. |
| `DELETE /admin/empleados/:id` | Elimina la cuenta sin borrar la fila (204). |

### Permisos

Cada ruta con sesión declara quién entra; la lista de accesos está en `modules/auth/permisos.ts`. El dueño pasa siempre. El token de un empleado se confirma en la base en cada pedido: una cuenta desactivada o eliminada responde 401 y sin el acceso necesario, 403.

| Quién | Rutas |
|---|---|
| Personal, sin acceso | `GET /admin/complexes`, `GET /admin/negocio`, `GET /bookings/admin/daily`, `POST /bookings/admin/create` y `PATCH /bookings/admin/:id/status`. |
| `COBRAR` | `PUT` y `DELETE /bookings/admin/:id/cobro`. |
| `BLOQUEAR_TURNOS` | Las cuatro rutas de `/bookings/admin/bloqueos`. |
| `VER_RESERVAS` | `GET /bookings/admin/all`. |
| `ADMINISTRAR_CANCHAS` | `POST /admin/courts`, `PATCH /admin/courts/:id` y `PUT /admin/courts/:id/horarios`. |
| `VER_ESTADISTICAS` | `GET /admin/metrics`, `/admin/recaudacion` y `/admin/ocupacion`. |
| `REEMBOLSAR` (exige `VER_RESERVAS`) | `POST /payments/admin/payments/:paymentId/refund`. |
| Solo `DUENO` | `PATCH /admin/negocio` y `/admin/tema`, política de cobro, seña, `/admin/empleados` y `/negocio/mercadopago`. |

La prueba `backend/tests/matrizDePermisos.test.ts` recorre las rutas registradas y falla ante una sin clasificar.

### Capas

Cada módulo sigue la separación `routes` → `controller` → `service`, más un `dto` con la validación de entrada (Zod):

- Los controladores gestionan solo la petición HTTP.
- Los servicios contienen las reglas de negocio y todo el acceso a Prisma.

`backend/src/core` agrupa lo transversal:

- `config/`: cliente de Prisma (`prisma.ts`) y secretos JWT (`security.ts`).
- `middlewares/`: autenticación (`auth.ts`), restricción por rol y por acceso (`role.middleware.ts`), negocio del token o del slug (`negocio.ts`), limitadores de autenticación y del cambio de contraseña, y manejador global de errores.
- `errors/`: `AppError` y la conversión de la violación de solapamiento en un conflicto 409 (`reservaSolapada.ts`).

## Frontend

`frontend/src/App.tsx` define las rutas `/` (lleva al negocio que corresponde), `/:slug` (reserva), `/login`, `/registro`, `/reserva/:codigo`, `/mis-reservas`, `/perfil` y `/admin`. Las páginas están en `frontend/src/pages`, el cliente HTTP con Axios en `frontend/src/api/axios.ts` y la sesión en `frontend/src/context`. Los horarios se muestran con métodos UTC.

`/admin` es para el dueño y el empleado, y `/mis-reservas` para todos menos el empleado. El panel muestra las pestañas según el rol y los accesos; "Configuración", solo del dueño, reúne "Datos del negocio", "Política de cobro" (con la seña), "Mercado Pago", "Tema" y "Empleados".

## Flujo de reserva y pago

1. El jugador consulta la disponibilidad (`GET /api/v1/negocios/:slug/courts/:id/availability`).
2. Crea la reserva (`POST /api/v1/bookings`). El servicio la inserta dentro de `conBloqueoDeCancha` (`backend/src/modules/bookings/booking.service.ts`).
3. Si elige Mercado Pago, solicita la preferencia (`POST /api/v1/payments/create-preference`) y se lo redirige al checkout.
4. Mercado Pago notifica el resultado a `POST /api/v1/payments/webhook`. El servicio valida la firma, el monto y confirma o cancela la reserva (`backend/src/modules/payments/payment.service.ts`).

Observación: la reserva se crea `CONFIRMED` antes del pago (punto A3 de `docs/historial/auditoria-seguridad.md`); está planificado resolverlo en el cambio `deuda-auditoria`.

## Prevención de solapamientos

Dos mecanismos combinados, detallados en el [ADR 0003](adr/0003-prevencion-solapamiento-reservas.md):

- Restricción `EXCLUDE` `bookings_sin_solapamiento` en la base de datos (migración `20261104120000_reservas_sin_solapamiento`).
- Bloqueo asesor por cancha (`pg_advisory_xact_lock`) en `backend/src/modules/bookings/bloqueoCancha.ts`, usado por reservas y por el webhook.

## Pruebas

Vitest en `backend/tests` (integración con supertest). El frontend no tiene pruebas automatizadas.
