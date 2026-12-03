# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo` en `907f3cd`, publicada en `origin/desarrollo`. `main` y `origin/main` siguen en `925c32c`. Queda sin commitear el archivo de `sesion-persistente` con las specs fusionadas, la hoja de ruta y esta bitácora.
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 36, autenticacion 27, administracion 22, canchas 15, pagos 29, negocios 23), con `sesion-persistente` fusionado.
- **Cambios SDD:**
  - `specs-base` hecho (su carpeta sigue en `openspec/changes/specs-base/`, sin archivar).
  - Archivados en `openspec/changes/archive/`: `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `anticipacion-reserva` y `sesion-persistente` (2026-12-03).
  - `sesion-persistente` (N.º 8) archivado el 2026-12-03, 55 de 55 tareas (ver `archive-report.md`). No hay cambios en curso.
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): con la migración `20261203120000_sesiones_usuario` aplicada el 2026-12-03, después del respaldo `D:/USUARIO/Desktop/SistemaReserva/respaldos/antes-sesion-2026-12-03.dump` (34 KB). Sin la cuenta `SUPER_ADMIN` (no se recargó la semilla).
  - Base descartable `reservas_prueba` (puerto 5434): encendida, con la semilla recargada el 2026-12-03 y datos de la prueba de humo (se borran al recargarla).
- **Pruebas:** 2026-12-03, `tsc` sin errores, `test:unit` 866 de 866 en 45 archivos, `npm test` 1074 de 1074 en 61 archivos contra `reservas_prueba`, y lint y build del frontend correctos. Escenarios de sesión probados en el navegador.
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. En verde sobre `907f3cd` (corrida 47169129874).
- **Revisión de Gentle AI:** sesión persistente (desde `5bb6fea` hasta `907f3cd`) aprobada con cuatro revisores y sin hallazgos bloqueantes; las advertencias están en "Próximo paso". Un rango mayor a unas 2.100 líneas excede el límite del revisor.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000. Resuelve D7. `BACKEND_URL` ya apunta ahí.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `REVOCADA` (el vendedor de prueba `2723328872` quitó el permiso como prueba). Hay que reconectar para seguir probando. R1 y R2 verificadas.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía (cadena vacía, no ausente) impide el arranque: la validación solo omite la variable si no está definida.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; `.env.example` y `backend/.env.example` los actualizó el usuario a mano.
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos.
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM, renovación bajo `pg_advisory_xact_lock(3, hashtext(idNegocio))`, flujo OAuth del dueño); cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle.

## Próximo paso

0. Commitear el archivo de `sesion-persistente` y, con la CI en verde, integrar en `main`. Antes de seguir conviene corregir las advertencias de la revisión de la sesión: (ya corregida: la renovación corta a los 10 segundos, AUT-024, probada con un servidor que no responde); sin `navigator.locks`, dos pestañas pueden quedarse con un token anulado; las renovaciones exitosas no tienen límite y cada una agrega una fila; después de un cierre voluntario el ingreso vuelve a la página anterior.
1. Seguir con el plan aprobado el 2026-12-03, un cambio por vez: `registro-jugadores` (N.º 9: solo cuentas de jugador) y `edicion-canchas` (N.º 10: todos los datos, desactivar y reactivar; incluye la advertencia S3; horarios y duración quedan para después).
   Después, `politica-cobro` (N.º 11), que incluye la reserva con cuenta que nace `CONFIRMED` sin pago. Antes de ofrecer el sistema, probar el reembolso directo con una cuenta real y un monto chico, y verificar `expires_in`. Revisar también los textos de advertencia de `SeccionMercadoPago.tsx`.
2. Pendientes de las revisiones de `mercadopago-por-negocio`, aceptados sin corregir: carrera residual entre `desconectar` y un callback en vuelo; pagos de la cuenta anterior tras reconectar solo en `console.warn`; sin tope de `state` pendientes por negocio; el webhook responde 502 (reintento sin fin) si `?negocio=` apunta a un vendedor que no ve el pago; sin camino de rotación de la clave de cifrado.
3. Advertencias abiertas de `multi-tenant-negocios`: W6 (el jugador recibe la fila completa de la reserva), S3 (el `update` de cancha y de seña filtra solo por `id`), S6 (el detalle público de la cancha devuelve el complejo completo) y `createPaymentPreference`, que responde 403, no 404, con una reserva de otro jugador.
4. Pendientes registrados de `reserva-invitado`: sondeo cada 20 s y cuenta regresiva con el reloj del navegador (W3, W4), `auto_return` con `https` en el despliegue (W5) y `POST /bookings/admin/create` sin lista blanca.
5. Pruebas del frontend en `calidad-ci` (N.º 14).
   Vulnerabilidades de `npm audit` solo de producción (2026-12-03): backend 4 (crítica `proxy-addr`; altas `body-parser` y `zod`); frontend 5 (altas `follow-redirects`, `react-router`, `source-map-js` y `vite`). Informan arreglo disponible; falta decidir cuándo aplicarlo.
   Las specs vigentes de `reservas` (RES-020) y `administracion` (ADM-011) todavía citan rutas anteriores a las de slug.
6. Reinstalar Git en `D:\Git` y borrar `~/.bashrc` y `~/.bash_profile` (ver "Entorno local").
7. Decidir qué hacer con la rama local `respaldo-be522a4` y con `openspec/changes/specs-base/` (hecho, sin archivar).

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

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

### 2026-11-25: `multi-tenant-negocios`, de UT-5 al archivo e integración

- **Objetivo:** terminar todas las tareas de `multi-tenant-negocios`.
- **Hecho:**
  - UT-1 a UT-4 ya estaban commiteadas por el usuario (`a59a662` a `19aa893`), aunque esta bitácora todavía no lo reflejaba.
  - UT-5: slug con formato y slugs reservados, `altaNegocioSchema` (reutiliza `contrasenaSchema` de `auth.dto.ts`), alta atómica de negocio y dueño por `SUPER_ADMIN` y guarda de la semilla contra `NODE_ENV=production`. La revisión multi-tenant agregó topes de longitud al alta (M1).
  - UT-6: resolutor de negocio por slug (un slug inexistente, inactivo o mal formado da el mismo 404), catálogo, disponibilidad y alta de invitado por slug, y tope por teléfono por negocio (`pg_advisory_xact_lock(2, hashtext(negocio || ':' || telefono))`).
  - UT-7: frontend `/:slug`, `/` → `/principal`, panel con selector de complejo (solo con más de uno), "Mis reservas" con el negocio. Se retiraron las rutas sin slug (`/courts/*`, `/bookings/availability`, `POST /public/bookings`) y se borró `court.routes.ts`.
  - UT-8: renombre de roles en las specs vigentes (solo en los requisitos que las deltas no reemplazan), ADR 0002, skills, glosario, `variables-entorno.md`, hoja de ruta, `AGENTS.md`, `CLAUDE.md` y `openspec/config.yaml`.
  - Pruebas manuales T-2.10 y T-7.6 con chrome-devtools, todas correctas.
  - Verificación: `npm test` 650 de 650 en 45 archivos, `tsc` sin errores, y lint y build del frontend correctos.
  - `sdd-verify`: PASA CON ADVERTENCIAS (0 críticos). W1 resuelta: NEG-007 alineada al código, con un nombre de 2 a 150 caracteres. T-8.6 cerrada con la CI en verde sobre `d1cedc8`.
  - M1 y M2 aplicadas a la base de desarrollo (5433) sin recargar la semilla.
  - Cambio archivado en `openspec/changes/archive/2026-11-25-multi-tenant-negocios/` con las specs fusionadas (dominio nuevo `negocios`) y la hoja de ruta N.º 5 en "hecho".
  - Integración en `main` hecha por el usuario: `main` en `6a35114`, con CI en verde.
- **Decisiones:**
  - Preflight SDD de la sesión: ritmo interactivo, artefactos híbridos y estrategia "preguntar si hay riesgo". El usuario pidió después terminar todas las tareas sin frenar.
  - T-8.1 renombra los roles solo fuera de los requisitos modificados por las deltas, para no romper la fusión al archivar.
  - Se deja `resolverNegocioFijo` exportado sin uso (solo lo prueba `resolutorNegocio.test.ts`). Hay que decidir si se quita.
- **Hallazgos:**
  - Con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en línea apuntando a `reservas_prueba`, los agentes pudieron correr `test:db` y levantar el backend sin leer `.env` de desarrollo.
  - No hay ruta de alta de complejo: para probar el selector se insertó un complejo por SQL en la base descartable.
  - La línea base T-0.2 previa a los cambios no se registró al empezar; se cerró con la corrida completa actual.
  - Una corrida de `test:unit` en paralelo con `tsc` mostró 2 fallos que no se repitieron. Probablemente es un tiempo de espera bajo carga.
- **Commits:** del usuario. `d1cedc8` agrupa UT-5 a UT-8 ("Prueba push y resultado CI", no sigue Conventional Commits), `6a35114` es el archivo (`docs(negocios): ...`) y `738c1b6` la bitácora. Los tres tienen CI en verde y están integrados en `main`. Los mensajes por unidad que se habían sugerido quedan como referencia:
  1. `feat(negocios): agregar el formato del slug, los slugs reservados y el esquema de alta`
  2. `feat(negocios): permitir al SUPER_ADMIN crear un negocio con su dueño`
  3. `fix(semilla): abortar la semilla cuando NODE_ENV es production`
  4. `feat(negocios): resolver el negocio por slug en el catálogo y la disponibilidad`
  5. `feat(reservas): crear la reserva de invitado por slug y limitar el tope por teléfono a cada negocio`
  6. `feat(frontend): servir la página de reservas por slug y redirigir la raíz a principal`
  7. `feat(frontend): elegir el complejo en el panel y mostrar el negocio en Mis reservas`
  8. `refactor(negocios): retirar las rutas sin slug del catálogo, la disponibilidad y la reserva de invitado`
  9. `docs: documentar multi-tenant en specs, ADR, skills, glosario, hoja de ruta y bitácora`

### 2026-11-24: Specs vigentes y cambio `calidad-ci-backend` completo

- **Objetivo:** cerrar los pendientes de las specs vigentes y construir la red de seguridad antes de `multi-tenant-negocios`.
- **Hecho:**
  - Se quitó `[OBJETIVO]` de 24 requisitos ya implementados (RES-023 a RES-035, PAG-020 a PAG-026, ADM-015 a ADM-018). PAG-015 conserva "reactivar".
  - Hoja de ruta: nuevo N.º 4 `calidad-ci-backend`; los siguientes corren un lugar (`multi-tenant-negocios` pasa a N.º 5 y `calidad-ci` queda solo con el frontend, N.º 10).
  - Ciclo SDD completo de `calidad-ci-backend`: exploración, propuesta, specs (sin deltas), diseño, tareas, implementación, verificación y archivo.
  - Proyectos de Vitest `unit` y `db`, scripts `test:unit` y `test:db`, prueba de control de la clasificación (UT-1b y UT-5, con TDD), CI en GitHub Actions con Node 24 y documentación (skill `testing-backend`, `desarrollo-local.md`, `variables-entorno.md`, `config.yaml` y `/cerrar-sesion`).
  - CI en verde en 6 corridas (5 por push y 1 manual).
  - Integración en `main` hecha por el usuario: `main` en `26b09d3`.
- **Decisiones:**
  - Adelantar una parte de `calidad-ci` antes del multi-tenant.
  - Los 3 archivos que usan la base sin gate pasan completos al grupo `db`, sin editarlos.
  - Acciones `@v7` (las vigentes) en lugar de `@v5`; `JWT_SECRET` ficticio en el YAML.
  - Cerrar con TDD los huecos de la revisión: pruebas con gate fuera de la lista, también en subcarpetas, y rutas de la lista inexistentes.
  - Archivar a mano el cambio sin deltas, sin inventar una spec de dominio.
- **Hallazgos:**
  - `npm test` sin base fallaba por 3 archivos sin gate: `integration`, `secretosJwt` y el primer `describe` de `rutasAdminReservas`.
  - En Vitest 4, con `extends: true` los arreglos se concatenan: la raíz no debe declarar `include` ni `exclude`.
  - Prisma 5 solo completa desde `backend/.env` las variables no definidas: apuntar `DATABASE_URL` a un puerto cerrado prueba que un grupo no usa la base.
  - `npm ci` del frontend falla con EPERM si Vite está corriendo, y deja `node_modules` a medias.
  - La revisión de Gentle AI de todo `desarrollo` contra `main` excedía el contexto del revisor (`lens_context_budget_exceeded`): hubo que revisar por commits.
  - `gentle-ai sdd-status` bloquea el archivo de un cambio sin `specs/<dominio>/spec.md`.
  - El `mv` del archivo falló con EBUSY porque el directorio de trabajo de la sesión estaba dentro de la carpeta del cambio.
  - Node local v26.12.1; la CI usa 24.
- **Commits:** `74e6825`, `9a484b7`, `7f30b2b`, `764e21e` y `26b09d3` en `desarrollo` y `main`, del usuario. Los tres primeros agrupan varias unidades y no siguen Conventional Commits; ya están publicados.

### 2026-11-19: `reserva-invitado`, de UT-6 al archivo

- **Objetivo:** terminar, verificar y archivar `reserva-invitado`.
- **Hecho:**
  - UT-6: `estadoSena.ts`, `vistaPublica.ts` y las rutas por token (consultar, cancelar y reintentar el pago).
  - T-0.3 cerrada en el sandbox de Mercado Pago (reembolso sin monto e idempotencia).
  - UT-7: vista de administrador con pagos, `depositPercent` y reembolso por pago con clave de idempotencia por intento y consulta previa del pago.
  - UT-8: frontend público (formulario de invitado y `/reserva/<código>`); T-8.4 manual con chrome-devtools y sus ajustes T-8.5 a T-8.7.
  - UT-9a y UT-9b: panel con invitados, `wa.me`, "Vencida", reembolso por pago y porcentaje de seña; T-9a.3 (teléfono `+54 9` en formato internacional).
  - T-7.7: reembolso real desde el panel, con 409 en el segundo intento.
  - T-10.5 (hoja de ruta) y T-11.1: `sdd-verify` sobre unos 263 escenarios, sin ninguno sin cobertura; UT-12 corrigió C1 y W1 con TDD y ajustó W2 en la spec.
  - Archivo en `openspec/changes/archive/2026-11-19-reserva-invitado/` con las specs vigentes fusionadas.
- **Decisiones:**
  - Avanzar paso por paso: una unidad a la vez, con el OK del usuario antes de la siguiente.
  - Clave de idempotencia del reembolso por intento (`reembolso-<id>-<uuid>`) y consulta previa del pago en Mercado Pago.
  - El invitado ve su link `/reserva/<código>` antes de pagar; `auto_return` solo con `https`.
  - `expirarPreferencia` vence el link con una hora de margen.
  - Teléfono con prefijo fijo `+54 9` y guardado como `549…`.
  - Pago aprobado sin monto: advertencia en el log, sin fila (PAG-014 y PAG-026 ajustadas).
  - W3 a W8 aceptados y registrados en `verify-report.md`.
- **Hallazgos:**
  - La clave de idempotencia de Mercado Pago guarda la respuesta fallida.
  - El webhook "perdido" era `BACKEND_URL` apuntando a un túnel vencido; la `notification_url` queda fija en cada preferencia.
  - Con `expiration_date_to` igual a "ahora", el link viejo seguía pagable unos 53 s por desfase de reloj.
  - Sin `auto_return` (no se permite con `localhost`), Mercado Pago no devuelve al invitado al sitio.
  - `wa.me` necesita el número con código de país.
  - `toLocaleString` mostraba "03:56" en vez de 15:56; se usan métodos UTC.
  - La creación de jugador y de administrador no liberaba las vencidas (C1), y el PATCH de administrador devolvía `accessTokenHash` (W1).
  - Con la sesión de administrador vencida, el panel muestra todo vacío sin avisar.
  - `sdd-archive-compose` 3.7.0 sigue exigiendo `### Requirement:`; se fusionó con un puente de formato verificado con `diff`.
  - Claude Code puede cortar procesos en segundo plano (el túnel) si falta memoria.
- **Commits:** ninguno en la sesión; todo queda sin commitear para el usuario. El commit `be9eda5` (UT-5b, del usuario) no sigue Conventional Commits y ya está publicado.

### 2026-11-18 (tarde): `reserva-invitado`, de specs a las primeras entregas

- **Objetivo:** cerrar specs, diseño y tareas de `reserva-invitado` y empezar la implementación.
- **Hecho:**
  - Delta specs en 7 revisiones (47 requisitos en `reservas`, `pagos`, `administracion` y `canchas`), diseño y `tasks.md` con 12 unidades de trabajo.
  - UT-0: línea base y verificación de las dos migraciones en una base descartable; T-0.3 parcial en el sandbox de Mercado Pago (comprobaciones 1 a 3).
  - UT-1 (partida en 1a y 1b) y UT-2 implementadas con TDD estricto y commiteadas.
  - Documentación: glosario, skill `dominio-reservas`, `variables-entorno.md`, `README.md` y corrección de `proposal.md`.
  - Base descartable `reservas_prueba` (puerto 5434), migraciones aplicadas a la base de desarrollo (con respaldo previo), sistema levantado y probado de punta a punta por la API y el navegador.
  - Webhook de Mercado Pago configurado en modo prueba con un túnel de cloudflared.
- **Decisiones:**
  - Estado nuevo `EXPIRED`, solo para `PENDING` vencidas: no ocupa turno ni cuenta como cancelación.
  - Una `CANCELLED` nunca se reactiva (cuenta e invitado). Cancelada sin pago no se puede pagar: 409 y reserva nueva. Al cancelar por cualquier vía se vence el link de Mercado Pago (mejor esfuerzo).
  - Cancelar una `CONFIRMED` con seña pagada: sin límite de tiempo, con advertencia de que la devolución queda a criterio del canchero.
  - Tabla `BookingPayment`: una fila por pago aprobado, con los motivos `AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT` y `OWNER_DISCRETION`; reembolso por pago.
  - Recaudación de invitados: solo el pago válido no reembolsado.
  - Entregas: la 5 y la 9 se parten, la 8 sigue con excepción de tamaño; si una unidad pasa 400 líneas, se parte en commits sin consultar salvo que no haya un corte limpio.
  - Usar los MCP conectados en paralelo cuando aporten.
- **Hallazgos:**
  - PostgreSQL no deja usar un valor de enum agregado con `ADD VALUE` en la misma transacción: hacen falta dos migraciones.
  - Prisma 5 borra los índices que no modela: la unicidad parcial va como restricción `EXCLUDE`.
  - El reloj de la PC está 3 horas adelantado respecto de Mercado Pago; con `expiration_date_from` local la preferencia queda "disponible desde" el futuro.
  - `Preference.update` exige reenviar `items`.
  - `prisma migrate dev --create-only` no corre en una terminal no interactiva; se usó `prisma migrate diff`.
  - El clasificador de permisos bloquea que un agente ejecute scripts que leen `.env`; los corre el usuario con `!`.
- **Commits:** `8202f04`, `7621aad` y `8995431` en `desarrollo`. La documentación y los artefactos SDD quedan sin commitear.

- 2026-11-17 y 2026-11-18: specs base completas y cambio `deuda-auditoria` (commits `ff0af29` y `46ec70d`).
- 2026-11-16: migración a SDD (fundación): `openspec/`, `docs/` con ADR 0001 a 0003, skills, comandos, agentes y esta bitácora; decisiones de producto multi-tenant, roles y cobro configurable (commits `4050ead`, `4acb8e2`, `7f28287`, `bb1a116`).
- 2026-11-09: prevención de overbooking (restricción `EXCLUDE` gist, bloqueo por cancha con `pg_advisory_xact_lock`, 409 ante solapamiento y tests de concurrencia), integrada en `main` con `fix/security-audit`.
