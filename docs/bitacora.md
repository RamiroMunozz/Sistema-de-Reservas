# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo`. `main`, `desarrollo` y sus remotos están en `c601ef7` (documentos de la exploración de `mercadopago-por-negocio`; mensaje sin Conventional Commits, ya publicado). Sin commitear (2026-11-30): los artefactos SDD de `mercadopago-por-negocio` (propuesta, specs, diseño y tareas), el código de UT-1a a UT-4, el lote 5 a medias y esta bitácora. No se puede integrar en `main` hasta terminar UT-5 (ver "Próximo paso"). El usuario commitea a mano.
- **Specs vigentes:** los 5 dominios en `openspec/specs/`, con los requisitos de `reserva-invitado` fusionados (reservas 35, pagos 26, administracion 18, canchas 15).
- **Cambios SDD:**
  - `specs-base` hecho (su carpeta sigue en `openspec/changes/specs-base/`, sin archivar).
  - `deuda-auditoria` archivado en `openspec/changes/archive/2026-11-18-deuda-auditoria/`.
  - `reserva-invitado` (N.º 3) hecho y archivado en `openspec/changes/archive/2026-11-19-reserva-invitado/`: 65 de 65 tareas, `verify-report.md` con la resolución de hallazgos y `archive-report.md`.
  - `calidad-ci-backend` (N.º 4) hecho y archivado en `openspec/changes/archive/2026-11-24-calidad-ci-backend/`: todas las tareas (UT-0 a UT-5), verificación PASA sin críticos, sin delta specs (archivado a mano: `gentle-ai` exige un `specs/<dominio>/spec.md`).
  - `multi-tenant-negocios` (N.º 5) hecho y archivado en `openspec/changes/archive/2026-11-25-multi-tenant-negocios/`: 64 de 64 tareas. Specs vigentes fusionadas con el puente de formato de `sdd-archive-compose` 3.7.0, verificado con `diff`. Dominio nuevo `negocios` (12 requisitos); reservas 36, autenticacion 15, administracion 19, canchas 15, pagos 26. Los Propósitos ya no dicen "single-tenant". Quedan referencias a `USER` y `ADMIN` solo en notas históricas ("Previously", "Motivo", Observaciones) y en la normativa de migración.
  - `mercadopago-por-negocio` (N.º 6) en curso, en `sdd-apply`. Planificación completa en `openspec/changes/mercadopago-por-negocio/`: propuesta (D1 a D13), delta specs (`negocios` NEG-013 a NEG-023; `pagos` PAG-027 a PAG-029 nuevos y 12 modificados; `reservas` RES-023 y RES-032; `administracion` ADM-010 modificado y ADM-020 a ADM-022), diseño y `tasks.md` (75 tareas, UT-0 a UT-7, unas 3.300 líneas). Copias en Engram `sdd/mercadopago-por-negocio/*`; el progreso del apply está en `apply-progress` (hasta el lote 4) y `apply-punto-de-parada`.
  - Avance del apply: UT-1a, UT-1b, UT-2, UT-3 y UT-4 implementadas con TDD (sin commitear). El lote 5 se detuvo a pedido del usuario: S1 y S2 (correcciones de la revisión multi-tenant de UT-3) tienen las pruebas en RED sin implementar, y UT-5 (webhook) quedó empezada en `payment.controller.ts`, `payment.dto.ts` y `webhookPago.test.ts`. Faltan UT-5, UT-6 y UT-7.
- **Bases de datos:** desarrollo en el contenedor `sports_booking_postgres` (puerto 5433), con M1 y M2 aplicadas el 2026-11-25 (respaldo previo de T-0.3). Quedan 1 complejo y 16 reservas en `principal`, el dueño `DUENO` con negocio y un `JUGADOR`. No se recargó la semilla, así que esta base no tiene la cuenta `SUPER_ADMIN`. Base descartable en el contenedor `reservas_prueba` (puerto 5434), con M1 y M2, la semilla nueva y datos de la prueba manual (un segundo complejo "Complejo Norte (prueba manual)"); ver `docs/operacion/variables-entorno.md`, que ahora lista las cuentas de la semilla (dueño, jugador y `plataforma@sportsbooking.com`).
- **Tests del backend:** al cierre del 2026-11-30, `npm run test:unit` da 765 de 770 en 40 archivos: fallan solo las 5 pruebas en RED de S1 y S2 en `conexionMercadoPago.test.ts`. `npx tsc --noEmit` sin errores. Las pruebas `db` nuevas o ajustadas (`migracionConexionMercadoPago`, `concurrenciaRenovacionMercadoPago`, `aislamientoMercadoPago`, `aislamientoReservasPagos`, `negociosPorSlug`, `migracionNegocios`, `migracionReservaInvitado`) no se ejecutaron: el clasificador de permisos bloquea a los agentes los comandos contra la base. Última corrida completa conocida: `npm test` 650 de 650 en 45 archivos contra la base descartable (2026-11-25). `npm run test:unit` solo no necesita base. La prueba `controlClasificacion.test.ts` exige que toda prueba con `DATABASE_URL_PRUEBA` esté en `backend/tests/clasificacion/archivosConBase.ts`. `npx tsc --noEmit` sin errores. Frontend: lint y build sin errores.
- **CI:** `.github/workflows/ci.yml` en GitHub Actions, en cada push a `desarrollo` y a mano (`workflow_dispatch`), con Node 24 (`.nvmrc`): job `backend` (PostgreSQL 15, `tsc`, `test:unit`, migraciones, semilla y `test:db`) y job `frontend` (lint y build). Última corrida, sobre `738c1b6` (2026-11-25): en verde, igual que las de `d1cedc8` y `6a35114`. `gh` tiene sesión iniciada.
- **Mercado Pago:** la migración `20261130120000_conexion_mercadopago` (tablas `conexiones_mercadopago` y `estados_oauth_mercadopago`, con el `CHECK` `conexiones_mercadopago_tokens_segun_estado`) existe pero no está aplicada en ninguna base. Todavía no se creó la aplicación OAuth en el panel de desarrolladores ni se cargaron `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` (T-0.5). Configuración vigente de la cuenta global: credenciales de prueba y webhook (evento "Pagos (legacy)") cargados en `backend/.env`; `BACKEND_URL` apunta a un túnel rápido de cloudflared, cuya URL cambia en cada arranque. Si el webhook no llega, revisar que `BACKEND_URL` coincida con la URL actual del túnel y reiniciar el backend. Sin sesión de comprador, se paga con la tarjeta de prueba `APRO`.
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Negocio como unidad de aislamiento, roles `JUGADOR`, `DUENO` y `SUPER_ADMIN`, pertenencia "ajeno ≡ inexistente", alta de negocio por `SUPER_ADMIN` (`POST /api/v1/plataforma/negocios`) y rutas públicas por slug (`/api/v1/negocios/:slug/...`; las rutas sin slug se retiraron). El frontend sirve `/:slug` y `/` redirige a `/principal`. Mercado Pago por negocio (N.º 6) a medio implementar: módulo `backend/src/modules/mercadopago/` (conexión cifrada, renovación con `pg_advisory_xact_lock(3, hashtext(idNegocio))`, flujo OAuth del dueño) y cobros con el token del negocio; el webhook todavía consulta con la cuenta global mediante `crearClienteGlobalTransitorio()`.

## Próximo paso

1. `mercadopago-por-negocio` (N.º 6), retomar el apply con `/gentle-sdd-apply mercadopago-por-negocio`:
   1. Terminar S1 (releer `activo` del negocio dentro del bloqueo al guardar la conexión) y S2 (borrar los `state` pendientes al desconectar); sus pruebas ya están en RED.
   2. Terminar UT-5 (webhook por negocio: `?negocio=` con esquema propio, `collector_id`, reserva por id y negocio, D9), retomando lo empezado en `payment.controller.ts`, `payment.dto.ts` y `webhookPago.test.ts`.
   3. Corregir la advertencia de la revisión T-4.10: 4 logs vuelcan el error crudo del SDK (`linkDePago.ts`, `payment.service.ts` y dos en `reservaInvitado.service.ts`); usar `describirError`.
   4. UT-6 (pestaña "Mercado Pago" del panel) y UT-7 (retiro de `MERCADOPAGO_ACCESS_TOKEN` y de `crearClienteGlobalTransitorio`, aviso de arranque y documentación).
   5. Registrar en `tasks.md` el resultado de las revisiones multi-tenant T-3.8 y T-4.10 (sin críticos en ambas).
2. Pasos del usuario, con `!`:
   - T-0.2: línea base (`migrate deploy`, `db seed` y `npm test` sobre `reservas_prueba`).
   - T-0.3: `pg_dump -Fc` de la base de desarrollo (5433) antes de aplicar la migración.
   - T-1.9: aplicar la migración en `reservas_prueba` y en 5433, y correr las pruebas `db` pendientes y `npm test`.
   - T-0.5: crear la aplicación en el panel de Mercado Pago (`redirect_uri` del túnel con dominio fijo, scope `offline_access`, webhook), un vendedor de prueba y las variables nuevas.
   - T-3.9 y T-7.6: pruebas manuales de OAuth y de punta a punta (verifican R1 y R2).
3. Commits por subunidad (ver la entrada del 2026-11-30). UT-4 y UT-5 se integran juntas en `main`, y solo después de T-7.6.
4. Advertencias abiertas del `verify-report.md` archivado de `multi-tenant-negocios` que no entran en este cambio: W6 (el jugador recibe la fila completa de la reserva), S3 (el `update` de cancha y de seña filtra solo por `id`) y S6 (el detalle público de la cancha devuelve el complejo completo). Pendiente nuevo fuera de alcance: `createPaymentPreference` responde 403, no 404, con una reserva de otro jugador.
5. Pendientes registrados de `reserva-invitado`: sondeo cada 20 s y cuenta regresiva con el reloj del navegador (W3, W4), `auto_return` con `https` en el despliegue (W5), `POST /bookings/admin/create` sin lista blanca, y el panel que no avisa cuando vence la sesión del administrador.
6. Rotar a mano `JWT_SECRET` (`docs/operacion/variables-entorno.md`). Pruebas del frontend en `calidad-ci` (N.º 10). Revisar las vulnerabilidades que informa `npm audit` en el frontend.
7. Decidir qué hacer con la rama local `respaldo-be522a4` y con `openspec/changes/specs-base/` (hecho, sin archivar).

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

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

### 2026-11-17 y 2026-11-18: Specs base y cambio `deuda-auditoria`

- **Objetivo:**
  - Completar `specs-base`.
  - Ejecutar el primer cambio SDD completo con los agentes de gentle.
- **Hecho:**
  - Specs base de `autenticacion`, `canchas` y `administracion` con `/spec-base`; `pagos` y `reservas` ya estaban.
  - Ciclo SDD completo de `deuda-auditoria` (exploración, propuesta, delta specs, diseño, tareas, implementación con TDD estricto, verificación y archivo):
    - Validación del id de cancha: 400 en lugar de 500 (CAN-015).
    - El `PATCH` de canchas ya no reactiva canchas (CAN-010).
    - Las métricas rechazan fechas inexistentes (ADM-003).
    - Las métricas quedan sin `any` y suman la recaudación con `Prisma.Decimal`.
    - Se quitó el `|| true` del `DockerFile`.
    - Se documentó la rotación de `JWT_SECRET`.
  - Revisión con `sdd-verify` (sin hallazgos críticos ni advertencias) y con `revisor-multitenant` (el diff no introduce fugas).
  - Hoja de ruta: `specs-base` y `deuda-auditoria` en "hecho", y `reserva-invitado` en "en curso".
- **Decisiones:**
  - Se siguen usando los comandos y agentes de gentle; no se crean comandos ni agentes `sdd-*` propios.
  - A3 sale de `deuda-auditoria`:
    - La reserva con cuenta que nace `CONFIRMED` pasa a `politica-cobro`.
    - El rechazo de pago lo resuelve `reserva-invitado`.
  - No se traduce el error P2025 de Prisma a 404.
  - Se acepta superar las 400 líneas por cambio si hace falta.
  - Se conserva el formato compacto de las tablas Markdown, sin la alineación del formateador.
- **Hallazgos:**
  - Con Zod 4.4.3, `.partial()` mantiene los valores por defecto.
  - `new Date("2026-02-31")` se desborda al 3 de marzo.
  - `gentle-ai sdd-archive-compose` (3.7.0) solo acepta títulos `### Requirement:`:
    - Se fusionó con un puente de formato verificado con `diff`.
    - No se pudo reportar a GitHub porque `gh` no tiene sesión.
  - `sdd-explore` y `sdd-verify` no escriben archivos: el orquestador escribe `exploration.md` y `verify-report.md`.
  - El formateador de VS Code realinea las tablas Markdown al guardar.
  - Queda `as unknown as JwtPayload` en `security.ts:47`.
  - Queda la deuda single-tenant en `admin.service.ts`, que va a `multi-tenant-negocios`.
- **Commits:** `ff0af29` y `46ec70d` (del usuario). El resto queda sin commitear al cierre.

### 2026-11-16: Migración a SDD (fundación)

- **Objetivo:** convertir el proyecto en tesis y producto vendible con estructura SDD profesional.
- **Decisiones de producto:**
  - Multi-tenant: una instalación, y cada negocio aislado con sus canchas, sus clientes y su Mercado Pago. El cobro de la plataforma queda para más adelante.
  - Link propio por negocio (`tuapp.com/<slug>`) y cuenta de jugador global.
  - Roles: SUPER_ADMIN, DUEÑO (una cuenta por negocio) y JUGADOR, sin empleados.
  - Cobro de reservas configurable por negocio: total online, seña por Mercado Pago o pago en el lugar.
  - Evolucionar el código existente con cambios SDD; no se reescribe.
- **Hecho:**
  - `sdd-init`.
  - `openspec/`.
  - `docs/` (producto, arquitectura con ADR 0001 a 0003, operación y tesis).
  - En `.claude/`: 4 skills, 3 comandos y 2 agentes.
  - `AGENTS.md` actualizado (React 19, `openspec/specs`, regla multi-tenant).
  - `CLAUDE.md`.
  - Esta bitácora.
- **Hallazgos:**
  - `.gitignore` ignoraba `/.claude/`; se agregaron excepciones para skills, commands y agents.
  - `.env.example` no se pudo leer por permisos, así que `docs/operacion/variables-entorno.md` queda pendiente de verificación.
  - `cancelBooking` no usa el bloqueo por cancha (`conBloqueoDeCancha`).
  - Las reservas se crean `CONFIRMED` antes del pago (punto A3 de la auditoría).
- **Commits:** `4050ead`, `4acb8e2`, `7f28287`, `bb1a116`, más el de esta bitácora.

### 2026-11-09: Prevención de overbooking

- **Objetivo:** evitar reservas duplicadas por concurrencia.
- **Hecho:**
  - Restricción `EXCLUDE USING gist` en la base y bloqueo por cancha (`pg_advisory_xact_lock`).
  - La API responde 409 ante un solapamiento.
  - Tests de concurrencia.
  - El trabajo terminó integrado en `main` mediante `fix/security-audit` (auditoría T1–T9).
- **Hallazgos:**
  - La base local se creó con `db push`.
  - Docker Compose tuvo conflicto de puertos con otro proyecto.
  - Prisma 5 informa la violación de exclusión sin código de error.
