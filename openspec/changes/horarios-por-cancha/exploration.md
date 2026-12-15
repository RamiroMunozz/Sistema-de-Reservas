# Exploración: horarios-por-cancha (N.º 14)

Fecha: 2026-12-15. Fuente completa en Engram `sdd/horarios-por-cancha/explore` (#240). Este archivo conserva lo esencial; ante dudas manda la observación de Engram.

## Objetivo

El dueño elige los horarios de cada cancha (apertura, cierre y duración del turno por día de la semana). Las reservas de jugador, invitado y dueño se validan contra ese horario, y las grillas del dueño y del jugador usan los horarios reales. Modifica CAN-005, RES-004 y ADM-012 (y ADM-038 como fuente única de la capacidad). Fuera de alcance: precios por franja, feriados y el bloqueo de turnos (N.º 15 `bloqueo-de-turnos`, que va después y se apoya en este cambio).

## Estado actual

- **Modelo:** `CourtSchedule` (`backend/prisma/schema.prisma:228-240`): `courtId`, `dayOfWeek` (0 a 6), `openTime` y `closeTime` (`@db.Time`, sin zona), `slotDurationMinutes` (60 por defecto), único por (cancha, día), `onDelete: Cascade`. Lo crea solo la semilla (`seed.ts:111-129`, 7 filas de 08:00 a 23:00, 60 minutos). `createCourt` no crea horarios: las canchas reales no tienen filas y funcionan por el "default".
- **Zona horaria:** `@db.Time` y `Booking.startTime/endTime` son hora de reloj de Buenos Aires: se comparan con `getUTCHours/Minutes` sin conversión. El día de la semana sale de `getUTCDay()` de la fecha del turno.
- **Validación de reservas:** un único punto, `validarTurnoReservable` (`booking.service.ts:65-114`), usado por jugador (`:126`), invitado (`reservaInvitado.service.ts:75`) y dueño (`createAdminBooking`, `:490`). Hoy solo valida inicio menor que fin, cancha activa y anticipación. La validación va antes y fuera de la transacción de `bloqueoCancha.ts`.
- **Disponibilidad:** `court.service.ts:64-156` genera slots con `slotDurationMinutes` pero ignora los minutos (`getUTCHours`) y duplica el default; ninguna pantalla lo consume. El jugador usa `getOccupiedSlots` (`booking.service.ts:253-278`) con una grilla fija.
- **Grillas fijas:** 08:00 a 22:00 en 15 filas en `BookingsPage.tsx:219-235` y `AdminDashboard.tsx:461-477`. El cliente calcula `endTime` como inicio más una hora (`BookingsPage.tsx:283-286` y `:341-344`, `AdminDashboard.tsx:773-776`). La celda del dueño busca la reserva por coincidencia exacta de la hora de inicio (`getBookingForSlot`, `:941`).
- **Endpoints:** no hay endpoint de horarios; `listarComplejos` (`admin.service.ts:75-105`) y el listado público de canchas no incluyen `schedules`. La edición de cancha es `PATCH /courts/:id`.
- **Capacidad:** `ocupacion.ts:106-116` repite el default 08:00 a 23:00 con horas enteras (ADM-038: `open == close` o cierre antes de apertura da capacidad 0).

## Specs y documentos afectados

- `canchas`: CAN-005 y las observaciones 2, 3, 4 y 6. `reservas`: RES-004 (insertar el horario antes de la regla temporal) y las observaciones 5, 7 y 15. `administracion`: ADM-012, ADM-038 y las observaciones 14 y 20 (hoy citan el N.º 13). Textos con "08:00 a 23:00" en `GraficosDelTablero.tsx:30` y `TarjetasDelTablero.tsx:40`. Skill `dominio-reservas` (línea 11). Comentarios con "N.º 13" en `court.service.ts:89-90` y `ocupacion.ts:97-98`.

## Riesgos principales

1. "Sin fila" debe seguir significando 08:00 a 23:00 en turnos de 60 minutos, o se cierran todas las canchas reales al desplegar. El default hoy está duplicado: hay que unificarlo en un solo módulo.
2. Un día cerrado hoy no se puede expresar: se reutiliza la convención de ADM-038 (apertura igual a cierre).
3. Reservas existentes fuera del nuevo horario o con otra duración: la restricción `EXCLUDE` no se ve afectada, pero la grilla las perdería de vista (coincidencia exacta por inicio). Las filas deben ser la unión de los slots de las canchas y los inicios de las reservas del día.
4. Canchas con distinta duración en la misma grilla: una reserva larga cubre filas que no son de inicio; el alto fijo de fila (ADM-044) impide combinar filas, así que esa celda se atenúa como "en curso" o fuera de horario.
5. Las pruebas existentes mockean `prisma.court.findFirst` sin `schedules` y usan horas como 16:10 o 23:30 (unas 68 apariciones en 21 archivos): hay que tolerar `schedules` indefinido (= default) y ajustar las pruebas, lo que engorda el primer tramo.
6. Cruce de medianoche (cierre 02:00): `@db.Time` no lo representa bien; queda fuera de alcance.
7. Multi-tenant: el endpoint nuevo usa `buscarCanchaPropia(idNegocio, id)` (404 igual que inexistente).

## Enfoques

- **A (recomendado):** una fila por (cancha, día) con el modelo actual, sin migración; sin fila = default; `open == close` = cerrado. Un módulo único `backend/src/modules/courts/horarios.ts` (resolver el día, generar slots con minutos, validar un turno) usado por la validación de reservas, la disponibilidad y la ocupación. Lectura de `schedules` en `listarComplejos`; escritura con `PUT /admin/courts/:id/horarios` que reemplaza los 7 días en una transacción.
- **B:** horario único por cancha: rechazado (el objetivo es por día y el modelo ya lo permite).
- **C:** crear 7 filas por cancha y en `createCourt`, y sin fila = cerrado: más explícito, pero exige migración de datos y deja canchas cerradas si falla un alta.
- **Validación:** en el servicio (no en una restricción SQL, porque el horario cambia). Regla estricta: el día del turno tiene horario abierto; el inicio es la apertura más un múltiplo entero de la duración; el fin es el inicio más la duración y no pasa del cierre. Responde 400 con un mensaje propio, sin depender de la hora del pedido. Cierra la observación 7 de `reservas`.
- **Reservas existentes al editar el horario:** conservarlas y avisar cuántas futuras quedan fuera (coherente con CAN-016), en vez de bloquear la edición.
- **Grillas:** el dueño recibe `schedules` en `listarComplejos`; el jugador usa el endpoint de disponibilidad existente corregido (sin tocar la lista blanca pública). El cliente deja de calcular `endTime` y usa el del slot. Editor de horarios como componente nuevo en la pestaña "Canchas".

## Preguntas de producto abiertas

1. Duraciones permitidas y granularidad de apertura y cierre (propuesta: 30, 60, 90 o 120 minutos; apertura y cierre en múltiplos de 30).
2. Si el dueño puede cargar un turno manual fuera del horario (recomendado: no).
3. Cierre pasada la medianoche (recomendado: fuera de alcance; cierre máximo 23:59).
4. Aviso sin bloqueo al editar con reservas futuras fuera del nuevo horario (recomendado: sí).

## Tamaño y tramos previstos (1.500 a 1.800 líneas; TDD estricto solo backend)

- T1 backend: `horarios.ts` y su integración en `validarTurnoReservable`, con el ajuste de pruebas (~380-450; partir en T1a y T1b si pasa de 400).
- T2 backend: disponibilidad y ocupación sobre el módulo único, `schedules` en `listarComplejos` y `PUT /admin/courts/:id/horarios` (~400).
- T3 frontend: editor de horarios y aviso (~300-350). T4 frontend: grilla del dueño con filas por unión y celdas atenuadas (~300-350). T5 frontend: `BookingsPage` con slots reales (~250-300).
- Cierre: verificación, specs, skill y glosario.

## Decisiones de producto del usuario (2026-12-15)

1. Máxima flexibilidad por negocio: duración del turno múltiplo de 15 minutos, de 15 minutos a 4 horas, y apertura y cierre múltiplos de 15 minutos, todo por cancha y por día de la semana; un día se puede dejar cerrado. El usuario pidió "lo más variable y flexible posible"; el tope de granularidad (15 minutos) lo fijó el orquestador por el alto fijo de las filas de la grilla (ADM-044) y puede bajarse a 5 cambiando una constante.
2. El dueño NO puede cargar turnos fuera del horario de la cancha (igual que el jugador); los casos especiales los cubre el N.º 15 (bloqueo de turnos). Opción recomendada por el orquestador y aceptada por el usuario ("sigamos con lo recomendable").
3. Cierre pasada la medianoche: fuera de alcance; cierre máximo 23:59 (recomendado, aceptado).
4. Al editar el horario con reservas futuras fuera del nuevo horario: se conservan y se avisa cuántas son, sin bloquear la edición (recomendado, aceptado).

## Alcance acordado con el usuario (2026-12-15)

El bloqueo de turnos NO entra en este cambio: queda en el N.º 15. Este cambio deja un punto de enganche claro en la validación de turnos para que el bloqueo se apoye sin rehacer nada.
