# Delta spec: administracion (cambio `edicion-canchas`)

La grilla del día conserva a la vista las reservas de las canchas inactivas y el turno manual no las ofrece. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

| Requisito | Tramo |
|---|---|
| ADM-012 | T2 |

## MODIFICADO

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una fila por cada hora de 08:00 a 22:00 y una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida en la fecha elegida (las que devuelve la agenda, RES-013). La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas. Cada celda DEBE mostrar la reserva cuya cancha coincide y cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con la fila, ignorando las reservas `CANCELLED`; si no hay ninguna, DEBE mostrar "Libre" en una cancha activa y "No disponible" en una inactiva. La reserva DEBE mostrar el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la etiqueta "Transferencia" si el medio de pago es `TRANSFER` (en cualquier otro caso "Efectivo") y el precio formateado `es-AR`. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

Motivo: las reservas de una cancha desactivada seguían vigentes pero desaparecían de la grilla.
(Previously: había una columna por cancha cargada, solo las activas, y no se indicaba qué canchas ofrecía el turno manual.)

#### Escenario: Turno ocupado

- Dada una reserva `CONFIRMED` de una cancha a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "18:00 hs" muestra a su usuario, el medio de pago y el precio

#### Escenario: Reserva cancelada

- Dada una reserva `CANCELLED` en ese horario en una cancha activa
- Cuando se muestra la grilla
- Entonces la celda muestra "Libre"

#### Escenario: Apertura de noche

- Dado el instante real `2030-01-16T01:00:00.000Z` (22:00 del 15 en el negocio)
- Cuando se abre el panel
- Entonces la fecha de la grilla y la del turno manual es `2030-01-15`

#### Escenario: Cancha inactiva con reservas ese día

- Dada una cancha inactiva con una reserva `CONFIRMED` en la fecha elegida
- Cuando se muestra la grilla
- Entonces aparece su columna rotulada "Inactiva" con la reserva y sus acciones habituales

#### Escenario: Hora vacía en una cancha inactiva

- Dada la columna de una cancha inactiva con una reserva a las 18:00 UTC
- Cuando se muestra la grilla
- Entonces la celda de esa columna en la fila "19:00 hs" muestra "No disponible"

#### Escenario: Cancha inactiva sin reservas ese día

- Dada una cancha inactiva sin reservas en la fecha elegida, o solo con reservas `CANCELLED` o vencidas
- Cuando se muestra la grilla
- Entonces la cancha no tiene columna

#### Escenario: Cambio de fecha

- Dada una cancha inactiva con reservas un día y sin reservas al siguiente
- Cuando el dueño cambia la fecha de uno al otro
- Entonces la columna aparece solo en el día con reservas

#### Escenario: Turno manual sin canchas inactivas

- Dado un negocio cuya primera cancha está inactiva y que tiene otra activa
- Cuando el dueño abre la carga de un turno manual
- Entonces el selector no ofrece la inactiva y la cancha preseleccionada es una activa

#### Escenario: Desactivación de la cancha preseleccionada

- Dada la cancha preseleccionada para el turno manual
- Cuando el dueño la desactiva y vuelve a abrir la carga manual
- Entonces esa cancha no está seleccionada ni se ofrece

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Observación 14: marcar como resuelto por `edicion-canchas` lo relativo a las canchas inactivas (ADM-012); se mantiene que las horas son fijas, de 08:00 a 22:00, sin relación con `CourtSchedule`, y que una reserva fuera de esas horas no se ve.
- Eliminar la sección suelta "Indicaciones para el archivo" que quedó entre ADM-017 y ADM-018 (resto de una fusión anterior; sus ediciones ya están aplicadas).
