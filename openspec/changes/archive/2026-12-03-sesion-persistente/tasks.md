# Tareas: sesión persistente

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 1.350 a 1.550 (adiciones más eliminaciones, con pruebas y documentación; sin los artefactos SDD) |
| 400-line budget risk | High (el cambio completo); cada unidad queda por debajo de 400 |
| Chained PRs recommended | Yes (como unidades de trabajo con un commit cada una; el proyecto no usa PR ni cadenas) |
| Suggested split | S1a → S1b → S1c → S2a → S2b → S3 → S4 |
| Delivery strategy | ask-on-risk |
| Chain strategy | pending |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: pending
400-line budget risk: High

Nota de entrega: no hay PR ni ramas de cadena. Cada unidad es un commit que hace el usuario en `desarrollo`; los agentes no commitean. La decisión pendiente es confirmar esta entrega por unidades antes de `sdd-apply`.

### Suggested Work Units

"Likely PR" no aplica: cada fila es un commit en `desarrollo`.

| Unidad | Objetivo | Líneas aprox. | Prueba enfocada (desde `backend/` o `frontend/`) | Comprobación en ejecución | Reversa |
|---|---|---|---|---|---|
| S1a | Esquema, migración y regla de rotación | 280 | `npm.cmd run test:unit -- reglaRotacion` | `migrate deploy` en `reservas_prueba` y `migrate diff` sin diferencias | Revertir el commit; las tablas nuevas pueden quedar sin uso |
| S1b | `SesionService` y sus pruebas con base | 370 | `npm.cmd run test:db -- sesionPersistente` con las URL en línea | La misma prueba contra `reservas_prueba` | Servicio y prueba nuevos; nada los consume todavía |
| S1c | Concurrencia de la renovación | 80 | `npm.cmd run test:db -- concurrenciaRenovacionSesion` con las URL en línea | La misma prueba contra `reservas_prueba` | Solo la prueba y su línea en la clasificación |
| S2a | Rutas `refresh` y `logout` con su limitador | 320 | `npm.cmd run test:unit -- rutasSesion` | N/A: el flujo HTTP contra la base se prueba en S2b | Quitar las dos rutas; login y registro no cambian |
| S2b | Login y registro entregan `refreshToken` | 190 | `npm.cmd run test:unit -- authRoles rutasSesion` | `npm.cmd test` completo contra `reservas_prueba` | Revertir el commit; el cliente actual ignora el campo nuevo |
| S3 | Cliente: almacén, interceptor, contexto y vuelta al origen | 380 | `npm.cmd run lint` y `npm.cmd run build` | Prueba manual en el navegador (fase 8) | Revertir solo S3; el backend sigue sirviendo al cliente anterior |
| S4 | Documentación y observación 12 de `reservas` | 100 | N/A (solo documentación) | N/A: lectura de verificación contra el código | Revertir el commit de documentación |

### Orden y paralelismo

- Secuencia obligatoria: fase 1 (S1a) → fase 2 (S1b) → fase 3 (S1c) → fase 4 (S2a) → fase 5 (S2b) → fase 7 (S3).
- Marca `[P]`: puede hacerse en paralelo con las demás `[P]` de su misma fase. Hay un solo escritor, así que indica independencia, no obliga a paralelizar.
- La fase 9 (S4) no depende del código de S3 y puede adelantarse; la tarea 9.2 (observación 12) es independiente de todo el cambio.
- La fase 6 (base de desarrollo) requiere confirmación explícita del usuario y debe completarse antes de levantar el backend nuevo contra la base de desarrollo. No bloquea S3 si la prueba manual usa `reservas_prueba`.

### Reglas para todas las tareas de backend

- TDD estricto: RED observado (registrar el fallo), GREEN, REFACTOR. No se declara evidencia no observada.
- Sin `any`, fechas en UTC, controladores delgados, Prisma solo en servicios, todo en español.
- Comandos con `npm.cmd`, `npx.cmd` y `docker.exe`.
- Las pruebas `db` solo contra `reservas_prueba` (puerto 5434), con las variables en línea, después de `migrate deploy` y `db seed`; la semilla se recarga antes de cada corrida. Desde `backend/`, en Git Bash:

```bash
export DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba"
export DATABASE_URL_PRUEBA="$DATABASE_URL"
npx.cmd prisma migrate deploy
npx.cmd prisma db seed
npm.cmd test
```

- Si el clasificador de permisos bloquea un comando contra la base, lo corre el orquestador o el usuario; el RED sigue siendo previo a la implementación.

## Fase 1: S1a, esquema, migración y regla de rotación

- [x] 1.1 Registrar la línea base: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit` en `backend/`, y `npm.cmd run lint` y `npm.cmd run build` en `frontend/`. Anotar los totales y cualquier fallo previo.
- [x] 1.2 [P] RED: crear `backend/tests/reglaRotacion.test.ts` (proyecto `unit`) con los 7 casos de la tabla de D3 y sus límites: revocada antes que la gracia; vencimiento justo en `venceEn`; token invalidado revoca aunque esté sin usar o usado hace menos de 60 s; gracia a 60 s exactos y a 60 s + 1 ms; gracia con un hijo ya usado; respuesta perdida; reúso. Cubre AUT-018, AUT-019, AUT-020 y AUT-021.
- [x] 1.3 GREEN: crear `backend/src/modules/auth/reglaRotacion.ts` con `GRACIA_ROTACION_MS`, `VIGENCIA_SESION_MS`, los tipos `EntradaRotacion`, `MotivoEmision` y `DecisionRotacion`, y `decidirRotacion` pura (sin base ni reloj), con la firma de "Interfaces y contratos" del diseño.
- [x] 1.4 REFACTOR de `backend/src/modules/auth/reglaRotacion.ts` con la prueba en verde.
- [x] 1.5 [P] Agregar a `backend/prisma/schema.prisma` los modelos `SesionUsuario` y `TokenRefresco` tal como figuran en el diseño y la relación `sesiones` en `User`, sin columnas nuevas en `users`. Si se usa `prisma format`, revertir el realineado de modelos ajenos. (AUT-016)
- [x] 1.6 Generar `backend/prisma/migrations/20261203120000_sesiones_usuario/migration.sql` con `prisma migrate diff` entre el esquema de `HEAD` y el nuevo, sin base de datos (comandos debajo). Ejecutarlo desde Bash: la redirección de PowerShell cambia la codificación.

```bash
cd backend
git show HEAD:backend/prisma/schema.prisma > "<scratchpad>/schema-anterior.prisma"
mkdir -p prisma/migrations/20261203120000_sesiones_usuario
npx.cmd prisma migrate diff --from-schema-datamodel "<scratchpad>/schema-anterior.prisma" --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/20261203120000_sesiones_usuario/migration.sql
```

- [x] 1.7 Revisar el SQL de `backend/prisma/migrations/20261203120000_sesiones_usuario/migration.sql`: solo 2 `CREATE TABLE`, el índice único de `hash_token`, 3 índices y 3 claves foráneas (`usuario_id` con CASCADE, `sesion_id` con CASCADE y `padre_id` con SET NULL). Rechazar cualquier `DROP` o `ALTER` sobre tablas existentes y cualquier línea que toque `bookings_sin_solapamiento`, `bookings_horario_valido`, `users_un_dueno_por_negocio`, `users_negocio_segun_rol`, `conexiones_mercadopago_tokens_segun_estado` o `bookings_negocio_coherente`.
- [x] 1.8 Aplicar la migración solo en `reservas_prueba` con `npx.cmd prisma migrate deploy` (URL en línea), correr `npx.cmd prisma generate` (con el backend detenido, para evitar EPERM) y comprobar con `prisma migrate diff --from-url ... --to-schema-datamodel prisma/schema.prisma` que no queda diferencia. Prohibido apuntar al puerto 5433 en esta tarea.
- [x] 1.9 [P] Generalizar solo el comentario de `backend/src/modules/public/tokenAcceso.ts`: el mismo formato sirve para el token de refresco (D2). Sin cambios de código.
- [x] 1.10 [P] Agregar `20261203120000_sesiones_usuario` a la lista de migraciones de `.claude/skills/prisma-migraciones/SKILL.md`.
- [x] 1.11 Cerrar S1a: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit` y `npm.cmd test` completo contra `reservas_prueba`, todo en verde. Dejar los cambios sin commitear para el usuario.

Commit sugerido: `feat(auth): agregar las tablas de sesión, su migración y la regla de rotación`

## Fase 2: S1b, servicio de sesión

Depende de la fase 1.

- [x] 2.1 RED: crear `backend/tests/sesionPersistente.test.ts` con `describe.skipIf(!DATABASE_URL_PRUEBA)` y agregar su ruta en `backend/tests/clasificacion/archivosConBase.ts`. Casos sobre `SesionService`, con reloj inyectado:
  - solo se guarda el hash; sesiones independientes (AUT-016);
  - renovación encadenada con `user` sin `passwordHash`, JWT HS256 de 15 minutos y token de refresco distinto (AUT-006, AUT-017);
  - cambio de rol o de negocio visible en la renovación; dueño de un negocio inactivo renueva (AUT-017, D5);
  - repetición dentro de la gracia y gracia no extensible (AUT-018);
  - respuesta perdida: acepta el token viejo, invalida el hijo y el reemplazo nuevo funciona (AUT-019);
  - reúso fuera de la gracia y token invalidado: rechazo, la revocación queda guardada, el token vigente también falla y otra sesión del usuario sigue sirviendo (AUT-020);
  - todo rechazo lanza `UnauthorizedError` con "La sesión no es válida. Iniciá sesión de nuevo." (AUT-017);
  - uso continuado (creada hace 60 días, renovada hace 29) y sesión vencida (AUT-021);
  - `cerrar` con el token más reciente o uno anterior, repetido y desconocido (AUT-022);
  - borrar el usuario borra sesiones y tokens (AUT-016);
  - `crearSesion` borra las sesiones revocadas o vencidas del mismo usuario y la rotación borra los tokens usados hace más de 30 días (D6);
  - la advertencia de revocación incluye el id de la sesión y nunca el token (AUT-016, D9).
- [x] 2.2 GREEN: crear `backend/src/modules/auth/sesion.service.ts` con `UsuarioPublico`, `SesionEmitida`, reloj inyectable y `crearSesion(tx, usuarioId)`: limpieza de D6, `venceEn` a 30 días y hash con `generarToken` y `hashearToken` de `backend/src/modules/public/tokenAcceso.ts` (read-only).
- [x] 2.3 GREEN: implementar `renovar` en `backend/src/modules/auth/sesion.service.ts` según D4: transacción con `SET LOCAL lock_timeout = '5s'`, búsqueda por hash, `SELECT ... FOR UPDATE` sobre la sesión, relectura posterior al bloqueo, `decidirRotacion`, efectos (hijo, `usadoEn`, invalidar, revocar, extender, limpiar) y JWT con `armarPayloadJwt` de `backend/src/core/config/security.ts` (read-only). La transacción devuelve un resultado y el `UnauthorizedError` se lanza después de confirmar.
- [x] 2.4 GREEN: implementar `cerrar` en `backend/src/modules/auth/sesion.service.ts` con `updateMany` sobre la sesión no revocada; nunca lanza por un token desconocido (D7).
- [x] 2.5 REFACTOR con la prueba en verde y cerrar S1b: `npm.cmd test` contra `reservas_prueba` (semilla recargada), `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`.
  - Nota de apply: S1b quedó en unas 605 líneas (servicio 206, prueba unas 398), por encima de las 400; no hay un corte limpio por archivos.

Commit sugerido: `feat(auth): agregar el servicio de sesión con rotación y revocación`

## Fase 3: S1c, concurrencia de la renovación

Depende de la fase 2.

- [x] 3.1 Crear `backend/tests/concurrenciaRenovacionSesion.test.ts` con gate y agregar su ruta en `backend/tests/clasificacion/archivosConBase.ts`: N renovaciones en paralelo con el mismo token terminan todas bien, con tokens distintos y la sesión vigente; una renovación y un `cerrar` en paralelo terminan con la sesión revocada (AUT-018, AUT-022, AUT-025). El servicio ya existe: registrar el resultado de la primera corrida; si pasa de entrada, no declarar un RED que no se observó.
  - Nota de apply: la prueba pasó en la primera corrida (3 de 3); no hubo RED. Se agregó el caso del bloqueo retenido y, quitando `FOR UPDATE` de forma temporal, solo ese caso falló.
- [x] 3.2 Si la prueba falla, corregir `backend/src/modules/auth/sesion.service.ts` (GREEN) y volver a correr. Cerrar con `npm.cmd test` contra `reservas_prueba`.

Commit sugerido: `test(auth): probar la renovación concurrente de la sesión con la base real`

## Fase 4: S2a, rutas de renovación y cierre

Depende de la fase 2.

- [x] 4.1 RED: crear `backend/tests/rutasSesion.test.ts` (`unit`, `supertest` contra `app`, `SesionService` o Prisma simulados). `refresh`: 200 con `{ user, accessToken, refreshToken }` sin `Authorization`; 400 con `errors` ante `refreshToken` ausente, vacío o no texto; 401 con el `detail` exacto, también para un valor de texto nunca emitido (AUT-017).
- [x] 4.2 RED en `backend/tests/rutasSesion.test.ts`: `logout` responde 204 sin cuerpo con token válido, desconocido, sin cuerpo, `{}`, otro tipo o formato y JSON inválido, sin llamar al servicio cuando el cuerpo no sirve; un error del servicio sigue dando 500; el inicio de sesión con JSON inválido no responde 204 (AUT-022, D7).
- [x] 4.3 RED en `backend/tests/rutasSesion.test.ts`: 429 con "Demasiados intentos. Probá de nuevo más tarde." en el fallo 31; las renovaciones exitosas no cuentan; con el límite agotado el login sigue disponible (AUT-023, AUT-010). Aislar el estado del limitador entre casos.
- [x] 4.4 GREEN: agregar `tokenRefrescoSchema` en `backend/src/modules/auth/auth.dto.ts` y los manejadores `refresh` (200) y `logout` (204, con `safeParse(req.body ?? {})`) en `backend/src/modules/auth/auth.controller.ts`. Contrato de la spec para `refresh`: 400 solo ante ausente, vacío o no texto; cualquier otro texto responde 401. El formato `TOKEN_VALIDO` se usa en `logout` para decidir si se llama al servicio (ver "Puntos a confirmar").
- [x] 4.5 [P] GREEN: crear `backend/src/core/middlewares/limitadorRenovacion.ts` (15 minutos, `limit: 30`, `skipSuccessfulRequests: true`, 429 vía `AppError`), con la forma de `backend/src/core/middlewares/limitadorAutenticacion.ts` (read-only). (AUT-023)
- [x] 4.6 GREEN: registrar en `backend/src/modules/auth/auth.routes.ts` la ruta POST refresh con `limitadorRenovacion` y, antes de la ruta POST logout, el middleware de error `absorberCuerpoInvalidoEnLogout` limitado a esa ruta: 204 ante un error de `body-parser` (propiedad `type` de texto) y `next(err)` en otro caso. No tocar `backend/src/app.ts` (read-only).
  - Nota de apply: desviación: un manejador dentro del router no recibe los errores del parser global; `authRoutes` exporta `[router, absorberCuerpoInvalidoEnLogout]` (ver D7). `app.ts` no se tocó.
- [x] 4.7 REFACTOR y cerrar S2a: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`.

Commit sugerido: `feat(auth): exponer la renovación y el cierre de sesión`

## Fase 5: S2b, login y registro abren la sesión

Depende de la fase 4.

- [x] 5.1 RED: ajustar los dobles de Prisma de `backend/tests/authRoles.test.ts` (`$transaction` y tablas de sesión) y exigir `refreshToken` en registro y login (AUT-001, AUT-004); un login con credenciales inválidas no crea sesión (AUT-016).
- [x] 5.2 [P] RED: en `backend/tests/rutasSesion.test.ts`, el registro responde 201 y el inicio de sesión 200 incluyendo `refreshToken`; el rol sigue sin poder fijarse en el registro (AUT-001, AUT-004).
- [x] 5.3 [P] RED: en `backend/tests/sesionPersistente.test.ts`, flujo HTTP completo: login, renovación, nueva renovación, `logout` y `refresh` posterior con 401; dos inicios de sesión dan sesiones independientes; el login borra las sesiones vencidas y revocadas del usuario (AUT-016, AUT-017, AUT-022, D6).
- [x] 5.4 GREEN: en `backend/src/modules/auth/auth.service.ts`, registro y login llaman a `SesionService.crearSesion(tx, usuarioId)` dentro de `prisma.$transaction` y devuelven `refreshToken` junto a la forma actual.
- [x] 5.5 Revisar `backend/tests/validacionReservas.test.ts` y `backend/tests/integration.test.ts`: ajustar solo los dobles o expectativas que rompa el cambio, sin alterar los escenarios.
- [x] 5.6 REFACTOR y cerrar S2b: `npm.cmd run test:unit` (también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`), `npx.cmd tsc --noEmit` y `npm.cmd test` completo contra `reservas_prueba`; las pruebas de pagos, webhook, reserva de invitado y OAuth de Mercado Pago en verde sin modificaciones.

Commit sugerido: `feat(auth): entregar el token de refresco en el registro y el inicio de sesión`

## Fase 6: base de desarrollo (usuario u orquestador)

No la ejecuta `sdd-apply`. Depende de la fase 1 aplicada y verificada. Hacerla antes de levantar el backend de S2b contra la base de desarrollo, porque sin las tablas fallan el login y el registro.

- [x] 6.1 Pedir confirmación explícita al usuario para tocar la base de desarrollo (contenedor `sports_booking_postgres`, puerto 5433). Sin ese sí, no continuar.
- [x] 6.2 Respaldar la base con `pg_dump` dentro del contenedor y copiar el archivo con `docker.exe cp` a la carpeta de respaldos fuera del repositorio; comprobar que el archivo existe y no está vacío.
- [x] 6.3 Con el respaldo hecho, aplicar `npx.cmd prisma migrate deploy` en la base de desarrollo (sin `db seed` ni `migrate reset`) y comprobar con `prisma migrate diff` que no queda diferencia.
  - Observado (2026-12-03): confirmado por el usuario; respaldo `respaldos/antes-sesion-2026-12-03.dump` (34 KB, 10 entradas de datos); `migrate deploy` aplicó `20261203120000_sesiones_usuario` en `localhost:5433`; antes y después: 2 usuarios, 23 reservas y 3 canchas. `prisma migrate diff --from-schema-datasource --to-schema-datamodel --exit-code` respondió "No difference detected" (salida 0).

## Fase 7: S3, cliente

Depende de la fase 5 (contrato del backend). Sin pruebas automáticas en el frontend (cambio `calidad-ci`). Si la unidad supera 400 líneas, partirla en dos commits: 7.1 solo (módulo sin consumidores) y 7.2 a 7.7. No separar el interceptor del contexto y del login: el ingreso quedaría roto entre commits.

- [x] 7.1 Crear `frontend/src/api/sesion.ts` (D10, D11): `SesionGuardada`, `ResultadoRenovacion`, `leerSesion` (limpia las tres claves si falta una, no parsea o el rol no es vigente), `guardarSesion`, `limpiarSesion`, `renovarSesion` (promesa compartida, candado `navigator.locks` "sesion-renovacion" con ejecución directa si no existe, instancia de axios sin interceptores, no resucitar una sesión cerrada, solo 400 o 401 limpia; red, 5xx y 429 conservan), `cerrarSesionEnServidor` y `suscribirCambios` (`storage` y `sesion-cambiada`). (AUT-012, AUT-024, AUT-025, AUT-026, AUT-027)
  - Nota de apply: desviación: `leerSesion` (limpia restos) se usa solo al restaurar; se agregó `consultarSesion` (no escribe) para los cambios de otra pestaña, el interceptor y la renovación, porque otra pestaña puede verse a medio escribir. Si la sesión guardada cambió durante la renovación pero es del mismo usuario, el resultado es `renovada` y no se pide el cierre, para no revocar la sesión compartida cuando falta `navigator.locks`.
- [x] 7.2 Reescribir los interceptores de `frontend/src/api/axios.ts` (D12): `Authorization` desde `leerSesion` sin las lecturas viejas; interceptor de respuestas que renueva y reintenta una vez solo ante 401 de un pedido con `Authorization`, fuera de las rutas de autenticación (auth) y no reintentado, sin reintentar si cambió el usuario; campos propios tipados con `declare module "axios"`. (AUT-013, AUT-025)
- [x] 7.3 Actualizar la firma de `login` en `frontend/src/context/authContextDef.ts` para recibir `{ accessToken, refreshToken, user }`.
- [x] 7.4 Adaptar `frontend/src/context/AuthContext.tsx` (D13): estado inicial desde `leerSesion`, suscripción en `useEffect` con `setState` solo en el manejador, `isAuthenticated` con los dos tokens y el usuario, `logout` que limpia primero lo local y después llama al servidor sin esperar. (AUT-012, AUT-014, AUT-026, AUT-027)
- [x] 7.5 [P] En `frontend/src/pages/LoginPage.tsx`, pasar `refreshToken` a `login` y navegar con `replace` a `state.from` (ruta interna que empieza con barra y no es la de ingreso) o a la raíz, con tipo explícito; conservar los mensajes de error. (AUT-012)
- [x] 7.6 [P] Verificar `frontend/src/components/Navbar.tsx`: cambiarlo solo si la firma de `logout` lo exige. (AUT-026)
- [x] 7.7 Cerrar S3: `npm.cmd run lint` y `npm.cmd run build` en `frontend/` sin errores.
  - Observado: `npm.cmd run lint` sin errores y `npm.cmd run build` correcto. S3 quedó en unas 370 líneas: un solo commit.

Commit sugerido: `feat(frontend): renovar la sesión automáticamente y cerrarla en el servidor`

## Fase 8: prueba manual en el navegador (orquestador)

Depende de la fase 7. Backend contra `reservas_prueba` con la semilla recargada (o contra la base de desarrollo solo si la fase 6 está hecha). Para simular el vencimiento, reemplazar `token` en `localStorage` por un valor inválido.

- [x] 8.1 Ingreso directo desde la página de ingreso va a la raíz; quien fue redirigido desde Mis reservas vuelve a Mis reservas; con credenciales inválidas muestra el error sin intentar renovar. (AUT-012, AUT-013)
  - Observado (2026-12-03, backend contra `reservas_prueba`): las credenciales inválidas muestran el error sin llamar a `refresh`; quien fue redirigido desde Mis reservas vuelve ahí; el ingreso directo va a la raíz.
- [x] 8.2 Con el token de acceso inválido, el panel de administración carga sin cortar la sesión y la red muestra una sola llamada a `refresh` para varias peticiones. (AUT-013, AUT-025)
  - Observado (2026-12-03, backend contra `reservas_prueba`): con el token inválido el panel cargó; 6 respuestas 401, una sola llamada a `refresh` (200) y reintento correcto.
- [x] 8.3 Dos pestañas: ambas siguen con sesión al renovar a la vez; la renovación se refleja en la otra; cerrar sesión en una redirige la otra a la página de ingreso. (AUT-025, AUT-027)
  - Observado (2026-12-03, backend contra `reservas_prueba`): con dos pestañas renovando a la vez hubo una sola llamada a `refresh` y ambas siguieron con sesión; cerrar sesión en una llevó la otra al ingreso.
- [x] 8.4 Sesión revocada en la base: la siguiente petición limpia las tres claves y redirige a la página de ingreso conservando el origen. (AUT-024)
  - Observado (2026-12-03, backend contra `reservas_prueba`): con las sesiones revocadas en la base, la petición siguiente borró las claves, redirigió al ingreso con origen `/admin` y al reingresar volvió ahí.
- [x] 8.5 Backend apagado: la sesión se conserva ante la falla de renovación y el cierre de sesión igual limpia las claves. (AUT-024, AUT-026)
  - Observado (2026-12-03, backend contra `reservas_prueba`): con el backend apagado la sesión se conservó; cerrar sesión borró las claves.
- [x] 8.6 Sesión guardada sin `refreshToken` o con rol anterior se limpia al cargar; cerrar sesión desde la barra llama a `logout` con 204. (AUT-012, AUT-026)
  - Observado (2026-12-03, backend contra `reservas_prueba`): la sesión sin `refreshToken` y la de rol anterior se limpiaron al cargar; cerrar sesión llamó a `logout` con 204. Observado aparte: después de un cierre voluntario en `/admin`, el ingreso siguiente vuelve a `/admin` y no a la raíz.
- [x] 8.7 Renovación en vuelo (red lenta) con cierre de sesión en el medio: no queda ningún token guardado; con renovación 429 la sesión se conserva; un cambio de rol en la base se refleja sin recargar. (AUT-024, AUT-026)
  - Observado (2026-12-03, backend contra `reservas_prueba`): con la renovación demorada y cierre en el medio no quedó ninguna clave; con 429 la sesión se conservó; un cambio de rol en la base quedó en `user` sin recargar.

## Fase 9: S4, documentación

Puede adelantarse; solo 9.1 y 9.3 describen comportamiento ya implementado y conviene cerrarlas al final.

- [x] 9.1 [P] Reescribir la sección "Rotación de `JWT_SECRET`" de `docs/operacion/variables-entorno.md`: rotar invalida los tokens de acceso pero ya no cierra las sesiones (el cliente renueva y obtiene uno firmado con el secreto nuevo). Documentar cómo cerrar todas las sesiones por SQL (`UPDATE sesiones_usuario SET revocada_en = now() WHERE revocada_en IS NULL;`) y que un token de acceso emitido vale hasta 15 minutos.
- [x] 9.2 [P] Reescribir entera la observación 12 de `openspec/specs/reservas/spec.md`, porque todas sus afirmaciones están desactualizadas. Verificar contra `frontend/src/pages/MyBookingsPage.tsx` (read-only) y describir: rótulo propio por estado (Pendiente, Confirmada, Cancelada, Jugada); hora y minutos con métodos UTC; fecha con `timeZone: "UTC"`; "Cancelar" solo en `PENDING` o `CONFIRMED` no iniciadas, comparando con la hora del negocio (RES-021). Observado además: el tipo de estado de la página no incluye `EXPIRED`; registrarlo solo como hecho, sin corregir código. No tocar otras observaciones ni requisitos.
- [x] 9.3 [P] Agregar a `docs/producto/glosario.md` "Sesión" y "Token de refresco", y distinguir el token de acceso (JWT) de la entrada existente "Token de acceso" de la reserva de invitado.
- [x] 9.4 [P] Actualizar la fila del módulo `auth` en el mapa de módulos de `.claude/skills/dominio-reservas/SKILL.md` (sesión, renovación y cierre).
- [x] 9.5 [P] Revisar la fila `sesion-persistente` de `docs/producto/hoja-de-ruta.md` (ya modificada sin commitear): dejar el estado real; "hecho" corresponde al archivar.
- [x] 9.6 Cerrar S4 releyendo los textos contra el código. La delta de `autenticacion` y sus observaciones 2, 3 y 5 se fusionan en `sdd-archive`, no aquí.

Commit sugerido: `docs(auth): documentar la sesión persistente y corregir la observación de Mis reservas`

## Fase 10: verificación final

- [x] 10.1 En `backend/`: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba` (semilla recargada) y `npx.cmd tsc --noEmit`; en `frontend/`: `npm.cmd run lint` y `npm.cmd run build`. Registrar los resultados observados.
  - Observado (2026-12-03): semilla recargada; `tsc` sin errores; `test:unit` 866 de 866 en 45 archivos con `DATABASE_URL` inalcanzable; `npm test` 1074 de 1074 en 61 archivos contra `reservas_prueba`; lint y build del frontend con salida 0.

## Puntos a confirmar

1. Diferencia entre diseño y spec en `refresh`: el diseño valida `refreshToken` con `TOKEN_VALIDO` en el DTO (un texto mal formado daría 400); AUT-017 reserva el 400 para ausente, vacío o no texto, y exige 401 para un valor nunca emitido. Las tareas 4.1 y 4.4 siguen la spec.
2. Pronóstico mayor que el de la propuesta (unas 1.050 líneas), sobre todo por las pruebas. S1b se separó de S1c y S2 se partió en S2a y S2b para respetar las 400 líneas.

Antes de S1a se sugiere un commit de la planificación: `docs(openspec): planificar sesion-persistente`
