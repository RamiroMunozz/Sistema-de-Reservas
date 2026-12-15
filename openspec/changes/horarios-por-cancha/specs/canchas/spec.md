# Delta spec: canchas (cambio `horarios-por-cancha`)

Cada cancha tiene un horario por día de la semana (apertura, cierre y duración del turno) que el dueño edita desde el panel; la disponibilidad pública genera los turnos de ese horario, incluido un cierre pasada la medianoche, y una cancha sin horario cargado se comporta como hasta ahora (08:00 a 23:00, turnos de 60 minutos). Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`. Los dominios `reservas` (validación estricta de turnos y grilla del jugador) y `administracion` (grilla del dueño, capacidad, `schedules` y editor) tienen sus propias deltas; `pagos`, `autenticacion` y `negocios` no cambian.

En esta delta:

- "Horario del día" es la fila `CourtSchedule` de una cancha para un día de la semana: `dayOfWeek` (0 a 6, igual que `getUTCDay()`: 0 es domingo), `openTime` (apertura), `closeTime` (cierre) y `slotDurationMinutes` (duración del turno). Las horas son hora de reloj del negocio (`America/Argentina/Buenos_Aires`) con rótulo UTC: se leen y comparan tal cual, sin convertir zonas horarias (regla de tiempo de `AGENTS.md`).
- "Turno" es un intervalo reservable de un horario del día: empieza en la apertura más un múltiplo entero de la duración y termina una duración después.
- "Día calendario" de un turno es el día de su `startTime`: un turno de 00:00 a 01:00 del sábado pertenece al sábado aunque provenga del horario del viernes.
- Todas las horas del horario, y su duración, son múltiplos de 15 minutos (constante de granularidad del sistema).

| Requisito | Tramo |
|---|---|
| CAN-022 (regla única del horario aplicable) y CAN-005 (disponibilidad) | T1a y T2a |
| CAN-020 (`PUT` de horarios) y CAN-021 (aviso de reservas fuera del horario) | T2b |

## AGREGADO

### CAN-020: Edición del horario de una cancha

El sistema DEBE permitir a un `DUENO` reemplazar el horario completo de una cancha de su negocio con `PUT /api/v1/admin/courts/:id/horarios`. El cuerpo DEBE contener `schedules`: exactamente 7 elementos, uno por cada `dayOfWeek` de 0 a 6 sin repetir, cada uno con `dayOfWeek`, `openTime` y `closeTime` (texto `HH:MM` de 24 horas, de `00:00` a `23:45`) y `slotDurationMinutes` (entero). El reemplazo de los 7 días DEBE ser atómico (una única transacción): si falla, el horario anterior DEBE conservarse intacto. Un día cerrado se guarda como una fila con `openTime` igual a `closeTime`; NO DEBE guardarse como ausencia de fila, porque la ausencia significa el horario por defecto (CAN-022). Responde 200 con `schedules` (los 7 días guardados, ordenados por `dayOfWeek`, con las horas en `HH:MM`) y `reservasFueraDelHorario` (CAN-021).

El cuerpo DEBE validarse y responder 400, sin modificar nada, con la lista `errors` con el campo que falla (formato de CAN-003), en estos casos:

- Falta alguno de los 7 días, hay un `dayOfWeek` repetido o fuera de 0 a 6, o `schedules` no es un arreglo de 7 elementos: "Se debe enviar el horario de los 7 días de la semana, uno por día.".
- Una hora no tiene el formato `HH:MM` válido: "La hora debe tener el formato HH:MM.".
- Una hora no es múltiplo de 15 minutos: "La hora debe ser múltiplo de 15 minutos.".
- `slotDurationMinutes` no es un entero múltiplo de 15 entre 15 y 240 (4 horas): "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.". La duración se valida también en los días cerrados.
- Un día abierto (`openTime` distinto de `closeTime`) tiene una ventana de apertura más corta que su duración de turno, es decir, no admite ni un turno completo: "La ventana de apertura es más corta que la duración del turno.", en el campo `slotDurationMinutes` de ese día. La ventana es el cierre menos la apertura, en minutos; si el día cruza la medianoche, el cierre se cuenta en el día siguiente (por ejemplo, de 23:30 a 00:15 la ventana es de 45 minutos). Una ventana igual a la duración es válida. Un día cerrado no tiene esta restricción.
- Un día cruza la medianoche (`closeTime` menor que `openTime`) y su cierre pasa de la apertura del día siguiente (el día siguiente de 6 es 0): "El cierre no puede pasar de la apertura del día siguiente.". La comparación usa los valores del propio cuerpo; si el día siguiente está cerrado (`openTime` igual a `closeTime`), NO hay restricción. Un día que no cruza la medianoche no tiene esta restricción. Un cierre igual a la apertura del día siguiente es válido.

Un cierre menor que la apertura NO es un error: significa que la cancha cierra el día siguiente (CAN-022). Como las horas están en un único día de reloj, ese cierre siempre queda a menos de 24 horas de la apertura; `closeTime` igual a `openTime` es un día cerrado y no un horario de 24 horas.

La cancha DEBE buscarse por su id y por el negocio del token a la vez (el negocio sale siempre del token, nunca del cliente): si no existe o pertenece a otro negocio DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin modificar nada (NEG-010). Una cancha propia inactiva es válida. El `id` DEBE validarse como UUID (400 con el campo `id`, CAN-015) después de verificar token y rol. DEBE responder 401 sin token válido y 403 a un `JUGADOR` o un `SUPER_ADMIN` (CAN-011). Los horarios guardados DEBEN regir de inmediato para la disponibilidad, la validación de reservas y la capacidad; las reservas existentes NO DEBEN modificarse (CAN-017, CAN-021).

Motivo: el modelo `CourtSchedule` existía, pero solo la semilla lo creaba y el dueño no tenía forma de elegir el horario de sus canchas.

#### Escenario: Reemplazar el horario
- Dado un `DUENO` y una cancha de su negocio sin filas de horario
- Cuando envía `PUT /api/v1/admin/courts/:id/horarios` con los 7 días válidos (de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos, sábado de 10:00 a 22:00 con turnos de 90 minutos, domingo cerrado)
- Entonces responde 200 con los 7 días ordenados por `dayOfWeek`, el domingo con `openTime` igual a `closeTime`, y la disponibilidad de cada día refleja ese horario

#### Escenario: Reemplazo de un horario previo
- Dada una cancha con filas de horario cargadas
- Cuando el dueño envía un horario nuevo
- Entonces la cancha queda con exactamente 7 filas, las nuevas, y ninguna de las anteriores

#### Escenario: Día cerrado como fila
- Dado un cuerpo con el domingo con `openTime` "00:00" y `closeTime` "00:00"
- Cuando el dueño lo envía
- Entonces el domingo queda guardado como una fila cerrada, la disponibilidad del domingo no ofrece turnos y no se aplica el horario por defecto

#### Escenario: Cierre pasada la medianoche
- Dado un cuerpo con el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 200 con el viernes con `openTime` "18:00" y `closeTime` "01:00"

#### Escenario: Cierre "00:00" equivale a las 24:00
- Dado un cuerpo con un día de 08:00 a 00:00 y el día siguiente que abre a las 08:00
- Cuando el dueño lo envía
- Entonces responde 200 y el último turno de ese día termina a las 24:00

#### Escenario: Cierre igual a la apertura del día siguiente
- Dado un cuerpo con el viernes de 18:00 a 03:00 y el sábado de 03:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 200

#### Escenario: Superposición entre la madrugada y la apertura siguiente
- Dado un cuerpo con el viernes de 18:00 a 03:00 y el sábado de 02:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 400 con "El cierre no puede pasar de la apertura del día siguiente." en el campo de cierre del viernes, y el horario anterior no cambia

#### Escenario: Día siguiente cerrado
- Dado un cuerpo con el viernes de 18:00 a 06:00 y el sábado cerrado
- Cuando el dueño lo envía
- Entonces responde 200 (no hay restricción si el día siguiente está cerrado)

#### Escenario: Del sábado al domingo
- Dado un cuerpo con el sábado de 20:00 a 05:00 y el domingo (`dayOfWeek` 0) que abre a las 08:00
- Cuando el dueño lo envía
- Entonces responde 200, y con el domingo abierto desde las 04:00 responde 400 con el mismo mensaje de superposición

#### Escenario: Faltan días
- Dado un cuerpo con solo 5 días, o con el lunes repetido
- Cuando el dueño lo envía
- Entonces responde 400 con "Se debe enviar el horario de los 7 días de la semana, uno por día." y no se modifica el horario

#### Escenario: Hora que no es múltiplo de 15
- Dado un cuerpo con una apertura "08:10"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe ser múltiplo de 15 minutos." y no se modifica el horario

#### Escenario: Hora con formato inválido
- Dado un cuerpo con un cierre "25:00" o "8:00"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe tener el formato HH:MM."

#### Escenario: Duración fuera de rango
- Dado un cuerpo con una duración de 10, de 250 o de 50 minutos
- Cuando el dueño lo envía
- Entonces responde 400 con "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas." y no se modifica el horario

#### Escenario: Duraciones en los límites
- Dado un cuerpo con duraciones de 15 y de 240 minutos, en días cuya ventana alcanza para un turno
- Cuando el dueño lo envía
- Entonces responde 200

#### Escenario: Ventana más corta que el turno
- Dado un cuerpo con un día de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño lo envía
- Entonces responde 400 con "La ventana de apertura es más corta que la duración del turno." en el campo `slotDurationMinutes` de ese día, y el horario anterior no cambia

#### Escenario: Ventana igual a la duración
- Dado un cuerpo con un día de 10:00 a 11:00 con turnos de 60 minutos
- Cuando el dueño lo envía
- Entonces responde 200 y ese día ofrece un único turno, de 10:00 a 11:00

#### Escenario: Ventana corta que cruza la medianoche
- Dado un cuerpo con un día de 23:30 a 00:15 con turnos de 60 minutos (ventana de 45 minutos)
- Cuando el dueño lo envía
- Entonces responde 400 con "La ventana de apertura es más corta que la duración del turno.", y con el mismo día de 23:30 a 00:30 (ventana de 60 minutos) responde 200

#### Escenario: Día cerrado con duración larga
- Dado un cuerpo con el domingo de 00:00 a 00:00 (cerrado) con turnos de 240 minutos
- Cuando el dueño lo envía
- Entonces el domingo no produce el error de ventana corta

#### Escenario: Falla a mitad del reemplazo
- Dada una cancha con horario y una falla de base al guardar el reemplazo
- Cuando el dueño envía un horario nuevo
- Entonces el horario anterior sigue completo (7 filas sin cambios)

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha de B con horario
- Cuando el dueño de A envía el `PUT` con el id de esa cancha
- Entonces responde 404 con "Cancha no encontrada" y el horario de la cancha de B no cambia

#### Escenario: Cancha inexistente
- Dado un `DUENO` autenticado y un UUID que no corresponde a ninguna cancha
- Cuando envía el `PUT`
- Entonces responde 404 con "Cancha no encontrada", la misma respuesta que para una cancha de otro negocio

#### Escenario: Identificador mal formado
- Dado un `DUENO` autenticado
- Cuando envía `PUT /api/v1/admin/courts/abc/horarios`
- Entonces responde 400 con `errors` que incluye el campo `id`

#### Escenario: Cancha inactiva
- Dada una cancha inactiva del negocio
- Cuando el dueño le envía un horario válido
- Entonces responde 200 y el horario queda guardado

#### Escenario: Usuario sin rol de dueño
- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando envía el `PUT`
- Entonces responde 403 y no se modifica nada

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando envía el `PUT`
- Entonces responde 401

### CAN-021: Aviso de reservas futuras fuera del nuevo horario

La respuesta del `PUT` de horarios (CAN-020) DEBE informar `reservasFueraDelHorario`: un entero mayor o igual que 0 con la cantidad de reservas de esa cancha que, con el horario recién guardado, ya no cumplen la regla de horario (CAN-022: no hay turno del horario con exactamente su inicio y su fin). Solo DEBEN contarse las reservas futuras, con la misma definición de CAN-016: turno que todavía no empezó (`startTime` posterior al ahora del negocio, hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC) y estado `CONFIRMED`, o `PENDING` no vencida (`expiresAt` nulo o posterior al instante actual). NO DEBE contar las reservas `COMPLETED`, `CANCELLED` ni `EXPIRED`, ni las que ya empezaron, ni las que siguen dentro del nuevo horario, ni las de otras canchas.

El aviso es informativo: NO DEBE bloquear ni demorar el guardado. Las reservas fuera del horario DEBEN conservarse tal como estaban (estado, `startTime`, `endTime`, `totalPrice`, `depositAmount` y pagos, CAN-017): NO DEBEN cancelarse, moverse ni avisarse a sus titulares, y DEBEN seguir apareciendo en las vistas del dueño (ADM-012, ADM-013).

Motivo: el dueño debe saber que cambiar el horario deja reservas futuras que ya no cumplen el horario, sin perder lo ya reservado ni lo ya cobrado.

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
- Entonces responde 200 con `reservasFueraDelHorario` 0

#### Escenario: Aislamiento por cancha
- Dado un negocio con las canchas 1 y 2 y reservas futuras fuera del nuevo horario en ambas
- Cuando el dueño guarda el horario de la cancha 1
- Entonces `reservasFueraDelHorario` cuenta solo las de la cancha 1 y el horario de la cancha 2 no cambia

### CAN-022: Horario aplicable a un turno

El sistema DEBE resolver el horario de una cancha con una única regla, usada por la disponibilidad (CAN-005), por la validación de reservas (RES-004), por el aviso (CAN-021) y por la capacidad ofrecida (ADM-038):

- **Sin horario cargado.** Si la cancha no tiene fila para un día de la semana, ese día DEBE regirse por 08:00 a 23:00 con turnos de 60 minutos. Una cancha sin ninguna fila ofrece exactamente ese horario todos los días.
- **Día cerrado.** Una fila con `openTime` igual a `closeTime` es un día cerrado: no ofrece turnos propios.
- **Mismo día.** Con `closeTime` mayor que `openTime`, el horario va de la apertura al cierre del mismo día.
- **Cruce de la medianoche.** Con `closeTime` menor que `openTime`, la cancha cierra el día siguiente a esa hora (por ejemplo, el viernes de 18:00 a 01:00 cierra el sábado a la 01:00). Un `closeTime` `00:00` con apertura 08:00 equivale a las 24:00 sin tratamiento especial.
- **Turnos de una fila.** Los turnos de un día DEBEN generarse de forma consecutiva desde la apertura: el turno `k` (con `k` entero mayor o igual que 0) empieza en la apertura más `k` veces la duración, y termina una duración después. Solo DEBE existir el turno cuyo fin no pasa del cierre. La alineación y la duración se miden en minutos corridos desde la apertura, también cuando el horario cruza la medianoche. Si el horario no alcanza para un turno completo, el día no ofrece turnos.
- **Fila que rige un turno.** Un turno que empieza en el día calendario `C` a la hora `t` se rige por la fila del día `C-1` si esa fila cruza la medianoche y `t` es anterior a su cierre (turno de madrugada); si no, por la fila de `C`. Un inicio que no pertenece a ninguna de las dos (por ejemplo, entre el cierre del día anterior y la apertura de `C`, o en un día cerrado) está fuera de horario. La fila de `C` rige desde su propia apertura, y entre el cierre de `C-1` y esa apertura la cancha está cerrada.
- **Día calendario.** Un turno pertenece al día calendario de su `startTime`. Un turno que empieza antes de las 24:00 y termina después (por ejemplo, de 23:30 a 01:00) pertenece al día en que empieza.
- **Día de la semana.** Se obtiene con `getUTCDay()` de la fecha del turno, sin conversión de zona horaria.

Motivo: el horario fijo de 08:00 a 23:00 estaba repetido en la disponibilidad y en la ocupación, con horas enteras, y nada lo hacía cumplir; una única regla evita que las pantallas, la validación y las estadísticas discrepen, y resuelve el cierre pasada la medianoche en un solo lugar.

#### Escenario: Cancha sin ninguna fila
- Dada una cancha sin `CourtSchedule`
- Cuando se resuelve el horario de cualquier día
- Entonces es de 08:00 a 23:00 con turnos de 60 minutos (15 turnos, de 08:00 a 22:00)

#### Escenario: Día sin fila entre días con fila
- Dada una cancha con filas de lunes a sábado y sin fila para el domingo
- Cuando se resuelve el horario del domingo
- Entonces es de 08:00 a 23:00 con turnos de 60 minutos, no un día cerrado

#### Escenario: Apertura con minutos y duración de 90
- Dado un día con horario de 08:30 a 22:30 y turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces son 9: de 08:30 a 10:00 hasta 20:30 a 22:00, y el resto hasta el cierre no alcanza para otro turno

#### Escenario: Duración de 15 minutos
- Dado un día con horario de 10:00 a 11:00 y turnos de 15 minutos
- Cuando se generan sus turnos
- Entonces son 4: 10:00, 10:15, 10:30 y 10:45

#### Escenario: Duración que no divide el horario
- Dado un día con horario de 10:00 a 12:00 y turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces es 1 (de 10:00 a 11:30); el turno de 11:30 a 13:00 no existe porque pasa del cierre

#### Escenario: Horario más corto que un turno
- Dado un día con horario de 10:00 a 10:45 y turnos de 60 minutos, cargado por fuera del `PUT` de horarios (que lo rechaza, CAN-020), por ejemplo en la semilla o por SQL
- Cuando se generan sus turnos
- Entonces el día no ofrece turnos

#### Escenario: Día cerrado
- Dado un día con `openTime` y `closeTime` iguales
- Cuando se generan sus turnos
- Entonces no ofrece turnos propios

#### Escenario: Cierre pasada la medianoche
- Dado el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando se generan los turnos del viernes y del sábado
- Entonces el viernes ofrece 18:00 a 19:00 hasta 23:00 a 24:00 en su día calendario, y el sábado ofrece 00:00 a 01:00 (del horario del viernes) y luego 18:00 a 19:00 hasta 22:00 a 23:00; entre las 01:00 y las 18:00 del sábado no hay turnos

#### Escenario: Turno de madrugada regido por la fila del día anterior
- Dado el viernes de 18:00 a 01:00 y el sábado cerrado
- Cuando se resuelve el horario de un turno del sábado de 00:00 a 01:00
- Entonces se rige por la fila del viernes y es válido; un turno del sábado de 01:00 a 02:00 está fuera de horario

#### Escenario: Cierre "00:00" (24:00)
- Dado un día de 08:00 a 00:00 con turnos de 60 minutos
- Cuando se generan sus turnos
- Entonces el último es de 23:00 a 24:00, y el día siguiente no recibe turnos de madrugada de ese horario

#### Escenario: Alineación en un horario que cruza la medianoche
- Dado el viernes de 18:30 a 02:30 con turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces son 18:30, 20:00, 21:30, 23:00 y 00:30 (este último, del sábado, de 00:30 a 02:00); el turno de 02:00 a 03:30 no existe

#### Escenario: Día de la semana sin conversión
- Dado un turno con `startTime` `2030-01-19T00:30:00.000Z`
- Cuando se resuelve su horario
- Entonces el día calendario es el 19 (sábado) y su fila es la del sábado o, si el viernes cruza la medianoche, la del viernes; no se resta ni se suma ninguna zona horaria

## MODIFICADO

### CAN-005: Generación de turnos de la disponibilidad

El sistema DEBE devolver con `GET /api/v1/negocios/:slug/courts/:id/availability?date=YYYY-MM-DD` (sin autenticación) un objeto con `courtId`, `courtName`, `pricePerSlot`, `date` y `slots`, donde cada slot tiene `startTime` y `endTime` (ISO 8601 en UTC, con los minutos que correspondan) e `isAvailable`. Los slots DEBEN ser los turnos del día calendario de `date` según CAN-022: los de madrugada del horario del día anterior, si ese horario cruza la medianoche, y los turnos del horario del día de `date` que empiezan ese día, con la duración `slotDurationMinutes` de la fila que los rige, en orden ascendente por `startTime`. Un turno cuyo fin cae en el día siguiente (por ejemplo, de 23:00 a 24:00 o de 23:30 a 01:00) DEBE figurar en el día en que empieza, con su `endTime` real. Si la cancha no tiene horario para un día, DEBE usar 08:00 a 23:00 con turnos de 60 minutos. Un día cerrado, sin turnos de madrugada del día anterior, DEBE responder 200 con `slots` vacío. Los turnos del día siguiente que provienen del horario de `date` NO DEBEN figurar en esta respuesta.

Motivo: la disponibilidad ignoraba los minutos del horario, duplicaba el horario por defecto y no podía representar días cerrados ni cierres pasada la medianoche.
(Previously: los slots se generaban de forma consecutiva desde la hora entera de apertura hasta la de cierre del `CourtSchedule` del día de la semana UTC de `date`, y el último podía terminar después del cierre.)

#### Escenario: Cancha con horario para el día
- Dada una cancha con `CourtSchedule` de 08:00 a 23:00 y `slotDurationMinutes` 60 para el día consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve 15 slots consecutivos, de 08:00 a 09:00 hasta 22:00 a 23:00 (UTC)

#### Escenario: Cancha sin horario para el día
- Dada una cancha sin `CourtSchedule` para el día de la semana consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve los slots de 08:00 a 23:00 con turnos de 60 minutos

#### Escenario: Duración de 90 minutos con apertura con minutos
- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos el día consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve 9 slots, de 08:30 a 10:00 hasta 20:30 a 22:00, cada uno con su `endTime` real

#### Escenario: Duración de 15 minutos
- Dada una cancha con horario de 10:00 a 11:00 y turnos de 15 minutos
- Cuando se consulta la disponibilidad
- Entonces devuelve 4 slots, de 10:00 a 10:15 hasta 10:45 a 11:00

#### Escenario: Día cerrado
- Dada una cancha con `openTime` igual a `closeTime` el día consultado y sin horario nocturno del día anterior
- Cuando se consulta la disponibilidad
- Entonces responde 200 con `slots` vacío

#### Escenario: Turno de madrugada en el día siguiente
- Dada una cancha con el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando se consulta la disponibilidad del sábado
- Entonces el primer slot es de 00:00 a 01:00 del sábado, siguen los de 18:00 a 19:00 hasta 22:00 a 23:00, y entre las 01:00 y las 18:00 no hay slots

#### Escenario: Disponibilidad del día del cierre nocturno
- Dada la misma cancha
- Cuando se consulta la disponibilidad del viernes
- Entonces los slots son de 18:00 a 19:00 hasta 23:00 a 24:00 (`endTime` a las 00:00 del sábado) y no incluyen el de 00:00 a 01:00 del sábado

#### Escenario: Cierre "00:00"
- Dada una cancha con horario de 08:00 a 00:00 con turnos de 60 minutos
- Cuando se consulta la disponibilidad
- Entonces el último slot es de 23:00 a 24:00 y no hay slots de madrugada en el día siguiente por ese horario

#### Escenario: Turno que termina después de las 24:00
- Dada una cancha con horario de 20:00 a 01:00 con turnos de 90 minutos (turnos de 20:00 a 21:30, de 21:30 a 23:00 y de 23:00 a 00:30)
- Cuando se consulta la disponibilidad de ese día
- Entonces el último slot es de 23:00 a 00:30 del día siguiente, con su `endTime` real, y no figura en la disponibilidad del día siguiente

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/canchas/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### CAN-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- CAN-005: en la spec vigente se reemplaza completo por su bloque MODIFICADO de esta delta (texto, motivo, "(Previously: ...)" y todos los escenarios, también los dos anteriores).
- CAN-020, CAN-021 y CAN-022: se agregan después de CAN-019, antes de "Fuera de alcance". Los números se confirmaron contra el último ID vigente (CAN-019).
- CAN-006: sin cambios (la ocupación se calcula sobre reservas cuyo `startTime` cae en el día calendario consultado, igual que el turno de madrugada).
- CAN-016: sin cambios de texto; el campo `schedules` de cada cancha del panel lo define ADM-046 (`administracion`).
- CAN-017: sin cambios; CAN-021 la usa (las reservas se conservan).
- Propósito: agregar que el dueño edita el horario por día de la semana y que la disponibilidad genera los turnos de ese horario, incluido el cierre pasada la medianoche.
- Fuera de alcance: reemplazar la viñeta "Alta, edición o baja de `CourtSchedule`: no hay endpoints ni pantallas (solo el seed los crea)" por "Alta o baja individual de filas de `CourtSchedule` y creación de filas al dar de alta una cancha (el horario se reemplaza completo con CAN-020); precios por franja horaria, feriados y excepciones por fecha." Agregar también "Bloqueo de turnos (cambio siguiente)".
- Observación 2: la disponibilidad de `GET /courts/:id/availability` pasa a ser la única que usa el frontend de jugador (`BookingsPage`, RES-020); `GET /bookings/availability` (RES-012) se conserva sin consumidores.
- Observación 3: **Resuelta por `horarios-por-cancha`**, ver RES-004 y CAN-022: la creación de reservas valida el turno contra el horario.
- Observación 4: **Resuelta por `horarios-por-cancha`**, ver CAN-005 y CAN-022: la disponibilidad usa horas y minutos y no genera un turno que pase del cierre.
- Observación 6: **Resuelta por `horarios-por-cancha`**, ver CAN-022: "sin horario cargado" es el horario por defecto (08:00 a 23:00 con turnos de 60 minutos) y un día cerrado se distingue por `openTime` igual a `closeTime`.
- Observación 5: sigue vigente; agregar que el turno de madrugada de un día se marca ocupado solo por reservas cuyo `startTime` cae en ese día calendario.
- Agregar las observaciones 14 a 16 (las últimas vigentes son 1 a 13):
  - 14. El `PUT` de horarios rechaza un día abierto cuya ventana es más corta que la duración del turno (CAN-020, decisión del usuario del 2026-12-15), así que todo día abierto guardado desde el panel ofrece al menos un turno. Una fila así solo puede existir si se carga por fuera del `PUT` (semilla o SQL): el día queda abierto sin turnos y su capacidad ofrecida (ADM-038) cuenta los minutos de la ventana aunque no entre ningún turno. Una ventana cuyo último tramo no alcanza para otro turno (por ejemplo, 10:00 a 12:00 con turnos de 90 minutos) sigue siendo válida.
  - 15. Al editar el horario, las reservas que quedan fuera de él se conservan y solo se informa cuántas son (CAN-021): no se mueven, no se cancelan ni se avisa a sus titulares.
  - 16. El horario no contempla precios por franja, feriados ni excepciones por fecha; el bloqueo de turnos es un cambio posterior.
- Evidencia: agregar las referencias de CAN-020, CAN-021 y CAN-022 al implementar, y actualizar las de CAN-005.
