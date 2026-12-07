# Tareas: registro-jugadores

Base: `desarrollo` en `42b47b6`. Fuentes: `proposal.md`, `design.md` y `specs/` de este cambio.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas) | 720-1000 en total |
| Riesgo contra el presupuesto de 400 | Alto para el total; bajo o medio por tramo |
| PR encadenados recomendados | Sí (como tramos de commits en `desarrollo`, sin PR) |
| División sugerida | T1, T2, T3a, T3b |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

La cadena ya está resuelta (`stacked-to-main`: commits secuenciales en `desarrollo`, sin ramas ni PR). Lo pendiente de confirmar antes de aplicar es la división en cuatro tramos.

| Tramo | Fase | Líneas previstas | Riesgo | Nota |
|---|---|---|---|---|
| T1 | 1 | 280-380 | Medio | Dos tercios son pruebas. Si supera unas 400, se commitea primero la extracción (tareas 1.3 y 1.4) y después la validación |
| T2 | 2 | 90-150 | Bajo | |
| T3a | 3 | 90-140 | Bajo | |
| T3b | 4 | 260-330 | Bajo | `RegistroPage` es casi todo el tramo |

T3 se divide porque su pronóstico conjunto (360-440) puede superar las 400 líneas. T3a no enlaza a ninguna página que todavía no exista.

### Suggested Work Units

| Unidad | Objetivo | Commit | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | El registro valida, exige teléfono y no responde 500 | `fix(auth): validar el registro del jugador y exigir el teléfono` | `npx.cmd vitest run tests/registroJugador.test.ts` | `registroConcurrente.test.ts` contra `reservas_prueba` | `core/validacion/telefono.ts`, `core/errors/unicidad.ts`, `auth.dto.ts`, `auth.service.ts`, `public.dto.ts`, `negocio.service.ts` y sus pruebas |
| T2 | El dueño ve el teléfono y el WhatsApp del jugador con cuenta | `feat(panel): mostrar el teléfono y el WhatsApp del jugador con cuenta` | `npx.cmd vitest run tests/respuestasListaBlanca.test.ts` | Panel en `vite preview` (4173) con backend en 3100 | `vistaAdmin.ts`, su prueba y `AdminDashboard.tsx` |
| T3a | Volver a la página de origen y mostrar el nombre real | `feat(auth): volver a la página de origen al ingresar y mostrar el nombre` | `npm.cmd run lint` y `npm.cmd run build` | Ingreso desde la barra en la página de un negocio | `utils/ingreso.ts`, `utils/telefono.ts`, `LoginPage`, `BookingsPage`, `Navbar` y `types/index.ts` |
| T3b | El visitante crea su cuenta desde la web | `feat(auth): agregar la página de registro del jugador` | `npm.cmd run lint` y `npm.cmd run build` | Escenarios de AUT-031 y AUT-012 en el navegador | `RegistroPage.tsx`, la ruta, los dos enlaces "Crear cuenta" y la hoja de ruta |

### Orden y dependencias

- Aplicación secuencial con un solo escritor: T1, T2, T3a y T3b.
- Sin dependencia de código entre sí (podrían ir en paralelo solo con árboles de trabajo separados, que no se usan): T1, T2 y T3a.
- T3b depende de T1 (el servidor exige `phone`) y de T3a (utilidades de ingreso y de teléfono).
- Dentro de cada tramo de backend, el orden es RED, GREEN, REFACTOR.

### Entorno de verificación

- Comandos: `npm.cmd`, `npx.cmd` y `docker.exe`. No se leen archivos de entorno.
- Pruebas con base: solo `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea con `postgresql://prueba:prueba@localhost:5434/reservas_prueba`, después de `npx.cmd prisma migrate deploy` y `npx.cmd prisma db seed`.
- Navegador, sin tocar los servidores abiertos: backend en 3100 (`PORT=3100`, `FRONTEND_URL=http://localhost:4173` y la `DATABASE_URL` anterior, `npm.cmd run dev`); frontend con `VITE_API_URL=http://localhost:3100/api/v1`, `npm.cmd run build` y `npm.cmd run preview -- --port 4173`.

## Fase 1: T1, validación del registro (backend, TDD estricto)

- [x] 1.1 (usuario) Commitear los artefactos de planificación de `openspec/changes/registro-jugadores/` (mensaje sugerido: `docs(openspec): planificar registro-jugadores`).
- [x] 1.2 Línea de base desde `backend`: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`; anotar el resultado antes de cambiar código.
- [x] 1.3 Refactor sin cambio de comportamiento (D1): crear `backend/src/core/validacion/telefono.ts` con `normalizarTelefono` y `telefonoSchema(campo)`; en `backend/src/modules/public/public.dto.ts` usar `telefonoSchema("guestPhone")` y reexportar `normalizarTelefono`. En verde y sin editarlas: `backend/tests/datosInvitado.test.ts` (read-only) y `backend/tests/reservaInvitadoCrear.test.ts` (read-only). (RES-024)
- [x] 1.4 Refactor sin cambio de comportamiento (D4): mover `violaUnicidadDe` a `backend/src/core/errors/unicidad.ts` y quitarla de `backend/src/modules/negocios/negocio.service.ts`, que pasa a importarla. `tsc` y `test:unit` en verde.
- [x] 1.5 RED de esquema en `backend/tests/registroJugador.test.ts` (nuevo, proyecto unit): correo `"  Juan@Example.COM "` aceptado como `juan@example.com`; `firstName` o `lastName` igual a dos espacios o a `" a "` rechazado; nombres de 101 y correo de más de 255 rechazados, de 100 aceptados; `phone` ausente, `abc`, de 5 y de 16 dígitos rechazado con mensajes que nombran `phone`; formato libre normalizado a `5491155551234`; contraseña de 72 bytes aceptada, de 73 bytes y de 38 caracteres con 74 bytes rechazada; alta de dueño con 73 bytes rechazada con el mismo mensaje que el registro; `loginSchema` acepta más de 72 bytes. Registrar los fallos observados. (AUT-002, AUT-004, NEG-007)
- [x] 1.6 RED de servicio y HTTP en `backend/tests/registroJugador.test.ts`, con Prisma simulado: `P2002` con `target` `["email"]` lanza `ConflictError` "El correo electrónico ya se encuentra en uso"; otro `P2002` se relanza; con supertest, valores largos y teléfono inválido responden 400 con `errors` (no 500) sin crear el usuario, y un registro válido responde 201 guardando el teléfono normalizado. (AUT-001, AUT-002)
- [x] 1.7 RED con base en `backend/tests/registroConcurrente.test.ts` (nuevo), agregado a `ARCHIVOS_CON_BASE` en `backend/tests/clasificacion/archivosConBase.ts`: dos registros simultáneos con el mismo correo dan un 201, un 409 y una sola cuenta; una cuenta creada por Prisma con contraseña de más de 72 bytes inicia sesión con 200. Limpiar los datos creados. El segundo caso ya pasa hoy (resguardo); si la carrera no falla en la corrida RED, anotarlo sin declarar un RED. (AUT-001, AUT-002)
- [x] 1.8 GREEN (D2 y D3) en `backend/src/modules/auth/auth.dto.ts`: `trim()` antes de validar, máximos 255 y 100, `telefonoSchema("phone")` y máximo de 72 bytes en `contrasenaSchema`, con los textos de D2 y D3 de `design.md`. `loginSchema` no cambia.
- [x] 1.9 GREEN (D4) en `backend/src/modules/auth/auth.service.ts`: conservar la consulta previa y traducir el `P2002` del correo a `ConflictError` alrededor de la transacción.
- [x] 1.10 Agregar `phone` a los registros de `backend/tests/authRoles.test.ts`, `backend/tests/rutasSesion.test.ts`, `backend/tests/sesionPersistente.test.ts` y `backend/tests/slugNegocio.test.ts` (en este último, para que la comparación de mensajes no pase solo por la falta del teléfono).
- [x] 1.11 REFACTOR y verificación del tramo: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba`, `npx.cmd tsc --noEmit`; las dos pruebas del invitado sin cambios en el diff; contar las líneas del tramo.
- [x] 1.12 (usuario) Commit de T1.

## Fase 2: T2, teléfono del jugador en el panel

- [x] 2.1 RED en `backend/tests/respuestasListaBlanca.test.ts`: el usuario simulado incluye `phone`, las claves esperadas son `email`, `firstName`, `id`, `lastName` y `phone`, y el `select` exige `phone: true`; agregar el caso de dueño sin teléfono (`user.phone` nulo). Registrar el fallo observado. (ADM-008, RES-013, RES-016)
- [x] 2.2 GREEN en `backend/src/modules/bookings/vistaAdmin.ts`: `phone: true` en `incluirParaVistaAdmin` y comentario actualizado (cinco campos). `npm.cmd run test:unit` y `npx.cmd tsc --noEmit` en verde.
- [x] 2.3 En `frontend/src/pages/AdminDashboard.tsx`: `phone` del usuario como `string | null`, función `contactoDeReserva` (D6) y `BotonWhatsApp` que recibe `contacto` y `reserva`. La reserva cuyo `userId` es el del usuario con sesión no tiene contacto (D5). (ADM-016)
- [x] 2.4 En `frontend/src/pages/AdminDashboard.tsx`: la grilla del día y "Todas las Reservas" muestran `contacto.telefono` y el botón también en reservas con cuenta, sin marca de invitado. (ADM-016)
- [x] 2.5 Verificación: `npm.cmd run lint` y `npm.cmd run build` en `frontend`; `npm.cmd test` contra `reservas_prueba`.
- [x] 2.6 Prueba manual (ADM-016): jugador con teléfono (teléfono y enlace que empieza con el número en `wa.me`, en grilla e historial); teléfono guardado con símbolos; cuenta con `phone` nulo en `reservas_prueba` (sin teléfono ni botón); carga manual del propio dueño con teléfono (sin teléfono ni botón); invitado sin cambios. **Resultado (2026-12-07, backend 3100 contra `reservas_prueba` y `vite preview` 4173):** correcto en los cinco casos; invitado sin cambios verificados con una reserva insertada por SQL.
- [x] 2.7 (usuario) Commit de T2.

## Fase 3: T3a, origen del ingreso y nombre en la barra

- [x] 3.1 Crear `frontend/src/utils/ingreso.ts` (D7): `EstadoIngreso`, `destinoTrasIngresar` (excluye las rutas de ingreso y de registro) y `estadoHaciaIngreso`. (AUT-012)
- [x] 3.2 Crear `frontend/src/utils/telefono.ts` (D8) y usarlo en `frontend/src/pages/BookingsPage.tsx` sin cambiar el mensaje ni el valor enviado. (AUT-031, RES-020)
- [x] 3.3 En `frontend/src/pages/LoginPage.tsx`, reemplazar la función local y su tipo por los de la utilidad de ingreso. (AUT-012)
- [x] 3.4 En `frontend/src/components/Navbar.tsx`: "Iniciar Sesión" pasa `estadoHaciaIngreso(location)` y se muestran `firstName` y `lastName`; el cierre de sesión no cambia. (AUT-012, AUT-026, AUT-031)
- [x] 3.5 En `frontend/src/types/index.ts`, dejar `User` como `id`, `email`, `firstName`, `lastName` y `role` (D9).
- [x] 3.6 Verificación: `npm.cmd run lint`, `npm.cmd run build` y prueba manual: ingreso desde la página de un negocio vuelve a ella; ingreso abriendo el login directamente va a la raíz; redirección desde "Mis Reservas" vuelve ahí; tras cerrar sesión en el panel el ingreso va a la raíz; la barra muestra el nombre también al recargar; la reserva de invitado envía el teléfono como antes. **Resultado (2026-12-07):** correcto; lint y build sin errores.
- [x] 3.7 (usuario) Commit de T3a.

## Fase 4: T3b, página de registro

- [x] 4.1 Crear `frontend/src/pages/RegistroPage.tsx` (D9): seis campos obligatorios, prefijo "+54 9" a la vista, aviso "El negocio verá este número", validación previa de contraseñas iguales y 10 dígitos sin enviar el pedido, errores con `mensajeDeError` conservando lo escrito, `login(data)` y navegación al destino con `replace`, enlace al ingreso que conserva el origen y sin redirección cuando ya hay sesión. (AUT-031, AUT-012)
- [x] 4.2 En `frontend/src/App.tsx`, agregar la ruta de registro antes de la ruta por slug. (AUT-031)
- [x] 4.3 En `frontend/src/components/Navbar.tsx` y `frontend/src/pages/LoginPage.tsx`, agregar "Crear cuenta" (solo sin sesión en la barra) con `estadoHaciaIngreso(location)`; ajustar la barra si no entra en ancho de móvil. (AUT-031, AUT-012)
- [x] 4.4 En la fila 9 de `docs/producto/hoja-de-ruta.md`, escribir que el registro no se ofrece a negocios reales hasta `politica-cobro` (N.º 11).
- [x] 4.5 Verificación: `npm.cmd run lint` y `npm.cmd run build` en `frontend`.
- [x] 4.6 Prueba manual de AUT-031: registro válido con "11 5555 1234" (se envía 5491155551234, queda con sesión); contraseñas distintas y teléfono de 8 dígitos sin pedido; 409; 400 con mensajes por campo; 429 al agotar los intentos (reiniciar después el backend de 3100); usuario con sesión que abre el registro sin ser redirigido; barra en ancho de móvil. **Resultado (2026-12-07):** correcto, incluido 429; barra sin desborde a 360 px, con y sin sesión.
- [x] 4.7 Prueba manual de AUT-012: registro desde la página de un negocio vuelve a ella; registro abierto directamente va a la raíz; el origen se conserva entre ingreso y registro por enlaces y barra; tras cerrar sesión en el panel, "Crear cuenta" desde el login y registrarse lleva a la raíz; una redirección posterior fija un origen nuevo. **Resultado (2026-12-07):** correcto.
- [x] 4.8 (usuario) Commit de T3b. **Resultado:** commiteado en `8d6cd91`.

## Fase 5: Cierre del cambio

- [x] 5.1 Verificación completa: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba` (con la semilla recargada), `npx.cmd tsc --noEmit` en `backend`; `npm.cmd run lint` y `npm.cmd run build` en `frontend`. **Resultado (2026-12-07):** `tsc` sin errores, `test:unit` 970 de 970, `npm test` 1251 de 1251, lint y build correctos.
- [x] 5.2 Revisar los criterios de éxito de `openspec/changes/registro-jugadores/proposal.md` (read-only) contra la evidencia observada; después sigue `sdd-verify`. Las observaciones 1, 8 y 10 de `autenticacion` se editan al archivar, según las "Indicaciones para el archivo" de la delta. **Resultado (2026-12-07):** criterios de éxito de la propuesta cubiertos por las pruebas y la prueba manual; falta `sdd-verify`.

## Nota pendiente (fuera de alcance, sin tarea)

En el módulo `negocios`, `negocio.dto.ts` mide `firstName` y `lastName` del dueño antes de recortar los espacios (un nombre formado por espacios pasa la validación y se guarda vacío) y su correo no tiene máximo de longitud (la columna admite 255). NEG-007 no cambia en este punto; queda para un cambio posterior.
