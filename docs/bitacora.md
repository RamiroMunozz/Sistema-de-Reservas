# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo`. Al preparar el cierre del 2026-12-08: `desarrollo` en `f6cbc90`; `origin/desarrollo` en `b527ec2`; `main` y `origin/main` en `d222618`. Sin commitear en ese momento: esta bitácora y la hoja de ruta. `main` no recibe `politica-cobro` hasta terminar su fase 8.
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 36, autenticacion 31, administracion 22, canchas 19, pagos 29, negocios 23), con `registro-jugadores` fusionado (AUT-001, AUT-002, AUT-012, AUT-031, NEG-007, ADM-008, ADM-016, RES-013 y RES-016). Con `edicion-canchas` fusionado (CAN-002, CAN-003, CAN-005, CAN-009, CAN-010, CAN-014 a CAN-019 y ADM-012).
- **Cambios SDD:**
  - En curso: `politica-cobro` (`openspec/changes/politica-cobro/`), planificado y con T1a commiteado (`f6cbc90`); 8 de 101 tareas marcadas, más 1.7 pendiente de marcar. Sigue T1b (tareas 1.8 a 1.12). Orden de fases: 0, 1, 2, 3, 4, 6, 5, 7 y 8.
  - Archivados en `openspec/changes/archive/`: `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `specs-base`, `anticipacion-reserva` y `sesion-persistente` (2026-12-03), `correccion-sesion` y `correccion-pertenencia-invitado` (2026-12-04), `correccion-pruebas-sesion`, `correccion-mercadopago`, `registro-jugadores` y `edicion-canchas` (2026-12-07).
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): `principal` reconectado a Mercado Pago el 2026-12-07. Falta confirmar que se aplicó la migración `20261208163641_politica_cobro` (`npx prisma migrate deploy` y `npx prisma generate`, con el backend detenido).
  - Base descartable `reservas_prueba` (puerto 5434): encendida, con la migración `politica_cobro` aplicada y la semilla recargada.
- **Pruebas:** 2026-12-08, sobre el contenido de `f6cbc90` antes del commit: `tsc` sin errores, `test:unit` 1014 de 1014 y `npm test` 1306 de 1306. Lint y build del frontend correctos sobre `b527ec2`.
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. Última verificada en verde: `6561eba` (corrida 47952987855); `b527ec2` no se comprobó.
- **Revisión de Gentle AI:** la planificación de `politica-cobro` (`b527ec2`, 2.893 líneas) quedó sin revisar: excede el presupuesto de contexto del revisor (`lens_context_budget_exceeded`). Los tramos siguientes se revisan tomando `b527ec2` como primera base. Aprobados antes: T2a a T3b de `edicion-canchas` y su archivo (aviso R3-001: `canchasPanel.ts` sin pruebas automáticas), `registro-jugadores` y `correccion-mercadopago`.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000; `BACKEND_URL` ya apunta ahí. No está en el `PATH`: `& "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe" http --url=crock-lasso-reawake.ngrok-free.dev 3000`.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `CONECTADA` con el vendedor de prueba `3674981056`. Los pagos anteriores son del vendedor `2723328872`. R1 y R2 verificadas.
  - Consultar un pago de otra cuenta, o uno inexistente, responde 404 `Payment not found` (verificado el 2026-12-07); el webhook responde 200 con aviso de revisión manual.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía se trata como ausente (`security.ts:41`, `|| undefined`): la nota anterior de que impedía el arranque estaba desactualizada.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; el `.env.example` de la raíz lo actualiza el usuario a mano (`backend/.env.example` no existe ni estuvo versionado).
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos. CodeGraph actualizado a v1.6.7; este repositorio no tiene índice (`.codegraph/`).
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Los jugadores crean su cuenta en `/registro` (teléfono obligatorio, que el dueño ve con enlace a WhatsApp salvo en sus propias cargas). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM y flujo OAuth del dueño). Renovación, guardado de la conexión y desconexión comparten `pg_advisory_xact_lock(3, hashtext(idNegocio))`; el `state` se consume al guardar y cada negocio conserva como máximo 5. Cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle, salvo el 404 de la consulta del pago. El dueño edita, desactiva y reactiva canchas desde el panel; `GET /admin/complexes` devuelve también las inactivas con `reservasFuturas`, y la grilla las muestra solo los días con reservas.

## Próximo paso

1. Commitear esta bitácora y la hoja de ruta, y publicar `desarrollo`. No integrar en `main` mientras `politica-cobro` esté a medias.
2. Aplicar la migración en la base de desarrollo, si no se hizo (`npx prisma migrate deploy` y `npx prisma generate` en `backend`, con el backend detenido), y marcar la tarea 1.7.
3. Continuar `politica-cobro` con `/gentle-sdd-apply politica-cobro`: T1b (regla pura de cobro). Los commits los hace el usuario, uno por tramo.
4. Antes de la tarea 5.16 (a más tardar antes de 7.5), decidir la 7.3: una `PENDING` con seña confirmada a mano y cobrada en el lugar mostraría saldo 0 y "seña pendiente".
5. Antes de ofrecer el sistema, con una cuenta real: probar el reembolso directo, comprobar que un pago recién creado nunca responda 404 de forma pasajera, verificar `expires_in` y revisar los textos de `SeccionMercadoPago.tsx`.
6. Pendientes menores: prueba de `user.phone` en los listados del dueño; alta de negocio (nombres medidos antes de recortar y correo sin máximo); mensaje de correo en uso duplicado; teléfonos antiguos sin normalizar; aviso de `StateNoDisponibleError`. Para `calidad-ci`: `canchasPanel.ts`. Para `panel-super-admin`: W7. Para `despliegue`: rotación de la clave de cifrado, verificación de correo y CAPTCHA.
7. Reinstalar Git en `D:\Git` y borrar `~/.bashrc` y `~/.bash_profile`. Decidir si se borra la rama `respaldo-be522a4`.

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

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

### 2026-12-07 (noche): arranque de `correccion-mercadopago`

- **Objetivo:** empezar el cuarto cambio de correcciones (Mercado Pago) y cerrar la sesión antes de agotar el crédito.
- **Hecho:**
  - Exploración verificada contra el código, con los cinco puntos del inventario clasificados.
  - Propuesta con dos tramos y no objetivos explícitos.
  - Delta specs de `negocios` y `pagos` escritas y commiteadas; el diseño se lanzó en paralelo pero no llegó a escribirse antes del cierre.
  - Integración en `main` hecha por el usuario hasta `96d2d2a`.
- **Decisiones:**
  - (d) Los pagos de la cuenta anterior quedan aceptados como hoy (D9, solo log); se aclaran las specs.
  - (e) La rotación de la clave de cifrado sale del cambio y queda para `despliegue`.
  - (c) Un 404 de Mercado Pago al consultar el pago responde 200 con advertencia; 5xx, red, 401 tras renovar y 403 siguen en 502. Condicionado a una verificación manual previa.
  - (a) y (b): el `state` se consume al final, dentro del bloqueo `(3, negocio)`, y cada negocio conserva los 5 más nuevos.
- **Hallazgos:**
  - El pedido "webhook con 502" estaba mal planteado: el 502 ya existe; el defecto es que un 4xx permanente también lo da (`payment.service.ts:308-321`).
  - La regla del 404 va en PAG-017, no en PAG-027; NEG-019 también cambia; `guardarConexion` se llama directo desde tres archivos de pruebas.
  - `EstadoOAuthMercadoPago` no tiene índice por `negocioId`; con el tope no hace falta migración.
  - El ejecutor `sdd-explore` no tiene herramienta de escritura: el `exploration.md` lo guardó el orquestador.
  - La nota de la bitácora sobre la clave vacía estaba desactualizada (corregida).
  - El gancho de revisión se repite por cada candidato nuevo, incluidos los rangos acumulados de solo documentación; el usuario los omitió todos.
- **Commits:** del usuario, `48ebda7`, `f9e97c7` y `dba1ff2`.

### 2026-12-07: `correccion-pruebas-sesion` completo

- **Objetivo:** generar las tareas del cambio y aplicarlas hasta archivarlo.
- **Hecho:**
  - Tareas (33, en 5 fases) y compuerta 3.0: delta de RES-034, D7 y pregunta abierta del diseño alineados con el límite de 10 s en los botones.
  - T1 sesión: pruebas de `lock_timeout` y AUT-023, borrado del `orderBy` redundante y nota de orden de bloqueos. Revisión de Gentle AI aprobada con cuatro revisores; se tomaron dos sugerencias como comentarios.
  - T2a: 9 pruebas `db` (barrido de vencidas, semilla, slug repetido, seña posterior, cancha inactiva); revisión aprobada sin hallazgos. T2b: casos `COMPLETED`, S5 y rótulos NEG corregidos.
  - T3: separación de 10 s también en "Actualizar estado" y "Reintentar" (`solicitarConsultaManual`); prueba manual en el navegador con DevTools, correcta.
  - T4: `npm audit fix` sin `--force`, de 4 a 0 vulnerabilidades en backend y de 12 a 0 en frontend.
  - `sdd-verify` sin críticos, deltas fusionadas, observaciones marcadas y cambio archivado.
- **Decisiones:**
  - Estrategia de cadena `stacked-to-main` (commits secuenciales en `desarrollo`, sin PR).
  - Los botones "Actualizar estado" y "Reintentar" respetan los 10 s; la carga inicial y la recarga siguen exentas.
  - El usuario omitió la revisión de T2b, T3, T4 y de los rangos acumulados desde `99ca62d`.
- **Hallazgos:**
  - Bajo Prisma 5.22, `lock_timeout` da `P2010` con `meta.code` `55P03`, y `23505` por `$executeRaw` no trae el nombre del índice.
  - La alteración de no vacuidad propuesta para 1.3 (retener la sesión revocada) no hacía fallar la prueba: el `deleteMany` también espera esa fila; se usó una fila ajena.
  - La aserción nueva de 2.9 no tiene alteración propia que la haga fallar (el 400 ya implica que no se creó la reserva); quedó documentada.
  - Una reserva extra en un negocio compartido contamina las pruebas de métricas y de listado completo; se borra en un `finally`.
  - `react-hooks/refs` impide leer la referencia al renderizar, así que los botones se deshabilitan solo tras un clic ignorado.
  - El gancho de revisión exige un preflight por cada candidato, incluido el rango acumulado; con candidatos ya revisados conviene omitirlo. El START se rechaza si las opciones del preflight SDD (Artifacts) no van en el orden OpenSpec, Engram, Both.
  - `tasks.md` se commiteó con fin de línea CRLF; conservarlo al editar para no reescribir el archivo entero.
  - Los espejos de Engram de spec, diseño y tareas del cambio quedaron desfasados (#149, #150, #152) y hay un conflicto de `mem_judge` sin resolver contra #152, #133 y #145. Los archivos del archivo son la fuente de verdad.
- **Commits:** del usuario, `1a6657c`, `e6ae452`, `04737d0`, `0a93f29`, `1ac7f1f`, `eade540` y `5d83eaf`.

### 2026-12-04 (noche): cierre de `correccion-pertenencia-invitado` y planificación de `correccion-pruebas-sesion`

- **Objetivo:** terminar el segundo cambio de correcciones y arrancar el siguiente.
- **Hecho:**
  - U2a, U2b, U3 y U4 con TDD estricto en el backend, probados, revisados y commiteados; cambio archivado con las specs fusionadas.
  - Integración en `main` hasta `99ca62d`.
  - Exploración, propuesta, delta specs y diseño de `correccion-pruebas-sesion`.
- **Decisiones:** aprobadas las siete recomendaciones de la exploración (10 s entre consultas del invitado, pendientes viejos incluidos, rótulos NEG corregidos, semilla solo observada, `negocio.slug` en NEG-002 y NEG-003, limpiar solo las observaciones de transiciones y documentar `lock_timeout` sin cambiar la respuesta); hacer ese cambio y después el de Mercado Pago.
- **Hallazgos:**
  - `backend/.env.example` no existe.
  - Con archivos nuevos sin seguimiento, la revisión pide `--intended-untracked-selection` con JSON `{schema, untracked_scope, expected_untracked_inventory, intended_untracked}`.
  - El navegador se puede probar sin tocar los servidores abiertos: backend en 3100 contra `reservas_prueba` y `vite preview` en 4173.
  - Importar `backend/prisma/seed.ts` ejecuta la semilla y borra los datos.
- **Commits:** del usuario, `79194a8`, `8b1cecb`, `cb932e7`, `026a691`, `90a2757`, `51166b5` y `99ca62d`.

### 2026-12-04 (siesta): U1 de `correccion-pertenencia-invitado`

- **Objetivo:** implementar el primer tramo.
- **Hecho:**
  - Integración en `main` hasta `e8dc7ae`.
  - U1 con TDD estricto: el jugador recibe solo los campos permitidos de su reserva, con cancha y negocio, y la carga manual del dueño responde con la vista del panel.
  - Pruebas con base y en el navegador, y revisión aprobada sin hallazgos.
- **Decisiones:** ninguna nueva.
- **Hallazgos:**
  - Las pruebas de U1 pesaron mucho más que el código: 387 líneas en total.
  - `gentle-ai` dio `command not found` en Git Bash durante un rato, mientras en PowerShell funcionaba; volvió a responder sin cambios conocidos.
- **Commits:** del usuario, `c8fcf0d`.

### 2026-12-04 (tarde): integración, prueba en el navegador y planificación de `correccion-pertenencia-invitado`

- **Objetivo:** integrar `correccion-sesion` en `main` y arrancar el segundo cambio de correcciones.
- **Hecho:**
  - `desarrollo` integrado en `main` por fast-forward hasta `14bc286` y publicado.
  - Prueba del frontend en el navegador con las dependencias nuevas, correcta.
  - Exploración, propuesta, delta specs (`reservas`, `pagos`, `canchas`, `administracion`; 19 requisitos modificados), diseño y tareas de `correccion-pertenencia-invitado`.
- **Decisiones:**
  - Dividir: este cambio toma pertenencia, respuestas, página del invitado y panel; pruebas, pendientes de sesión y dependencias pasan a otro.
  - Reserva ajena responde 404; límite propio de 120 para consultar la reserva de invitado; `segundosRestantes` y slug del negocio en la vista pública.
  - U2 se corta en U2a y U2b.
- **Hallazgos:**
  - "Reservar de nuevo" de la página del invitado lleva siempre a `principal`.
  - "Todas las Reservas" muestra en inglés todos los estados salvo `EXPIRED`.
  - CAN-002, CAN-003, CAN-005 y CAN-015 citan rutas viejas y quedan fuera del cambio.
  - Vite rechaza un segundo servidor de desarrollo del mismo proyecto.
- **Commits:** del usuario, `82092af`.

### 2026-12-04: `correccion-sesion` completo

- **Objetivo:** cerrar la sesión que quedó cortada por los límites de uso y terminar `correccion-sesion`.
- **Hecho:**
  - Apply en tres tramos con TDD estricto: respuesta perdida, cupo de renovaciones, purga de tokens, cierre voluntario y máximo de 10 sesiones.
  - Verificación final, verificación SDD, delta spec fusionada (`autenticacion`: 27 a 30 requisitos) y cambio archivado.
- **Decisiones:**
  - Entrega en tres tramos; el tercero (497 líneas) con `size:exception`.
  - El 429 del cupo cuenta como intento fallido del limitador por IP; quedó escrito en AUT-023 y AUT-028.
  - La purga retiene los tokens usados 30 días desde su uso y los nunca usados 30 días desde su creación, sin liberar cupo.
  - Preflight SDD: interactivo, híbrido y preguntar si hay riesgo.
- **Hallazgos:**
  - La purga por fecha de creación debilitaba la detección de reúso y permitía superar el cupo (se midieron 59 renovaciones en 15 minutos).
  - `sdd-archive-compose` exige encabezados `### Requirement:` y secciones en inglés: se compone con un puente de formato temporal sobre copias fuera del repositorio.
  - Con el motor de Docker apagado, `docker.exe ps` tarda minutos en fallar; `prisma migrate deploy` da P1001 enseguida.
- **Commits:** del usuario, de `fca5161` a `2ca8d15`.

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
