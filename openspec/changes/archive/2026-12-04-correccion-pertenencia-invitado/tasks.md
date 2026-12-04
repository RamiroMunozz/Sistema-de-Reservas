# Tareas: correccion-pertenencia-invitado

Base: `desarrollo` en `14bc286`. Fuentes: `proposal.md`, `design.md`, `exploration.md` y las delta specs de `reservas`, `pagos`, `canchas` y `administracion`.

## Review Workload Forecast

| Campo | Valor |
|-------|-------|
| Líneas cambiadas estimadas (código, pruebas y docs; sin artefactos SDD) | 890-1.210 en total |
| Riesgo frente al presupuesto de 400 líneas | Alto para el cambio completo; U2 puede superar 400 en su extremo alto |
| Entrega encadenada recomendada | Sí (un tramo por commit, secuencial en `desarrollo`, sin PR) |
| División sugerida | U1, U2a, U2b, U3, U4 (aprobada) |
| Estrategia de entrega | ask-on-risk |
| Estrategia de encadenado | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

El encadenado está confirmado (tramos secuenciales en `desarrollo`). El usuario decidió el 2026-12-04 cortar U2 desde el principio en U2a (reservas ajenas) y U2b (panel, detalle y limpieza), cada uno con su commit y su revisión.

### Nueva estimación por tramo (contra el código real)

| Tramo | Propuesta | Nueva estimación | ¿Supera 400? | Motivo de la diferencia |
|---|---|---|---|---|
| U1 | 150-250 | 260-330 | No | El armador nuevo rompe también `cancelacionBajoBloqueo`, `validacionReservas` y `respuestasListaBlanca` (relecturas simuladas sin `negocio`), no previsto en el diseño |
| U2 | 160-270 | 300-420 | **Sí, en el extremo alto** | Los mocks deben respetar el `where` en tres archivos, más una prueba nueva y los casos de P2025 |
| U3 | 160-270 | 240-320 | No | Prueba pura nueva y tres casos de limitadores |
| U4 | 105-200 | 90-140 | No | Solo `AdminDashboard.tsx` y un comentario |
| Total | 580-990 | 890-1.210 | Sí (por eso se divide) | |

Corte de U2: la estimación de 300-420 líneas de la tabla es la suma de U2a y U2b; cada parte queda por debajo de 400.

### Unidades de trabajo

Los comandos se ejecutan desde `backend/` salvo indicación. En Git Bash se usan `npm.cmd` y `npx.cmd`.

| Unidad | Objetivo | Entrega | Comando de prueba enfocado | Escenario de ejecución | Límite de reversa |
|------|------|-----------|----------------------|-----------------|-------------------|
| U1 | Respuestas con lista blanca | Commit 1 | `npm.cmd run test:unit -- respuestasListaBlanca validacionReservas anticipacionReserva liberarAlCrearReserva cancelacionBajoBloqueo` | Prueba `db` `aislamientoReservasPagos` contra `reservas_prueba`; en el navegador, "Mis reservas" lista y cancela, y el turno manual del panel se crea | `vistaJugador.ts`, los cuatro métodos de `booking.service.ts` y sus pruebas; revertir no toca otros tramos |
| U2a | Reserva ajena igual a inexistente | Commit 2 | `npm.cmd run test:unit -- validacionReservas cancelacionBajoBloqueo preferenciaPago` | Prueba `db` `aislamientoReservasPagos` contra `reservas_prueba` | Las búsquedas por usuario y sus pruebas; revertir antes que U1 |
| U2b | Panel, detalle público y limpieza | Commit 3 | `npm.cmd run test:unit -- validacionCanchas depositPercent detalleCanchaPublico resolutorNegocio` | Pruebas `db` `aislamientoAdmin` y `negociosPorSlug` contra `reservas_prueba` | `where` con negocio, `select` del detalle y borrado del resolutor |
| U3 | Página del invitado | Commit 4 | `npm.cmd run test:unit -- vistaPublica limitadorPublico rutasPublicasToken` | Navegador con backend y frontend levantados: reloj desfasado, pestaña oculta y "Reservar de nuevo" de un negocio distinto de `principal` | `modules/public`, el limitador nuevo, `ReservaInvitadoPage.tsx`, `types/index.ts` y la variable; sin migración ni cambios en `.env` obligatorios |
| U4 | Panel y specs | Commit 5 | N/A: el frontend no tiene pruebas; se usa `npm.cmd run lint` y `npm.cmd run build` en `frontend/` | Navegador: historial y grilla del panel con reservas en todos los estados | `AdminDashboard.tsx` y el comentario de `BookingsPage.tsx`; independiente del backend |

Orden: estrictamente secuencial (U1, U2a, U2b, U3, U4). U1 y U2 comparten `booking.service.ts` y tres archivos de prueba. Dentro de un tramo, las tareas marcadas `[P]` tocan archivos distintos y pueden hacerse en cualquier orden; las demás son secuenciales. Hay un solo escritor.

## Reglas para el apply

- TDD estricto en el backend: observar y registrar el RED antes del GREEN. No declarar un RED que no se vio.
- Para iterar: `cd backend && npm.cmd run test:unit`. Nunca `test:db` ni `npm test` con la `DATABASE_URL` de `backend/.env`.
- Las pruebas `db` corren solo contra `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en línea, después de `prisma migrate deploy` y `prisma db seed`. Si el clasificador de permisos las bloquea, las corre el usuario con `!`.
- Cero `any`, UTC estricto, controladores sin cambios, nada de `setState` síncrono en el cuerpo de un `useEffect`.
- Los commits los hace el usuario. Los `.env.example` los edita el usuario. Sin migración.

## Fase 0: Preparación

- [x] 0.1 (usuario) Commitear los artefactos de planificación del cambio por separado, para que no cuenten en la revisión de U1. Mensaje: `docs(openspec): planificar correccion-pertenencia-invitado`.
- [x] 0.2 Línea base: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit` en el backend. Registrar los totales.

## Fase 1: U1, respuestas con lista blanca (RES-001, RES-010, RES-011, RES-016)

### Soporte de pruebas (en verde antes de tocar producción)

- [x] 1.1 Crear `backend/tests/ayudantes/reservasDePrueba.ts` con `filaDeReservaDePrueba(cambios)`: fila completa, con los campos privados (`negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel`), `court` (`name`, `sport`), `negocio` (`nombre`, `slug`), `user` y `payments: []`.
- [x] 1.2 [P] Adaptar los mocks de creación para que `booking.create` devuelva la fila del ayudante: `backend/tests/validacionReservas.test.ts` (valor por defecto de `crearReserva`), `backend/tests/anticipacionReserva.test.ts` (`crearReserva`) y `backend/tests/liberarAlCrearReserva.test.ts` (`crearReserva`, conservando el registro de eventos).
- [x] 1.3 [P] Adaptar las relecturas simuladas de la cancelación para que traigan `court` con `name` y `sport` y `negocio` con `nombre` y `slug`: `findUniqueOrThrow` en `backend/tests/validacionReservas.test.ts`, `leerFinal` en `backend/tests/cancelacionBajoBloqueo.test.ts` y `reservaCompleta` en `backend/tests/respuestasListaBlanca.test.ts`. Confirmar que la suite sigue en verde.

### RED

- [x] 1.4 En `backend/tests/respuestasListaBlanca.test.ts`, ampliar el mock de Prisma (`court.findFirst`, `booking.create`, `booking.findMany`) y agregar "Respuesta con lista blanca" de la creación (RES-001): claves exactas de la vista del jugador, con `court.name`, `court.sport`, `negocio.nombre` y `negocio.slug`, sin ningún campo privado. Observar el fallo.
- [x] 1.5 En el mismo archivo, agregar "Lista con lista blanca" de my-bookings (RES-010): una reserva con preferencia guardada no expone campos privados; la consulta filtra por `userId`, ordena por `startTime` descendente y pide `court` y `negocio`. Observar el fallo.
- [x] 1.6 En el mismo archivo, endurecer la cancelación del jugador (RES-011, "Cancelación propia"): claves exactas de la vista del jugador y relectura con el `include` de la vista. Observar el fallo.
- [x] 1.7 En el mismo archivo, agregar "Respuesta en la vista del dueño" de admin/create (RES-016): `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` nulos, `payments` vacío, `user` solo con `id`, `firstName`, `lastName` y `email`, sin campos privados. Observar el fallo.

### GREEN

- [x] 1.8 En `backend/src/modules/bookings/vistaJugador.ts`, agregar `incluirParaVistaJugador`, el tipo `ReservaParaVistaJugador` y ampliar `VistaReservaJugador` y `armarVistaJugador` con `court` y `negocio` copiados campo por campo (diseño D1). `totalPrice` no cambia de tipo.
- [x] 1.9 En `backend/src/modules/bookings/booking.service.ts`, usar `incluirParaVistaJugador` y `armarVistaJugador` en `createBooking`, `getUserBookings` y la relectura de `cancelBooking`. No cambiar todavía la búsqueda ni el 403 (es de U2).
- [x] 1.10 En el mismo archivo, `createAdminBooking` crea con `incluirParaVistaAdmin` (`backend/src/modules/bookings/vistaAdmin.ts` (read-only)) y devuelve `armarVistaAdmin(reserva, new Date())` (diseño D2).

### REFACTOR y cierre

- [x] 1.11 [P] En `backend/tests/aislamientoReservasPagos.test.ts` (db), cambiar las dos aserciones de `body.negocioId` del caso "cuenta global" por `body.negocio.slug`.
- [x] 1.12 Actualizar el comentario de `armarVistaJugador` (ya no es solo la cancelación) y revisar duplicaciones con las pruebas en verde.
- [x] 1.13 Verificar: `npm.cmd run test:unit` (también con una `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`) y `npx.cmd tsc --noEmit`.
- [x] 1.14 (usuario o agente) Correr `aislamientoReservasPagos` contra `reservas_prueba` con la semilla recargada.
- [x] 1.15 Navegador: "Mis reservas" lista y cancela con cancha y negocio visibles; el alta de turno manual del panel funciona.
- [x] 1.16 Contar líneas del tramo, y (usuario) commit y revisión. Mensaje: `fix(reservas): limitar las respuestas del jugador y del alta del dueño a campos permitidos`.

## Fase 2: U2, pertenencia (RES-011, PAG-001, PAG-003, PAG-018, CAN-004, NEG-010)

### U2a: reserva ajena igual a inexistente

- [x] 2.1 RED en `backend/tests/validacionReservas.test.ts` y `backend/tests/cancelacionBajoBloqueo.test.ts`: los mocks de lectura respetan el `where` (devuelven la fila solo si `where.userId` coincide). Cambiar los casos de 403 (otro usuario y reserva de invitado) por 404 con el mismo `detail` que una inexistente, sin escritura, sin bloqueo y sin Mercado Pago. Agregar "Reserva ajena en estado terminal" (`CANCELLED` ajena responde 404, no 409), el caso con rol `DUENO` y la verificación con `toHaveBeenCalledWith` de `{ id, userId }` fuera y dentro del bloqueo. Observar el fallo.
- [x] 2.2 RED en `backend/tests/preferenciaPago.test.ts`: el mock de Prisma agrega `findFirst` sobre la misma función que `findUnique` (la relectura de `linkDePago` sigue usando `findUnique`) y respeta `where.userId`. Reemplazar "rechaza con 403" y "el 403 y el 404 van antes que el 503" por: 404 con `detail` "Reserva no encontrada" y el formato de error estándar (PAG-018), igual para ajena, invitado, inexistente, ajena `CANCELLED` y rol `DUENO`; sin llamar a Mercado Pago, sin pedir conexión y sin cambiar la reserva. Observar el fallo.
- [x] 2.3 GREEN en `backend/src/modules/bookings/booking.service.ts`: las dos lecturas de `cancelBooking` pasan a `findFirst` con `{ id: bookingId, userId }`; `NotFoundError("Reserva no encontrada.")`; quitar la rama y la importación de `ForbiddenError` (diseño D3).
- [x] 2.4 [P] GREEN en `backend/src/modules/payments/payment.service.ts`: `createPaymentPreference` usa `findFirst` con `{ id: bookingId, userId: idUsuario }`; `NotFoundError("Reserva no encontrada")` sin punto final; quitar `ForbiddenError` y actualizar los comentarios que citan el 403 y el `userId` "validado arriba".
- [x] 2.5 Cierre de U2a: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`; (usuario o agente) `aislamientoReservasPagos` contra `reservas_prueba` con la semilla recargada; contar líneas, y (usuario) commit y revisión. Mensaje: `fix(pertenencia): responder 404 ante una reserva ajena al cancelar y al pagar`.

### U2b: panel, detalle público y limpieza

- [x] 2.6 RED en `backend/tests/validacionCanchas.test.ts`: el `where` esperado de las tres aserciones de `actualizarCancha` suma `complex: { negocioId }`; caso nuevo: `update` rechaza con `Prisma.PrismaClientKnownRequestError` (`P2025`) y responde 404 "Cancha no encontrada"; otro error sigue siendo 500. Observar el fallo.
- [x] 2.7 [P] RED en `backend/tests/depositPercent.test.ts`: el `where` esperado suma `negocioId`; caso nuevo de P2025 con 404 "Complejo no encontrado". Observar el fallo.
- [x] 2.8 GREEN: agregar `traducirNoEncontrado` en `backend/src/modules/negocios/pertenencia.ts` y usarlo en las dos `update` de `backend/src/modules/admin/admin.service.ts`, con el negocio en el mismo `where` y conservando las lecturas previas (diseño D4). Textos: "Cancha no encontrada" y "Complejo no encontrado", los mismos que ya usan las lecturas previas.
- [x] 2.9 [P] RED: crear `backend/tests/detalleCanchaPublico.test.ts` (CAN-004, "Complejo limitado"): el mock de `court.findFirst` devuelve el complejo completo solo si no hay `select`; verificar el `include` pedido y que `complex` tenga solo `id`, `name`, `address` y `phone`. Observar el fallo.
- [x] 2.10 GREEN en `backend/src/modules/courts/court.service.ts`: constante `SELECCION_COMPLEJO_PUBLICO` usada por `getAllCourts` y `getCourtById` (diseño D5).
- [x] 2.11 [P] Borrar `resolverNegocioFijo` de `backend/src/core/middlewares/negocio.ts` y su caso e importación en `backend/tests/resolutorNegocio.test.ts` (diseño D6; sin RED por ser una eliminación). Confirmar con una búsqueda que no queda ningún uso.

### REFACTOR y cierre

- [x] 2.12 Revisar comentarios y duplicaciones con las pruebas en verde; verificar `npm.cmd run test:unit` (también con `DATABASE_URL` inalcanzable) y `npx.cmd tsc --noEmit`.
- [x] 2.13 (usuario o agente) Correr `aislamientoAdmin` y `negociosPorSlug` contra `reservas_prueba` con la semilla recargada.
- [x] 2.14 Contar líneas de U2b, y (usuario) commit y revisión. Mensaje: `fix(pertenencia): filtrar por negocio las escrituras del panel y limitar el detalle de cancha`.

## Fase 3: U3, página del invitado (RES-028, RES-030, RES-034)

### RED

- [x] 3.1 [P] Crear `backend/tests/vistaPublica.test.ts`, puro y con `ahora` fijo: `PENDING` a 10 minutos da 600; a 599,5 s da 599; `PENDING` vencida informa `EXPIRED` y `null`; `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED` dan `null`; con `sobrescribir.status` `CANCELLED` da `null`; `negocio.slug` presente y sin `negocioId`. Observar el fallo.
- [x] 3.2 [P] En `backend/tests/limitadorPublico.test.ts`, tres casos de `limitadorLecturaPublica`: valor por defecto 120 (la 121 responde 429), lectura de `LIMITE_LECTURA_PUBLICA_MAXIMO` y cupos independientes en los dos sentidos respecto de `limitadorConsultaPublica`. Observar el fallo.
- [x] 3.3 En `backend/tests/rutasPublicasToken.test.ts`: agregar `negocio: { slug: "principal" }` al fixture `reserva()`; sumar `negocio` y `segundosRestantes` a `CAMPOS_PUBLICOS` (orden alfabético); `vi.stubEnv("LIMITE_LECTURA_PUBLICA_MAXIMO", "8888")`; dividir el caso "las tres rutas por token usan limitadorConsultaPublica" (el GET trae 8888; PATCH y POST traen 7777); verificar que las dos lecturas piden `negocio.slug` y que la respuesta de la cancelación trae `segundosRestantes` `null`. Observar el fallo.

### GREEN (backend)

- [x] 3.4 En `backend/src/modules/public/vistaPublica.ts`, agregar `segundosRestantes` (calculado sobre el estado final, con `Math.floor` y mínimo 0) y `negocio: { slug }` a la vista y a `ReservaParaVistaPublica` (diseño D8).
- [x] 3.5 En `backend/src/modules/public/reservaInvitado.service.ts`, constante `INCLUIR_PARA_VISTA_PUBLICA` usada por `buscarPorToken` y por la relectura de `cancelar` bajo el bloqueo.
- [x] 3.6 [P] Agregar `limitadorLecturaPublica` en `backend/src/core/middlewares/limitadorPublico.ts` y usarlo solo en el GET por token de `backend/src/modules/public/public.routes.ts`, con un comentario que aclare que "consulta" cubre cancelar y pagar (diseño D7).
- [x] 3.7 Verificar: `npm.cmd run test:unit` (también con `DATABASE_URL` inalcanzable) y `npx.cmd tsc --noEmit`.

### Frontend y documentación

- [x] 3.8 Agregar `segundosRestantes` y `negocio.slug` a `VistaPublicaReserva` en `frontend/src/types/index.ts`.
- [x] 3.9 En `frontend/src/pages/ReservaInvitadoPage.tsx`, cuenta regresiva sin el reloj absoluto (diseño D9): estado `recibidaEn`, ayudante `guardarVista` llamado solo después de un `await` (consulta y cancelación) y `expiraEn` calculado desde `segundosRestantes`.
- [x] 3.10 En el mismo archivo, sondeo en pausa con la pestaña oculta y consulta inmediata al volver a `visible`, quitando intervalo y listener en la limpieza (diseño D10); actualizar el comentario de `INTERVALO_DE_CONSULTA_MS` (45 consultas frente a 120).
- [x] 3.11 En el mismo archivo, "Reservar de nuevo" enlaza a la página del slug de `vista.negocio`; el enlace de la reserva no encontrada no cambia (diseño D11).
- [x] 3.12 [P] En `docs/operacion/variables-entorno.md`: agregar `LIMITE_LECTURA_PUBLICA_MAXIMO` (120), corregir la fila de `LIMITE_CONSULTA_PUBLICA_MAXIMO` (cancelación y reintento de pago) y la ruta de `LIMITE_CREACION_PUBLICA_MAXIMO` (la creación de invitado es por slug de negocio, como en RES-030).
- [x] 3.13 [P] (usuario) Agregar `LIMITE_LECTURA_PUBLICA_MAXIMO=120` a `.env.example` (read-only) y a `backend/.env.example` (read-only). Nota de cierre: hecho por el usuario en el `.env.example` raíz, commit `51166b5` (1 línea agregada, según `git show --stat`); su contenido no fue leído ni revisado por ningún agente. `backend/.env.example` no existe ni estuvo versionado (la ruta de la tarea era incorrecta); el código usa 120 por defecto.

### Cierre

- [x] 3.14 En `frontend/`: `npm.cmd run lint` y `npm.cmd run build`.
- [x] 3.15 Navegador (RES-034): cuenta regresiva correcta con el reloj adelantado y atrasado una hora; la cuenta llega a cero y la reserva se muestra vencida y sin botón de pago (RES-034); con la pestaña oculta no salen consultas y al volver sale una de inmediato; cancelar con seña pagada muestra la advertencia; "Reservar de nuevo" de un negocio distinto de `principal` lleva a su slug; código inexistente muestra "no encontrada".
- [x] 3.16 Contar líneas del tramo, y (usuario) commit y revisión. Mensaje: `fix(invitado): separar el cupo de la consulta, no depender del reloj local y volver al negocio de la reserva`.

## Fase 4: U4, panel y specs (ADM-011, ADM-013, ADM-014, ADM-017, RES-020, RES-022, CAN-014, PAG-024)

Sin RED: el frontend no tiene pruebas. Todas las tareas de código tocan el mismo archivo salvo 4.5, así que son secuenciales.

- [x] 4.1 En `frontend/src/pages/AdminDashboard.tsx`, "Todas las Reservas": constante `CLASES_ESTADO` (ámbar `PENDING`, verde `CONFIRMED`, rojo `CANCELLED`, gris `COMPLETED` y `EXPIRED`) y rótulo `ETIQUETAS_ESTADO[b.status]` (ADM-013).
- [x] 4.2 En el mismo archivo, rótulos de reembolso de la reserva: "Reembolso obligatorio" y "Seña sin reembolsar" (ADM-017). `ETIQUETAS_REEMBOLSO` no cambia.
- [x] 4.3 En el mismo archivo, función `sePuedeCancelar(status)` (`PENDING` y `CONFIRMED`) para el botón del historial (ADM-013) y el de la grilla (RES-022). "Marcar como jugado" ya aparece solo en `CONFIRMED`.
- [x] 4.4 En el mismo archivo, `handleCancelBooking`: guardar `estabaConfirmada` antes del pedido, tipar `api.patch<AdminBooking>`, reemplazar la fila con `{ ...b, ...res.data }`, sumar siempre a `cancelledCount` y restar de `confirmedCount` solo si estaba confirmada, con mínimo 0 (ADM-014). Ante un error no cambia nada.
- [x] 4.5 [P] En `frontend/src/pages/BookingsPage.tsx`, corregir el comentario sobre la creación de invitado (lleva a la página de la reserva, donde se paga la seña).
- [x] 4.6 Contrastar con el código las deltas sin cambio de código: RES-020 (rutas por slug), ADM-011 y CAN-014 (complejos del panel) y PAG-024 (reembolso total), en `openspec/changes/correccion-pertenencia-invitado/specs/` (read-only). Si alguna no coincide, informar antes de editar.
- [x] 4.7 En `frontend/`: `npm.cmd run lint` y `npm.cmd run build`.
- [x] 4.8 Navegador: los cinco estados en español con su color; rótulos de ADM-017; sin "Cancelar" en `COMPLETED` (historial y grilla); al cancelar desde el historial una reserva con seña pagada se ven el rótulo y el pago con "Reembolsar" sin recargar; cancelar una `PENDING` no baja las confirmadas; rechazar la confirmación no envía nada; forzando un error del servidor al cancelar desde el historial se ve el aviso y no cambia nada (ni la reserva ni las tarjetas).
- [x] 4.9 Contar líneas del tramo, y (usuario) commit y revisión. Mensaje: `fix(panel): mostrar los estados en español y ofrecer cancelar solo cuando corresponde`.

## Fase 5: Verificación final (después de U4, secuencial)

- [x] 5.1 Backend: `npx.cmd tsc --noEmit` y `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`.
- [x] 5.2 (usuario con `!` si el agente está bloqueado) Contra `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en línea: `npx.cmd prisma migrate deploy`, `npx.cmd prisma db seed` y `npm.cmd test` completo.
- [x] 5.3 Frontend: `npm.cmd run lint` y `npm.cmd run build`.
- [x] 5.4 Búsquedas de control en `backend/src` (read-only): sin `resolverNegocioFijo`; sin `ForbiddenError` en reservas ni pagos; ninguna respuesta del jugador arma la reserva sin `armarVistaJugador`.
- [x] 5.5 Repasar los criterios de éxito de `openspec/changes/correccion-pertenencia-invitado/proposal.md` (read-only) y registrar lo verificado, lo omitido y lo pendiente.
- [x] 5.6 Confirmar que cada tramo quedó por debajo de 400 líneas (o con su corte acordado) y con su revisión.

## Pruebas existentes y mocks a adaptar

| Archivo | Tramo | Adaptación |
|---|---|---|
| `backend/tests/respuestasListaBlanca.test.ts` | U1 | Mock ampliado, `reservaCompleta` con `court` completo y `negocio`, casos nuevos |
| `backend/tests/validacionReservas.test.ts` | U1, U2 | `crearReserva` y `findUniqueOrThrow` con fila completa; 403 a 404 y mock que respeta el `where` |
| `backend/tests/cancelacionBajoBloqueo.test.ts` | U1, U2 | `leerFinal` con `negocio`; 403 a 404; `where` con `userId` |
| `backend/tests/anticipacionReserva.test.ts`, `backend/tests/liberarAlCrearReserva.test.ts` | U1 | `booking.create` devuelve la fila completa |
| `backend/tests/aislamientoReservasPagos.test.ts` (db) | U1 | `body.negocio.slug` en vez de `body.negocioId` |
| `backend/tests/preferenciaPago.test.ts` | U2 | `findFirst` en el mock; casos de 403 a 404 |
| `backend/tests/validacionCanchas.test.ts`, `backend/tests/depositPercent.test.ts` | U2 | `where` con negocio y P2025 |
| `backend/tests/resolutorNegocio.test.ts` | U2 | Se borra el caso de `resolverNegocioFijo` |
| `backend/tests/limitadorPublico.test.ts`, `backend/tests/rutasPublicasToken.test.ts` | U3 | Limitador de lectura, variable nueva, fixture y campos públicos |

Archivos nuevos: `backend/tests/ayudantes/reservasDePrueba.ts` (U1), `backend/tests/detalleCanchaPublico.test.ts` (U2) y `backend/tests/vistaPublica.test.ts` (U3). Los tres van al proyecto `unit`; `ARCHIVOS_CON_BASE` no cambia.

## Para el archivo del cambio (no es parte del apply)

- Fusionar las cuatro delta specs y aplicar a mano las "Indicaciones para el archivo" de cada una.
- Commit sugerido: `docs(openspec): verificar y archivar correccion-pertenencia-invitado`.

## Avance

### U1 (apply del 2026-12-04)

Tareas hechas: 0.1 (planificación commiteada en `82092af`), 0.2 y 1.1 a 1.14. Cierre de U1: commit `c8fcf0d`, revisión `e8dc7ae..c8fcf0d` aprobada sin hallazgos y CI en verde. Total: 18 de 63 tareas. Líneas del tramo (código y pruebas): 387.

- Navegador (1.15, 2026-12-04, base de desarrollo): como jugador, reserva en efectivo del 19/12 a las 10:00, listada en "Mis reservas" con cancha y negocio, y cancelada; la respuesta real de `my-bookings` trae solo los campos de la vista. Como dueño, turno manual del 19/12 a las 18:00 creado (201), visible en la grilla y cancelado. Sin errores ni advertencias en la consola. Quedaron dos reservas de prueba canceladas en la base de desarrollo.

- Línea base (0.2): `npm.cmd run test:unit` 885 de 885 en 46 archivos; `npx.cmd tsc --noEmit` sin errores.
- Soporte de pruebas (1.1 a 1.3): los cinco archivos enfocados en verde, 104 de 104, antes de tocar producción.
- RED (1.4 a 1.7): `respuestasListaBlanca` con 5 pruebas en rojo y 2 en verde; la creación, `my-bookings` y `admin/create` devolvían `accessTokenHash`, `mpPreferenceId`, `negocioId` y `depositPaidAtCancel`, y la cancelación no traía `court` ni `negocio`.
- GREEN (1.8 a 1.10): tras 1.9 quedaba solo la prueba de `admin/create` en rojo; con 1.10, los cinco archivos enfocados 108 de 108.
- Cierre (1.13): `test:unit` 889 de 889 en 46 archivos, también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`; `tsc` sin errores.
- Base descartable `reservas_prueba` (1.14): `aislamientoReservasPagos` 16 de 16; además, el proyecto `db` completo 259 de 259 en 16 archivos. La semilla quedó recargada. La aserción cambiada en 1.11 no tuvo RED observado.
- Líneas del tramo (código y pruebas, sin artefactos SDD): 320 agregadas y 67 borradas, 387 en total, por encima de la estimación de 260-330 y por debajo del presupuesto de 400.
- Desvíos del diseño: ninguno.

### U2a (apply del 2026-12-04)

Tareas hechas: 2.1 a 2.4. La 2.5 queda sin marcar: la verificación y el conteo están hechos (ver abajo) y solo faltan el commit y la revisión, que son del usuario. Total: 22 de 63 tareas.

- Red de seguridad: `validacionReservas`, `cancelacionBajoBloqueo` y `preferenciaPago` 108 de 108 antes de editar.
- Soporte de pruebas: nuevo `backend/tests/ayudantes/lecturaPorUsuario.ts` (`leerRespetandoUsuario`), una lectura simulada que respeta `where.userId`.
- RED (2.1 y 2.2): 14 pruebas en rojo y 105 en verde. Los casos de reserva ajena, de invitado, ajena `CANCELLED` y rol `DUENO` respondían 403 en lugar de 404, y las lecturas de cancelar y de la preferencia no filtraban por `userId`. La prueba "deja de ser visible dentro del bloqueo" nació en verde (cubre un comportamiento que ya existía).
- GREEN (2.3 y 2.4): los tres archivos enfocados 119 de 119.
- REFACTOR: sin cambios adicionales; los comentarios que citaban el 403 quedaron actualizados.
- Cierre (2.5): `test:unit` 900 de 900 en 46 archivos, también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`; `tsc` sin errores.
- Base descartable `reservas_prueba`: `migrate deploy` (sin pendientes), `db seed` y `aislamientoReservasPagos` 16 de 16. Ningún caso de esa prueba esperaba 403, así que no se modificó.
- Caso con base agregado después: cancelación de una reserva de otra cuenta y de invitado en `aislamientoReservasPagos`. RED contra los dos servicios anteriores (403 en lugar de 404; 1 en rojo y 16 en verde) y GREEN con el arreglo, 17 de 17; `tsc` sin errores y semilla recargada.
- Líneas del tramo (código y pruebas, sin artefactos SDD): 192 agregadas y 86 borradas, 278 en total, por debajo del presupuesto de 400.
- Desvíos del diseño: ninguno.
- Cierre (2.5): commit `79194a8`; revisión `review-f33671c4c1123e99` (`401e355..79194a8`, cuatro revisores) aprobada sin hallazgos y reconocida. Total: 23 de 63 tareas.

### U2b (apply del 2026-12-04)

Tareas hechas: 2.6 a 2.13. La 2.14 queda sin marcar: el conteo está hecho (ver abajo) y faltan el commit y la revisión, que son del usuario. Total: 31 de 63 tareas.

- Red de seguridad: `validacionCanchas`, `depositPercent` y `resolutorNegocio` 46 de 46; `aislamientoAdmin` y `negociosPorSlug` contra `reservas_prueba` 32 de 32, antes de editar.
- RED unit (2.6, 2.7 y 2.9): 13 pruebas en rojo y 30 en verde. Las `update` no filtraban por negocio, la fila que ya no era del negocio respondía 200 en lugar de 404 y el detalle público devolvía `negocioId`, `depositPercent` y `createdAt`. Nacieron en verde los dos casos "otro error de Prisma sigue respondiendo 500" y el del listado en `detalleCanchaPublico` (comportamiento existente).
- RED de la traducción (2.8): con el `where` filtrado y sin el ayudante, los dos casos de P2025 respondían 500 en lugar de 404 (2 en rojo, 39 en verde).
- RED con base: las pruebas existentes no cubrían el filtro de las escrituras (la lectura previa ataja el recurso ajeno) ni las claves del complejo. Se agregaron dos casos de carrera simulada en `aislamientoAdmin` (la lectura previa se da por superada una vez) y una aserción de claves en `negociosPorSlug`. Contra los servicios anteriores: 3 en rojo (200 en lugar de 404, con la fila de B modificada; complejo completo en el detalle) y 31 en verde.
- GREEN: los cuatro archivos unit enfocados 51 de 51; `aislamientoAdmin` y `negociosPorSlug` 34 de 34, lo que confirma que Prisma 5.22 lanza P2025 ante el filtro por negocio en `update`.
- Eliminación (2.11): borrados `resolverNegocioFijo` y su caso; sin usos en `backend/`.
- REFACTOR: ajustado el comentario de `crearResolverNegocio` (queda un solo resolutor).
- Cierre (2.12): `test:unit` 905 de 905 en 47 archivos, también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`; `tsc` sin errores.
- Base descartable `reservas_prueba` (2.13): `migrate deploy` (sin pendientes), `db seed` y `test:db -- aislamientoAdmin negociosPorSlug` 34 de 34; semilla recargada al terminar.
- Líneas del tramo (código y pruebas, sin artefactos SDD): 251 agregadas y 41 borradas, 292 en total, por debajo del presupuesto de 400.
- Desvíos del diseño: ninguno.
- Cierre de U2b (2.14): commit `8b1cecb`, publicado; revisión `review-cd798a7f350f0112` sin hallazgos. Total: 32 de 63 tareas.

### U3 (apply del 2026-12-04)

Tareas hechas: 3.1 a 3.12 y 3.14. Pendientes: 3.13 (usuario, `.env.example`), 3.15 (navegador) y 3.16 (commit y revisión; el conteo está hecho, ver abajo).

- Red de seguridad: `test:unit` 905 de 905 en 47 archivos y `tsc` sin errores antes de editar.
- RED unit (3.1 a 3.3): 17 pruebas en rojo y 55 en verde en `vistaPublica`, `limitadorPublico` y `rutasPublicasToken`. La vista no traía `segundosRestantes` ni `negocio`, las lecturas no pedían `negocio.slug`, `limitadorLecturaPublica` no existía y el GET usaba el cupo 7777.
- RED con base: ninguna prueba comprobaba contra una base real la consulta por token ni la respuesta de la cancelación. Se agregó un caso en `aislamientoReservasPagos`; antes del arreglo, 1 en rojo (`negocio` indefinido) y 17 en verde.
- GREEN (3.4 a 3.6): los tres archivos enfocados 72 de 72; `aislamientoReservasPagos` 18 de 18; `tsc` sin errores.
- REFACTOR: el cálculo del plazo quedó en una función pura (`calcularSegundosRestantes`) y las dos lecturas comparten `INCLUIR_PARA_VISTA_PUBLICA`.
- Cierre (3.7): `test:unit` 919 de 919 en 48 archivos, también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`; `tsc` sin errores.
- Frontend (3.8 a 3.11 y 3.14): `npm run lint` y `npm run build` correctos. Sin pruebas automáticas: el comportamiento queda para el navegador (3.15).
- Líneas del tramo (código, pruebas y docs, sin artefactos SDD): 260 agregadas (71 del archivo nuevo `vistaPublica.test.ts`) y 50 borradas, 310 en total, por debajo del presupuesto de 400.
- Desvíos del diseño: sin cambio de comportamiento. `guardarVista` usa `useCallback` y está en las dependencias del efecto de carga, y un solo manejador sirve para el intervalo y para `visibilitychange` (D9 y D10).
- Mensaje de commit: `fix(invitado): separar el cupo de la consulta, no depender del reloj local y volver al negocio de la reserva`.

### U4 (apply del 2026-12-04)

Tareas hechas: 4.1 a 4.7. Pendientes: 4.8 (navegador) y 4.9 (commit y revisión; el conteo está hecho, ver abajo).

- Sin RED: el frontend no tiene pruebas.
- Contraste de las deltas sin cambio de código (4.6): RES-020 (rutas por slug en `BookingsPage.tsx` y `negocio.routes.ts`, rótulos "Pasado" y "Cerrado", teléfono con `+54 9`), ADM-011 y CAN-014 (`GET /admin/complexes`, solo canchas activas, formulario y mensajes) y PAG-024 (reembolso total sin monto, respuesta en la vista del dueño) coinciden con el código. No se editó ninguna delta.
- Cierre (4.7): `npm run lint` y `npm run build` correctos.
- Líneas del tramo: 46 agregadas y 33 borradas, 79 en total (`AdminDashboard.tsx` y `BookingsPage.tsx`). No comparte archivos con U3.
- Desvíos del diseño: ninguno.
- Mensaje de commit: `fix(panel): mostrar los estados en español y ofrecer cancelar solo cuando corresponde`.

### Verificación final (apply del 2026-12-04)

Tareas hechas: 5.1 a 5.4. Pendientes: 5.5 y 5.6 (usuario u orquestador).

- 5.1: `tsc` sin errores; `test:unit` 919 de 919 con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`.
- 5.2: contra `reservas_prueba` (5434), `migrate deploy` sin pendientes, `db seed` y `npm test` completo 1182 de 1182 en 64 archivos; semilla recargada al terminar.
- 5.3: `npm run lint` y `npm run build` correctos en `frontend/`.
- 5.4: sin `resolverNegocioFijo` en `backend/src` ni en `backend/tests`; sin `ForbiddenError` en reservas ni pagos; las tres respuestas del jugador (crear, listar y cancelar) pasan por `armarVistaJugador`.
- Total: 56 de 63 tareas. Quedan 3.13, 3.15, 3.16, 4.8, 4.9, 5.5 y 5.6.

### Navegador y criterios de éxito (orquestador, 2026-12-04)

Backend en el puerto 3100 y vista previa compilada del frontend en el 4173, contra `reservas_prueba` con reservas de prueba insertadas; semilla recargada al terminar. No se usó la base de desarrollo.

- 3.15: cuenta regresiva correcta con el reloj del navegador adelantado y atrasado una hora (simulado); con la pestaña oculta (simulada) no salió ninguna consulta en 25 s y al volver salió una de inmediato; al llegar a cero la reserva se muestra "Vencida", sin botón de pago ni de cancelación; rechazar la confirmación no envía nada; cancelar con seña pagada muestra la advertencia; "Reservar de nuevo" lleva a `/norte`; un código inexistente muestra "Reserva no encontrada".
- 4.8: estados en español con su color; rótulos "Reembolso obligatorio" y "Seña sin reembolsar"; sin "Cancelar" en `COMPLETED` (historial y grilla); cancelar una `PENDING` no baja las confirmadas; cancelar una con seña pagada muestra el rótulo y "Reembolsar" sin recargar; con un 409 forzado se muestra "No se pudo cancelar el turno." y no cambia nada.
- 5.5: criterios de la propuesta verificados con las pruebas automáticas y el navegador. Pendiente: commits y revisión de U3 y U4 (3.16, 4.9, 5.6) y las líneas de `.env.example` (3.13, usuario).

### Cierre de U3 y U4 (2026-12-04)

- Commits: `cb932e7` (U3, 310 líneas) y `026a691` (U4, 79 líneas).
- Revisión conjunta de U3 y U4 antes de los commits: `review-d4cbc485db01f360`, aprobada y reconocida. Una sugerencia no bloqueante (R3-001, `ReservaInvitadoPage.tsx:179`): la consulta al volver a la pestaña visible no tiene separación mínima respecto de la anterior.
- 5.6: tramos de 387 (U1), 278 (U2a), 292 (U2b), 310 (U3) y 79 (U4) líneas, todos revisados.
- Pendiente: 3.13 (usuario), las líneas de los `.env.example`.
