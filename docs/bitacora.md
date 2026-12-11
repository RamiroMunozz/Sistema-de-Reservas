# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo`. Al cerrar el 2026-12-11 (noche): `desarrollo` y `origin/desarrollo` en `df7a55c`; `main` y `origin/main` en `2ec60df`. Entre `2ec60df` y `df7a55c` solo hay documentos de planificación de `panel-dueno-recaudacion`. Sin commitear en ese momento: esta bitácora.
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 40, autenticacion 31, administracion 25, canchas 19, pagos 32, negocios 24), con `registro-jugadores`, `edicion-canchas` y `politica-cobro` fusionados. `politica-cobro` agregó RES-037 a RES-040, PAG-030 a PAG-032, ADM-023 a ADM-025 y NEG-024, y modificó otros 25 requisitos (más CAN-001 y CAN-004). El archivo usó el puente de formato de `edicion-canchas` (la composición nativa no acepta `### ID:` ni `## AGREGADO`).
- **Cambios SDD:**
  - En curso: `panel-dueno-recaudacion` (N.º 12; `openspec/changes/panel-dueno-recaudacion/`). Planificación completa y commiteada: exploración (`c5d656d`), propuesta (`99c1b7c`), diseño (`ddbefe8`), delta specs (`92bcd2c`; administracion ADM-026 a ADM-034 más 8 modificados, y PAG-031) y 72 tareas (`df7a55c`), en 5 tramos: T1 grilla, `CampoFecha` y `SelectorMes` (~250 líneas), T2a1 cálculo del libro (~380), T2a2 endpoint `GET /admin/recaudacion` (~350), T2b resumen del mes y lista por día (~330) y T3 filtros de "Todas las reservas" (~300). Ninguna tarea aplicada todavía.
  - Archivados en `openspec/changes/archive/`: `politica-cobro` (2026-12-11), `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `specs-base`, `anticipacion-reserva` y `sesion-persistente` (2026-12-03), `correccion-sesion` y `correccion-pertenencia-invitado` (2026-12-04), `correccion-pruebas-sesion`, `correccion-mercadopago`, `registro-jugadores` y `edicion-canchas` (2026-12-07).
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): `principal` conectado al vendedor de prueba `3674981056`, con política `SENA`; migración `20261208163641_politica_cobro` aplicada el 2026-12-08. Quedan allí las reservas de los pagos reales del 2026-12-11.
  - Base descartable `reservas_prueba` (puerto 5434): encendida, con la migración `politica_cobro` aplicada y la semilla recargada.
- **Pruebas:** 2026-12-11, sobre `87dfffb` (fase 8): `tsc` sin errores, `test:unit` 1159 de 1159, `migrate deploy` y semilla correctos y `npm test` 1499 de 1499 contra `reservas_prueba`; lint y build del frontend correctos. Los commits posteriores son solo documentos. Los guiones del navegador (7.2, 7.6, 7.9, 7.10a, 6.3, 6.6 y 6.9) corrieron correctos.
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. Verificada en verde el 2026-12-11 en `87dfffb` (corrida 48831378763) y `6887e49` (corrida 48832485206).
- **Revisión de Gentle AI:** `politica-cobro`: aprobados T1a a T3e (incluidos 2.6 y 3.9a), T5a a T5f, T7a a T7c y los rangos acumulados hasta `7603a0e`. Omitidos por el usuario: T4, T6a a T6c, T5g, 7.10a, los documentos de verificación y archivo, y todos los rangos acumulados desde `86cbfba`. El rango acumulado desde `main` (50 archivos, 6.708 líneas) siempre falla con `lens_context_budget_exceeded`: se omite. Avisos no bloqueantes aceptados: nombre de `TOPE_PENDIENTES_POR_TELEFONO` (rige también para la cuenta), "Esta reserva no se puede pagar." duplicado en `payment.service.ts` y `linkDePago.ts`, restauración de la política en `finally` sin `$disconnect` si falla, y el cambio de medio de cobro sobre una `COMPLETED` sin prueba. Planificación de `panel-dueno-recaudacion` (rangos acumulados de 376, 873 y 1.866 líneas, solo documentos): tres revisiones aprobadas sin bloqueantes; los avisos se llevaron a las tareas (8.2b) y al diseño. Rangos de solo documentos de bajo riesgo se aprueban solos.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000; `BACKEND_URL` ya apunta ahí. No está en el `PATH`: `& "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe" http --url=crock-lasso-reawake.ngrok-free.dev 3000`.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `CONECTADA` con el vendedor de prueba `3674981056`. Los pagos anteriores son del vendedor `2723328872`. R1 y R2 verificadas.
  - Consultar un pago de otra cuenta, o uno inexistente, responde 404 `Payment not found` (verificado el 2026-12-07); el webhook responde 200 con aviso de revisión manual.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Pagos reales del 2026-12-11 con el vendedor `3674981056`, confirmados por webhook y verificados en la base: seña con cuenta 194702248540 ($5.400), pago desde "Mis reservas" 193586027179 ($5.400), seña de invitado 193587008121 ($11.400 de $38.000) y total de invitado 194717716888 ($38.000). Todos válidos y sin motivo de devolución.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía se trata como ausente (`security.ts:41`, `|| undefined`): la nota anterior de que impedía el arranque estaba desactualizada.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; el `.env.example` de la raíz lo actualiza el usuario a mano (`backend/.env.example` no existe ni estuvo versionado).
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos. CodeGraph actualizado a v1.6.7; este repositorio no tiene índice (`.codegraph/`).
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Los jugadores crean su cuenta en `/registro` (teléfono obligatorio, que el dueño ve con enlace a WhatsApp salvo en sus propias cargas). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM y flujo OAuth del dueño). Renovación, guardado de la conexión y desconexión comparten `pg_advisory_xact_lock(3, hashtext(idNegocio))`; el `state` se consume al guardar y cada negocio conserva como máximo 5. Cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle, salvo el 404 de la consulta del pago. El dueño edita, desactiva y reactiva canchas desde el panel; `GET /admin/complexes` devuelve también las inactivas con `reservasFuturas`, y la grilla las muestra solo los días con reservas. Cada negocio tiene una política de cobro (`TOTAL_ONLINE`, `SENA` o `EN_EL_LUGAR`), guardada como instantánea en cada reserva; el dueño la cambia en la sección "Política de cobro" del panel. Con política en línea y sin Mercado Pago conectado, la reserva responde 503 antes de escribir. Topes por titular: 2 pendientes o 2 futuras (teléfono del invitado o cuenta). El dueño registra, cambia o borra el cobro en el lugar (efectivo o Mercado Pago) y puede desmarcar un turno jugado; un pago en línea posterior al cobro queda como `DUPLICATE_PAYMENT`. La recaudación suma lo efectivamente cobrado.

## Próximo paso

1. Commitear esta bitácora e integrar `desarrollo` en `main` por fast-forward (`/cerrar-sesion`, paso 5) con la CI en verde.
2. Aplicar `panel-dueno-recaudacion` con `/gentle-sdd-apply panel-dueno-recaudacion`, tramo por tramo (T1, T2a1, T2a2, T2b y T3; 72 tareas en `tasks.md`), con TDD estricto en el backend; el usuario commitea cada tramo y yo corro los guiones del navegador G1 a G5. G6 (pagos reales de prueba) es del usuario y necesita ngrok y el vendedor de prueba.
3. Decidir la sugerencia A de spec de `politica-cobro` (`archive-report.md`): las cargas manuales del dueño cuentan para su propio tope por cuenta si reserva como jugador (`bloqueoCancha.ts:84`). La sugerencia B (recaudación tras un reembolso) quedó resuelta en `panel-dueno-recaudacion`: la devolución se resta el día en que se hace.
4. Falta agregar `TOPE_FUTURAS_POR_TITULAR=2` al `.env.example` de la raíz (usuario).
5. Antes de ofrecer el sistema, con una cuenta real: probar el reembolso directo (da 401 con el vendedor de prueba), comprobar que un pago recién creado nunca responda 404 de forma pasajera, verificar `expires_in` y revisar los textos de `SeccionMercadoPago.tsx`.
6. Pendientes menores: prueba de `user.phone` en los listados del dueño; alta de negocio (nombres medidos antes de recortar y correo sin máximo); mensaje de correo en uso duplicado; teléfonos antiguos sin normalizar; aviso de `StateNoDisponibleError`; secciones "Indicaciones para el archivo" heredadas dentro de requisitos (reservas dos, pagos una). Para `calidad-ci`: `canchasPanel.ts`, el nombre `TOPE_PENDIENTES_POR_TELEFONO` y el texto duplicado de pago. Para `panel-super-admin`: W7. Para `despliegue`: rotación de la clave de cifrado, verificación de correo y CAPTCHA.
7. Reinstalar Git en `D:\Git` y borrar `~/.bashrc` y `~/.bash_profile`. Decidir si se borra la rama `respaldo-be522a4`.

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

### 2026-12-11 (noche): planificación de `panel-dueno-recaudacion` y brechas frente a ATC

- **Objetivo:** ordenar los pedidos nuevos del usuario, compararnos con ATC (Alquila Tu Cancha) y planificar el N.º 12 hasta las tareas.
- **Hecho:**
  - Pedidos del usuario ordenados en la hoja de ruta: N.º 12 `panel-dueno-recaudacion` (grilla simétrica con scroll, campo de fecha visible, recaudación por ingreso por día y mes, filtros de "Todas las reservas"), N.º 13 `horarios-por-cancha`, N.º 14 `bloqueo-de-turnos` y N.º 15 `pagina-publica-negocio` (nombre en el navbar, edición del nombre y filtro de "Mis reservas"); el resto se corrió a los N.º 16 a 19.
  - Comparación con ATC en fuentes públicas, registrada en la sección "Brechas frente a ATC" de la hoja de ruta.
  - `panel-dueno-recaudacion`: exploración, propuesta, diseño (D1 a D15), delta specs y 72 tareas, con tres revisiones de Gentle AI aprobadas.
- **Decisiones:**
  - Lo cobrado en el lugar suma el día en que se registra el cobro (`cobradoEnLugarEn`, sin campo `jugadoEn`) y `registrarCobroEnLugar` deja de renovar ese instante al cambiar el medio (PAG-031).
  - Las devoluciones se restan el día de `refundedAt` (el mes original no cambia); la seña en línea de una reserva cancelada y no devuelta cuenta; una reserva cancelada con cobro en el lugar deja de sumar ese monto.
  - Endpoint nuevo `GET /admin/recaudacion` (máximo 31 días, `porDia` denso, 400 por rango invertido); `totalRevenueARS` de `/admin/metrics` se conserva y el panel deja de mostrarlo; las reservas anteriores conservan el criterio por `createdAt`.
  - Mejoras frente a ATC, de mayor a menor valor: horarios por cancha y bloqueos, marca del negocio, precios por franja, empleados con roles, WhatsApp automático, consumos y caja, y una app o PWA.
- **Hallazgos:**
  - `CourtSchedule` ya existe, pero solo lo crea la semilla (08:00 a 23:00, 60 minutos) y las reservas no se validan contra él.
  - El navbar dice "ReservaCanchas" fijo y no conoce el negocio; NEG-007 prohíbe renombrar y editar un negocio.
  - El `<input type="date">` con tema oscuro oculta el icono del calendario.
  - Un pago válido solo se devuelve después de cancelar la reserva; con el cobro en el lugar registrado todo pago nuevo queda `DUPLICATE_PAYMENT`.
  - Context7 no estuvo disponible: `scheme-dark` de Tailwind 4.3, `showPicker()` y `isolationLevel` de Prisma 5.22 quedan por verificar (tareas 1.3 y 3.7).
  - El rango acumulado de solo documentos de bajo riesgo se aprueba solo; el de riesgo medio entra al revisor hasta unas 1.900 líneas.
- **Commits:** del usuario, `76f0b9a`, `df9d9a2`, `c5d656d`, `99c1b7c`, `ddbefe8`, `92bcd2c` y `df7a55c`.

### 2026-12-11: T5a a fase 8, pagos reales y archivo de `politica-cobro`

- **Objetivo:** terminar `politica-cobro` (fases 5, 7 y 8), probar con pagos reales y archivarlo.
- **Hecho:**
  - Fase 5 con TDD estricto: desmarcar un turno jugado (T5a), guarda de `DUPLICATE_PAYMENT` tras un cobro (T5b), cobro en el lugar `PUT` y `DELETE /admin/:id/cobro` con el bloqueo de cancha compartido con el webhook (T5c y T5d), saldo y medio final en la vista del dueño (T5e), carga manual sin medio de pago (T5f) y recaudación por lo cobrado (T5g).
  - Fase 7 del panel: desmarcar jugado y carga sin medio (T7a), registrar y corregir el cobro (T7b) y sección "Política de cobro" en todas las pestañas (T7c, más la corrección 7.10a del aviso de Mercado Pago).
  - Fase 8: `tsc`, `test:unit` 1159 de 1159, `npm test` 1499 de 1499, lint y build; CI en verde en `87dfffb` y `6887e49`; `sdd-verify` sin críticos (2 avisos, 6 sugerencias; el aviso de CI quedó resuelto).
  - Pagos reales 3.14, 6.6 y 6.9 con el vendedor de prueba, verificados en la base (ver "Mercado Pago"). Cambio archivado con las specs fusionadas (reservas 40, pagos 32, administracion 25, negocios 24).
- **Decisiones:**
  - 7.3: con un cobro registrado, el panel muestra "Cobrado en el lugar" en vez de "seña pendiente"; la API y la spec no cambian.
  - Archivar después de los pagos reales, para poder corregir dentro del cambio si aparecía un defecto.
  - Puente de formato autorizado para fusionar las specs, como en `edicion-canchas`.
  - Las revisiones de Gentle AI de T5g, 7.10a y de todos los rangos acumulados se omitieron (el rango desde `main` supera el presupuesto del revisor).
- **Hallazgos:**
  - Un guion en el navegador y el registro de tareas deben actualizarse juntos (`tasks.md` y `apply-progress.md`): un `apply-progress` desactualizado generó hallazgos falsos en T7a y T7b.
  - `fill` de chrome-devtools no cambia un `input` de fecha: se usa el setter nativo con eventos `input` y `change`.
  - En SQL de prueba, `booking_payments.id` no tiene valor por defecto (`gen_random_uuid()`) y una conexión `CONECTADA` falsa necesita tokens y vencimiento ficticios por una restricción.
  - Los argumentos de revisión con archivos nuevos van con `--untracked-scope=select --intended-untracked=<ruta> --expected-untracked-inventory=<sha>`; la forma JSON da `invalid_request`.
  - Un commit del usuario con una consulta de consentimiento abierta deja la omisión en `stale_target_identity`; no queda nada abierto.
  - `sdd-archive-compose` rechaza el formato de encabezados del proyecto y, en pagos, los títulos modificados (PAG-020 y PAG-022): hace falta el puente.
- **Commits:** del usuario, `76fcbaf`, `8285b72`, `35c0538`, `6906a61`, `8fe8664`, `3b57f9f`, `1c51ec0`, `fe6283d`, `e6aa438`, `6f026df`, `71723b0`, `87dfffb`, `6887e49`, `61d532f`, `0a916a6` y `87b529e`.

### 2026-12-10 (tarde): 3.9a, T3c a T4 y fase 6 de `politica-cobro`

- **Objetivo:** seguir `politica-cobro` tramo por tramo hasta terminar `tasks.md`.
- **Hecho:**
  - 3.9a: `bloquearTitular` toma la hora después del bloqueo (D5 actualizado) y las pruebas con base restauran la política de `principal` en un `finally`.
  - T3c: la reserva con cuenta nace según la política (`PENDING` en línea, `CONFIRMED` en el lugar, 503 antes de escribir sin conexión) y puente en `BookingsPage.tsx`. T3d: solo se paga una `PENDING` vigente nacida en línea, por `depositAmount`; reglas de lectura y escritura juntas con prueba de coherencia. T3e: tope de 2 por cuenta (pendientes en línea, futuras en el lugar).
  - T4: el invitado sigue la política (total, seña o en el lugar, `initPoint` nulo) con tope por teléfono según la política.
  - Fase 6: T6a (una sola acción según la política en la grilla), T6b ("Mis reservas": vencida, monto, hora límite y "Pagar") y T6c (página del invitado: seña, pago del turno o en el lugar).
  - Guiones del navegador de 3.14 (parte), 6.3, 6.6 y 6.9 corridos por el orquestador con chrome-devtools (backend en 3100, `vite preview` en 4173, reservas de prueba cargadas por SQL); todos correctos.
  - Revisiones de Gentle AI aprobadas: 3.9a, T3c, T3d, T3e y los rangos acumulados hasta `7603a0e`. Omitidas por el usuario: T4, T6a, T6b, T6c y los rangos acumulados desde `86cbfba`.
- **Decisiones:**
  - T3c con `size:exception` (678 líneas, 511 de pruebas).
  - Las correcciones de revisiones van en commits propios (3.9a) cuando el tramo siguiente no tiene margen de presupuesto.
- **Hallazgos:**
  - El límite de uso de 5 horas cortó un agente sin escribir nada; se reanudó con `SendMessage` al renovarse.
  - En Windows, los argumentos de `gentle-ai` escritos desde Python deben usar `newline=''`: un `\r` da `unsupported_contract`.
  - `react-hooks/immutability` rechaza asignar `window.location.href` en manejadores dentro de `map` o de ayudantes del render; se usa `window.location.assign`.
  - Al recargar la página en 4173 se perdió la sesión del jugador (orígenes 4173 y 3100); no se investigó.
  - La tabla de estados de `dominio-reservas` todavía dice que el invitado nace `PENDING`; la actualiza la 5.2.
- **Commits:** del usuario, `0410188`, `989706b`, `7603a0e`, `86cbfba`, `5b73b3e`, `370c183`, `8489ecb` y `e088950`.

### 2026-12-10: T2, correcciones, T3a y T3b de `politica-cobro`

- **Objetivo:** seguir `politica-cobro` tramo por tramo hasta terminar `tasks.md`.
- **Hecho:**
  - T2 con TDD estricto: la preferencia con cuenta cobra `depositAmount ?? totalPrice`, vence con la reserva y responde 409 (vencida, en el lugar, ya pagada) antes de verificar la conexión. La `CONFIRMED` sin política se sigue cobrando por `totalPrice` hasta 3.17.
  - 2.6, correcciones de la revisión de T2: la condición de guardado de la preferencia repite las guardas de lectura (`medioCobroLugar`, política, seña) y compara el vencimiento con la hora del guardado; prueba del 404 en el `PATCH` de la política.
  - T3a: `bloquearTitular` (clave 2 teléfono, 4 cuenta; topes `PENDIENTES` y `FUTURAS`) reemplaza a `bloquearTelefono`, sin cambio para el invitado.
  - T3b: la vista del jugador informa `depositAmount`, `expiresAt` y `EXPIRED` efectivo; pruebas existentes preparadas para T3c.
  - Siete revisiones de Gentle AI aprobadas (tramos y rangos acumulados), todas sin bloqueantes.
- **Decisiones:**
  - Preflight SDD de la sesión: interactivo, híbrido y preguntar si hay riesgo.
  - Las correcciones de una revisión van en un commit propio (2.6) y no dentro del tramo siguiente.
  - Se descartó trabajar con dos agentes (backend y frontend) en paralelo: el frontend depende de T3 a T5 y comparten árbol de trabajo. Se sigue con un solo escritor.
  - En la 3.8 quedan sin tocar `rutasAdminReservas.test.ts` y `aislamientoReservasPagos.test.ts` (no leen la política o forzarla rompería T3e y T4).
- **Hallazgos:**
  - `payment.service.ts` está en CRLF: `git diff --check` marca todo; usar `git -c core.whitespace=cr-at-eol diff --check`. `tasks.md` está en LF.
  - La simulación de `reservaInvitadoCrear` reconoce el bloqueo del teléfono por el texto `(2,` del SQL: las claves de `bloquearTitular` van literales.
  - `TOPE_PENDIENTES_POR_TELEFONO` también rige las pendientes de la cuenta, a pesar del nombre.
  - El gancho de revisión ofrece revisar cada rango acumulado ya aprobado por partes; se revisaron igual.
  - Una seña de 0 no es posible (porcentaje de 1 a 100 y precio mínimo 1).
- **Commits:** del usuario, `2ab5fd0`, `1ec0c9b`, `ff261d6` y `b36d0a0`.

### 2026-12-08 (noche): T1c, la política desde la API

- **Objetivo:** que el dueño consulte y cambie la política, y que las lecturas públicas la informen.
- **Hecho:**
  - T1c con TDD estricto: `GET` y `PATCH /api/v1/admin/politica-cobro` (negocio tomado del token), `politicaCobro` en `/negocios/:slug` y `depositPercent` en el complejo público.
  - Revisiones de T1b y de T1c, aprobadas.
- **Decisiones:** ninguna nueva.
- **Hallazgos:**
  - En rutas de `admin`, las pruebas de 401 y 403 pasan antes de que la ruta exista (`router.use`), así que no cuentan como RED.
  - Tras un commit, el gancho puede ofrecer revisar un rango ya aprobado con otra base.
- **Commits:** del usuario, `a8edec3` y `c2cd315`.

### 2026-12-08 (cierre): T1b y revisión de T1a y T1b

- **Objetivo:** implementar la regla pura de cobro.
- **Hecho:**
  - T1b con TDD estricto: `bookings/politicaCobro.ts` (condiciones de cobro, saldo, medio final y monto cobrado); `public/sena.ts` se fusionó allí.
  - Migración `politica_cobro` aplicada en la base de desarrollo por el usuario.
  - Revisión de Gentle AI de T1a y T1b, aprobada.
- **Decisiones:** ninguna nueva.
- **Hallazgos:** los dos avisos de la revisión no se sostienen contra el código (ver "Revisión de Gentle AI").
- **Commits:** del usuario, `cb408de` y `d9ee2a7`.

### 2026-12-08: planificación de `politica-cobro` y T1a

- **Objetivo:** cerrar el agujero de las reservas con cuenta confirmadas sin pago.
- **Hecho:**
  - Exploración, propuesta, delta specs (`reservas`, `pagos`, `administracion`, `negocios`, `canchas`), diseño y 101 tareas en 23 commits.
  - Línea de base y T1a con TDD estricto: esquema, migración `politica_cobro`, ayudantes de prueba y skill de migraciones.
- **Decisiones:**
  - Preflight SDD: interactivo, híbrido y preguntar si hay riesgo. Un solo cambio, `stacked-to-main`, con la fase 6 (pantallas del jugador) antes de la 5.
  - Una política por negocio (total en línea, seña por defecto o pago en el lugar), igual para cuenta e invitado; sin Mercado Pago conectado, la reserva en línea se rechaza.
  - Tope de 2 pendientes o de 2 futuras activas según la política, contado por separado para la cuenta y el teléfono de invitado.
  - El dueño registra el cobro en el lugar (efectivo o Mercado Pago, saldo exacto), puede cambiarlo o borrarlo y desmarcar "jugado". Sin segundo link.
  - La recaudación suma lo cobrado, también en turnos jugados; un pago en línea posterior al cobro queda como `DUPLICATE_PAYMENT`.
- **Hallazgos:**
  - La preferencia con cuenta cobra `totalPrice` y el webhook espera `depositAmount`: T2 va antes que T3c.
  - La estimación pasó de 1.800 a entre 3.900 y 5.600 líneas.
  - La carga manual guarda `EN_EL_LUGAR` como marca para no caer en el criterio de recaudación anterior.
  - `prisma generate` falla con `EPERM` en Windows si el backend está corriendo.
  - `apply-progress` y los archivos `.md` del cambio son la fuente de verdad; varios espejos de Engram son resúmenes condensados.
- **Commits:** del usuario, `b527ec2` y `f6cbc90`.

### 2026-12-07 (cierre): `edicion-canchas` implementado

- **Objetivo:** editar, desactivar y reactivar canchas desde el panel.
- **Hecho:**
  - Propuesta, delta specs, diseño y 42 tareas.
  - Seis tramos con TDD estricto en el backend: límites de nombre y precio, filtro de reservas futuras, inactivas en el panel, desactivar y reactivar, formulario de alta y edición.
  - Guiones manuales en el navegador correctos y revisión de T2a a T3b aprobada.
- **Decisiones:**
  - Preflight SDD: interactivo, híbrido y preguntar si hay riesgo. Seis commits en `desarrollo` (`stacked-to-main`), con `size:exception` solo para T3a.
  - "Reserva futura": `CONFIRMED` y `PENDING` no vencidas que todavía no empezaron. El nombre se recorta antes de medir y guardar. Las horas vacías de una cancha inactiva dicen "No disponible". El panel relee el contador antes de confirmar la desactivación.
- **Hallazgos:**
  - Con las pruebas, el tamaño real duplicó la estimación inicial.
  - Para separar commits sin commitear se guardó un parche por tramo usando un índice temporal (`GIT_INDEX_FILE`).
  - Mientras se desactiva o reactiva se bloquean los botones de todas las canchas; los precios con decimales se muestran como `$750,5`.
- **Commits:** del usuario, `a0bc324` (planificación y T1 juntos, con mensaje de documentos), `0ac2ea5`, `63a9664`, `a2ead14`, `61a546f`, `02952c5` y `7f585b1`, ya integrados en `main`.
- **Después:** cambio archivado con las specs fusionadas, sin `sdd-verify`; revisión del archivo aprobada y observación 14 corregida. Commits del usuario: `b5dc416` (traslado al archivo) y `6561eba` (specs, informe y documentos), con el mismo mensaje.

### 2026-12-07 (tarde): `registro-jugadores` completo

- **Objetivo:** que un jugador pueda crear su cuenta desde la web.
- **Hecho:**
  - SDD completo con TDD estricto en el backend, en cuatro tramos: validación del registro, teléfono en el panel, vuelta a la página de origen y página `/registro`.
  - Pruebas manuales en el navegador, `sdd-verify` (0 críticos), revisión aprobada, specs fusionadas y cambio archivado.
  - Integración en `main` hecha por el usuario hasta `29b5eba`.
- **Decisiones:**
  - Publicar el registro antes de `politica-cobro`, sin ofrecerlo a negocios reales hasta entonces.
  - Teléfono obligatorio y visible para el dueño; volver a la página de origen; "Crear cuenta" en la barra y en el ingreso; confirmar contraseña; máximo de 72 bytes también para dueños.
- **Hallazgos:**
  - La carga manual del dueño queda a su nombre: sin regla, el panel le ofrecía escribirse a sí mismo.
  - ngrok no está en el `PATH` (ruta completa en "Mercado Pago").
  - Para probar en el navegador hay que compilar con `VITE_API_URL=http://localhost:3100/api/v1` y volver a compilar sin ella al terminar.
- **Commits:** del usuario, `29b5eba`, `0b78264`, `1ec8488`, `fc57b74`, `8614159`, `8d6cd91` y `799acb1`, este último ya integrado en `main`.
- **Después:** se exploró `edicion-canchas` y el usuario cerró sus decisiones: al desactivar se mantienen las reservas (con confirmación que dice cuántas hay), columna "Inactiva" solo con reservas ese día, el precio no toca lo ya creado, se puede mover de complejo, nombre de 3 a 100 y precio de 1 a 99.999.999,99.

### 2026-12-07 (día): `correccion-mercadopago` completo

- **Objetivo:** terminar el cuarto cambio de correcciones y archivarlo.
- **Hecho:**
  - Tareas generadas (31) y aplicadas con TDD estricto: `state` consumido al guardar (T1a), tope de 5 por negocio (T1b), pruebas de los casos aceptados y 404 del webhook (T2).
  - Verificación manual del 404 contra Mercado Pago, con `principal` conectado a un segundo vendedor de prueba.
  - `sdd-verify`, cuatro revisiones de Gentle AI aprobadas, deltas fusionadas y cambio archivado.
- **Decisiones:**
  - Preflight SDD: automático, híbrido y preguntar si hay riesgo. T1 dividido en T1a y T1b; T1a (447 líneas) con `size:exception`.
  - Aceptado: con dos callbacks del mismo `state`, puede que ninguno conecte; y la purga puede borrar un `state` que vence durante el canje (NEG-017). El dueño vuelve a iniciar.
- **Hallazgos:**
  - El diseño que la bitácora daba por no escrito sí estaba en el árbol de trabajo.
  - Descartar el `state` cuando falla un canje puede anular un callback simultáneo que sí había canjeado.
  - Todo simulado de `estadoOAuthMercadoPago` que pase por `iniciarConexion` necesita `findMany`.
  - `sdd-archive-compose` puede copiar la sección de observaciones de una delta dentro del último requisito: revisar la fusión.
  - El modo automático negó a un agente actualizar el espejo de tareas en Engram (#163, desactualizado); el archivo es la fuente de verdad.
- **Commits:** del usuario, `b677de8` (sin formato Conventional Commits), `2baf754`, `6d80298`, `054d2a9` (solo movió el cambio al archivo, con el mensaje del 404) y `491b8e7`.

- 2026-12-07 (noche): arranque de `correccion-mercadopago` (exploración, propuesta y delta specs; commits `48ebda7`, `f9e97c7` y `dba1ff2`).
- 2026-12-07: `correccion-pruebas-sesion` completo (pruebas de bloqueo y barrido, separación de 10 s en los botones, `npm audit fix` en 0; commits de `1a6657c` a `5d83eaf`).
- 2026-12-04 (noche): cierre de `correccion-pertenencia-invitado` y planificación de `correccion-pruebas-sesion` (commits de `79194a8` a `99ca62d`; la revisión con archivos nuevos pide `--intended-untracked-selection`).
- 2026-12-04 (siesta): U1 de `correccion-pertenencia-invitado` (vista del jugador con campos permitidos; commit `c8fcf0d`).
- 2026-12-04 (tarde): integración de `correccion-sesion` y planificación de `correccion-pertenencia-invitado` (commit `82092af`).
- 2026-12-04: `correccion-sesion` completo (respuesta perdida, cupo, purga y máximo de sesiones; commits de `fca5161` a `2ca8d15`).
- 2026-12-03 (última): `specs-base` archivado, `npm audit` de producción en 0 y planificación de `correccion-sesion` (commits `8bfd8d3` y `15ca14f`).
- 2026-12-03 (noche): puesta al día y CodeGraph actualizado a v1.6.7 (sin commits en la sesión).
- 2026-12-03 (cierre): `sesion-persistente` completo (token de refresco con rotación; commits de `161d17d` a `79dfeee`).
- 2026-12-03: `anticipacion-reserva` completo (reserva hasta 1 hora antes, hora de Buenos Aires) y plan de cuatro cambios (commits `802b163` y `d0aef5e`).
- 2026-12-02 (cierre): pagos reales de prueba confirmados por webhook, corrección de NEG-023 y archivo de `mercadopago-por-negocio` (commits `9633c21`, `a69667c`, `1d20a98` y `be818e2`).
- 2026-12-02 (tarde): túnel de ngrok con dominio fijo, aplicación de Mercado Pago y conexión OAuth real (R2 verificada); sin commits en la sesión.
- 2026-12-02: puesta al día, sistema levantado y arreglo provisorio de Git Bash (sin commits en la sesión).
- 2026-12-01: `mercadopago-por-negocio`, del lote 5 a la verificación (0 críticos; 960 de 960 pruebas; todo publicado en `6699da2`).
- 2026-11-30: `mercadopago-por-negocio`, de la propuesta al apply de UT-4 (decisiones D9 a D13; sin commits en la sesión).
- 2026-11-27: puesta al día y exploración de `mercadopago-por-negocio`; DP-15 (cada negocio conecta su Mercado Pago con OAuth, sin comisión); sin commits en la sesión.
- 2026-11-25: `multi-tenant-negocios`, de UT-5 al archivo e integración en `main` (commits `d1cedc8`, `6a35114` y `738c1b6`).
- 2026-11-24: specs vigentes sin `[OBJETIVO]` en lo implementado y cambio `calidad-ci-backend` completo, con CI en GitHub Actions (commits `74e6825`, `9a484b7`, `7f30b2b`, `764e21e` y `26b09d3`).
- 2026-11-19: `reserva-invitado` de UT-6 al archivo, con las specs vigentes fusionadas (sin commits en la sesión).
- 2026-11-18 (tarde): specs, diseño y primeras entregas de `reserva-invitado` (commits `8202f04`, `7621aad` y `8995431`).
- 2026-11-17 y 2026-11-18: specs base completas y cambio `deuda-auditoria` (commits `ff0af29` y `46ec70d`).
- 2026-11-16: migración a SDD (fundación): `openspec/`, `docs/` con ADR 0001 a 0003, skills, comandos, agentes y esta bitácora; decisiones de producto multi-tenant, roles y cobro configurable (commits `4050ead`, `4acb8e2`, `7f28287`, `bb1a116`).
- 2026-11-09: prevención de overbooking (restricción `EXCLUDE` gist, bloqueo por cancha con `pg_advisory_xact_lock`, 409 ante solapamiento y tests de concurrencia), integrada en `main` con `fix/security-audit`.
