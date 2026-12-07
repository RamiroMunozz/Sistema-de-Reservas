# Exploración: registro-jugadores (N.º 9)

Realizada el 2026-12-07 sobre `42b47b6`, solo por lectura (sin ejecutar pruebas). Espejo en Engram: `sdd/registro-jugadores/explore`.

## Estado actual

### `POST /api/v1/auth/register`

| Aspecto | Comportamiento | Evidencia |
|---|---|---|
| Entrada | `email`, `password`, `firstName`, `lastName`, `phone?` | `backend/src/modules/auth/auth.dto.ts:10-26` |
| Rol y negocio | El cliente no puede fijarlos: Zod descarta las claves extra y el rol es `JUGADOR` | `auth.service.ts:31-38` |
| Contraseña | Mínimo 8, una mayúscula y un número; sin máximo; bcrypt de 12 rondas | `auth.dto.ts:4-8`, `core/config/security.ts:6,44-46` |
| Correo repetido | 409 "El correo electrónico ya se encuentra en uso" | `auth.service.ts:19-25` |
| Límite | 10 intentos fallidos cada 15 minutos por IP, compartido con el ingreso; los registros exitosos no tienen tope | `auth.routes.ts:9-10`, `core/middlewares/limitadorAutenticacion.ts:7-16` |
| Respuesta | 201 con `{ user, accessToken, refreshToken }` | `auth.service.ts:40-60` |
| Sesión | Cuenta y sesión en la misma transacción, igual que el ingreso | `auth.service.ts:30-55`, `sesion.service.ts:54-91` |

### Longitudes (`backend/prisma/schema.prisma:70-80`)

| Campo | Columna | Límite en `registerSchema` |
|---|---|---|
| `email` | `VarChar(255)` | ninguno |
| `firstName`, `lastName` | `VarChar(100)` | solo mínimo 2 |
| `phone` | `VarChar(30)`, opcional | ninguno |
| `password` | hash `VarChar(255)` | sin máximo; bcrypt usa 72 bytes |

`altaNegocioSchema` ya aplica 100/100/30 al dueño (`negocios/negocio.dto.ts:37-55`).

### Frontend

- No existe `/registro` (`App.tsx:20-41`). El slug `registro` ya está reservado (`negocios/slug.ts:12`).
- `AuthContext.tsx:27-31`: `login(data)` acepta la respuesta del registro sin cambios.
- La sesión se guarda en `localStorage` (`api/sesion.ts:82-87`).
- `LoginPage.tsx:15-22` calcula el destino desde `location.state.from`; no hay enlace a registro.
- `Navbar.tsx:76-83`: sin sesión muestra solo "Iniciar Sesión", sin pasar el origen.
- `utils/mensajeDeError.ts` ya sirve para 400, 409 y 429.
- Nombre en blanco: `Navbar.tsx:66` muestra `user?.name`, que el servidor no envía; `types/index.ts:137-144` omite `firstName` y `lastName`. Es el único lector.

### Producto y specs

- DP-04 enmendada (`docs/producto/decisiones.md:22`): la cuenta es global y opcional y sirve para el historial.
- `openspec/specs/autenticacion/spec.md`: AUT-001, AUT-002, AUT-003, AUT-010, AUT-012, AUT-016 y AUT-030. Las observaciones 1, 8 y 10 quedarán desactualizadas.
- Pruebas existentes: `authRoles.test.ts:82-108`, `rutasSesion.test.ts:222-244`, `sesionPersistente.test.ts:1039-1049`, `slugNegocio.test.ts:139-163`.

## Huecos

1. No hay página ni botón.
2. Sin máximos: un valor largo llega a Prisma y responde 500.
3. `min(2)` se aplica antes de `trim()`: un nombre de dos espacios se guarda vacío.
4. `.email()` se aplica antes de `trim()`: probablemente rechaza correos con espacios en los extremos, contra AUT-002. Inferido; confirmar con una prueba RED.
5. Dos registros simultáneos con el mismo correo: el segundo recibe `P2002` sin traducir (500 en vez de 409).
6. `Navbar` y el tipo `User` no coinciden con la API.
7. Al ingresar desde la barra en `/<slug>`, se vuelve a `/principal` y se pierde el negocio.

## Enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| A. Página `RegistroPage` separada, con función de destino compartida | Coincide con el alcance; no altera el ingreso | Repite algo de marcado |
| B. Pestañas "Ingresar / Crear cuenta" en `LoginPage` | Menos archivos | Mezcla dos formularios, sin `/registro` propio, arriesga AUT-012 |

Recomendado: A.

- Backend (TDD estricto): `trim()` antes de validar; máximos 255, 100, 30 y 72 bytes; `P2002` del correo a 409. `contrasenaSchema` se comparte con el alta de negocio (NEG-007); no se limita la contraseña en el ingreso.
- Frontend: `RegistroPage`, utilidad `destinoTrasIngresar`, enlaces cruzados que conserven `location.state`, botón en la barra y tipo `User` corregido. Sin redirección automática cuando ya hay sesión (competiría con `navigate`, como en AUT-026).

## Tamaño estimado

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | DTO, `P2002` y pruebas | 120-170 |
| T2 | Página, utilidad, rutas, barra, tipos y enlaces | 260-300 |
| Total | | 380-470 |

Riesgo contra el presupuesto de 400: medio; en dos tramos cada uno queda holgado.

## Riesgos

- La reserva con cuenta nace `CONFIRMED` sin cobro ni limitador (`booking.service.ts:97-123`, `booking.routes.ts:16`). Con el registro público, cualquiera puede crear una cuenta y bloquear turnos.
- El panel del dueño no recibe el teléfono de la cuenta (`bookings/vistaAdmin.ts:15-17`).
- Sin verificación de correo ni recuperación de contraseña (fuera de alcance); el 409 revela si un correo está registrado.
- La barra no se adapta a pantallas chicas: verificar en el navegador.
- El frontend se valida solo con lint, build y prueba manual.

## Decisiones de producto

1. ¿Publicar el registro antes de `politica-cobro`? Recomendado: sí, sin ofrecerlo a negocios reales hasta `politica-cobro`.
2. ¿Pedir teléfono? Recomendado: opcional, con el formato `+54 9` del invitado.
3. ¿Volver al negocio tras registrarse o ingresar desde la barra? Recomendado: sí (cambia AUT-012).
4. ¿Dónde va "Crear cuenta"? Recomendado: barra y página de ingreso.
5. ¿Campo "Confirmar contraseña"? Recomendado: sí.
6. ¿Verificación de correo, CAPTCHA o tope de registros? Recomendado: fuera de alcance, revisar en `despliegue`.
