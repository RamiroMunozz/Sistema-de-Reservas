# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo`. Al preparar el tercer cierre del 2026-12-07: `desarrollo` y `origin/desarrollo` en `dba1ff2`; `main` y `origin/main` en `96d2d2a` (sin integrar lo nuevo, solo documentos). Sin commitear en ese momento: esta bitácora y la hoja de ruta.
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 36, autenticacion 30, administracion 22, canchas 15, pagos 29, negocios 23), con `correccion-pruebas-sesion` fusionado (AUT-023, NEG-002, NEG-003 y RES-034).
- **Cambios SDD:**
  - En curso: `correccion-mercadopago` (cuarto de las correcciones previas al N.º 9), con exploración y propuesta. Delta specs listas y commiteadas (`negocios` NEG-015, NEG-017, NEG-019 y NEG-020; `pagos` PAG-017 y PAG-028; la regla del 404 de PAG-017 está marcada "pendiente de verificación manual" y no debe fusionarse al archivar sin esa verificación). El diseño (`design.md`) NO se escribió: el agente `sdd-design` seguía corriendo al cerrar y no entregó nada; hay que relanzarlo (`/gentle-sdd-continue correccion-mercadopago`). Tampoco hay tareas. Dos tramos: T1 OAuth (140-220 líneas) y T2 webhook y specs (90-150). Punto abierto para el diseño: si NEG-017 exige que el `state` exista o que siga vigente dentro del bloqueo (la delta dice que uno validado al llegar no se rechaza por vencer durante el canje de hasta 8 s).
  - Archivados en `openspec/changes/archive/`: `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `specs-base`, `anticipacion-reserva` y `sesion-persistente` (2026-12-03), `correccion-sesion` y `correccion-pertenencia-invitado` (2026-12-04), `correccion-pruebas-sesion` (2026-12-07).
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): sin cambios en esta sesión.
  - Base descartable `reservas_prueba` (puerto 5434): encendida y sembrada. La prueba de navegador de T3 creó y borró una reserva de invitado.
- **Pruebas:** 2026-12-07, sobre `eade540` (`sdd-verify`): `tsc` sin errores, `test:unit` 922 de 922, `npm test` 1196 de 1196 contra `reservas_prueba`, lint y build del frontend correctos, `npm audit` en 0 en backend y frontend. Navegador de T3 correcto. Al cerrar se repitieron las verificaciones de integración (ver la entrada de la sesión).
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. En verde sobre `eade540` (corrida 47750317305); la de `5d83eaf` (47751703318) estaba en curso al preparar el cierre.
- **Revisión de Gentle AI:** revisados y aprobados T1 (cuatro revisores) y T2a (uno). Omitidos por el usuario: T2b, T3 y T4 (código generado) y todos los rangos acumulados desde `99ca62d`. Sin revisión desde antes: `51166b5` (`.env.example`, los agentes no pueden leerlo), el archivo `99ca62d`, `0f3f9ca` y `79dfeee`. Un rango mayor a unas 2.100 líneas excede el límite del revisor.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000. Resuelve D7. `BACKEND_URL` ya apunta ahí.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `REVOCADA` (el vendedor de prueba `2723328872` quitó el permiso como prueba). Hay que reconectar para seguir probando. R1 y R2 verificadas.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía se trata como ausente (`security.ts:41`, `|| undefined`): la nota anterior de que impedía el arranque estaba desactualizada.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; el `.env.example` de la raíz lo actualiza el usuario a mano (`backend/.env.example` no existe ni estuvo versionado).
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos. CodeGraph actualizado a v1.6.7; este repositorio no tiene índice (`.codegraph/`).
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM, renovación bajo `pg_advisory_xact_lock(3, hashtext(idNegocio))`, flujo OAuth del dueño); cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle.

## Próximo paso

1. `correccion-mercadopago`: revisar las delta specs, escribir el diseño que falta (ver "Cambios SDD"), generar las tareas (`/gentle-sdd-continue correccion-mercadopago`) y aplicar T1 y T2, cada uno con su commit y su revisión. El preflight SDD se vuelve a preguntar (el vigente fue interactivo, híbrido y preguntar si hay riesgo). Antes de T2: verificación manual del 404 con dos vendedores de prueba (reconectar `principal` con el vendedor B, consultar el pago `191815764021` del vendedor A con su token y, si el panel lo acepta, simular la notificación con `?negocio=`); si Mercado Pago no responde 404, la regla de PAG-017 no se implementa. La rotación de la clave de cifrado (prefijo `v1` es versión de formato, no id de clave; NEG-014 habla de "versión de la clave") queda para `despliegue`, cuando haya tokens reales. Para pruebas de navegador, sin tocar los servidores abiertos: backend en 3100 contra `reservas_prueba` y `vite preview` en 4173.
2. `registro-jugadores` (N.º 9): página `/registro` y botón "Crear cuenta" sobre `POST /auth/register`, solo para jugadores; máximos de longitud en `auth.dto.ts`; corregir el nombre en blanco de la barra (`Navbar.tsx` usa `name`).
3. `edicion-canchas` (N.º 10): editar todos los datos desde el panel, desactivar y reactivar; `GET /admin/complexes` debe devolver también las inactivas.
4. `politica-cobro` (N.º 11), con la reserva con cuenta que nace `CONFIRMED` sin pago. Antes de ofrecer el sistema: probar el reembolso directo con una cuenta real, verificar `expires_in` y revisar los textos de `SeccionMercadoPago.tsx`.
5. Pruebas del frontend en `calidad-ci` (N.º 14), con la página del invitado como primer caso: T3 se apoyó solo en lint, build y prueba manual. Opcional: deshabilitar "Actualizar estado" y "Reintentar" desde el instante de la consulta automática (hoy solo tras un clic ignorado, por `react-hooks/refs`). Para `panel-super-admin`: el dueño de un negocio inactivo sigue operando (W7).
6. Reinstalar Git en `D:\Git` y borrar `~/.bashrc` y `~/.bash_profile`. Decidir si se borra la rama `respaldo-be522a4`.

## Configuración vigente

- **Ramas:** `main` (estable) y `desarrollo` (trabajo diario). Se commitea en `desarrollo`; al cerrar el día, con todo verificado, se integra en `main` por fast-forward y se publica (`/cerrar-sesion`). Sin PR.
- **SDD:** pace `interactive`, artefactos `hybrid` (`openspec/` + Engram), presupuesto de revisión de 400 líneas por cambio.
- **TDD estricto:** solo backend (`npm run test:unit` para iterar; `npm test` contra la base descartable para lo que usa la base); el frontend no tiene tests hasta el cambio `calidad-ci`.
- **Commits:** Conventional Commits en español, sin atribución a IA.

## Registro de sesiones

La más reciente primero. Se mantienen unas 10 entradas; las más antiguas se resumen en una línea al final.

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
