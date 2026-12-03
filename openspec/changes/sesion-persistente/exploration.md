## Exploración: sesion-persistente

Hallazgos del 2026-12-03, obtenidos al planificar los cuatro cambios previos a `politica-cobro`.

### Estado actual

- `generateAccessToken` fija `expiresIn: "15m"` (`backend/src/core/config/security.ts:55-60`). El plazo corre desde el inicio de sesión, no desde la última actividad. No hay token de refresco, renovación ni cierre de sesión en el servidor.
- Rutas de autenticación: solo `POST /register` y `POST /login` (`auth.routes.ts:8-9`); el token se emite en `auth.service.ts` (registro y login).
- `core/middlewares/auth.ts` responde 401 ante token ausente, inválido o vencido y confía en el rol y el negocio del token sin consultar la base.
- `core/middlewares/limitadorAutenticacion.ts`: 10 fallos cada 15 minutos, compartido por registro y login.
- `app.ts:24-32`: CORS solo define `origin`; no se usan cookies.
- Modelo `User` en `schema.prisma`; no existe modelo de sesión. `modules/public/tokenAcceso.ts` ya genera tokens opacos y los guarda como SHA-256.

### Frontend

- `context/AuthContext.tsx` guarda `token` y `user` en `localStorage`; `isAuthenticated` depende solo de la presencia del token.
- `api/axios.ts` tiene interceptor de pedidos, sin interceptor de respuestas.
- Con el token vencido el panel sigue visible con datos vacíos o viejos (`AdminDashboard.tsx`, cargas que solo hacen `console.error`).
- `pages/LoginPage.tsx` siempre navega a `/` e ignora `state.from`.
- El cierre de sesión es solo local (`Navbar.tsx`). No hay escucha del evento `storage`.

### Requisitos relacionados (`openspec/specs/autenticacion/spec.md`)

AUT-001, AUT-004, AUT-006 (15 minutos y sin token de refresco), AUT-007, AUT-008, AUT-010, AUT-012 (`localStorage`), AUT-013, AUT-014, "Fuera de alcance" y observaciones 2, 3 y 5.

### Pruebas existentes

`authRoles.test.ts`, `payloadJwt.test.ts`, `secretosJwt.test.ts`, `validacionReservas.test.ts` (429 del login), `altaNegocio.test.ts`, `integration.test.ts`, `trustProxy.test.ts`. No hay pruebas de vencimiento del token. El frontend no tiene pruebas.

### Sin impacto

Webhook de Mercado Pago, reserva de invitado, callback de OAuth y tokens de Mercado Pago no usan la sesión del usuario.

### Diseño previo aprobado por el usuario

- Tablas nuevas de sesión y de token de refresco (opaco, solo se guarda el hash), con borrado en cascada.
- Acceso de 15 minutos; la sesión vence a los 30 días sin uso y es revocable.
- Rotación con gracia de 60 segundos: un token usado hace poco emite otro; usado hace más y sin hijos usados se trata como respuesta perdida; con un hijo usado revoca la sesión. Transacción con `FOR UPDATE`; el error se lanza después de confirmar.
- `POST /auth/refresh` (relee rol y negocio) y `POST /auth/logout` (204 idempotente); login y registro devuelven `refreshToken`; limitador propio de 30 fallos cada 15 minutos.
- Cliente: token de refresco en `localStorage` (revisar cookie httpOnly en `despliegue`), una sola renovación compartida (promesa y `navigator.locks`), un único reintento; solo un 400 o 401 de la renovación cierra la sesión; sincronía entre pestañas; vuelta a la página de origen al volver a ingresar.
- Quienes ya estén ingresados deben volver a ingresar una vez.

### Estimación

| Unidad | Contenido | Líneas |
|---|---|---|
| S1 | Esquema, migración, función de decisión y servicio | ~350 |
| S2 | Rutas, controlador, DTO, limitador, login y registro | ~300 |
| S3 | Cliente: almacén, interceptor, contexto y cierre | ~320 |
| S4 | Documentación y specs | ~80 |

### Riesgos

- Migración: generar con `prisma migrate diff`, revisar el SQL y respaldar la base de desarrollo antes de aplicarla.
- Renovaciones concurrentes entre pestañas y respuestas perdidas.
- Rotar `JWT_SECRET` dejaría de cerrar las sesiones; hay que documentarlo.
- `localStorage` es accesible ante una vulnerabilidad XSS.
