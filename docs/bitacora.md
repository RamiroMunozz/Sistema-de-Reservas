# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo` y `origin/desarrollo` en `15ca14f`; `main` y `origin/main` en `7523218` (verificado el 2026-12-03). Sin commitear al cierre: esta bitácora, la hoja de ruta y `openspec/changes/correccion-sesion/`.
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 36, autenticacion 27, administracion 22, canchas 15, pagos 29, negocios 23), con `sesion-persistente` fusionado.
- **Cambios SDD:**
  - `specs-base` hecho y archivado en `openspec/changes/archive/2026-12-03-specs-base/`.
  - Archivados en `openspec/changes/archive/`: `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `anticipacion-reserva` y `sesion-persistente` (2026-12-03).
  - `sesion-persistente` (N.º 8) archivado el 2026-12-03, 55 de 55 tareas (ver `archive-report.md`).
  - En curso: `correccion-sesion`, con exploración, propuesta aprobada, delta spec (`autenticacion`: AUT-028 a AUT-030 nuevos; AUT-012, 016, 019, 023, 025 y 026 modificados) y diseño (D1 a D7, sin migración). Faltan las tareas, el apply, la verificación y el archivo.
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): con la migración `20261203120000_sesiones_usuario` aplicada el 2026-12-03, después del respaldo `D:/USUARIO/Desktop/SistemaReserva/respaldos/antes-sesion-2026-12-03.dump` (34 KB). Sin la cuenta `SUPER_ADMIN` (no se recargó la semilla).
  - Base descartable `reservas_prueba` (puerto 5434): encendida, con la semilla recargada al cerrar el 2026-12-03.
- **Pruebas:** 2026-12-03, con las dependencias actualizadas: `tsc` sin errores, `test:unit` 866 de 866 y lint y build del frontend correctos. La última corrida local de `npm test` es la de `79dfeee` (1074 de 1074); sobre `15ca14f` la cubre la CI.
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. En verde sobre `15ca14f` (corrida 47231989511).
- **Revisión de Gentle AI:** `7523218..15ca14f` aprobada y reconocida, con la advertencia no bloqueante R3-001 (probar el frontend en el navegador con las dependencias nuevas). Los commits `0f3f9ca` y `79dfeee` siguen sin revisión. Un rango mayor a unas 2.100 líneas excede el límite del revisor.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000. Resuelve D7. `BACKEND_URL` ya apunta ahí.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `REVOCADA` (el vendedor de prueba `2723328872` quitó el permiso como prueba). Hay que reconectar para seguir probando. R1 y R2 verificadas.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía (cadena vacía, no ausente) impide el arranque: la validación solo omite la variable si no está definida.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; `.env.example` y `backend/.env.example` los actualizó el usuario a mano.
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos. CodeGraph actualizado a v1.6.7; este repositorio no tiene índice (`.codegraph/`).
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM, renovación bajo `pg_advisory_xact_lock(3, hashtext(idNegocio))`, flujo OAuth del dueño); cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle.

## Próximo paso

0. Commitear los artefactos de `correccion-sesion`, la hoja de ruta y esta bitácora.
1. `correccion-sesion`: correr las tareas (`/gentle-sdd-continue correccion-sesion`). Pronóstico de 310 a 495 líneas: decidir el corte antes del apply (preflight de la sesión: interactivo, híbrido y preguntar si hay riesgo; se vuelve a preguntar en la sesión nueva). Aceptar o no que el 429 del cupo cuente como intento fallido del limitador por IP.
2. Segundo cambio de correcciones: pertenencia, respuestas y página del invitado (multi-tenant W6, S3, S6 y el 403; reserva-invitado W3, W4 y `POST /bookings/admin/create`), más specs desactualizadas (RES-020, RES-030, ADM-011, PAG-024), detalles del panel, pruebas faltantes y dependencias de desarrollo.
3. Tercer cambio de correcciones: Mercado Pago (carrera entre `desconectar` y el callback, tope de `state`, webhook con 502, pagos de la cuenta anterior y rotación de la clave). El inventario y las decisiones pendientes de los puntos 2 y 3 están en `openspec/changes/correccion-sesion/exploration.md`, "Segunda pasada".
4. Antes de integrar en `main`: prueba rápida del frontend en el navegador (R3-001).
5. `registro-jugadores` (N.º 9): página `/registro` y botón "Crear cuenta" sobre `POST /auth/register`, solo para jugadores; máximos de longitud en `auth.dto.ts`; corregir el nombre en blanco de la barra (`Navbar.tsx` usa `name`).
6. `edicion-canchas` (N.º 10): editar todos los datos desde el panel, desactivar y reactivar; `GET /admin/complexes` debe devolver también las inactivas; decidir si S3 pasa al segundo cambio de correcciones.
7. `politica-cobro` (N.º 11), con la reserva con cuenta que nace `CONFIRMED` sin pago. Antes de ofrecer el sistema: probar el reembolso directo con una cuenta real, verificar `expires_in` y revisar los textos de `SeccionMercadoPago.tsx`.
8. Pruebas del frontend en `calidad-ci` (N.º 14).
9. Reinstalar Git en `D:\Git` y borrar `~/.bashrc` y `~/.bash_profile`. Decidir si se borra la rama `respaldo-be522a4` (frente a `bea286a` solo difiere en versiones anteriores de la bitácora y la hoja de ruta).

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

### 2026-12-03 (última): pendientes previos y planificación de `correccion-sesion`

- **Objetivo:** corregir lo pendiente antes de `registro-jugadores`.
- **Hecho:**
  - `specs-base` archivado en `openspec/changes/archive/2026-12-03-specs-base/`.
  - `npm audit` de producción en 0 en backend y frontend (solo cambian los `package-lock.json`).
  - Revisión de Gentle AI de los dos commits, aprobada; CI en verde.
  - Dos exploraciones con el inventario de todo lo abierto, y propuesta, delta spec y diseño de `correccion-sesion`.
- **Decisiones:**
  - Las correcciones se integran en tres cambios: sesión; pertenencia, respuestas y página del invitado; Mercado Pago.
  - Cupo de 30 renovaciones cada 15 minutos por sesión, sin limitador extra por IP.
  - Máximo de 10 sesiones activas; se cierra la de actividad más vieja.
  - Respuesta perdida: anular solo los reemplazos de más de 60 segundos.
  - Tras un cierre voluntario, esa pestaña ingresa a `/`; las demás quedan como hoy.
- **Hallazgos:**
  - Sin Web Locks, dos recuperaciones de respuesta perdida pueden dejar guardado un token anulado y revocar la sesión.
  - Los tokens nunca usados no se purgan y los ingresos exitosos no tenían tope.
  - La causa del regreso a la página anterior es que React Router aplica la navegación en `startTransition` y `ProtectedRoute` redirige antes.
  - `npm install` sigue reportando vulnerabilidades de desarrollo (4 en backend, 12 en frontend).
- **Commits:** del usuario, `8bfd8d3` y `15ca14f`, publicados en `desarrollo`.

### 2026-12-03 (noche): puesta al día y actualización de CodeGraph

- **Objetivo:** retomar el contexto.
- **Hecho:**
  - Puesta al día: sin cambios SDD activos; lo del 2026-12-03 ya está integrado en `main`.
  - CodeGraph actualizado por el usuario de v1.6.2 a v1.6.7.
- **Decisiones:** ninguna.
- **Hallazgos:**
  - La actualización de CodeGraph agregó una sección al `CLAUDE.md` global que indica omitir CodeGraph si no hay `.codegraph/`; contradice la sección anterior, que manda inicializarlo.
  - npm no pudo borrar una carpeta temporal de la versión anterior (EPERM, `node.exe` en uso).
  - No se tocó código ni se corrieron pruebas.
- **Commits:** ninguno en la sesión.

### 2026-12-03 (cierre): `sesion-persistente` completo

- **Objetivo:** que el panel no pierda la sesión.
- **Hecho:**
  - SDD completo con TDD estricto en el backend: tablas de sesión, token de refresco con rotación, renovación y cierre, y cliente con una sola renovación compartida.
  - Migración aplicada en desarrollo con respaldo previo; escenarios de sesión probados en el navegador.
  - Revisión de Gentle AI con cuatro revisores, aprobada; se corrigió la renovación sin tiempo máximo (corte a los 10 segundos, AUT-024).
  - Cambio archivado y verificación completa del cierre en verde.
- **Decisiones:** la sesión vence a los 30 días sin uso, sin máximo absoluto; el token de refresco queda en `localStorage` hasta `despliegue`; la renovación con un negocio inactivo se comporta como el ingreso.
- **Hallazgos:**
  - En Express 5, un manejador de error del router no recibe los errores del `express.json()` global.
  - El revisor nativo excede su contexto con rangos de unas 2.300 líneas o más.
  - Los limitadores están en memoria: reiniciar el backend los reinicia.
- **Commits:** del usuario, de `161d17d` a `79dfeee`, publicados en `desarrollo` con la CI en verde.

### 2026-12-03: `anticipacion-reserva` completo y plan de cuatro cambios

- **Objetivo:** corregir los problemas detectados al usar el sistema antes de `politica-cobro`.
- **Hecho:**
  - Plan aprobado: `anticipacion-reserva`, `sesion-persistente`, `registro-jugadores` y `edicion-canchas` (hoja de ruta N.º 7 a 10).
  - `anticipacion-reserva` con SDD y TDD estricto: reserva hasta 1 hora antes para jugadores e invitados, turno no iniciado para el dueño, comparaciones en hora de Buenos Aires y métricas con el mes local.
  - Pruebas completas del sistema, revisión de Gentle AI, verificación SDD (0 críticos) y fusión de las specs.
- **Decisiones:** sesión con token de refresco; registro solo de jugadores; los horarios y la duración del turno quedan para un cambio posterior; preflight SDD interactivo, híbrido y "preguntar si hay riesgo".
- **Hallazgos:**
  - Los turnos se cerraban 3 horas antes por comparar la hora del negocio con el instante real.
  - La sesión se pierde porque el token vence a los 15 minutos del inicio, sin renovación ni manejo del 401.
  - No hay pantalla de registro; el panel no permite editar canchas aunque la API sí.
  - En Git Bash de este equipo, el prefijo `TZ=...` no llega a Node.
  - Con archivos nuevos sin seguimiento, `review start` puede exigir `--untracked-scope=exclude` con el inventario esperado.
  - El clasificador de permisos denegó al agente el traslado de la carpeta del cambio al archivo; se hizo después con `git mv`, a pedido del usuario.
- **Commits:** del usuario, `802b163` y `d0aef5e` (sin formato Conventional Commits), publicados en `desarrollo` con la CI en verde.

### 2026-12-02 (cierre): pagos reales de prueba, NEG-023 y archivo de `mercadopago-por-negocio`

- **Objetivo:** terminar las pruebas manuales y cerrar el cambio.
- **Hecho:**
  - Aplicación nueva con cuenta Marketplace, OAuth y dos pagos confirmados por webhook.
  - Corrección de NEG-023 con TDD: un segundo 401 tras renovar se registra y se propaga sin revocar la conexión.
  - Desconexión, reconexión y permiso quitado desde Mercado Pago, correctos (`REVOCADA`, `renovacion_rechazada`).
  - Panel con negocio inactivo y con otro negocio, verificado en la base descartable.
  - Pruebas completas, CI en verde, specs fusionadas y cambio archivado.
- **Decisiones:** el reembolso directo por API queda como pendiente aceptado; la revisión de Gentle AI se omitió tres veces por decisión del usuario, así que la corrección de NEG-023 no tuvo revisión independiente.
- **Hallazgos:** el permiso se quita en `mercadopago.com.ar/account/security/applications/connections`; con `npx.cmd`, detener la tarea puede dejar vivo el proceso de Node.
- **Commits:** `9633c21`, `a69667c`, `1d20a98` y `be818e2`, hechos por el agente (el usuario pidió "hazlo todo tu") e integrados en `main`. El cierre de la bitácora queda sin commitear.

### 2026-12-02 (tarde): Túnel, aplicación de Mercado Pago y conexión OAuth real

- **Objetivo:** avanzar con los pasos manuales de `mercadopago-por-negocio`.
- **Hecho:**
  - Túnel de ngrok con dominio fijo y `BACKEND_URL` configurada.
  - Aplicación de Mercado Pago creada y configurada; cuentas de prueba de vendedor y comprador.
  - Backend y frontend levantados, sin el aviso de variables faltantes.
  - T-3.9 parcial: conexión OAuth real del vendedor de prueba, correcta (R2 verificada).
  - T-7.6 parcial: se creó la reserva de invitado y se llegó al checkout; el pago fue rechazado.
- **Decisiones:**
  - Túnel con ngrok y dominio estático gratuito (D7).
  - Checkout Pro con Preferences (no Orders), que es lo que usa el código.
- **Hallazgos:**
  - Los valores del `.env` con `<>` provocan `{"error":"Invalid request parameters"}` en `auth.mercadopago.com`.
  - El plan gratuito de ngrok exige la versión 3.30.0 o superior; winget instaló la 3.3.1 y se arregló con `ngrok update`. El ejecutable no queda en el PATH: está en la carpeta de paquetes de WinGet (`Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe`).
  - ngrok gratuito muestra una advertencia en el regreso de OAuth: hay que tocar "Visit Site".
  - `Client ID` y `Client Secret` están en Credenciales de producción.
  - La lejanía entre los User ID de vendedor y comprador no indica que una cuenta sea real: se sospechó eso y era incorrecto.
  - La documentación oficial no explica el rechazo ni obliga a usar la cuenta Marketplace.
  - No se tocó código ni se corrieron pruebas.
- **Commits:** ninguno en la sesión.

### 2026-12-02: Puesta al día y arreglo de la terminal

- **Objetivo:** retomar el contexto y levantar el sistema.
- **Hecho:**
  - Puesta al día: código de `mercadopago-por-negocio` publicado en `6699da2`, con CI en verde.
  - Sistema levantado contra la base de desarrollo: backend (3000) y frontend (5173). La página `/principal` carga canchas y horarios sin errores de consola. El backend avisa que faltan `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET` (los pagos responden 503).
  - Arreglo provisorio de Git Bash en `~/.bashrc` y `~/.bash_profile`, fuera del repositorio.
- **Decisiones:** ninguna. Sigue pendiente elegir el túnel con dominio fijo.
- **Hallazgos:**
  - Falta `env.exe` en `D:\Git\usr\bin`; la causa no se determinó.
  - No se tocó código ni se corrieron pruebas.
- **Commits:** ninguno en la sesión.

### 2026-12-01: `mercadopago-por-negocio`, del lote 5 a la verificación

- **Objetivo:** terminar las tareas de `tasks.md` y avanzar con los pasos manuales.
- **Hecho:**
  - Apply con TDD estricto: S1 y S2 (correcciones de UT-3), UT-5 (webhook por negocio), logs con `describirError`, UT-6 (pestaña "Mercado Pago" del panel, `SeccionMercadoPago.tsx`) y UT-7 (retiro de `MERCADOPAGO_ACCESS_TOKEN` y de `crearClienteGlobalTransitorio`, aviso de arranque y documentación).
  - Revisiones `revisor-multitenant`: T-5.6 y T-7.7 sin críticos; se marcaron también T-3.8 y T-4.10. Se corrigieron con TDD sus advertencias de error crudo del SDK: A1 (consulta del pago en el webhook), W1 (creación de la preferencia) y W2 (relectura del monto).
  - `sdd-verify`: 0 críticos, 4 advertencias. La contradicción 500 frente a 502 se resolvió alineando la delta spec de `pagos` (PAG-007 y PAG-017).
  - Pasos del usuario con `!`: respaldo de la base de desarrollo (T-0.3), migración en `reservas_prueba` y en 5433 con `migrate diff` vacío (T-1.9), corrida completa `npm test` (T-0.2): 960 de 960 tras corregir 2 pruebas `db`.
  - `tasks.md`: 59 de 75. Se marcó `(read-only)` la ruta del respaldo de T-0.3, que bloqueaba el apply por `edit_authority_missing`.
- **Decisiones:**
  - Ritmo interactivo, artefactos híbridos y estrategia "preguntar si hay riesgo" (preflight de la sesión).
  - Los errores de Mercado Pago responden 502 sin detalle (incluida la falta de `BACKEND_URL` al crear la preferencia); solo la falla de base de datos del webhook sigue en 500.
  - `obtenerVariableMercadoPago` queda como función interna en vez de borrarse: la usa el 503 de PAG-007.
  - Se actualizaron también `README.md` y `docker-compose.yml` con las tres variables nuevas.
  - Archivar recién después de los pasos manuales y de verificar R1 y R2.
- **Hallazgos:**
  - Las 2 pruebas `db` que fallaron eran defectos de las pruebas: un turno repetido en `aislamientoReservasPagos` y un negocio desactivado antes de conectar en `concurrenciaRenovacionMercadoPago` (S1 ya lo rechaza). Del RED contra la base no hay evidencia, porque esas pruebas corrieron por primera vez con el código hecho.
  - `prisma migrate diff --shadow-database-url` deja la base auxiliar con tablas y sin historial: después `migrate deploy` falla con P3005; se resuelve con `migrate reset --force` sobre la base descartable.
  - `migrate reset` puede fallar en `generate` con EPERM si el backend está corriendo (el motor está en uso); es inocuo si el esquema no cambió.
  - `pg_dump` dentro del contenedor y `docker cp` evitan usar la contraseña del `.env` y corromper el binario.
  - El agente no puede leer ni editar los `.env.example`; los editó el usuario.
  - El hook de Gentle AI exige el preflight SDD con `AskUserQuestion` antes de lanzar `sdd-apply`.
- **Commits:** ninguno del agente; el usuario publicó todo en `6699da2` ("Empezamos a implementar la spec mecado-pago-por-negocio", no sigue Conventional Commits).

### 2026-11-30: `mercadopago-por-negocio`, de la propuesta al apply de UT-4

- **Objetivo:** planificar el cambio N.º 6 completo e implementar `tasks.md`.
- **Hecho:**
  - Preflight SDD: ritmo interactivo, artefactos híbridos y estrategia "preguntar si hay riesgo".
  - Propuesta, delta specs (4 dominios), diseño y `tasks.md` (75 tareas, UT-0 a UT-7). Specs y diseño se alinearon después de las decisiones del usuario.
  - Apply con TDD estricto: UT-0 parcial (T-0.1, T-0.4 y T-0.6), UT-1a (cifrado AES-256-GCM y validación de la clave), UT-1b (esquema y migración generada sin base), UT-2 (adaptador con cliente por negocio y servicio de conexión), UT-3 (flujo OAuth del dueño) y UT-4 (preferencias, 503 sin conexión, vencimiento del link y reembolso con el token del negocio). `npm run test:unit` llegó a 744 de 744 en 40 archivos al cerrar UT-4.
  - Revisiones `revisor-multitenant` de UT-3 (T-3.8) y UT-4 (T-4.10): sin críticos ni fugas entre negocios.
  - El lote 5 (UT-5 más S1 y S2) se detuvo a pedido del usuario, a mitad de camino.
- **Decisiones:**
  - Las 7 recomendaciones de la exploración (D2 a D8), más D9 (webhook de un negocio sin conexión válida: 200 con advertencia para revisión manual, modifica PAG-017), D10 (503 también para la preferencia de una reserva con cuenta), D11 (reconectar siempre, también con otra cuenta, con advertencia previa), D12 (la misma cuenta de Mercado Pago en varios negocios) y D13 (reembolso sin conexión: 503, pendiente hasta reconectar).
  - Texto aprobado del 503: "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online."
  - Entrega: subunidades de unas 400 líneas, un commit del usuario por cada una en `desarrollo`, sin PR. Después el usuario pidió implementar todo de corrido y revisar al final.
  - Técnicas: estados `CONECTADA`, `REVOCADA` y `DESCONECTADA`; revocación solo ante 400, 401 o 403 de `/oauth/token` o un segundo 401; `canjearCodigo` y la renovación sin reintentos del SDK; "Mercado Pago" como cuarta pestaña del panel (modifica ADM-010).
  - Riesgos aceptados de la revisión T-3.8: sin PKCE (A1, por D6), `mpUserId` no único (A2, por D12) y posible colisión de `hashtext` en el bloqueo, que solo serializa (S3).
- **Hallazgos:**
  - El pronóstico real es de unas 3.300 líneas, no 2.000: el ajuste de las pruebas existentes y las de aislamiento pesan más que el código.
  - El tipo de reembolso del SDK se llama `RefundResponse`, no `PaymentRefundResponse`.
  - El clasificador de permisos bloquea que los agentes corran comandos contra la base aunque las URL vayan en línea (a diferencia del 2026-11-25).
  - `prisma migrate diff --from-schema-datamodel` genera la migración sin base; `prisma format` realinea modelos que no se tocaron.
  - Los heredocs largos con comillas mezcladas fallan en el Bash tool; conviene escribir el script con Write y ejecutarlo.
  - `consultaWebhookSchema` usa `.catch({})` sobre todo el objeto: el parámetro `negocio` necesita un esquema propio.
  - R1 (`collector_id` igual al `user_id` del vendedor) y R2 (credencial de `/oauth/token`) siguen sin verificar contra Mercado Pago real.
- **Commits:** ninguno en la sesión; todo queda sin commitear para el usuario. Mensajes sugeridos por subunidad:
  1. `docs(openspec): planificar mercadopago-por-negocio`
  2. `feat(mercadopago): cifrar tokens con AES-256-GCM y validar la clave de cifrado al arrancar` (UT-1a)
  3. `feat(mercadopago): agregar las tablas de la conexión y del state de OAuth con su migración` (UT-1b)
  4. `refactor(mercadopago): el adaptador recibe el cliente del negocio y agrega las operaciones de OAuth` (UT-2a)
  5. `feat(mercadopago): agregar el servicio de conexión con renovación bajo bloqueo y manejo de la revocación` (UT-2b)
  6. `test(mercadopago): probar la renovación concurrente de tokens con la base real` (UT-2c)
  7. `feat(mercadopago): agregar el servicio OAuth con state de un solo uso` (UT-3a)
  8. `feat(mercadopago): exponer las rutas de conexión del dueño y el callback de autorización` (UT-3b)
  9. `test(mercadopago): probar el aislamiento entre negocios del flujo de conexión` (UT-3c)
  10. `feat(pagos): crear las preferencias con el token del negocio y rechazar con 503 la reserva de invitado sin conexión` (UT-4a)
  11. `feat(pagos): vencer el link y reembolsar con el token del negocio de la reserva` (UT-4b)

### 2026-11-27: Puesta al día y exploración de `mercadopago-por-negocio`

- **Objetivo:** retomar el contexto y arrancar el cambio N.º 6.
- **Hecho:**
  - Puesta al día:
    - `main`, `desarrollo` y sus remotos en `738c1b6`.
    - La CI en verde en las últimas 5 corridas.
    - Bitácora corregida, que todavía decía `6a35114`.
  - DP-15 registrada en `docs/producto/decisiones.md` y en Engram (`producto/mercadopago-oauth`).
  - Preflight SDD y `sdd-explore` de `mercadopago-por-negocio`. La exploración quedó en `openspec/changes/mercadopago-por-negocio/exploration.md`; la escribió el orquestador porque el agente no escribe archivos.
  - Hoja de ruta: N.º 6 en curso.
- **Decisiones:**
  - DP-15: cada negocio conecta su cuenta de Mercado Pago con OAuth (modo marketplace).
  - Sin comisión por ahora (no se envía `marketplace_fee`); la comisión queda como idea a futuro, ligada a DP-03.
  - El usuario todavía no tiene negocios contratados: el objetivo es dejar el sistema listo para ofrecerlo.
- **Hallazgos:**
  - Las funciones de Mercado Pago de `core/integraciones/mercadoPago.ts` usan la cuenta global del `.env`.
  - `processWebhook` consulta el pago antes de conocer la reserva, así que no sabe con qué token hacerlo.
  - El SDK `mercadopago` 3.6.0 trae `OAuth.create`, `refresh` y `getAuthorizationURL`, sin soporte de PKCE.
  - Tokens de Mercado Pago:
    - El access token dura 180 días.
    - El refresh token rota en cada renovación, así que hay que serializarla.
    - El secreto del webhook es uno por aplicación, no por vendedor.
  - La `redirect_uri` debe coincidir exacto con la registrada en la aplicación, y la URL del túnel de cloudflared cambia en cada arranque.
  - La evaluación de Gentle AI clasifica los cambios solo de documentación como pasivos: no corresponde revisión.
- **Commits:** ninguno en la sesión.

- 2026-11-25: `multi-tenant-negocios`, de UT-5 al archivo e integración en `main` (commits `d1cedc8`, `6a35114` y `738c1b6`).
- 2026-11-24: specs vigentes sin `[OBJETIVO]` en lo implementado y cambio `calidad-ci-backend` completo, con CI en GitHub Actions (commits `74e6825`, `9a484b7`, `7f30b2b`, `764e21e` y `26b09d3`).
- 2026-11-19: `reserva-invitado` de UT-6 al archivo, con las specs vigentes fusionadas (sin commits en la sesión).
- 2026-11-18 (tarde): specs, diseño y primeras entregas de `reserva-invitado` (commits `8202f04`, `7621aad` y `8995431`).
- 2026-11-17 y 2026-11-18: specs base completas y cambio `deuda-auditoria` (commits `ff0af29` y `46ec70d`).
- 2026-11-16: migración a SDD (fundación): `openspec/`, `docs/` con ADR 0001 a 0003, skills, comandos, agentes y esta bitácora; decisiones de producto multi-tenant, roles y cobro configurable (commits `4050ead`, `4acb8e2`, `7f28287`, `bb1a116`).
- 2026-11-09: prevención de overbooking (restricción `EXCLUDE` gist, bloqueo por cancha con `pg_advisory_xact_lock`, 409 ante solapamiento y tests de concurrencia), integrada en `main` con `fix/security-audit`.
