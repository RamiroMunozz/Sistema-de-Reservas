# Delta spec: canchas (cambio `bloqueo-de-turnos`)

Un turno bloqueado por el dueño sale como ocupado en la disponibilidad pública, sin nota ni estado ni ningún campo nuevo, y al cambiar el horario de una cancha el aviso informa aparte los bloqueos futuros que quedan fuera del nuevo horario. Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`. Los dominios `reservas` (pedido, vista previa, creación y liberación de bloqueos, y su exclusión de listados y topes) y `administracion` (grilla del dueño, modo de selección, barra flotante, métricas, ocupación y editor de horarios) tienen sus propias deltas; `pagos`, `autenticacion` y `negocios` no cambian.

En esta delta:

- "Bloqueo" es una reserva con estado `BLOCKED` (definida en la delta de `reservas`, RES-041 a RES-045).
- "Turno futuro" es el que todavía no empezó según el ahora del negocio (`startTime` posterior a la hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC, RES-004).
- No se agrega ningún requisito nuevo en `canchas` (CAN-023 no hace falta): el bloqueo no cambia la forma de la disponibilidad ni el horario.

| Requisito | Tramo |
|---|---|
| CAN-006 (ocupación de los turnos de la disponibilidad) | T2a |
| CAN-021 (aviso al cambiar el horario) | T2b (backend) y T5b (aviso del editor, ADM-047) |

## MODIFICADO

### CAN-006: Ocupación de los turnos de la disponibilidad

El sistema DEBE marcar `isAvailable = false` en un slot cuando se solapa con alguna reserva de la cancha con estado distinto de `CANCELLED` y `EXPIRED` cuyo `startTime` cae dentro del día UTC consultado, y `isAvailable = true` en caso contrario. Esto incluye los bloqueos de turnos del dueño (estado `BLOCKED`, RES-041 a RES-045): un turno bloqueado DEBE salir `isAvailable = false`, y la respuesta NO DEBE distinguirlo de un turno reservado ni incluir la nota, el estado ni ningún campo nuevo: la forma de la respuesta no cambia. Un turno vuelve a salir disponible apenas se libera el bloqueo (RES-044). NO DEBE considerar las reservas `PENDING` vencidas (`expiresAt` menor o igual al instante actual), aunque el barrido aún no las haya pasado a `EXPIRED`. Un slot contiguo a una reserva o a un bloqueo (sin solapamiento) DEBE quedar disponible.

Motivo: el turno de una reserva de invitado sin pagar se libera a los 15 minutos y la reserva pasa a `EXPIRED` (RES-035); y el bloqueo de turnos ocupa el turno sin revelar su causa al público.
(Previously: toda reserva distinta de `CANCELLED` ocupaba el slot; el texto no mencionaba los bloqueos.)

#### Escenario: Slot ocupado
- Dada una reserva `CONFIRMED` de 10:00 a 11:00 UTC en esa cancha y fecha
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false` y los slots 09:00 a 10:00 y 11:00 a 12:00 tienen `isAvailable = true`

#### Escenario: Reserva cancelada
- Dada una reserva `CANCELLED` de 10:00 a 11:00 UTC
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 UTC con `expiresAt` en el futuro
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false`

#### Escenario: Reserva pendiente vencida
- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 UTC con `expiresAt` en el pasado
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Reserva EXPIRED
- Dada una reserva `EXPIRED` de 10:00 a 11:00 UTC
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Turno bloqueado
- Dado un bloqueo del dueño de 10:00 a 11:00 UTC en esa cancha y fecha
- Cuando se consulta la disponibilidad (sin autenticación)
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false` y los slots contiguos tienen `isAvailable = true`

#### Escenario: Sin nota ni estado
- Dado un bloqueo con la nota "Torneo" y el mismo día un turno reservado
- Cuando se consulta la disponibilidad
- Entonces cada slot tiene solo `startTime`, `endTime` e `isAvailable`, y el slot bloqueado no se distingue del reservado; la respuesta no contiene "Torneo", `BLOCKED`, `nota` ni `serieId`

#### Escenario: Bloqueo liberado
- Dado un turno bloqueado que el dueño libera
- Cuando se consulta la disponibilidad
- Entonces ese slot tiene `isAvailable = true`

#### Escenario: Bloqueo de otra cancha
- Dado un bloqueo en la cancha 2 de 10:00 a 11:00
- Cuando se consulta la disponibilidad de la cancha 1
- Entonces el slot 10:00 a 11:00 de la cancha 1 tiene `isAvailable = true`

#### Escenario: Turno de madrugada bloqueado
- Dada una cancha con el viernes de 18:00 a 01:00 y un bloqueo del sábado de 00:00 a 01:00
- Cuando se consulta la disponibilidad del sábado
- Entonces el slot 00:00 a 01:00 tiene `isAvailable = false`, y en la del viernes no figura ese slot

### CAN-021: Aviso de reservas futuras fuera del nuevo horario

La respuesta del `PUT` de horarios (CAN-020) DEBE informar `reservasFueraDelHorario`: un entero mayor o igual que 0 con la cantidad de reservas de esa cancha que, con el horario recién guardado, ya no cumplen la regla de horario (CAN-022: no hay turno del horario con exactamente su inicio y su fin). Solo DEBEN contarse las reservas futuras, con la misma definición de CAN-016: turno que todavía no empezó (`startTime` posterior al ahora del negocio, hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC) y estado `CONFIRMED`, o `PENDING` no vencida (`expiresAt` nulo o posterior al instante actual). NO DEBE contar las reservas `COMPLETED`, `CANCELLED` ni `EXPIRED`, ni las que ya empezaron, ni las que siguen dentro del nuevo horario, ni las de otras canchas, ni los bloqueos.

La respuesta DEBE informar además, aparte, `bloqueosFueraDelHorario`: un entero mayor o igual que 0 con la cantidad de bloqueos futuros de esa cancha (estado `BLOCKED`, RES-041 a RES-045, con `startTime` posterior al ahora del negocio) que, con el horario recién guardado, ya no cumplen la regla de horario (CAN-022). NO DEBE contar los bloqueos que ya empezaron o pasaron, los que siguen dentro del nuevo horario ni los de otras canchas, y los bloqueos NO DEBEN sumarse a `reservasFueraDelHorario`.

El aviso es informativo: NO DEBE bloquear ni demorar el guardado. Las reservas y los bloqueos fuera del horario DEBEN conservarse tal como estaban (estado, `startTime`, `endTime`, `totalPrice`, `depositAmount`, `nota`, `serieId` y pagos, CAN-017): NO DEBEN cancelarse, moverse, borrarse ni avisarse a sus titulares, y DEBEN seguir apareciendo en las vistas del dueño (ADM-012, ADM-013 en el caso de las reservas). El dueño puede liberar un bloqueo fuera del horario como cualquier otro (RES-044).

Motivo: el dueño debe saber que cambiar el horario deja reservas futuras que ya no cumplen el horario, sin perder lo ya reservado ni lo ya cobrado; y que también deja bloqueos que ya no coinciden con un turno, que informa aparte porque no son reservas ni tienen cobro.
(Previously: la respuesta tenía solo `reservasFueraDelHorario` y los bloqueos no existían.)

#### Escenario: Reserva futura fuera del nuevo horario
- Dada una cancha con una reserva `CONFIRMED` futura de 08:00 a 09:00
- Cuando el dueño guarda un horario que abre a las 10:00 todos los días
- Entonces la respuesta tiene `reservasFueraDelHorario` 1 y la reserva sigue `CONFIRMED` con el mismo turno

#### Escenario: Reserva dentro del nuevo horario
- Dada una reserva futura de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 60 minutos
- Entonces `reservasFueraDelHorario` es 0

#### Escenario: Otra duración
- Dada una reserva futura de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 90 minutos
- Entonces la reserva cuenta en `reservasFueraDelHorario` (su fin no es el de un turno)

#### Escenario: Estados y fechas que no cuentan
- Dada una cancha con reservas fuera del nuevo horario: una `CONFIRMED` futura, una `PENDING` vencida, una `COMPLETED`, una `CANCELLED`, una `EXPIRED` y una `CONFIRMED` que ya empezó
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 1

#### Escenario: Frontera según la hora del negocio
- Dado el instante real `2030-01-15T19:00:00.000Z` (el ahora del negocio es `2030-01-15T16:00:00.000Z`) y reservas `CONFIRMED` fuera del nuevo horario con `startTime` `2030-01-15T16:00:00.000Z` y `2030-01-15T17:00:00.000Z`
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 1 (solo la de las 17:00)

#### Escenario: Madrugada válida con el nuevo horario
- Dada una reserva futura del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 01:00
- Entonces la reserva no cuenta en `reservasFueraDelHorario`

#### Escenario: Madrugada que deja de ser válida
- Dada una reserva futura del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 23:00 (sin cruce)
- Entonces la reserva cuenta en `reservasFueraDelHorario` y se conserva sin cambios

#### Escenario: Sin reservas fuera del horario
- Dada una cancha sin reservas futuras
- Cuando el dueño guarda un horario
- Entonces responde 200 con `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 0

#### Escenario: Aislamiento por cancha
- Dado un negocio con las canchas 1 y 2 y reservas futuras fuera del nuevo horario en ambas
- Cuando el dueño guarda el horario de la cancha 1
- Entonces `reservasFueraDelHorario` cuenta solo las de la cancha 1 y el horario de la cancha 2 no cambia

#### Escenario: Bloqueo futuro fuera del nuevo horario
- Dada una cancha con un bloqueo futuro de 08:00 a 09:00 y ninguna reserva
- Cuando el dueño guarda un horario que abre a las 10:00 todos los días
- Entonces la respuesta tiene `bloqueosFueraDelHorario` 1 y `reservasFueraDelHorario` 0, y el bloqueo se conserva con el mismo turno, la misma nota y la misma serie

#### Escenario: Bloqueos y reservas por separado
- Dada una cancha con 2 reservas `CONFIRMED` futuras y 3 bloqueos futuros que el nuevo horario deja fuera
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 2 y `bloqueosFueraDelHorario` es 3

#### Escenario: Bloqueo dentro del nuevo horario
- Dado un bloqueo futuro de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 60 minutos
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo pasado o ya iniciado
- Dados un bloqueo que ya empezó y otro de una fecha pasada, ambos fuera del nuevo horario
- Cuando el dueño guarda el horario
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo de otra cancha
- Dado un negocio con las canchas 1 y 2 y un bloqueo futuro fuera del nuevo horario en la cancha 2
- Cuando el dueño guarda el horario de la cancha 1
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo de madrugada
- Dado un bloqueo futuro del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 23:00 (sin cruce)
- Entonces `bloqueosFueraDelHorario` es 1 y el bloqueo se conserva

#### Escenario: Liberar un bloqueo fuera del horario
- Dado un bloqueo futuro que quedó fuera del horario
- Cuando el dueño lo libera (RES-044)
- Entonces se borra y deja de ser un turno bloqueado

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/canchas/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### CAN-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- CAN-006 y CAN-021: en la spec vigente se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta (texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores). No se agrega ningún requisito: el último ID sigue siendo CAN-022.
- CAN-020: edición manual de una frase (no se copia el requisito completo): donde dice "Responde 200 con `schedules` (...) y `reservasFueraDelHorario` (CAN-021)" debe decir "Responde 200 con `schedules` (...), `reservasFueraDelHorario` y `bloqueosFueraDelHorario` (CAN-021)". El resto de CAN-020 no cambia. Ajustar también la prueba existente que compara la respuesta completa del `PUT` con `toEqual({ schedules, reservasFueraDelHorario: 0 })` (`backend/tests/horariosCanchaRutas.test.ts:180`), que falla al agregar el campo nuevo.
- CAN-005 y CAN-022: sin cambios; la disponibilidad ya genera los turnos y los marca ocupados con los intervalos ocupados que recibe (`marcarDisponibilidad`, `court.service.ts:26-41`), y el bloqueo entra por el mismo filtro de reservas que ocupan el turno (`filtroOcupaTurno`, `filtrosReserva.ts:16-19`, usado en `court.service.ts:112-125`).
- CAN-016 y CAN-017: sin cambios de texto; `reservasFuturas` del listado de canchas (CAN-016) cuenta reservas y NO cuenta bloqueos (usa `filtroReservaFutura`, `admin.service.ts:111`), así que desactivar una cancha con bloqueos futuros no los avisa ni los cancela: se conservan, la columna "Inactiva" de la grilla los muestra y el dueño puede liberarlos (ADM-012, RES-044).
- ADM-046 y ADM-047: el aviso del editor de horarios se actualiza en la delta de `administracion` (ADM-047).
- Propósito: sin cambios.
- Fuera de alcance: reemplazar "Bloqueo de turnos (cambio siguiente)" por "Edición de un bloqueo ya creado (se libera y se vuelve a crear)". El bloqueo de turnos es de `reservas` (RES-041 a RES-045) y la grilla del dueño es de `administracion`.
- Agregar la observación 17 (las últimas vigentes son 1 a 16): al editar el horario, los bloqueos futuros que quedan fuera de él se conservan y solo se informa cuántos son, aparte de las reservas (CAN-021): no se borran ni se mueven; el dueño los libera a mano si ya no los quiere.
- Observación 16 (el horario no contempla precios por franja, feriados ni excepciones por fecha; "el bloqueo de turnos es un cambio posterior"): reescribir la mención final como "el bloqueo de turnos (`bloqueo-de-turnos`) ocupa turnos concretos pero no cambia el horario".
- Observación 5: sigue vigente; la ocupación del turno de madrugada de un día por un bloqueo sigue la misma regla (se marca ocupado solo por filas que empiezan en ese día calendario).
- Evidencia: actualizar las de CAN-006 (`court.service.ts:112-125`) y CAN-021 (`admin.service.ts:134-166`; `bloqueosFueraDelHorario` al implementar T2b) y agregar `frontend/src/components/EditorHorarios.tsx:80-86,268` para el aviso (ADM-047).
