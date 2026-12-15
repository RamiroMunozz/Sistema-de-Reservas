# Delta spec: reservas (cambio `horarios-por-cancha`)

Toda reserva, por cualquier vía (jugador, invitado o dueño), solo se crea sobre un turno del horario de la cancha (CAN-022): ya no se acepta cualquier intervalo futuro, y la grilla del jugador y del invitado muestra los turnos reales de la cancha. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`. Los dominios `canchas` (regla del horario, disponibilidad y edición) y `administracion` (grilla del dueño) tienen sus propias deltas; `pagos` no cambia.

En esta delta:

- "Regla de horario" es el paso de validación "turno dentro del horario de la cancha" de RES-004; el horario y sus reglas (sin fila, día cerrado, cruce de la medianoche, turno de madrugada) están definidos en CAN-022.
- "Ahora del negocio" es el definido en RES-004.
- RES-013 (agenda diaria), RES-016 (la reserva del dueño se rige por RES-004), RES-022, RES-023 y RES-005 no cambian de texto: remiten a RES-004 y heredan la regla de horario. El turno de madrugada pertenece al día calendario de su `startTime` (RES-013 ya filtra por esa fecha).

| Requisito | Tramo |
|---|---|
| RES-004 (regla de horario) | T1b |
| RES-020 (grilla del jugador y del invitado con turnos reales) | T4 |

## MODIFICADO

### RES-004: Validación de turno reservable

El sistema DEBE validar, en este orden, antes de crear una reserva: que `startTime` sea anterior a `endTime`; que la cancha exista y pertenezca a un negocio activo y, cuando la operación tiene un negocio de contexto (el del dueño en la creación por el administrador, el del slug en la reserva de invitado), a ese negocio; que la cancha esté activa (`isActive`); que el turno esté dentro del horario de la cancha; y que `startTime` cumpla la regla temporal de la vía de creación. Una cancha de otro negocio o de un negocio inactivo DEBE tratarse como inexistente. Cada incumplimiento DEBE responder 400 con un mensaje propio y NO DEBE crear la reserva.

La regla de horario DEBE aplicarse igual al jugador, al invitado y al dueño (`POST /bookings/admin/create`), sin depender de la hora del pedido ni de la anticipación. El turno cumple el horario (CAN-022) solo si: (a) `startTime` tiene una fila aplicable abierta (la del día calendario de `startTime` o, si es un turno de madrugada y empieza antes del cierre de un horario del día anterior que cruza la medianoche, la del día anterior; sin fila para el día rige 08:00 a 23:00 con turnos de 60 minutos); (b) `startTime` es la apertura más un múltiplo entero de la duración del turno, medido en minutos corridos desde la apertura; y (c) `endTime` es exactamente `startTime` más esa duración, y no pasa del cierre (que puede ser del día siguiente). Cualquier incumplimiento (día cerrado, inicio desalineado, duración distinta, fin pasado el cierre, inicio fuera de toda ventana abierta) DEBE responder 400 con "El turno está fuera del horario de la cancha.". La regla de horario NO DEBE modificarse por reservas ya existentes ni por su estado, y NO es una restricción de la base de datos (el horario cambia).

La regla temporal DEBE comparar `startTime` con el "ahora del negocio": la hora de reloj de `America/Argentina/Buenos_Aires` en el momento del pedido, expresada con rótulo UTC igual que `startTime` (RES-019). Por ejemplo, en el instante real `2030-01-15T19:00:00.000Z` el ahora del negocio es `2030-01-15T16:00:00.000Z`. La comparación NO DEBE hacerse contra el instante real ni depender de la zona horaria del servidor.

- Un turno iniciado (`startTime` menor o igual al ahora del negocio) DEBE rechazarse en todas las vías con "No se puede reservar un turno pasado.".
- En la reserva del jugador (`POST /bookings`) y en la de invitado, un turno no iniciado cuyo `startTime` menos el ahora del negocio es menor que 60 minutos DEBE rechazarse con "Los turnos se pueden reservar hasta 1 hora antes de su inicio.". Una diferencia de 60 minutos o más DEBE permitirse.
- En la creación por el dueño (`POST /bookings/admin/create`) DEBE permitirse cualquier turno no iniciado, sin anticipación mínima.

La validación de la regla de horario se ordena como un paso con nombre dentro de la secuencia de validaciones del turno, de modo que un cambio posterior (bloqueo de turnos) pueda sumar otro paso sin reescribir los existentes. Como la regla de horario va antes de la regla temporal, los escenarios de la regla temporal usan turnos que cumplen el horario de su cancha (con el horario por defecto, inicios en punto de 08:00 a 22:00).

Motivo: los turnos se guardan como hora de reloj del negocio, y compararlos con el instante real cerraba cada turno 3 horas antes; además se agrega la anticipación mínima de 1 hora para jugadores e invitados; y la creación aceptaba cualquier intervalo futuro (a las 03:10 o de 17 minutos), sin consultar el horario de la cancha.
(Previously: no existía la regla de horario; se validaban solo el orden de las horas, la cancha, que estuviera activa y la regla temporal, con la misma regla y un único mensaje temporal para todas las vías.)

#### Escenario: Inicio no anterior al fin

- Dado `startTime` mayor o igual a `endTime`
- Cuando se solicita la reserva
- Entonces responde 400 con "La hora de inicio debe ser anterior a la hora de fin."

#### Escenario: Cancha inexistente

- Dado un `courtId` UUID que no existe
- Cuando se solicita la reserva
- Entonces responde 400 con "La cancha no existe."

#### Escenario: Cancha de otro negocio

- Dada una cancha del negocio B
- Cuando el dueño del negocio A, o un invitado con el slug del negocio A, solicita una reserva sobre ella
- Entonces responde 400 con "La cancha no existe.", igual que para una cancha inexistente, y no crea la reserva

#### Escenario: Cancha de un negocio inactivo

- Dada una cancha activa de un negocio con `activo` en falso
- Cuando un jugador autenticado solicita una reserva sobre ella
- Entonces responde 400 con "La cancha no existe." y no crea la reserva

#### Escenario: Cancha inactiva

- Dada una cancha con `isActive = false`
- Cuando se solicita la reserva
- Entonces responde 400 con "La cancha no está disponible."

#### Escenario: Cancha inactiva y fuera de horario

- Dada una cancha con `isActive = false` y un turno fuera de su horario
- Cuando se solicita la reserva
- Entonces responde 400 con "La cancha no está disponible." (la regla de horario viene después de la de cancha activa)

#### Escenario: Turno pasado

- Dado el ahora del negocio `2030-01-15T16:00:00.000Z` y un `startTime` igual a `2030-01-15T15:00:00.000Z`
- Cuando se solicita la reserva por cualquier vía
- Entonces responde 400 con "No se puede reservar un turno pasado."

#### Escenario: Turno que empieza en este momento

- Dado un `startTime` igual al ahora del negocio
- Cuando lo solicita un jugador, un invitado o el dueño
- Entonces responde 400 con "No se puede reservar un turno pasado."

#### Escenario: Turno futuro no cerrado antes de tiempo

- Dado el instante real `2030-01-15T19:00:00.000Z` (ahora del negocio `16:00` del 15) y un turno libre con `startTime` `2030-01-15T18:00:00.000Z`
- Cuando un jugador lo solicita
- Entonces responde 201, aunque `startTime` sea anterior al instante real

#### Escenario: Exactamente 60 minutos

- Dado el ahora del negocio `2030-01-15T16:00:00.000Z` y un turno libre con `startTime` `2030-01-15T17:00:00.000Z`
- Cuando un jugador o un invitado lo solicita
- Entonces la reserva se crea (201)

#### Escenario: Un milisegundo menos de 60 minutos

- Dado el ahora del negocio `2030-01-15T16:00:00.001Z` y un turno con `startTime` `2030-01-15T17:00:00.000Z`
- Cuando un jugador o un invitado lo solicita
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio." y no crea la reserva

#### Escenario: Dueño con menos de 60 minutos

- Dado el ahora del negocio `2030-01-15T16:50:00.000Z` y un turno libre con `startTime` `2030-01-15T17:00:00.000Z` en una cancha de su negocio
- Cuando el dueño lo carga con `POST /bookings/admin/create`
- Entonces responde 201

#### Escenario: Cambio de día UTC antes que el día local

- Dado el instante real `2030-01-16T01:00:00.000Z` (ahora del negocio `22:00` del 15) y un turno libre con `startTime` `2030-01-15T23:00:00.000Z`, en una cancha cuyo horario del martes 15 va de 08:00 a 00:00 con turnos de 60 minutos (el turno de 23:00 a 24:00 cumple la regla de horario)
- Cuando un jugador lo solicita
- Entonces responde 201

#### Escenario: Turno de la medianoche siguiente

- Dado el ahora del negocio `2030-12-31T23:30:00.000Z` y un turno libre con `startTime` `2031-01-01T00:00:00.000Z`, en una cancha cuyo horario del martes 31 va de 18:00 a 01:00 con turnos de 60 minutos (el turno de 00:00 a 01:00 del 1 cumple la regla de horario)
- Cuando un jugador lo solicita
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio."

#### Escenario: Cancha sin horario cargado

- Dada una cancha sin filas de `CourtSchedule` y un turno futuro de 18:00 a 19:00
- Cuando un jugador lo solicita
- Entonces responde 201 (rige 08:00 a 23:00 con turnos de 60 minutos)

#### Escenario: Cancha sin horario cargado, turno desalineado

- Dada una cancha sin filas de `CourtSchedule` y un turno futuro de 18:30 a 19:30
- Cuando un jugador lo solicita
- Entonces responde 400 con "El turno está fuera del horario de la cancha." y no crea la reserva

#### Escenario: Turno a la madrugada

- Dada una cancha con el horario por defecto y un turno futuro de 03:10 a 04:10
- Cuando se solicita la reserva
- Entonces responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: Día cerrado

- Dada una cancha con `openTime` igual a `closeTime` el día del turno
- Cuando un jugador, un invitado o el dueño solicita un turno ese día
- Entonces responde 400 con "El turno está fuera del horario de la cancha." y no crea la reserva

#### Escenario: Inicio desalineado con la duración

- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos, y un turno futuro de 09:00 a 10:30
- Cuando se solicita la reserva
- Entonces responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: Turno alineado de 90 minutos

- Dada la misma cancha y un turno libre futuro de 10:00 a 11:30 (08:30 más una duración)
- Cuando un jugador lo solicita
- Entonces responde 201

#### Escenario: Duración distinta

- Dada una cancha con turnos de 60 minutos y un turno futuro de 18:00 a 19:30
- Cuando se solicita la reserva
- Entonces responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: Fin pasado el cierre

- Dada una cancha con horario de 10:00 a 12:00 y turnos de 90 minutos, y un turno futuro de 11:30 a 13:00
- Cuando se solicita la reserva
- Entonces responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: Último turno del día

- Dada una cancha con el horario por defecto y un turno libre futuro de 22:00 a 23:00
- Cuando se solicita la reserva
- Entonces responde 201, y uno de 23:00 a 24:00 responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: El dueño también se valida

- Dada una cancha de su negocio con el horario por defecto y un turno libre futuro fuera del horario
- Cuando el dueño lo carga con `POST /bookings/admin/create`
- Entonces responde 400 con "El turno está fuera del horario de la cancha." y no crea la reserva

#### Escenario: Invitado fuera del horario

- Dada una cancha cerrada el día del turno
- Cuando un invitado la solicita con el slug del negocio
- Entonces responde 400 con "El turno está fuera del horario de la cancha." y no se crea la reserva ni se pide ninguna preferencia de pago

#### Escenario: Turno de madrugada con el horario del día anterior

- Dada una cancha con el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado cerrado
- Cuando un jugador solicita un turno libre futuro del sábado de 00:00 a 01:00
- Entonces responde 201 (se valida contra la fila del viernes, no contra la del sábado cerrado)

#### Escenario: Turno que empieza justo al cierre

- Dada la misma cancha
- Cuando se solicita un turno del sábado de 01:00 a 02:00
- Entonces responde 400 con "El turno está fuera del horario de la cancha."

#### Escenario: Madrugada con el sábado abierto

- Dada una cancha con el viernes de 18:00 a 01:00 y el sábado de 18:00 a 23:00
- Cuando se solicita un turno del sábado de 00:00 a 01:00 y otro de 05:00 a 06:00
- Entonces el primero responde 201 y el segundo 400 con "El turno está fuera del horario de la cancha." (entre el cierre del viernes y la apertura del sábado la cancha está cerrada)

#### Escenario: Turno que cruza la medianoche

- Dada una cancha con el viernes de 18:30 a 01:00 con turnos de 90 minutos (último turno de 23:00 a 00:30)
- Cuando se solicita el turno del viernes de 23:00 a 00:30 del sábado
- Entonces responde 201 y la reserva pertenece al viernes (su `startTime` cae en el viernes); un turno del sábado de 00:30 a 02:00 se rechaza (su fin pasa del cierre de la 01:00) con "El turno está fuera del horario de la cancha."

#### Escenario: Cierre "00:00"

- Dada una cancha con horario de 08:00 a 00:00 y turnos de 60 minutos
- Cuando se solicita el turno de 23:00 a 00:00 del día siguiente
- Entonces responde 201

#### Escenario: Pedido con la hora vencida del horario

- Dada una cancha cuyo horario se editó después de cargarse la grilla del jugador, de modo que el turno elegido ya no existe
- Cuando el jugador lo confirma
- Entonces responde 400 con "El turno está fuera del horario de la cancha." y la página lo muestra

### RES-020: Grilla de reserva del jugador (frontend)

La página `BookingsPage` DEBE mostrar, por cancha, la grilla de turnos del día elegido tal como los devuelve la disponibilidad de la cancha (`GET /api/v1/negocios/:slug/courts/:id/availability`, CAN-005): cada turno con su `startTime` y su `endTime` reales, en orden ascendente por hora de inicio (los turnos de madrugada del horario del día anterior, primero), deshabilitando los turnos con `isAvailable` en falso. NO DEBE usar una grilla fija de horarios ni calcular el fin del turno: el `endTime` que se envía al reservar es el del turno elegido. La fecha inicial DEBE ser el día actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. DEBE deshabilitar además todo turno cuyo inicio menos el ahora del negocio (RES-004) sea menor que 60 minutos, con la misma regla para visitantes con y sin sesión, y DEBE habilitar el que está a 60 minutos o más si no está ocupado. Un turno no ocupado y ya iniciado DEBE rotularse "Pasado"; un turno no ocupado, aún no iniciado y a menos de 60 minutos DEBE rotularse "Cerrado"; un turno ocupado se rotula "Ocupado". Si el día no tiene turnos (día cerrado), la página DEBE mostrar "Esta cancha no ofrece turnos este día." en lugar de la grilla de esa cancha. El ahora del negocio usado por la grilla PUEDE renovarse solo al cargar la disponibilidad; si el turno se cerró entretanto o el horario cambió, la página DEBE mostrar el rechazo del servidor.

La página DEBE ofrecer una sola acción de reserva, según la política de cobro del negocio (NEG-006), y NO DEBE ofrecer elegir un medio de pago: con política online la acción lleva a pagar en línea (la seña o el total, nombrados como corresponda), y con pago en el lugar reserva sin ofrecer pago en línea. Con la política seña DEBE mostrar antes de reservar el porcentaje de seña del complejo de la cancha (CAN-001), sin calcular el monto en el navegador. Con sesión DEBE enviar el turno elegido (`startTime` y `endTime` en UTC, los del turno de la disponibilidad) sin `paymentMethod`; si la reserva devuelta queda `PENDING`, continúa con el pago (PAG-019), y si queda `CONFIRMED`, informa la reserva hecha y refresca la disponibilidad. Sin sesión DEBE mostrar un formulario de invitado con nombre, apellido, teléfono y correo opcional; el teléfono DEBE pedirse con el prefijo fijo `+54 9` a la vista y 10 dígitos (código de área sin 0 y número sin 15), y DEBE enviarse en formato internacional (`549` seguido de esos dígitos) para que el enlace `wa.me` de ADM-016 funcione; enviar `POST /api/v1/negocios/:slug/bookings` con esos datos y el turno elegido (sus `startTime` y `endTime` en UTC) y llevar al invitado a `/reserva/<token>`, con el `initPoint` si la respuesta lo trae, sin redirigir directo a Mercado Pago, para que vea y guarde su enlace. El `initPoint` nulo de una reserva con pago en el lugar NO es un error. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: la página ofrecía siempre pagar en el club o con Mercado Pago, sin relación con el cobro del negocio; y la grilla fija de 08:00 a 22:00 con turnos de una hora, con el fin calculado por el navegador, ignoraba el horario de cada cancha.
(Previously: la grilla era fija de 08:00 a 22:00 en intervalos de una hora, deshabilitando los horarios devueltos por `GET /api/v1/negocios/:slug/bookings/availability` (RES-012), y las reservas enviadas eran de una hora; con sesión ofrecía dos acciones fijas, `CASH` o `TRANSFER`, y sin sesión siempre la seña.)

#### Escenario: Política de seña

- Dado un negocio con política seña
- Cuando un jugador con sesión elige un horario libre
- Entonces ve una sola acción, para pagar la seña, con el porcentaje del complejo, y ninguna opción de pago en efectivo

#### Escenario: Política de total online

- Dado un negocio con política total online
- Cuando un visitante con o sin sesión elige un horario libre
- Entonces la acción indica que paga el total, sin mencionar la seña

#### Escenario: Pago en el lugar con sesión

- Dado un negocio con política pago en el lugar y un jugador con sesión
- Cuando confirma la reserva
- Entonces se envía `POST /bookings` sin `paymentMethod`, no se pide ninguna preferencia y se refresca la disponibilidad

#### Escenario: Pago en el lugar sin sesión

- Dado un negocio con política pago en el lugar y un visitante que completa sus datos
- Cuando confirma y la respuesta trae `token` e `initPoint` nulo
- Entonces el navegador va a `/reserva/<token>` sin mostrar error

#### Escenario: Conflicto

- Dado que el turno fue tomado entretanto
- Cuando el jugador confirma
- Entonces el modal muestra "El turno seleccionado ya fue reservado."

#### Escenario: Tope o negocio sin conexión

- Dado que el servidor responde 429 por un tope o 503 por falta de conexión
- Cuando se confirma la reserva
- Entonces se muestra el mensaje del servidor y no se redirige

#### Escenario: Invitado sin sesión

- Dado un visitante sin sesión en `/<slug>` de un negocio con política online que elige un horario libre y completa nombre, apellido y teléfono
- Cuando confirma
- Entonces se envía `POST /api/v1/negocios/<slug>/bookings` y el navegador va a `/reserva/<token>` de la respuesta, con su `initPoint`

#### Escenario: Datos de invitado inválidos

- Dado un invitado con un teléfono inválido
- Cuando confirma
- Entonces se muestran los errores del servidor y no se redirige

#### Escenario: Fecha inicial de noche

- Dado el instante real `2030-01-16T01:00:00.000Z` (22:00 del 15 en el negocio)
- Cuando se abre la página
- Entonces la fecha elegida es `2030-01-15`

#### Escenario: Horarios pasados, cerrados y disponibles

- Dado el ahora del negocio a las 16:30 del día elegido y los horarios libres
- Cuando se muestra la grilla
- Entonces 16:00 está deshabilitado con "Pasado", 17:00 está deshabilitado con "Cerrado" y 18:00 está habilitado

#### Escenario: Límite de 60 minutos en la grilla

- Dado el ahora del negocio exactamente a las 16:00 del día elegido
- Cuando se muestra la grilla
- Entonces 16:00 figura "Pasado" y 17:00, si está libre, está habilitado

#### Escenario: Horario cerrado entretanto

- Dado un horario habilitado al cargar la grilla que quedó a menos de 60 minutos antes de confirmar
- Cuando el jugador confirma
- Entonces se muestra "Los turnos se pueden reservar hasta 1 hora antes de su inicio."

#### Escenario: Cancha sin horario cargado

- Dada una cancha sin filas de horario
- Cuando se muestra su grilla
- Entonces muestra los turnos de 08:00 a 09:00 hasta 22:00 a 23:00, igual que antes del cambio

#### Escenario: Turnos de 90 minutos

- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos
- Cuando se muestra su grilla
- Entonces muestra 9 turnos, de 08:30 a 10:00 hasta 20:30 a 22:00, cada uno rotulado con su hora de inicio

#### Escenario: Se envía el fin real del turno

- Dado un turno libre de 10:00 a 11:30 elegido por un jugador con sesión
- Cuando confirma
- Entonces se envía `POST /bookings` con `startTime` de las 10:00 y `endTime` de las 11:30 (UTC), no de las 11:00

#### Escenario: Fin real del turno para el invitado

- Dado el mismo turno elegido por un visitante sin sesión
- Cuando confirma
- Entonces `POST /api/v1/negocios/<slug>/bookings` lleva el mismo `startTime` y el `endTime` de las 11:30

#### Escenario: Día cerrado

- Dada una cancha cerrada el día elegido
- Cuando se muestra la grilla
- Entonces la cancha muestra "Esta cancha no ofrece turnos este día." y ningún turno

#### Escenario: Turnos de madrugada primero

- Dada una cancha con el viernes de 18:00 a 01:00 y el sábado de 18:00 a 23:00
- Cuando se elige el sábado
- Entonces el primer turno es el de 00:00 a 01:00, luego los de 18:00 a 19:00 en adelante, y no hay turnos entre las 01:00 y las 18:00

#### Escenario: Turno de 00:00 a 01:00 ocupado

- Dado un turno de madrugada del sábado con una reserva `CONFIRMED`
- Cuando se muestra la grilla del sábado
- Entonces ese turno está deshabilitado con "Ocupado"

#### Escenario: Canchas con distintos horarios

- Dado un negocio con una cancha de turnos de 60 minutos y otra de turnos de 90 minutos
- Cuando se muestran las grillas
- Entonces cada cancha muestra sus propios turnos con su duración

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/reservas/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### RES-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en cambios anteriores.
- RES-004 y RES-020: en la spec vigente cada requisito se reemplaza completo por su bloque MODIFICADO de esta delta (texto, motivo, "(Previously: ...)" y todos los escenarios).
- RES-012: sin cambios. Pasa a no tener consumidores en el frontend (ver observación 5).
- RES-005, RES-013, RES-016, RES-022 y RES-023: sin cambios de texto. Heredan la regla de horario por remitir a RES-004; comprobar al fusionar que sus escenarios con horas de turno siguen cumpliéndola (las pruebas con horas fuera del horario por defecto, como 16:10 o 23:30, se ajustan en la implementación, no en la spec).
- Observación 5: agregar que `GET /bookings/availability` (RES-012) ya no lo usa `BookingsPage`, que pasa a la disponibilidad de `GET /courts/:id/availability` (RES-020, CAN-005); el primero se conserva sin consumidores en el frontend.
- Observación 6: sigue vigente (se refiere a `getOccupiedSlots`); `BookingsPage` ya no depende de ella.
- Observación 7: **Resuelta por `horarios-por-cancha`**, ver RES-004 y CAN-022: la creación valida el turno contra el horario de la cancha (inicio alineado, duración y cierre), también para el dueño.
- Observación 15: **Resuelta por `horarios-por-cancha`**, ver RES-020: la grilla de `BookingsPage` ya no es fija; muestra los turnos reales de cada cancha. Siguen vigentes la regla de 60 minutos y la renovación del ahora del negocio solo al cargar la disponibilidad.
- Agregar la observación 17 (las últimas vigentes son 1 a 16): la regla de horario se valida fuera de la transacción de la reserva (antes del bloqueo de cancha, RES-008); una edición de horario concurrente con una reserva puede dejar una reserva validada contra el horario anterior, con el mismo resultado que una reserva conservada tras editar el horario (CAN-021).
- Evidencia: actualizar las referencias de RES-004 (`booking.service.ts`) y de RES-020 (`BookingsPage.tsx`) al implementar.
