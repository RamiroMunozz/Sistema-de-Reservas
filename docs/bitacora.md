# Bitácora de sesiones

Memoria versionada del proyecto. Se carga automáticamente desde `CLAUDE.md` en cada sesión.
Se actualiza al cerrar cada sesión con `/cerrar-sesion`.

## Estado actual

- **Rama activa:** `desarrollo`. Al cerrar el 2026-12-15 (tarde): `desarrollo` y `origin/desarrollo` en `f24cf0f` más el commit de esta bitácora (publicada; la CI de `f24cf0f` seguía corriendo al cerrar y la de los cuatro commits anteriores del N.º 14 pasó en verde). Sin commitear: el reformato de tablas de `docs/producto/hoja-de-ruta.md` (el editor del usuario; solo contenido propio: el N.º 14 "en curso") y esta bitácora. `main` y `origin/main` en `ddebffe`: faltan 9 commits por integrar (todo el backend del N.º 14).
- **Specs vigentes:** los 6 dominios en `openspec/specs/` (reservas 40, autenticacion 31, administracion 47, canchas 22, pagos 32, negocios 24), con `horarios-por-cancha` (CAN-020 a CAN-022, ADM-046 y ADM-047 agregados; CAN-005, RES-004, RES-020, ADM-012 y ADM-038 modificados; observaciones nuevas en los tres dominios), `registro-jugadores`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha` fusionados. `tarjetas-grilla-filtro-cancha` agregó ADM-044 y ADM-045, modificó ADM-008, ADM-012, ADM-013, ADM-016, ADM-025 y ADM-035, aclaró la observación 4 y agregó las observaciones 23 a 25 de `administracion` (fusión con el puente de formato). `panel-dueno-recaudacion` agregó ADM-026 a ADM-043, modificó ADM-004, ADM-005, ADM-006, ADM-008, ADM-011 (nuevo título: "Resumen del mes en la pestaña "Estadísticas""), ADM-012, ADM-013, ADM-014 y ADM-024, y PAG-031, y agregó las observaciones 17 a 22 de `administracion` (fusión con el mismo puente de formato). Antes: `politica-cobro` agregó RES-037 a RES-040, PAG-030 a PAG-032, ADM-023 a ADM-025 y NEG-024, y modificó otros 25 requisitos (más CAN-001 y CAN-004). El archivo de `politica-cobro` usó el puente de formato de `edicion-canchas` (la composición nativa no acepta `### ID:` ni `## AGREGADO`).
- **Cambios SDD:**
  - En curso: ninguno. El siguiente es el N.º 15 `bloqueo-de-turnos` (pendiente en la hoja de ruta).
  - Archivados en `openspec/changes/archive/`: `horarios-por-cancha` (2026-12-17; 97 de 97 tareas marcadas, las casillas de los commits del usuario y la fase 11 al archivar con su evidencia; commits de código T1a `3da2ea3`, T1b1 `343b7da`, T1b2 `57bce5c`, T2a1 `be9b96d`, T2a2 `6b8c456`, T2b1 `4d4d0d2`, T2b2 `f24cf0f`, T3 `07e46d4`, T4 `d5e691f` y T5 `211452b`, y documentación `a400374`; CI en verde en `a400374`; pendientes que dejó: ver su `archive-report.md` y "Próximo paso"), `tarjetas-grilla-filtro-cancha` (2026-12-15; 53 de 53 tareas marcadas; commits T1 `46ddab6`, T2 `37b04fe`, T3a `f2a8007`, arreglo del foco `3a62362`, T3b `5ce4e7f`, verificación final `a1ba4fc`, idioma y G5 `c8c2282` y archivo `7a0611a`; pendientes que dejó: ver su `archive-report.md` y "Próximo paso"), `panel-dueno-recaudacion` (2026-12-14; 128 de 129 tareas marcadas en su `tasks.md` (sin marcar solo la 8.5, el reembolso directo con una cuenta real) y el estado de la fase 8 en su `archive-report.md`; commits de código T1 `01d7633`, T2a1 `73e33c4`, T2a2 `c10421f`, T2b `009c031`, T3 `e764b87`, 5b `b5a4937`, 5c `7173894`, `acf5001`, T5d1 `f1cfb93`, T5d2 `a49043c`, T5d3 `7b11740` y `e6ce2cc`, T5d4 `3bf277f`, `659e5ff` y `bf40997`; pendientes que dejó: ver "Próximo paso"), `politica-cobro` (2026-12-11), `deuda-auditoria` (2026-11-18), `reserva-invitado` (2026-11-19), `calidad-ci-backend` (2026-11-24), `multi-tenant-negocios` (2026-11-25), `mercadopago-por-negocio` (2026-12-02), `specs-base`, `anticipacion-reserva` y `sesion-persistente` (2026-12-03), `correccion-sesion` y `correccion-pertenencia-invitado` (2026-12-04), `correccion-pruebas-sesion`, `correccion-mercadopago`, `registro-jugadores` y `edicion-canchas` (2026-12-07).
- **Bases de datos:**
  - Desarrollo, contenedor `sports_booking_postgres` (puerto 5433): `principal` conectado al vendedor de prueba `3674981056`, con política `SENA`; migración `20261208163641_politica_cobro` aplicada el 2026-12-08. Quedan allí las reservas de los pagos reales del 2026-12-11 y las dos de G6 del 2026-12-14 (turnos del 15/12 a las 20:00, confirmada, pagada y cobrada, y a las 21:00, cancelada y devuelta).
  - Base descartable `reservas_prueba` (puerto 5434): encendida, con la migración `politica_cobro` aplicada y la semilla recargada.
- **Pruebas:** 2026-12-14, sobre `bf40997` (fase 6.1): `tsc` sin errores, `test:unit` 1245 de 1245, `migrate deploy` y semilla sobre `reservas_prueba`, `npm test` 1657 de 1657, y lint y build del frontend correctos. Guiones del navegador: G1 a G5, G7 y G8 correctos el 2026-12-12 (el reembolso directo no se pudo verificar: 503 sin Mercado Pago conectado; Firefox no está instalado); G9 y G10 el 2026-12-14 (dos defectos corregidos y reverificados; escala de grises parcial); G6 el 2026-12-14 con pagos reales: pasa con límites (los tres movimientos cayeron el mismo día, así que "cada monto en su día" con pagos reales no se probó; lo cubren las pruebas con base y G4). `tarjetas-grilla-filtro-cancha` (2026-12-15, sobre `c8c2282`): `tsc` sin errores, `test:unit` 1252 de 1252, `npm test` contra `reservas_prueba` 1680 de 1680, lint y build del frontend correctos; guiones G1 a G4 correctos en Chromium (los defectos del foco con StrictMode y de "Desmarcar jugado" se corrigieron y reverificaron) y G5 en un teléfono real correcto (el traductor del navegador desordenaba el detalle del cobro: `lang="es"`). Sin verificar: Firefox, lector de pantalla real y `showModal()` en móviles. `horarios-por-cancha` (2026-12-15, backend hasta `f24cf0f`): `tsc` sin errores, `test:unit` 1381 de 1381 y `npm test` contra `reservas_prueba` 1874 de 1874 (85 archivos); verificaciones en ejecución con HTTP real (tareas 3.8, 4.13 y 5.10) correctas, incluido `@db.Time` en Prisma 5.22 sin corrimiento y con `TZ=America/Argentina/Buenos_Aires`. Sin guiones del navegador todavía (el frontend no se tocó).
- **CI:** `.github/workflows/ci.yml` en cada push a `desarrollo` y a mano. Verificada en verde el 2026-12-14 (con `gh run list`) en `bf40997`, `8c6b835`, `6d770af`, `cf8dc2e`, `c213c50`, `60e4508`, `0599821`, `8f03c47`, `46ddab6`, `37b04fe`, `5ce4e7f`, `a1ba4fc`, `c8c2282` y `7a0611a` (los cuatro últimos el 2026-12-15); también en verde el 2026-12-15 en `3da2ea3`, `343b7da`, `57bce5c`, `be9b96d`, `6b8c456` y `4d4d0d2` (la de `f24cf0f` seguía corriendo al cerrar).
- **Revisión de Gentle AI:** `politica-cobro`: aprobados T1a a T3e (incluidos 2.6 y 3.9a), T5a a T5f, T7a a T7c y los rangos acumulados hasta `7603a0e`. Omitidos por el usuario: T4, T6a a T6c, T5g, 7.10a, los documentos de verificación y archivo, y todos los rangos acumulados desde `86cbfba`. El rango acumulado desde `main` (50 archivos, 6.708 líneas) siempre falla con `lens_context_budget_exceeded`: se omite. Avisos no bloqueantes aceptados: nombre de `TOPE_PENDIENTES_POR_TELEFONO` (rige también para la cuenta), "Esta reserva no se puede pagar." duplicado en `payment.service.ts` y `linkDePago.ts`, restauración de la política en `finally` sin `$disconnect` si falla, y el cambio de medio de cobro sobre una `COMPLETED` sin prueba. Planificación de `panel-dueno-recaudacion` (rangos acumulados de 376, 873 y 1.866 líneas, solo documentos): tres revisiones aprobadas sin bloqueantes; los avisos se llevaron a las tareas (8.2b) y al diseño. Rangos de solo documentos de bajo riesgo se aprueban solos. `panel-dueno-recaudacion` (2026-12-12): aprobados, sin bloqueantes y con acuse, T1, T2a1, T2a2, T2b, T3, 5b, 5c, la corrección de `CampoFecha` y el diseño de la 5d (los avisos pasaron a las tareas y specs de la 5d: capacidad con horario que cierra antes de abrir, rango del mes anterior en la comparación, pruebas de `meses.ts` y `periodoDelFiltro` cuando exista `calidad-ci`). El gancho de cierre ofrece siempre el rango acumulado desde `d9ebba8`; se omitió porque cada tramo ya tiene su revisión. 2026-12-14: aprobada, sin hallazgos y con acuse, la planificación de la 5d (`tasks.md`, 121 líneas). Los tramos T5d1 a T5d4 y los documentos de las fases 6 y 7 NO tuvieron revisión de Gentle AI: el gancho ofreció solo el rango acumulado desde `d9ebba8` (de 4.043 a 7.244 líneas), que falla con `lens_context_budget_exceeded` (la primera vez, tras aceptar la consulta) y que el usuario omitió las demás veces (`declined_this_candidate`). Cada tramo se verificó con pruebas, lint, build y los guiones G9 y G10. `tarjetas-grilla-filtro-cancha` (2026-12-14 y 2026-12-15): nada de su código ni de sus documentos tuvo revisión de Gentle AI. El gancho ofreció el rango acumulado desde `main` (de 1.738 a 3.718 líneas) y cada candidato intermedio (el arreglo del foco, T3b, la verificación final, el idioma y el archivo); el usuario omitió todos (`declined_this_candidate`). Una omisión no pudo registrarse (`invalid_request` por un archivo nuevo sin trackear) y varias quedaron en `stale_target_identity` porque el usuario commiteó mientras tanto. Cada tramo se verificó con pruebas, lint, build y los guiones G1 a G5. Los rangos de solo documentos de bajo riesgo se aprueban solos. `horarios-por-cancha` (2026-12-15): ningún tramo de código ni documento de planificación tuvo revisión de Gentle AI; el usuario omitió todas las consultas (`declined_this_candidate`) y varias omisiones no se pudieron registrar (`invalid_request` por un archivo nuevo sin trackear, o `stale_target_identity` porque el usuario commiteó antes de responder). Los candidatos de solo documentación de bajo riesgo (avance de `tasks.md` y `apply-progress.md`) se aprobaron solos y se acusaron. Cada tramo se verificó con TDD estricto, la suite completa contra la base descartable y verificaciones en ejecución.
- **Hora del negocio:** `startTime` y `endTime` son hora de reloj de Buenos Aires rotulada UTC; `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Se convierten con `core/tiempo/horaNegocio.ts` (copia parcial en `frontend/src/utils/horaNegocio.ts`).
- **Mercado Pago:**
  - Túnel: ngrok 3.39.13 con el dominio fijo `crock-lasso-reawake.ngrok-free.dev` hacia el puerto 3000; `BACKEND_URL` ya apunta ahí. No está en el `PATH`: `& "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe" http --url=crock-lasso-reawake.ngrok-free.dev 3000`.
  - Aplicación vigente: `Reservas Prueba`, creada con una cuenta de prueba Marketplace (Checkout Pro, PKCE en No, webhook "Pagos (legacy)" en modo productivo). La anterior, `SistemaDeReservas`, quedó sin uso.
  - Conexión de `principal`: `CONECTADA` con el vendedor de prueba `3674981056`. Los pagos anteriores son del vendedor `2723328872`. R1 y R2 verificadas.
  - Consultar un pago de otra cuenta, o uno inexistente, responde 404 `Payment not found` (verificado el 2026-12-07); el webhook responde 200 con aviso de revisión manual.
  - Pagos 191815764021 (dinero en cuenta) y 191822663631 (tarjeta `APRO`) confirmados por webhook y devueltos desde Mercado Pago. El reembolso directo por API da 401 (`unauthorized`, causa 7): pendiente aceptado, se prueba con una cuenta real.
  - Pagos reales del 2026-12-11 con el vendedor `3674981056`, confirmados por webhook y verificados en la base: seña con cuenta 194702248540 ($5.400), pago desde "Mis reservas" 193586027179 ($5.400), seña de invitado 193587008121 ($11.400 de $38.000) y total de invitado 194717716888 ($38.000). Todos válidos y sin motivo de devolución.
  - Pagos reales del 2026-12-14 (guion G6, vendedor `3674981056`): seña 195244882884 ($8.400, reserva "Prueba G6", luego cobrado el saldo de $19.600 en efectivo) y seña 194111594979 ($8.400, reserva "Prueba G6B", cancelada por el dueño y devuelta por el usuario desde Mercado Pago). `POST /payments/admin/payments/:id/refund` respondió 200 y registró `refundedAt` sin devolver de nuevo: el sistema detecta el estado `refunded` de Mercado Pago y solo anota el instante. El reembolso directo por API (401) sigue sin verificar.
  - Secretos expuestos en el chat y `JWT_SECRET`: el usuario confirmó que los renovó. La clave de cifrado tiene respaldo fuera del repositorio, según el usuario.
  - Una `MERCADOPAGO_CLAVE_CIFRADO=` vacía se trata como ausente (`security.ts:41`, `|| undefined`): la nota anterior de que impedía el arranque estaba desactualizada.
  - `MERCADOPAGO_ACCESS_TOKEN` se retiró del código; el `.env.example` de la raíz lo actualiza el usuario a mano (`backend/.env.example` no existe ni estuvo versionado).
- **Entorno local:** a Git for Windows (`D:\Git`, 2.56.0) le falta `usr/bin/env.exe`, así que en Git Bash fallan los scripts con `#!/usr/bin/env` (`npm`, `npx`, `docker`, `code`, `docker-compose`, `gga`). Arreglo provisorio en `~/.bashrc` y `~/.bash_profile` (funciones para `npm`, `npx`, `docker` y `code`); desde los agentes, usar `npm.cmd`, `npx.cmd` y `docker.exe`. El definitivo es reinstalar Git y borrar esos dos archivos. `ngrok` no levanta desde las herramientas de los agentes (`x509: certificate signed by unknown authority`: el entorno intercepta el TLS): lo levanta el usuario desde su terminal. CodeGraph actualizado a v1.6.7; este repositorio no tiene índice (`.codegraph/`).
- **Flujo de trabajo:** solo SDD, con los comandos globales `/gentle-sdd-*` y sus agentes. No se crean comandos ni agentes SDD propios del proyecto.
- **Código:** multi-tenant (ADR 0002). Los jugadores crean su cuenta en `/registro` (teléfono obligatorio, que el dueño ve con enlace a WhatsApp salvo en sus propias cargas). Cada negocio conecta su Mercado Pago por OAuth (módulo `backend/src/modules/mercadopago/`: conexión cifrada AES-256-GCM y flujo OAuth del dueño). Renovación, guardado de la conexión y desconexión comparten `pg_advisory_xact_lock(3, hashtext(idNegocio))`; el `state` se consume al guardar y cada negocio conserva como máximo 5. Cobros, vencimiento del link, reembolso y webhook (`?negocio=`, `collector_id`) usan el token del negocio. Pestaña "Mercado Pago" en el panel del dueño. Los errores del SDK se registran con `describirError` y responden 502 sin detalle, salvo el 404 de la consulta del pago. El dueño edita, desactiva y reactiva canchas desde el panel; `GET /admin/complexes` devuelve también las inactivas con `reservasFuturas`, y la grilla las muestra solo los días con reservas. Cada negocio tiene una política de cobro (`TOTAL_ONLINE`, `SENA` o `EN_EL_LUGAR`), guardada como instantánea en cada reserva; el dueño la cambia en la sección "Política de cobro" del panel. Con política en línea y sin Mercado Pago conectado, la reserva responde 503 antes de escribir. Topes por titular: 2 pendientes o 2 futuras (teléfono del invitado o cuenta). El dueño registra, cambia o borra el cobro en el lugar (efectivo o Mercado Pago) y puede desmarcar un turno jugado; un pago en línea posterior al cobro queda como `DUPLICATE_PAYMENT`. La recaudación suma lo efectivamente cobrado, imputada al día en que entra el dinero (pago en línea el día del pago, cobro en el lugar el día del registro, devoluciones el día de la devolución; `GET /admin/recaudacion`, máximo 31 días). El panel tiene una pestaña "Estadísticas" (la primera de la barra; "Grilla del Día" sigue como inicial) con un solo filtro Día o Mes: bloque del día y del mes con tarjetas y comparación con el período anterior (mes en curso del 1 al día de hoy del mes anterior, con recortes de fin de mes y de febrero) y seis gráficos propios (SVG y filas HTML accesibles, cada uno con "Ver datos en tabla"); `GET /admin/ocupacion` agrupa por fecha del turno (porcentaje de ocupación con el horario de la cancha o, si no lo tiene, de 08:00 a 23:00). Además muestra tarjetas del día elegido en la grilla y del filtro de "Todas las Reservas" (Todas, Día o Mes; `GET /bookings/admin/all?date=|month=`, y desde T1 también `courtId`: opcional, UUID válido, combinable con `date` o `month`; una cancha ajena o inexistente responde 404 "Cancha no encontrada" con el mismo cuerpo, una cancha propia inactiva es válida, y un valor mal formado, vacío o repetido responde 400). Desde T2 el panel ofrece un selector de cancha ("Todas las canchas", las inactivas con "(inactiva)", el complejo si hay más de uno), mensajes de lista vacía con el nombre de la cancha, el aviso "No se pudieron cargar las canchas." y el aviso "No se pudieron cargar las reservas." si falla el historial; con una cancha elegida las tarjetas de estadísticas siguen siendo del negocio y su título agrega "(todas las canchas)". La "Política de cobro" solo se ve en la pestaña "Canchas". Desde `tarjetas-grilla-filtro-cancha` la "Grilla del Día" muestra tarjetas compactas de 96 px (fila de 113 px, columnas de 200 px, iguales para celdas libres y ocupadas) con scroll en los dos ejes y el encabezado de canchas y la columna de horas fijos; la tarjeta no muestra teléfono ni medio de cobro y tiene un chip de cobro de una línea ("Pendiente de pago", "Seña $X · Saldo $Y", "Saldo $Y" o "Pagada"); tocarla abre una ventana de detalle accesible (`<dialog>` nativo: `VentanaDialogo` y `DetalleReserva`) con el teléfono, la seña y el cobro (registrar, cambiar y borrar sin cerrarla). `index.html` declara `lang="es"`. Desde `horarios-por-cancha` (backend): el horario de cada cancha (`CourtSchedule`, una fila por día) rige la validación de turnos de jugador, invitado y dueño (400 "El turno está fuera del horario de la cancha."), la disponibilidad pública, la capacidad de `GET /admin/ocupacion` (en minutos, con el cruce de la medianoche repartido por día calendario) y `PUT /admin/courts/:id/horarios` (reemplaza los 7 días en una transacción con el bloqueo de cancha, valida múltiplos de 15 minutos, duración de 15 minutos a 4 horas, ventana mayor o igual al turno y que el cierre no pase la apertura del día siguiente; conserva las reservas fuera del nuevo horario y las cuenta en `reservasFueraDelHorario`). Un día sin fila usa el horario por defecto (08:00 a 23:00 con turnos de 60), igual apertura y cierre es día cerrado y cierre menor que apertura cruza la medianoche. Módulo único: `backend/src/modules/courts/horarios.ts`. `GET /admin/complexes` incluye `schedules` en `HH:MM`. IMPORTANTE: el frontend todavía NO usa los horarios (las grillas siguen en horas fijas de 08:00 a 22:00 y el cliente calcula `endTime` como inicio más una hora), así que el editor va al final (T5): no hay forma de cargar un horario distinto del defecto desde el panel hasta entonces.

## Próximo paso

1. Abrir el N.º 15 `bloqueo-de-turnos` (hoja de ruta): el bloqueo se suma como el paso 4 de `validarTurnoReservable` (comentario ya puesto), como intervalo ocupado de `marcarDisponibilidad(turnos, ocupados)`, como una variante nueva de `CeldaDeLaGrilla` y, si se modela como `Booking` con estado `BLOCKED`, `filtroOcupaTurno` ya lo cuenta como ocupado; `horarios.ts` no cambia. Antes o junto con él, atender lo que dejó `horarios-por-cancha` (todo en su `archive-report.md`): pruebas del frontend para `calidad-ci` (N.º 18: `utils/horarios.ts`, `validarSemana` y `utils/grillaDelDia.ts`, más la desalineación de las dos copias de la generación de turnos); el ".." de `mensajeDeError.ts:27`; `role="alert"` y `aria-*` en los errores por día del editor; el día cerrado que vuelve a 08:00 a 23:00 al destildar "Cerrado"; verificar en Firefox el `<select>` del editor y la grilla con muchas filas; el cierre `00:00` en la grilla del dueño y en la pantalla del jugador (solo probado por API); `@db.Time` con otras zonas del proceso y `superRefine` de Zod 4.4.3 sin documentación; que una reserva que cruza la medianoche no se ve "En curso" en la grilla del día siguiente (observación 26 de `administracion`); el rótulo "de HH:MM a HH:MM hs" del modal de `BookingsPage`; borrar `getOccupiedSlots` y `GET /bookings/availability`, que quedaron sin consumidores; las pruebas con base que solo corren con `DATABASE_URL_PRUEBA`; el "100 %" de ocupación de G4 (33,3 % real en la cancha de prueba, aclarado); la reversa manual `DELETE FROM court_schedules WHERE court_id = '<id>'`, pendiente de ubicar en operación (`despliegue`); y precios por franja, feriados y excepciones por fecha.
1b. Atender, junto con el N.º 15, lo que dejó `tarjetas-grilla-filtro-cancha` (todo en su `archive-report.md`): pasar el modal de turno manual y el de edición de cancha a `VentanaDialogo` (~10 líneas cada uno); estadísticas por cancha (`/admin/metrics` y `/admin/recaudacion` con `courtId`); investigar por qué la tarjeta "Reservas canceladas" mostraba `...` en el teléfono (puede ser solo una carga en curso); verificar en Firefox el sticky en dos ejes y el `<dialog>`, y con un lector de pantalla real; medir el contraste de la insignia "Invitado" y de los iconos de acción; pruebas del frontend para `calidad-ci` (`consultaDelFiltro`, `resumenDeCobro`).
2. Atender, antes o junto con el N.º 14, lo que dejó `panel-dueno-recaudacion` (todo en su `archive-report.md`): aclarar el rótulo de la "Grilla del Día" (sus tarjetas cuentan por fecha de creación; "Estadísticas" por fecha del turno), el defecto 3 de G10 (escala de grises casi idéntica en "En línea", "En el lugar" y "Devuelto"; falta patrón o forma), que el selector pase de Día a Mes en el mes del día elegido y no en el actual, la línea 23 de `.claude/skills/dominio-reservas/SKILL.md` ("el cobro en el lugar todavía no existe", desactualizada desde `politica-cobro`), el indicador de desplazamiento de la barra de pestañas a 500 px, verificar con Context7 `isolationLevel` de Prisma 5.22, `scheme-dark` y `showPicker()`, y decidir si se reubica la aclaración de que una reserva puede sumar en dos días (seña y saldo), que desapareció con la lista "Por día". Para `calidad-ci` (N.º 18): pruebas de `meses.ts`, `periodoDelFiltro`, `graficos.ts` y `tablero.ts` (en especial `periodoDeComparacion` con los recortes de fin de mes y de febrero).
2b. Probar con una cuenta real el reembolso directo por API (da 401 con el vendedor de prueba) y, de paso, "cada monto en su día" con pagos reales en días distintos (G6 solo los probó el mismo día). Cancelar las reservas de prueba del 15/12 de la base de desarrollo si molestan (la de las 20:00 está confirmada).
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

### 2026-12-15 (tarde): `horarios-por-cancha` planificado y con el backend completo

- **Objetivo:** abrir el N.º 14 `horarios-por-cancha` con SDD y llegar hasta el backend terminado y verificado.
- **Hecho:**
  - Exploración, propuesta, delta specs (canchas, reservas y administracion), diseño (D1 a D18), una pasada de alineación entre specs y diseño y 97 tareas (`3ddcde5` y `8c699ab`).
  - Backend en siete tramos con TDD estricto (ver "Cambios SDD"): módulo puro `horarios.ts`, ajuste de 8 lugares en 3 pruebas viejas, validación en `validarTurnoReservable`, disponibilidad, capacidad en minutos, validación de la semana y `PUT` de horarios con `schedules` en el listado.
  - Tres verificaciones en ejecución con HTTP real contra `reservas_prueba` (3.8, 4.13 y 5.10).
  - Cierre del N.º 13 (hecho antes en el día): archivado e integrado en `main`.
- **Decisiones:**
  - Máxima flexibilidad por negocio: duración del turno múltiplo de 15 minutos (de 15 minutos a 4 horas) y apertura y cierre múltiplos de 15, por cancha y por día; un día se puede dejar cerrado.
  - El dueño tampoco puede cargar turnos fuera del horario; los casos especiales los cubre el bloqueo de turnos (N.º 15), que queda separado y se apoya en un punto de enganche de la validación.
  - Cruce de la medianoche: un horario con cierre menor que la apertura cierra al día siguiente y un cierre `00:00` es las 24:00 sin caso especial; el turno pertenece al DÍA CALENDARIO en que empieza (el de 00:00 a 01:00 del sábado cuenta en el sábado), como ya hace todo el sistema.
  - El `PUT` rechaza con 400 la superposición entre la madrugada de un día y la apertura del siguiente, y un día abierto con una ventana más corta que el turno.
  - Excepción de tamaño aceptada en T1a (460 líneas), T1b2 (411), T2a2 (404), T2b1 (413) y T2b2 (570), casi todo pruebas; el editor de horarios va al final para que ningún commit intermedio permita un horario que las grillas aún no entienden.
  - Estrategia de entrega `ask-on-risk`: un commit por tramo en `desarrollo`, sin PR.
- **Hallazgos:**
  - La decisión inicial "cierre máximo 23:59" chocaba con "múltiplos de 15 minutos" (el último cierre posible era 23:45 y no se podía cerrar a las 24:00); se resolvió con el cruce de la medianoche.
  - Diseño y specs se escribieron en paralelo y no se habían leído entre sí: hizo falta una pasada de alineación que corrigió además dos requisitos que no se podían implementar tal como estaban (orden de validación de RES-004 y los mensajes de error del editor, que el 400 trae en `errors[]`).
  - El recuento de pruebas viejas a ajustar eran 8 lugares en 3 archivos (no ~68 en 21), más un test de concurrencia que la validación rompió.
  - Context7: la documentación de Prisma no tiene la 5.22 y devolvió la actual, así que `@db.Time` se verificó en ejecución (sin corrimiento, también con `TZ` de Buenos Aires); Zod 4.4.3: la validación del objeto corre tras un fallo de `regex` o `refine` pero no tras un error de tipo.
  - El backend no tiene script `lint`; `horarios.ts` y `ocupacion.test.ts` están en CRLF y el resto en LF.
  - Un agente de apply midió el tamaño recién al final (T2b2, 570 líneas) y otro de tareas se cortó por el límite de uso de 5 horas (se retomó con un mensaje). El puerto 3100 sigue ocupado por el backend del guion G5 del usuario (PID 15052): los agentes usan 3101 a 3103.
  - `docs/producto/hoja-de-ruta.md` quedó reformateado por el editor del usuario (relleno de tablas): no es contenido y no se commiteó.
  - Una reserva desalineada cargada a mano por SQL no marca ocupado el turno de madrugada contiguo (CAN-006: la disponibilidad solo mira reservas que empiezan ese día); por la API siempre quedan alineadas.
  - Las omisiones de revisión no se pueden registrar si hay archivos nuevos sin trackear o si el usuario commitea antes de responder.
- **Commits:** del usuario, `3ddcde5`, `8c699ab`, `3da2ea3`, `343b7da`, `57bce5c`, `be9b96d`, `6b8c456`, `4d4d0d2` y `f24cf0f`; todos publicados en `origin/desarrollo`.

### 2026-12-15: `tarjetas-grilla-filtro-cancha` terminado, verificado en un teléfono real y archivado

- **Objetivo:** terminar el N.º 13 (T3a con sus guiones, T3b, verificación final, documentación) y archivarlo.
- **Hecho:**
  - G3 y G4 de T3a en el navegador con agentes (chrome-devtools, preview y `vite dev`): todo correcto salvo un defecto, corregido en `VentanaDialogo.tsx` (`3a62362`).
  - T3b aplicado con `sdd-apply` (315 líneas, sin partir): `TarjetaReservaGrilla.tsx`, constantes de la grilla, `BotonWhatsApp` compacto y la grilla con un solo contenedor de scroll (`5ce4e7f`). G2, G3 y G4 con la tarjeta nueva: filas de 113 px a 1400, 800 y 375 px, sin desbordes; un defecto, corregido.
  - Fases 5 a 7 (`a1ba4fc`): sin tocar lo que está fuera de alcance, `tsc`, `test:unit` 1252 de 1252, `npm test` 1680 de 1680, lint y build, criterios de éxito con evidencia, cinco términos en el glosario y la línea 23 del skill `dominio-reservas` corregida.
  - G5 en un iPhone con el usuario guiado paso a paso (Wi‑Fi local, `vite dev --host` en 5174 y backend en 3100): correcto; corrección de `lang="es"` (`c8c2282`).
  - Archivo (`7a0611a`): `administracion` pasó de 43 a 45 requisitos (ADM-001 a ADM-045 sin duplicados), observaciones 23 a 25, N.º 13 hecho en la hoja de ruta y `archive-report.md`. CI en verde en cada commit.
- **Decisiones:**
  - Corregir el defecto del foco como commit aparte de T3a; G5 antes de archivar; corregir la línea 23 del skill dentro de este cambio (7.2).
  - El archivo se delegó a `sdd-archive` con el modelo `sonnet` y no `haiku`: la vez anterior `haiku` dejó casillas sin marcar y los espejos de Engram desactualizados.
  - Preflight SDD de la sesión: interactivo, ambos almacenes y "Ask me".
- **Hallazgos:**
  - Con StrictMode el efecto de `VentanaDialogo` corre dos veces y la segunda toma el botón "Cerrar" como elemento anterior: el foco no volvía a la tarjeta en `vite dev` (en producción no ocurría). Se guarda el origen una sola vez en un `ref`.
  - En `COMPLETED` desaparece "Cancelar turno" y, con las acciones alineadas a la derecha, "Desmarcar jugado" quedaba 28 px a la derecha de "Marcar como jugado": se reservó el hueco de `size-6`.
  - `index.html` declaraba `lang="en"`: el navegador del teléfono ofrecía traducir la página, y el traductor reescribe los textos, así que React actualizaba el texto original y el detalle del cobro mostraba datos cruzados al cambiar el medio. Pasó a `lang="es"` (mejora también la accesibilidad).
  - `resize_page` de chrome-devtools no baja de 500 px de ancho: para 375 px se usa `emulate`.
  - Para correr un segundo `vite dev` del mismo proyecto hace falta `--bypass-lock` (hay un Vite del usuario en 5173); `FRONTEND_URL` del backend admite un solo origen.
  - El hook de despacho de agentes SDD exige el preflight agrupado con `AskUserQuestion` antes del primer `sdd-apply` de la sesión.
  - La omisión de una revisión no se puede registrar con archivos nuevos sin trackear (`invalid_request`) ni si el usuario commitea antes de responder (`stale_target_identity`).
  - Sin investigar: la tarjeta "Reservas canceladas" mostraba `...` en el teléfono.
- **Commits:** del usuario, `3a62362`, `5ce4e7f`, `a1ba4fc`, `c8c2282` y `7a0611a`; todos publicados en `origin/desarrollo` con la CI en verde.

### 2026-12-14 (noche): `tarjetas-grilla-filtro-cancha` planificado, T1 y T2 aplicados y T3a implementado

- **Objetivo:** atender el pedido del usuario sobre el panel del dueño: tarjetas de la grilla de tamaño acorde, simétricas y que no se rompan nunca (más scroll si hace falta), y filtro por cancha en las reservas del canchero.
- **Hecho:**
  - Se abrió el cambio N.º 13 `tarjetas-grilla-filtro-cancha` con SDD: exploración (tarjeta de ~70 a ~285 px y fila de hasta ~305 px según cobro, seña y teléfono), propuesta, delta specs (ADM-044 y ADM-045 nuevos; ADM-008, ADM-012, ADM-013, ADM-016, ADM-025 y ADM-035 modificados), diseño (D1 a D12) y 53 tareas en cuatro tramos. Commits `9151735`, `0599821` y `8f03c47`.
  - Se intercaló en la hoja de ruta como N.º 13 y los siguientes se corrieron un número (`horarios-por-cancha` pasó a N.º 14).
  - T1 (`46ddab6`): `courtId` en `GET /bookings/admin/all` con TDD estricto; verificado en ejecución con 14 casos.
  - T2 (`37b04fe`): selector de cancha, mensajes vacíos con la cancha, título "(todas las canchas)" y avisos de error; G1 con los 10 puntos correctos.
  - T3a (sin commitear): `VentanaDialogo` sobre `<dialog>` nativo, `DetalleReserva`, `resumenDeCobro` y botón provisorio "Ver detalle"; lint y build correctos.
  - Context7 estuvo disponible y verificó tres puntos del diseño: `query parser` por defecto `'simple'` en Express 5, `onClose` y `onCancel` de `<dialog>` en React, y la variante `backdrop:` de Tailwind 4 (no existe `modal:`).
- **Decisiones del usuario:**
  - Tarjeta compacta de tamaño fijo con el detalle y las acciones de cobro en una ventana al tocarla (sin botón "Cobrar" en la tarjeta: cobrar pasa de 2 a 3 clics).
  - Fila de ~112 px y columna de ~200 px, scroll en los dos ejes con encabezado de canchas y columna de horas fijos.
  - Filtro por cancha del lado del servidor con `courtId`, selección única; las estadísticas siguen siendo del negocio con el título "(todas las canchas)".
  - Aviso visible "No se pudieron cargar las reservas." si falla el historial, sin dejar la lista anterior.
  - El orquestador fijó los textos del chip de cobro ("Pendiente de pago", "Seña $X · Saldo $Y", "Saldo $Y" y "Pagada") y que "Desmarcar jugado" queda en la tarjeta; el usuario no los objetó.
  - Se asumió que "mis reservas del canchero" es la pestaña "Todas las Reservas" del panel del dueño (no `/mis-reservas` del jugador).
- **Hallazgos:**
  - `buscarCanchaPropia` no filtra por `isActive`: una cancha propia inactiva es válida sin tocar `pertenencia.ts`. El cuerpo de error lleva el mensaje en `detail` y repite la URL en `instance`; los errores de validación llegan como `errors[].field`.
  - Zod 4 exige UUID versión 4 válidos: datos de prueba inventados dan 400.
  - Un agente de apply desvió el diseño D7 a propósito: la limpieza del efecto de `VentanaDialogo` no llama a `close()`, porque con StrictMode dispararía `onClose` y cerraría la ventana sola; G4 debe confirmarlo en el navegador.
  - `sdd-explore` no puede escribir archivos: el orquestador escribió `exploration.md` desde su informe.
  - El gancho de revisión volvió a ofrecer rangos acumulados desde `main`; el de solo documentos de bajo riesgo se aprueba solo.
  - Al ejecutar G3 y G4 el usuario pidió frenar y cerrar la sesión: se detuvo el agente sin dejar servidores, datos ni `dist` con `VITE_API_URL`.
  - Al cierre hay T3a implementado y sin guiones, así que no se commitea como terminado.
- **Commits:** del usuario, `c354a69` y `62fa7f8` (casillas del archivo anterior), `9151735`, `0599821`, `8f03c47`, `46ddab6` y `37b04fe`; todos publicados en `origin/desarrollo`.

### 2026-12-14 (tarde): guion G6 con pagos reales, archivo de `panel-dueno-recaudacion` e integración

- **Objetivo:** dejar `panel-dueno-recaudacion` implementado, verificado y archivado (el usuario pidió que todo estuviera verificado antes de archivar).
- **Hecho:**
  - El usuario integró `cf8dc2e` en `main` (verificado: `main`, `origin/main`, `desarrollo` y `origin/desarrollo` en el mismo commit).
  - G6 con pagos reales (ver "Mercado Pago"): dos reservas de invitado con seña creadas por agentes en el navegador, ambas confirmadas por webhook; saldo de $19.600 cobrado en efectivo en la primera; la segunda cancelada por el dueño y devuelta en Mercado Pago por el usuario, y registrada con el endpoint de reembolso. Totales del 14/12 por API y en pantalla: En línea $16.800, En el lugar $19.600, Devuelto $8.400, Neto $28.000; diciembre $134.200.
  - 6.5 decidida: se mantiene que cancelar con el cobro en el lugar registrado deja de sumar ese monto (observación 17); 6.6: publicada y CI en verde.
  - Archivo (`60e4508`): specs fusionadas con el puente de formato (`administracion` 25 a 43 requisitos, `pagos` 32), ADM-011 retitulado, N.º 12 "hecho" en la hoja de ruta e informe de archivo en `archive-report.md` y en Engram (#229). Revisé los IDs: sin duplicados ni faltantes.
- **Decisiones:**
  - G6 en la modalidad "flujo real hoy": el usuario paga y devuelve; los tres movimientos caen el mismo día (los días distintos quedan cubiertos por las pruebas y G4).
  - El resumen del mes en curso suma del 1 al día de hoy a propósito (ADM-040, comparación con los mismos días del mes anterior); el usuario decidió dejarlo.
  - Archivar después de G6 y de la decisión 6.5; revisión de Gentle AI de la 5d: omitida (el usuario integró en `main` sin ella).
- **Hallazgos:**
  - `ngrok` no levanta desde las herramientas de los agentes por el TLS interceptado del entorno; lo levantó el usuario. No se esquivó la verificación de certificados.
  - Un pago válido solo se devuelve después de cancelar la reserva; el endpoint de reembolso del sistema detecta el pago ya devuelto en Mercado Pago y solo registra el instante, así que no dio el 401 del reembolso directo.
  - La "Grilla del Día" y "Estadísticas" cuentan distinto el mismo día (fecha de creación y fecha del turno), lo que confunde (observación 21).
  - `sdd-archive` (modelo `haiku` según la tabla) no marcó las casillas de la fase 8 del `tasks.md` archivado (quedó en 122 de 129; el usuario lo advirtió y se marcaron después con su evidencia, `62fa7f8`: 128 de 129, la 8.6 como "registrada") ni actualizó los espejos de Engram #224 y #226: el registro final es el informe de archivo. `sdd-archive-compose` sigue rechazando el formato de las specs.
  - El gancho de revisión volvió a ofrecer candidatos ya omitidos (mismo `target`) y, tras cada commit del usuario, dejó el candidato en `stale_target_identity`.
  - Durante la sesión el usuario cambió a `main` por fuera (los archivos en disco mostraron la bitácora de `main` hasta volver a `desarrollo`).
  - Los datos de prueba de G6 quedan en la base de desarrollo (reservas del 15/12 a las 20:00 y 21:00).
- **Commits:** del usuario, `cf8dc2e` (cierre anterior, ya en `main`), `c213c50` (registro de G6), `60e4508` (archivo), `029cf79` (cierre de la sesión) y `62fa7f8` (casillas de la fase 8 del `tasks.md` archivado, marcadas a pedido del usuario). `main` se integró hasta `029cf79` por fast-forward con la CI en verde.

### 2026-12-14: pestaña "Estadísticas" de `panel-dueno-recaudacion` aplicada, verificación final y documentación

- **Objetivo:** aplicar la fase 5d (T5d1 a T5d4), correr G9 y G10 y dejar listo el cambio para G6 y el archivo.
- **Hecho:**
  - Planificación: `tasks.md` no tenía T5d1 a T5d4 (la bitácora lo decía; yo había supuesto lo contrario por el nombre de un commit). Se generaron con `sdd-tasks` (39 tareas más la 8.6; total 129), con las delta specs ADM-036 a ADM-043 verificadas completas.
  - T5d1 (`f1cfb93`, 746 líneas): `ocupacion.ts` puro (capacidad 0 si el horario cierra antes o a la hora de abrir, `null` en cancha inactiva), con TDD estricto y `design.md` D19 y D20 corregidos.
  - T5d2 (`a49043c`, 546 líneas): `GET /admin/ocupacion` con TDD estricto y prueba real en el puerto 3100.
  - T5d3 (`7b11740` y `e6ce2cc`, 801 líneas): `graficos.ts`, `TablaDelGrafico`, `GraficoColumnas`, `GraficoBarrasHorizontales` y `BarraComposicion`.
  - T5d4 (`3bf277f`, `659e5ff` y `bf40997`, 983 líneas): `tablero.ts`, tarjetas con comparación, gráficos, pestaña "Estadísticas" y borrado de `ResumenDelMes.tsx`.
  - G9 y G10 en el navegador con agentes (chrome-devtools, `reservas_prueba`): dos defectos corregidos y reverificados (claves duplicadas con canchas homónimas, y desborde horizontal de la barra de pestañas a 800 y 500 px).
  - Fase 6.1 a 6.3 (`8c6b835`) y fase 7 (`6d770af`: siete términos en el glosario; sin cambios en el skill ni en `docs/arquitectura/` y `docs/operacion/`).
- **Decisiones:**
  - Preflight SDD: interactivo, híbrido y preguntar si hay riesgo.
  - T5d1 y T5d2 se commitearon cada uno en un solo commit (746 y 546 líneas; el usuario no respondió de forma expresa a la consulta de `size:exception`); T5d3 se partió en dos y T5d4 en tres por la recomendación del orquestador (cada tramo compila y pasa lint por sí solo).
  - G9 y G10 antes del commit de T5d4, para corregir dentro del tramo.
  - El defecto 3 (escala de grises) y la observación del selector Día a Mes quedan para el archivo.
- **Hallazgos:**
  - `GraficoBarrasHorizontales` y `BarraComposicion` usan filas HTML con `role="img"` y no SVG (D26 pedía SVG): evita desbordes con 12 o más canchas.
  - A 500 px la última pestaña ("Mercado Pago") queda oculta y se llega desplazando la barra, sin indicador visual; la barra de scroll nativa se ve blanca sobre el fondo oscuro.
  - Si falla un pedido de comparación se oculta toda la comparación sin aviso (ADM-035 lo permite).
  - La línea 23 de `.claude/skills/dominio-reservas/SKILL.md` sigue diciendo que "el cobro en el lugar todavía no existe" (desactualizada desde `politica-cobro`): corregir en otro cambio.
  - El gancho de cierre ofreció siempre el rango acumulado desde `d9ebba8` (de 4.043 a 7.244 líneas): falla con `lens_context_budget_exceeded`; el código de T5d1 a T5d4 quedó sin revisión de Gentle AI (ver "Revisión de Gentle AI"). Un commit hecho con una consulta abierta deja el candidato en `stale_target_identity`.
  - Los agentes de apply no tienen Context7: `isolationLevel`, `scheme-dark` y `showPicker()` siguen sin verificar; el nombre del ícono `ChartColumn` se verificó contra los tipos de `lucide-react` 1.34.0 instalado.
  - El hook de despacho de agentes SDD exige el preflight agrupado con `AskUserQuestion` antes del primer `sdd-apply` de la sesión.
  - `fd` no está instalado (se usó `rg`).
  - `FRONTEND_URL` del backend admite un solo origen: probar el frontend en otro puerto exige reiniciar el backend.
- **Commits:** del usuario, `78990e9` (planificación), `f1cfb93`, `a49043c`, `7b11740`, `e6ce2cc`, `3bf277f`, `659e5ff`, `bf40997`, `8c6b835` y `6d770af`; todos publicados en `origin/desarrollo`.

### 2026-12-12: aplicación de `panel-dueno-recaudacion`, ajustes de interfaz y diseño de la pestaña "Estadísticas"

- **Objetivo:** aplicar `panel-dueno-recaudacion` tramo por tramo y atender los pedidos nuevos del usuario sobre el panel.
- **Hecho:**
  - Aplicados con revisión de Gentle AI aprobada en cada uno: T1 (grilla simétrica, `CampoFecha`, `SelectorMes`), T2a1 (cálculo por fecha de ingreso, `fechaDelNegocio`, instante del cobro fijo), T2a2 (`GET /admin/recaudacion`, TDD estricto), T2b (resumen del mes con tarjetas y lista por día), T3 (`?date=` y `?month=` en `GET /bookings/admin/all` y filtro Todas, Día o Mes).
  - Ajustes pedidos por el usuario a mitad de camino: la tarjeta de reserva de la grilla se desbordaba (se corrigió con `min-w-0` y fila que envuelve); se quitó el calendario decorativo duplicado del panel; las tres tarjetas del resumen quedaron alineadas con `TarjetaEstadistica`; la "Política de cobro" pasó a verse solo en "Canchas" (fase 5b, ADM-024 modificado); la lista "Por día" se reemplazó por tarjetas de estadísticas del día en la grilla y del período en "Todas las Reservas" (fase 5c, `EstadisticasDelPeriodo`, ADM-035).
  - Corrección de `CampoFecha`: ignora el valor vacío (un campo borrado rompía el título del día en la grilla).
  - Alcance ampliado por el usuario a este mismo cambio: pestaña "Estadísticas" (fase 5d). Diseño D16 a D30 escrito y revisado; delta specs ADM-036 a ADM-043 en escritura por un agente al cerrar la sesión.
  - Guiones del navegador G1 a G5, G7 y G8 corridos por el orquestador con agentes (chrome-devtools).
- **Decisiones:**
  - La pestaña "Estadísticas" va dentro de este cambio y no como cambio nuevo (decisión del usuario, contra mi recomendación de abrir `dashboard-estadisticas`).
  - P1 conteo por fecha del turno; P2 porcentaje de ocupación con capacidad por defecto 08:00 a 23:00 y nota visible; P3 se quita `ResumenDelMes` de sobre las pestañas y se mantienen las tarjetas del día en grilla y "Todas".
  - Gráficos en SVG propio sin librería nueva (Recharts sin verificar con Context7); un endpoint nuevo `GET /admin/ocupacion` porque `/admin/metrics` agrupa por `createdAt`.
  - `size:exception` aceptado en T2a1 (663 líneas), T2a2 (676) y T3 (483); preflight SDD: interactivo, híbrido y preguntar si hay riesgo.
- **Hallazgos:**
  - Context7 no estuvo disponible en toda la sesión: `scheme-dark`, `showPicker()` e `isolationLevel` de Prisma 5.22 quedan sin verificar contra la documentación (compilan y funcionan en las pruebas).
  - El gancho de cierre ofrece siempre el rango acumulado desde `d9ebba8`; se omitió porque cada tramo tiene su revisión. El primer inicio de una revisión mostró un error "claude native binary not installed" y el reintento funcionó.
  - Al quitar la lista "Por día" se perdió la aclaración de la seña y el saldo en dos días.
  - Con una carga fallida, las tarjetas conservan los valores del período anterior bajo el título del nuevo (lo piden ADM-011 y ADM-035; la 5d no lo repite).
  - El guion G8 no probó borrar la fecha en la grilla: el bug de `CampoFecha` lo encontró la revisión.
  - Un script de agente con edición en bloque fue rechazado por el chequeo de seguridad del entorno; se rehízo con `Edit`.
- **Commits:** del usuario, `01d7633`, `73e33c4`, `c10421f`, `009c031`, `e764b87`, `b5a4937`, `7173894` y `acf5001`.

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

- 2026-12-08 (noche): T1c de `politica-cobro` (`GET` y `PATCH /api/v1/admin/politica-cobro`, `politicaCobro` en `/negocios/:slug` y `depositPercent` en el complejo público, con TDD estricto; commits `a8edec3` y `c2cd315`).
- 2026-12-08 (cierre): T1b de `politica-cobro` (la regla pura de cobro con TDD estricto, migración `politica_cobro` aplicada y revisión de T1a y T1b aprobada; commits `cb408de` y `d9ee2a7`).
- 2026-12-08: planificación de `politica-cobro` y T1a (exploración, propuesta, delta specs, diseño y 101 tareas; una política de cobro por negocio, tope de 2 pendientes o futuras por titular y cobro en el lugar registrado por el dueño; la estimación pasó de 1.800 a entre 3.900 y 5.600 líneas; commits `b527ec2` y `f6cbc90`).
- 2026-12-07 (cierre): `edicion-canchas` implementado (editar, desactivar y reactivar canchas desde el panel; seis tramos con TDD estricto, `size:exception` solo en T3a, guiones del navegador correctos, archivado con las specs fusionadas; commits de `a0bc324` a `7f585b1`, `b5dc416` y `6561eba`, integrados en `main`).
- 2026-12-07 (tarde): `registro-jugadores` completo (SDD con TDD estricto en cuatro tramos, teléfono obligatorio visible para el dueño, `sdd-verify` sin críticos y archivo; commits de `29b5eba` a `799acb1`, integrados en `main`). Después se exploró `edicion-canchas` y se cerraron sus decisiones.
- 2026-12-07 (día): `correccion-mercadopago` completo (tareas T1a, T1b y T2 con TDD estricto, verificación del 404 contra Mercado Pago, cuatro revisiones aprobadas y archivo; commits `b677de8`, `2baf754`, `6d80298`, `054d2a9` y `491b8e7`).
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
