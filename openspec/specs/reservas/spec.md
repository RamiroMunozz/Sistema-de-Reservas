# Spec: reservas

## Propósito

Describe el comportamiento vigente (multi-tenant) del dominio de reservas: creación por el jugador y por el administrador, consulta, cancelación, cambio de estado, disponibilidad diaria y garantía de no solapamiento de turnos. El dueño también puede bloquear turnos de sus canchas, en lote y con repetición, y liberarlos (RES-041 a RES-045); un bloqueo ocupa el turno pero no es una reserva. Las rutas `/api/v1/bookings/admin/*` se documentan aquí; el dominio `administracion` solo referencia el rol `DUENO`. El jugador filtra "Mis reservas" por estado, por pago en línea y por día (RES-046 a RES-048). "Mis reservas" se muestra en el tema del negocio de la barra (RES-021; ADM-059 y ADM-060 del dominio `administracion`). El personal del negocio (el dueño y los empleados con el permiso que corresponda, AUT-040 y AUT-042) opera la agenda, las reservas y los bloqueos, y el teléfono de una carga del personal no se muestra como contacto (RES-049).

## Requisitos

### RES-001: Creación de reserva por el jugador

El sistema DEBE permitir que un usuario autenticado cree una reserva con `POST /api/v1/bookings`, a su propio nombre (el `userId` sale del token, nunca del cuerpo), en cualquier cancha activa de un negocio activo (la cuenta de jugador es global, D8), y DEBE responder 201 con la reserva creada en la vista del jugador. La reserva queda en el negocio de la cancha (RES-036) y nace según la política de cobro de ese negocio (RES-037).

La vista del jugador es una lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice`, `depositAmount` (monto a pagar en línea, nulo si no lo hay), `expiresAt` (nulo si no hay plazo), `status`, `paymentMethod`, `createdAt`, `updatedAt`, `court` (solo `name` y `sport`) y `negocio` (solo `nombre` y `slug`, los del negocio de la reserva). Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE informarse con `status` `EXPIRED`. La respuesta NO DEBE incluir ningún otro campo de la reserva, de la cancha ni del negocio; en particular, NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`.

Motivo: el jugador necesita saber cuánto pagar, hasta cuándo y si la reserva venció.
(Previously: la vista no incluía `depositAmount` ni `expiresAt` e informaba el estado guardado.)

#### Escenario: Reserva válida

- Dado un usuario autenticado y una cancha activa
- Cuando envía `courtId`, `startTime` y `endTime` válidos en el futuro
- Entonces responde 201 y la reserva queda asociada al `userId` del token

#### Escenario: Respuesta con lista blanca

- Dado un usuario autenticado y una cancha activa
- Cuando crea una reserva válida
- Entonces la respuesta contiene solo los campos de la vista del jugador, con `court.name`, `court.sport`, `negocio.nombre` y `negocio.slug`, y no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Monto y vencimiento

- Dado un negocio con política seña, conexión vigente, `depositPercent` 30 y una cancha de 1000
- Cuando un jugador crea la reserva
- Entonces la respuesta trae `status` `PENDING`, `depositAmount` 300 y `expiresAt`

#### Escenario: Pendiente vencida no barrida

- Dada una reserva del jugador `PENDING` con `expiresAt` en el pasado que sigue `PENDING` en la base
- Cuando consulta sus reservas
- Entonces figura con `status` `EXPIRED`

#### Escenario: Reserva en dos negocios

- Dado un jugador y canchas activas de los negocios A y B
- Cuando reserva una cancha de A y otra de B
- Entonces ambas respuestas son 201, cada reserva queda en el negocio de su cancha y cada respuesta trae el `nombre` y el `slug` de ese negocio

#### Escenario: Sin token

- Dado un pedido sin cabecera `Authorization: Bearer`
- Cuando llama a `POST /api/v1/bookings`
- Entonces responde 401 y no crea la reserva

### RES-002: Validación del formato de entrada

El sistema DEBE rechazar con 400 (y la lista `errors` con `field` y `message`) los cuerpos donde `courtId` no sea UUID, `startTime` o `endTime` no sean fechas ISO 8601 con formato `datetime` de Zod, o falten, y NO DEBE crear la reserva.

#### Escenario: Campo inválido

- Dado un usuario autenticado
- Cuando envía `courtId: "abc"`, `startTime: "mañana"` o sin `endTime`
- Entonces responde 400 con `errors` y no se invoca la creación

#### Escenario: Parámetros de ruta y consulta

- Dado un `:id` que no es UUID o una `date` con formato distinto de `YYYY-MM-DD` o inexistente (por ejemplo `2026-13-99`)
- Cuando se llama a `/:id/cancel`, `/admin/:id/status`, `/availability` o `/admin/daily`
- Entonces responde 400

### RES-003: Medio de pago de la reserva

Ni el jugador ni el dueño eligen un medio de pago al crear una reserva. `POST /bookings` y `POST /bookings/admin/create` NO DEBEN exigir `paymentMethod`; si el pedido lo incluye, DEBE ignorarse, sin rechazarlo, y no cambia el estado, el monto ni el cobro de la reserva, que se persiste con el valor por defecto `CASH`. `paymentMethod` es un dato heredado: NO DEBE usarse para saber si una reserva se cobró ni con qué medio (PAG-032). Las reservas ya creadas conservan el valor que tenían.

Motivo: el cobro lo define la política y el medio real se registra al cobrar.
(Previously: ambas rutas aceptaban `CASH` o `TRANSFER`, obligatorio en la del dueño, y rechazaban otros valores.)

#### Escenario: Pedido sin medio de pago

- Dado un `DUENO` o un jugador que omite `paymentMethod`
- Cuando crea una reserva válida
- Entonces responde 201

#### Escenario: Medio enviado por el cliente

- Dado un pedido con `paymentMethod` `TRANSFER` en un negocio con política pago en el lugar
- Cuando se crea la reserva
- Entonces responde 201, la reserva nace `CONFIRMED` y se persiste con `CASH`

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

### RES-005: Validación compartida entre jugador, dueño e invitado

El sistema DEBE aplicar la misma función `validarTurnoReservable` a `POST /bookings`, a `POST /bookings/admin/create` y a la creación de la reserva de invitado, de modo que las tres rutas rechacen los mismos casos de RES-004. La única diferencia entre las vías es la regla temporal: el jugador y el invitado requieren al menos 60 minutos de anticipación, y el dueño solo que el turno no haya empezado. La regla que se aplica DEPENDE de la vía y no del rol: un usuario `DUENO` que reserva con `POST /bookings` DEBE recibir la regla del jugador. Esa función es el único punto que fija el negocio de la reserva a partir de la cancha (RES-036).

Motivo: el dueño necesita cargar turnos de último momento desde el panel.
(Previously: las tres vías aplicaban exactamente la misma regla temporal.)

#### Escenario: Dueño con turno pasado

- Dado un usuario `DUENO`
- Cuando crea una reserva con `POST /bookings/admin/create` y un inicio ya pasado según el ahora del negocio
- Entonces responde 400 con "No se puede reservar un turno pasado." y no crea la reserva

#### Escenario: Dueño con cancha inactiva

- Dado un usuario `DUENO` y una cancha inactiva de su negocio
- Cuando crea una reserva
- Entonces responde 400 con "La cancha no está disponible."

#### Escenario: Mismas reglas en las tres vías

- Dada una cancha inexistente
- Cuando un jugador, un dueño y un invitado piden una reserva sobre ella
- Entonces las tres respuestas son 400 con "La cancha no existe."

#### Escenario: Mismo turno, distinta regla temporal

- Dado un turno libre que empieza dentro de 30 minutos según el ahora del negocio
- Cuando lo piden un jugador, un invitado y el dueño desde el panel
- Entonces el jugador y el invitado reciben 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio." y el pedido del dueño responde 201

#### Escenario: Dueño que reserva como jugador

- Dado un usuario `DUENO` y un turno libre que empieza dentro de 30 minutos
- Cuando lo pide con `POST /bookings`
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio."

### RES-006: Estado inicial y precio de la reserva

El sistema DEBE crear toda reserva con `totalPrice` igual al `pricePerSlot` de la cancha en ese momento. Las reservas públicas (jugador e invitado) toman el estado inicial de la política del negocio (RES-037). La reserva cargada por el dueño (`POST /bookings/admin/create`) DEBE nacer siempre `CONFIRMED`, sin monto en línea ni vencimiento. Una reserva `PENDING` pasa a `CONFIRMED` solo cuando se aprueba su pago (PAG-012) o cuando lo hace el dueño (RES-015).

Motivo: la reserva con cuenta ya no nace confirmada cuando el negocio cobra en línea.
(Previously: la reserva del jugador nacía siempre `CONFIRMED` y la de invitado siempre `PENDING`.)

#### Escenario: Precio de la reserva
- Dada una cancha con `pricePerSlot` 1000
- Cuando se crea una reserva por cualquier vía
- Entonces `totalPrice` es 1000

#### Escenario: Estado según la política
- Dados un negocio con política seña y otro con pago en el lugar
- Cuando un jugador y un invitado reservan en cada uno
- Entonces en el primero las reservas nacen `PENDING` y en el segundo `CONFIRMED`

#### Escenario: Reserva de administrador
- Dado un `DUENO` de un negocio con cualquier política
- Cuando crea una reserva desde el panel
- Entonces nace `CONFIRMED`, con `depositAmount` y `expiresAt` nulos

### RES-007: No solapamiento de reservas activas

El sistema NO DEBE permitir dos reservas con estado distinto de `CANCELLED` y `EXPIRED` que se solapen en una misma cancha. Un bloqueo (estado `BLOCKED`, RES-041 a RES-045) ocupa el turno igual que una reserva: una reserva de cualquier vía (jugador, invitado o dueño) sobre un turno bloqueado se solapa con él y responde como cualquier solape, y un bloqueo solo se crea sobre turnos libres (RES-043). Una reserva `PENDING` vencida (RES-026) DEJA de bloquear el turno: pasa a `EXPIRED` antes de evaluar el solapamiento. Ante un solapamiento DEBE responder 409 con el mensaje "El turno seleccionado ya fue reservado.". Los turnos contiguos y los de otras canchas DEBEN permitirse.

Motivo: una reserva de invitado `PENDING` sin pagar libera el turno a los 15 minutos y pasa al estado `EXPIRED` (RES-035); y el bloqueo de turnos del dueño ocupa el turno con la misma garantía.
(Previously: el texto no mencionaba los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Mismo turno

- Dada una reserva activa de 10:00 a 11:00
- Cuando otro pedido reserva 10:00 a 11:00 en la misma cancha
- Entonces responde 409 con el mensaje de turno ocupado

#### Escenario: Solapamiento parcial

- Dada una reserva activa de 10:00 a 12:00
- Cuando se solicita 11:00 a 13:00 en la misma cancha
- Entonces responde 409

#### Escenario: Turnos contiguos y otra cancha

- Dada una reserva activa de 10:00 a 11:00
- Cuando se solicita 11:00 a 12:00 en la misma cancha, o 10:00 a 11:00 en otra cancha
- Entonces responde 201 en ambos casos

#### Escenario: Turno liberado por cancelación

- Dada una reserva cancelada de 10:00 a 11:00
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Turno liberado por vencimiento

- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 cuyo `expiresAt` ya pasó
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Turno de una reserva ya vencida

- Dada una reserva `EXPIRED` de 10:00 a 11:00
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Reserva pendiente vigente

- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 que vence dentro de 5 minutos
- Cuando se solicita ese mismo turno
- Entonces responde 409

#### Escenario: Concurrencia

- Dados 20 pedidos simultáneos por el mismo turno (o 5 de jugador y 5 de admin, repetido 30 veces; o una mezcla de pedidos de jugador, de administrador y de invitado)
- Cuando se procesan
- Entonces exactamente uno responde 201 y los demás 409, sin deadlocks

#### Escenario: Turno bloqueado reservado por el jugador

- Dado un turno bloqueado por el dueño en una cancha de su negocio
- Cuando un jugador autenticado solicita ese turno con `POST /bookings`
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no crea la reserva

#### Escenario: Turno bloqueado reservado por un invitado

- Dado un turno bloqueado
- Cuando un invitado solicita ese turno en el negocio del slug
- Entonces responde 409, igual que si estuviera reservado, y no revela que es un bloqueo

#### Escenario: Turno bloqueado cargado por el dueño

- Dado un turno bloqueado
- Cuando el dueño intenta cargar una reserva manual sobre ese turno
- Entonces responde 409 y no se crea la reserva

#### Escenario: Bloqueo sobre una reserva existente

- Dada una reserva `CONFIRMED` sobre un turno
- Cuando el dueño pide bloquear ese turno
- Entonces no se crea el bloqueo y el turno se informa como omitido (RES-043), sin responder 409

#### Escenario: Concurrencia entre bloqueo y reserva

- Dados un pedido de bloqueo y una reserva de jugador simultáneos por el mismo turno libre
- Cuando se procesan
- Entonces exactamente uno ocupa el turno: el otro recibe 409 (reserva) u omite el turno (bloqueo), sin deadlocks

### RES-008: Serialización de escrituras por cancha

El sistema DEBE ejecutar la creación de reservas y el cambio de estado dentro de una transacción que toma un bloqueo asesor por cancha (`pg_advisory_xact_lock(hashtext(courtId))`) con `lock_timeout` de 5 s, espera máxima de transacción de 5 s y duración máxima de 10 s. La restricción de base de datos DEBE seguir siendo la garantía final.

#### Escenario: Operaciones sobre la misma cancha

- Dadas dos escrituras simultáneas sobre la misma cancha
- Cuando se ejecutan
- Entonces se serializan por el bloqueo de esa cancha

#### Escenario: Bloqueo retenido por otra transacción

- Dada otra transacción que retiene el bloqueo de la cancha
- Cuando se intenta reservar
- Entonces la espera se corta antes de 8 s y la respuesta es 500

### RES-009: Restricciones de integridad en la base

La base de datos DEBE rechazar reservas con `end_time` no posterior a `start_time` (`bookings_horario_valido`) y reservas activas solapadas por cancha (`bookings_sin_solapamiento`, `EXCLUDE USING gist` sobre `court_id` y `tstzrange(start_time, end_time)`, excluyendo `CANCELLED` y `EXPIRED`). La migración que incorpora `EXPIRED` DEBE conservar la restricción sin permitir ventanas en las que reservas activas puedan solaparse; el diseño define cómo.

Motivo: una reserva `EXPIRED` libera el turno y no debe bloquearlo en la base (RES-035).
(Previously: la restricción excluía solo `CANCELLED`.)

#### Escenario: Horario invertido
- Dado un alta directa en base con fin anterior al inicio
- Cuando se inserta
- Entonces la base la rechaza

#### Escenario: Solapamiento detectado por la restricción
- Dado que la restricción `bookings_sin_solapamiento` reporta una violación
- Cuando el error llega a `conBloqueoDeCancha`
- Entonces se convierte en 409 "El turno seleccionado ya fue reservado."

#### Escenario: Reserva EXPIRED no participa de la restricción
- Dada una reserva `EXPIRED` de 10:00 a 11:00 y una reserva `CONFIRMED` del mismo turno y cancha
- Cuando se insertan
- Entonces la base acepta ambas

#### Escenario: Dos reservas activas solapadas
- Dadas una reserva `PENDING` y una `CONFIRMED` solapadas en la misma cancha
- Cuando se insertan
- Entonces la base rechaza la segunda

### RES-010: Consulta de las reservas propias

El sistema DEBE devolver con `GET /bookings/my-bookings` (autenticado) solo las reservas del usuario del token, de todos los negocios, cada una en la vista del jugador (RES-001), con su cancha (`name` y `sport`) y el negocio al que pertenece (`nombre` y `slug`), ordenadas por `startTime` descendente, en cualquier estado salvo los bloqueos. NO DEBE incluir reservas de otras cuentas, aunque sean del mismo negocio. NO DEBE incluir los bloqueos (estado `BLOCKED`, RES-045), ni siquiera los que cargó el propio dueño que consulta. Ningún elemento de la lista DEBE incluir campos ajenos a la vista del jugador; en particular, `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`, `nota` ni `serieId`.

Motivo: la lista devolvía la fila completa de cada reserva y de su cancha; y el bloqueo de turnos no es una reserva del dueño.
(Previously: devolvía las reservas del usuario en cualquier estado, sin excluir los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Usuario con reservas

- Dado un usuario con reservas en varios estados
- Cuando consulta `my-bookings`
- Entonces recibe 200 con todas sus reservas, la más reciente primero

#### Escenario: Lista con lista blanca

- Dado un usuario con una reserva que tiene una preferencia de pago guardada
- Cuando consulta `my-bookings`
- Entonces el elemento contiene solo los campos de la vista del jugador y no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reservas en varios negocios

- Dado un jugador con una reserva en el negocio A y otra en el negocio B
- Cuando consulta `my-bookings`
- Entonces recibe ambas, cada una con el `nombre` y el `slug` de su negocio

#### Escenario: Reservas de otro jugador

- Dados dos jugadores con reservas en el mismo negocio
- Cuando el primero consulta `my-bookings`
- Entonces no ve las reservas del segundo

#### Escenario: Usuario sin reservas

- Dado un usuario sin reservas
- Cuando consulta `my-bookings`
- Entonces recibe 200 con una lista vacía

#### Escenario: Bloqueos del dueño

- Dado un `DUENO` con una reserva manual y dos bloqueos que cargó
- Cuando consulta `my-bookings`
- Entonces recibe solo la reserva manual y ningún elemento tiene `BLOCKED`, `nota` ni `serieId`

#### Escenario: Dueño con solo bloqueos

- Dado un `DUENO` cuyas únicas filas con su `userId` son bloqueos
- Cuando consulta `my-bookings`
- Entonces recibe 200 con una lista vacía

### RES-011: Cancelación de la reserva propia

El sistema DEBE permitir a un usuario autenticado cancelar con `PATCH /bookings/:id/cancel` solo sus propias reservas en estado `PENDING` o `CONFIRMED`, pasándolas a `CANCELLED`. La lectura del estado y la actualización DEBEN ejecutarse dentro del bloqueo de la cancha (RES-008). Una reserva cancelada NO DEBE reactivarse nunca, ni por pago (PAG-012). Al cancelar, el sistema DEBE registrar si la seña ya estaba pagada (PAG-023) e invalidar el link de pago vigente en Mercado Pago como mejor esfuerzo, sin impedir la cancelación si falla (PAG-025). Al cancelar con éxito DEBE responder 200 con la reserva limitada a los campos de la vista del jugador (RES-001), donde `court` y `negocio` PUEDEN omitirse; la respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`. DEBE responder 404 si la reserva no existe, si pertenece a otro usuario, si es una reserva de invitado (sin usuario) o si es un bloqueo (estado `BLOCKED`, RES-045), con la misma respuesta en los cuatro casos, cualquiera sea el estado de la reserva, sin modificarla ni llamar a Mercado Pago. Esto aplica también al rol `DUENO`: no hay excepción por rol en esta ruta, ni siquiera para un bloqueo cuyo `userId` es el del dueño. DEBE responder 409 si la reserva es propia y ya está `CANCELLED`, `EXPIRED` o `COMPLETED`.

Motivo: responder 403 revelaba que la reserva existe y contradecía la regla de que un recurso ajeno responde igual que uno inexistente; y el bloqueo no es una reserva del dueño, así que responder 409 o cancelarlo revelaría su existencia o lo borraría de forma incorrecta.
(Previously: una reserva de otro usuario o de invitado respondía 403; un bloqueo no existía.)

#### Escenario: Cancelación propia

- Dada una reserva `CONFIRMED` del usuario
- Cuando la cancela
- Entonces responde 200, el estado pasa a `CANCELLED` y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reserva ajena

- Dada una reserva de otro usuario
- Cuando la intenta cancelar (incluso con rol `DUENO` por esta ruta)
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Reserva ajena en estado terminal

- Dada una reserva `CANCELLED` de otro usuario
- Cuando el usuario la intenta cancelar
- Entonces responde 404, no 409

#### Escenario: Reserva de invitado

- Dada una reserva de invitado (sin `userId`)
- Cuando un usuario autenticado intenta cancelarla por esta ruta
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Estado terminal

- Dada una reserva propia `CANCELLED`, `EXPIRED` o `COMPLETED`
- Cuando se intenta cancelar
- Entonces responde 409

#### Escenario: Inexistente

- Dado un UUID de reserva que no existe
- Cuando se intenta cancelar
- Entonces responde 404

#### Escenario: Bloqueo propio del dueño

- Dado un bloqueo cuyo `userId` es el del dueño
- Cuando el dueño llama a `PATCH /bookings/:id/cancel` con el id del bloqueo
- Entonces responde 404 con "Reserva no encontrada." (no 409), el bloqueo sigue `BLOCKED` y el turno sigue ocupado

#### Escenario: Bloqueo visto por un jugador

- Dado un bloqueo de otro negocio o del negocio donde reserva el jugador
- Cuando un jugador llama a la ruta con su id
- Entonces responde 404, con la misma respuesta que para un id inexistente

### RES-012: Consulta pública de horarios ocupados

El sistema DEBE devolver con la consulta pública de disponibilidad por cancha y fecha (sin autenticación), resuelta por el slug del negocio, la lista de horas de inicio ocupadas del día UTC indicado, con formato `HH:MM` en UTC, considerando las reservas de esa cancha con estado distinto de `CANCELLED` y `EXPIRED` (incluye `PENDING`, `CONFIRMED` y `COMPLETED`) cuyo `startTime` cae en ese día. NO DEBE considerar las reservas `PENDING` vencidas (`expiresAt` menor o igual al instante actual), aunque el barrido aún no las haya pasado a `EXPIRED`. DEBE responder 404 con "Cancha no encontrada" si la cancha no existe o no pertenece al negocio del slug (misma respuesta en ambos casos, NEG-010), y 404 "Negocio no encontrado" si el slug es inexistente o el negocio está inactivo (NEG-005).

Motivo: la consulta pública se resuelve dentro del negocio del slug.
(Previously: `GET /bookings/availability?courtId&date` sin negocio; no consideraba que la cancha pudiera ser de otro negocio.)

#### Escenario: Día con reservas
- Dada una reserva 10:00 a 11:00 UTC no cancelada en la fecha
- Cuando se consulta la disponibilidad
- Entonces la respuesta incluye `"10:00"`

#### Escenario: Reserva completada
- Dada una reserva `COMPLETED` a las 10:00
- Cuando se consulta la disponibilidad
- Entonces `"10:00"` sigue figurando ocupado

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` a las 10:00 con `expiresAt` en el futuro
- Cuando se consulta la disponibilidad
- Entonces `"10:00"` figura ocupado

#### Escenario: Reserva pendiente vencida
- Dada una reserva de invitado `PENDING` a las 10:00 con `expiresAt` en el pasado
- Cuando se consulta la disponibilidad
- Entonces `"10:00"` no figura ocupado

#### Escenario: Reserva vencida ya pasada a EXPIRED
- Dada una reserva `EXPIRED` a las 10:00
- Cuando se consulta la disponibilidad
- Entonces `"10:00"` no figura ocupado

#### Escenario: Parámetros inválidos
- Dado un `courtId` que no es UUID o una fecha inexistente
- Cuando se consulta
- Entonces responde 400

#### Escenario: Cancha de otro negocio
- Dada una cancha del negocio B
- Cuando se consulta su disponibilidad con el slug del negocio A
- Entonces responde 404 con "Cancha no encontrada" y no revela las horas ocupadas de B

#### Escenario: Negocio inactivo
- Dado un negocio con `activo` en falso
- Cuando se consulta la disponibilidad con su slug
- Entonces responde 404 con "Negocio no encontrado"

### RES-013: Agenda diaria del dueño

El sistema DEBE devolver con `GET /bookings/admin/daily?date` (personal del negocio: `DUENO` o `EMPLEADO`, AUT-039) las reservas del negocio de quien consulta no canceladas y no vencidas (estado distinto de `CANCELLED` y `EXPIRED`) cuyo `startTime` cae en el día UTC indicado, ordenadas por `startTime` ascendente, con la cancha incluida y, según el titular, el usuario (`id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono o si la reserva la cargó el personal, y `email` `null` si la cuenta fue eliminada, RES-049) o `null` si es una reserva de invitado. Cada reserva DEBE incluir `depositAmount`, `depositStatus` y `refundDue` (PAG-023), sus pagos registrados con motivo y reembolso (PAG-026), los datos del invitado (`guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`) y los campos `nota` y `serieId`, que son nulos salvo en un bloqueo. La agenda INCLUYE los bloqueos del día (estado `BLOCKED`), porque la grilla del día los muestra (ADM-012): cada uno con `status` `BLOCKED`, `totalPrice` 0, `depositAmount` nulo, sin pagos, su `userId` y su `user` los de la cuenta del personal que lo cargó, y su `nota` y `serieId` (RES-041 a RES-045). Los bloqueos de otros negocios NO DEBEN figurar. NO DEBE incluir las reservas `PENDING` vencidas, las `EXPIRED` ni las de otros negocios.

Motivo: el empleado opera la grilla del día; y el teléfono del personal no es un contacto del cliente.
(Previously: solo la consultaba el `DUENO` y `user.phone` era siempre el de la cuenta.)

#### Escenario: Día con reservas
- Dado un `DUENO` o un empleado y reservas no canceladas de su negocio en la fecha
- Cuando consulta la agenda
- Entonces recibe 200 con las reservas ordenadas por hora y sin las canceladas

#### Escenario: Día sin reservas
- Dado un `DUENO` o un empleado y una fecha sin reservas
- Cuando consulta la agenda
- Entonces recibe 200 con lista vacía

#### Escenario: Reserva con cuenta
- Dado un `DUENO` o un empleado y una reserva de su negocio en la fecha, de un jugador con teléfono "5491155551234"
- Cuando consulta la agenda
- Entonces la reserva figura con `user.phone` "5491155551234"

#### Escenario: Reserva de invitado
- Dado un `DUENO` o un empleado y una reserva de invitado `PENDING` vigente de su negocio en la fecha
- Cuando consulta la agenda
- Entonces la reserva figura con `user` nulo, `guestFirstName`, `guestLastName`, `guestPhone` y `depositStatus`

#### Escenario: Reserva pendiente vencida
- Dado un `DUENO` y una reserva de invitado `PENDING` con `expiresAt` en el pasado
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reserva EXPIRED
- Dado un `DUENO` y una reserva `EXPIRED` en la fecha
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reservas de otro negocio
- Dados los negocios A y B con reservas en la misma fecha
- Cuando el dueño o un empleado de A consulta la agenda de esa fecha
- Entonces solo figuran reservas de A

#### Escenario: Bloqueo en la agenda
- Dado un `DUENO` y un bloqueo de su negocio a las 20:00 del día con la nota "Torneo" y de una serie
- Cuando consulta la agenda de ese día
- Entonces el bloqueo figura con `status` `BLOCKED`, `totalPrice` 0, `nota` "Torneo", `serieId` con valor, `depositAmount` nulo y sin pagos

#### Escenario: Campos nulos en una reserva
- Dada una reserva `CONFIRMED` y un bloqueo sin nota ni serie
- Cuando el dueño consulta la agenda
- Entonces la reserva tiene `nota` y `serieId` nulos, y el bloqueo tiene `nota` y `serieId` nulos

#### Escenario: Bloqueo de otro negocio
- Dados los negocios A y B con bloqueos el mismo día
- Cuando el dueño o un empleado de A consulta la agenda
- Entonces no figura ningún bloqueo de B

#### Escenario: Bloqueo liberado
- Dado un bloqueo que el personal liberó
- Cuando se consulta la agenda
- Entonces no figura

### RES-014: Transiciones de estado permitidas

El sistema DEBE permitir únicamente las transiciones `PENDING` a `CONFIRMED` o `CANCELLED`, `CONFIRMED` a `COMPLETED` o `CANCELLED`, y `COMPLETED` a `CONFIRMED` (desmarcar "jugado"), por las rutas de cambio de estado y de cancelación. La vuelta de `COMPLETED` a `CONFIRMED` solo puede pedirla el personal del negocio de la reserva (AUT-039, RES-015) y NO DEBE modificar el cobro registrado, los pagos, el monto ni el horario. `CANCELLED` y `EXPIRED` son estados terminales. `BLOCKED` no tiene transiciones: no se entra ni se sale de ese estado por las rutas de cambio de estado ni de cancelación (el bloqueo se crea y se libera solo con RES-043 y RES-044). La transición `PENDING` a `EXPIRED` la produce solo el vencimiento (RES-026), nunca un pedido de usuario o de administrador. La única transición que sale de `EXPIRED` es la reactivación a `CONFIRMED` por un pago aprobado con el turno libre (PAG-012). Cualquier otra transición (incluida la de un estado a sí mismo) NO DEBE aplicarse y DEBE responder 409 con "No se puede cambiar una reserva de <actual> a <nuevo>.".

Motivo: el empleado también corrige un turno marcado como jugado por error.
(Previously: la vuelta de `COMPLETED` a `CONFIRMED` solo podía pedirla el dueño del negocio.)

#### Escenario: Transición permitida
- Dada una reserva `CONFIRMED`
- Cuando el administrador pide `COMPLETED`
- Entonces responde 200 y el estado cambia

#### Escenario: Desmarcar jugado
- Dada una reserva `COMPLETED` del negocio del dueño o del empleado, con un cobro registrado en `EFECTIVO`
- Cuando pide `CONFIRMED`
- Entonces responde 200, la reserva queda `CONFIRMED`, conserva el cobro registrado y el turno sigue ocupado

#### Escenario: Desmarcar una reserva de otro negocio
- Dada una reserva `COMPLETED` del negocio B
- Cuando el dueño o un empleado de A pide `CONFIRMED`
- Entonces responde 404 y la reserva no cambia

#### Escenario: El jugador no sale de COMPLETED
- Dada una reserva propia `COMPLETED`
- Cuando el jugador intenta cancelarla
- Entonces responde 409 y la reserva sigue `COMPLETED`

#### Escenario: Reconfirmar una cancelada
- Dada una reserva `CANCELLED` cuyo turno ya fue tomado por otra
- Cuando el administrador pide `CONFIRMED`
- Entonces responde 409 y la reserva sigue `CANCELLED`

#### Escenario: Transiciones rechazadas
- Dadas las combinaciones CANCELLED a COMPLETED, COMPLETED a CANCELLED, COMPLETED a PENDING, COMPLETED a COMPLETED, CONFIRMED a PENDING, CONFIRMED a CONFIRMED, PENDING a COMPLETED, EXPIRED a CONFIRMED y EXPIRED a CANCELLED
- Cuando el administrador las solicita
- Entonces cada una responde 409 y no actualiza

#### Escenario: Vencimiento por el sistema
- Dada una reserva `PENDING` vencida
- Cuando corre el vencimiento (RES-026 o RES-027)
- Entonces pasa a `EXPIRED` sin que intervenga ningún pedido de usuario

#### Escenario: Un bloqueo no cambia de estado
- Dado un bloqueo del negocio
- Cuando el administrador pide `CANCELLED`, `COMPLETED`, `CONFIRMED` o `PENDING`
- Entonces cada una responde 409 con "No se puede cambiar una reserva de BLOCKED a <nuevo>." y el bloqueo sigue `BLOCKED`

#### Escenario: Nadie entra a BLOCKED
- Dada una reserva `CONFIRMED`
- Cuando el administrador pide `BLOCKED`
- Entonces responde 400 (el valor no es aceptado, RES-015) y la reserva no cambia

### RES-015: Cambio de estado por el dueño

El sistema DEBE permitir a un `DUENO` cambiar el estado de cualquier reserva de su negocio con `PATCH /bookings/admin/:id/status` y cuerpo `{ status }` (`PENDING`, `CONFIRMED`, `CANCELLED` o `COMPLETED`; `EXPIRED` NO es un valor aceptado, RES-035), aplicando RES-014 y ejecutando la actualización bajo el bloqueo de la cancha. DEBE responder 200 con la reserva, su cancha y su usuario (`null` si es una reserva de invitado); 404 si no existe o si pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin modificarla ni llamar a Mercado Pago; 400 si el `status` o el `id` son inválidos. Cuando el nuevo estado es `CANCELLED`, DEBE registrar si la seña ya estaba pagada (PAG-023) e invalidar el link de pago vigente en Mercado Pago como mejor esfuerzo: si Mercado Pago falla, la cancelación se confirma igual (200) y el error se registra (PAG-025). Una reserva cancelada NO DEBE reactivarse nunca.

Motivo: el cambio de estado por id debe verificar la pertenencia al negocio (S5).
(Previously: cambiaba el estado de cualquier reserva por id y exigía `ADMIN`.)

#### Escenario: Cancelación por el dueño
- Dada una reserva `CONFIRMED` de cualquier usuario del negocio del dueño
- Cuando el `DUENO` pide `CANCELLED`
- Entonces responde 200 y el turno queda libre

#### Escenario: Cancelación con preferencia guardada
- Dada una reserva `PENDING` o `CONFIRMED` del negocio con una preferencia de pago guardada
- Cuando el `DUENO` pide `CANCELLED`
- Entonces responde 200 y se pide a Mercado Pago que la preferencia expire en ese momento

#### Escenario: Falla de Mercado Pago al invalidar el link
- Dada una reserva con preferencia guardada y Mercado Pago que falla
- Cuando el `DUENO` pide `CANCELLED`
- Entonces responde 200, la reserva queda `CANCELLED` y el error se registra

#### Escenario: Cancelación sin preferencia
- Dada una reserva sin preferencia guardada
- Cuando el `DUENO` pide `CANCELLED`
- Entonces responde 200 y no se llama a Mercado Pago

#### Escenario: Reserva de invitado
- Dada una reserva de invitado del negocio
- Cuando el `DUENO` cambia su estado
- Entonces responde 200 con `user` nulo

#### Escenario: Estado desconocido
- Dado `status: "BORRADA"` o `status: "EXPIRED"`
- Cuando se envía el pedido
- Entonces responde 400 y no se actualiza

#### Escenario: Reserva inexistente
- Dado un UUID sin reserva
- Cuando el `DUENO` cambia su estado
- Entonces responde 404

#### Escenario: Reserva de otro negocio
- Dados los negocios A y B y una reserva `CONFIRMED` de B
- Cuando el dueño de A le pide `CANCELLED` o `COMPLETED`
- Entonces responde 404, igual que para una reserva inexistente, la reserva de B no cambia y no se llama a Mercado Pago

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir al personal del negocio (`DUENO` o `EMPLEADO`, AUT-039) crear una reserva con `POST /bookings/admin/create` (`courtId`, `startTime` y `endTime`, sin elección de medio de pago, RES-003) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre de la propia cuenta autenticada que la carga, `CONFIRMED` y con el negocio de la cancha (RES-036). La política de cobro del negocio NO se aplica: no exige conexión de Mercado Pago, no fija monto en línea ni vencimiento y no está sujeta a topes. El cobro se registra después (PAG-030). Una cancha de otro negocio DEBE rechazarse según RES-004. Esta es la vía de la reserva con cliente y cobro; el bloqueo de turnos (RES-041 a RES-045) es otra vía, distinta: no tiene cliente ni precio ni cobro, y un turno bloqueado rechaza la carga manual con 409 como cualquier solape (RES-007).

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono o si la reserva la cargó el personal, y `email` `null` si la cuenta fue eliminada, RES-049), `depositStatus`, `refundDue` (PAG-023), `payments` (PAG-026), los datos de cobro de PAG-032 (lo cobrado en línea, saldo pendiente, cobro en el lugar y medio de cobro final) y `nota` y `serieId` (nulos salvo en un bloqueo, RES-013). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: el empleado carga turnos; la reserva queda a nombre de quien la carga y su teléfono no viaja.
(Previously: solo el `DUENO` cargaba reservas, a su nombre, y `user.phone` era el de su cuenta.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva sin `paymentMethod`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Alta por un empleado

- Dado un empleado activo y un turno libre en una cancha de su negocio
- Cuando crea la reserva
- Entonces responde 201, `userId` es el del empleado, `user.phone` es `null` y la reserva queda `CONFIRMED` con el negocio de la cancha

#### Escenario: Respuesta en la vista del dueño

- Dado un `DUENO` y una cancha de su negocio con `pricePerSlot` 25000 y un turno libre
- Cuando crea la reserva
- Entonces `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` son nulos, `payments` es una lista vacía, `nota` y `serieId` son nulos, lo cobrado en línea es 0, el saldo pendiente es 25000, no hay cobro en el lugar ni medio final, `user` tiene solo `id`, `firstName`, `lastName`, `email` y `phone` (este último `null`), y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Política online sin Mercado Pago

- Dado un negocio con política total online sin conexión de Mercado Pago
- Cuando el dueño o un empleado carga un turno libre
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Dueño sin teléfono

- Dado un `DUENO` cuya cuenta no tiene teléfono
- Cuando crea la reserva
- Entonces responde 201 y `user.phone` es `null`

#### Escenario: Turno ocupado

- Dado un turno ya reservado
- Cuando el personal intenta crearlo
- Entonces responde 409

#### Escenario: Cancha de otro negocio

- Dados los negocios A y B y una cancha activa de B con el turno libre
- Cuando el dueño o un empleado de A intenta crear una reserva sobre esa cancha
- Entonces responde 400 con "La cancha no existe." (RES-004), igual que para una cancha inexistente, y no se crea ninguna reserva

#### Escenario: Turno que empieza en 10 minutos

- Dado un `DUENO` o un empleado y un turno libre de su negocio que empieza dentro de 10 minutos según el ahora del negocio
- Cuando crea la reserva
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Turno ya iniciado

- Dado un turno que empezó hace 1 minuto según el ahora del negocio
- Cuando el personal intenta crearlo
- Entonces responde 400 con "No se puede reservar un turno pasado." y no se crea la reserva

#### Escenario: Turno bloqueado

- Dado un turno bloqueado en una cancha del negocio
- Cuando el personal intenta cargar una reserva manual sobre ese turno
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no se crea la reserva; para reservarlo, primero se libera el bloqueo (RES-044)

### RES-017: Control de acceso

El sistema DEBE exigir token válido para `POST /`, `GET /my-bookings`, `PATCH /:id/cancel` y todas las rutas `/admin/*` (401 sin token o con token inválido o vencido, o de un empleado desactivado, AUT-039), y DEBE exigir en `/admin/*` rol `DUENO` o `EMPLEADO` (403 para `JUGADOR` y para `SUPER_ADMIN`) y, al empleado, el permiso que AUT-040 indique para la ruta (403 sin él): `VER_RESERVAS` para `GET /admin/all`, `COBRAR` para el cobro y `BLOQUEAR_TURNOS` para los bloqueos; la agenda, el alta manual y el cambio de estado no exigen ninguno. La disponibilidad pública NO DEBE exigir autenticación.

Motivo: el empleado opera las rutas de reservas del panel según sus accesos (AUT-040, AUT-042).
(Previously: `/admin/*` exigía el rol `DUENO`.)

#### Escenario: Usuario sin rol del personal

- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a `GET /admin/daily`, `PATCH /admin/:id/status` o `POST /admin/create`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: Empleado

- Dado un token de un empleado activo sin permisos
- Cuando llama a `GET /admin/daily`, `PATCH /admin/:id/status` o `POST /admin/create` sobre su negocio
- Entonces la operación se procesa

#### Escenario: Empleado sin el permiso de la ruta

- Dado un token de un empleado activo sin permisos
- Cuando llama a `GET /admin/all`, `PUT` o `DELETE /admin/:id/cobro` o a una ruta de bloqueos
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción" y nada cambia

#### Escenario: Sin token en rutas admin

- Dado un pedido sin token
- Cuando llama a cualquier ruta `/admin/*`
- Entonces responde 401

### RES-018: Manejo de errores

El sistema DEBE responder los errores de negocio (`AppError`) con el formato `type/title/status/detail/instance`, y los errores no controlados con 500 genérico, sin exponer mensajes internos de Prisma ni rutas de archivos.

#### Escenario: Error interno

- Dado que la persistencia lanza un error inesperado
- Cuando se crea una reserva
- Entonces responde 500 y el cuerpo no contiene "prisma" ni rutas internas

#### Escenario: Error de validación

- Dado un cuerpo que no cumple el esquema
- Cuando se envía
- Entonces responde 400 con `detail` "Los datos enviados no cumplen con el formato requerido."

### RES-019: Fechas en UTC

El sistema DEBE recibir y persistir `startTime` y `endTime` en formato UTC (`toISOString()`), y su valor DEBE representar la hora de reloj del negocio (`America/Argentina/Buenos_Aires`) con rótulo UTC: el turno de las 18:00 del negocio es `18:00:00.000Z`. El sistema NO DEBE convertir esos valores al recibirlos, persistirlos ni mostrarlos. Toda comparación de `startTime` o `endTime` con el momento actual para decidir si un turno se puede reservar o ya empezó DEBE usar el ahora del negocio (RES-004). Los días de disponibilidad y agenda DEBEN calcularse con límites `00:00:00.000Z` a `23:59:59.999Z` sobre esos valores, y las horas ocupadas con `getUTCHours()` y `getUTCMinutes()`. La zona horaria del negocio es única para todos los negocios.

Motivo: la spec decía que eran instantes UTC, pero el sistema guarda la hora de reloj del negocio; sin declarar la convención, las comparaciones con el instante real quedan corridas.
(Previously: `startTime` y `endTime` se describían como instantes UTC.)

#### Escenario: Día UTC

- Dada una reserva a las `2030-01-15T23:30:00.000Z`
- Cuando se consulta el día `2030-01-15`
- Entonces la reserva pertenece a ese día, sin conversión a hora local

#### Escenario: Formato de hora

- Dada una reserva a las 09:00 UTC
- Cuando se consulta la disponibilidad
- Entonces la hora se informa como `"09:00"`

#### Escenario: Hora guardada sin conversión

- Dado un jugador que reserva el turno de las 18:00 del negocio enviando `startTime` `2030-01-15T18:00:00.000Z`
- Cuando se persiste y se consulta
- Entonces `startTime` sigue siendo `2030-01-15T18:00:00.000Z` y se muestra como las 18:00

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

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago. La página DEBE ofrecer además los filtros de estado, de pago en línea y de día de RES-046 a RES-048, calculados en el navegador sobre la misma lista; cancelar una reserva con un filtro activo DEBE actualizar su estado en pantalla y reaplicar los filtros sobre el estado nuevo (la reserva cancelada sale de "Pendientes" y de "Confirmadas" y entra en "Canceladas"). La página DEBE mostrarse en el tema de las pantallas sin negocio propio (ADM-059), que sigue al negocio de la barra y no a los negocios de las reservas, y presentar el estado de cada reserva según ADM-060, con el color de estado que corresponde a cada estado (ADM-013). Cada tarjeta DEBE tener además el fondo y el borde del estado de su reserva (ADM-013), con los colores del tema vigente, sin cambiar su disposición, sus textos ni sus acciones. Todos sus textos DEBEN contrastar al menos 4,5:1 contra ese fondo en reposo (el texto de un botón con fondo propio, contra ese fondo).

Motivo: "Mis reservas" cambiaba a "Oscuro" aunque la barra siguiera mostrando un negocio con otro tema (decisión del 2026-12-23).
(Previously: la página se mostraba siempre en "Oscuro".)

#### Escenario: Pendiente de pago

- Dada una reserva `PENDING` vigente con `depositAmount` 300
- Cuando se muestra la página
- Entonces la reserva muestra 300, la hora límite y el botón de pago

#### Escenario: Reserva vencida

- Dada una reserva informada como `EXPIRED`
- Cuando se muestra la página
- Entonces figura como "Vencida", sin botón de pago ni "Cancelar"

#### Escenario: Pago en el lugar

- Dada una reserva `CONFIRMED` sin `depositAmount`
- Cuando se muestra la página
- Entonces no ofrece pago en línea

#### Escenario: Cancelación

- Dada una reserva `PENDING` o `CONFIRMED` no iniciada y confirmación del usuario
- Cuando pulsa "Cancelar"
- Entonces se llama al endpoint y la reserva se muestra "Cancelada"

#### Escenario: Error al cancelar

- Dado que el servidor responde un error
- Cuando se intenta cancelar
- Entonces se muestra el `message` o `detail` recibido

#### Escenario: Negocio visible

- Dado un jugador con reservas en los negocios A y B
- Cuando abre `/mis-reservas`
- Entonces cada reserva muestra el nombre de su negocio

#### Escenario: Turno próximo todavía cancelable

- Dada una reserva `CONFIRMED` con `startTime` `2030-01-15T18:00:00.000Z` y el ahora del negocio a las 17:59 del 15
- Cuando se muestra la página
- Entonces la reserva ofrece el botón "Cancelar"

#### Escenario: Turno ya iniciado

- Dada la misma reserva y el ahora del negocio a las 18:00 del 15
- Cuando se muestra la página
- Entonces la reserva no ofrece el botón "Cancelar"

#### Escenario: Cancelar con un filtro activo

- Dada una reserva `PENDING` vigente y el filtro "Pendientes" elegido
- Cuando el jugador la cancela
- Entonces la reserva se muestra "Cancelada" y deja de verse en "Pendientes" (con el mensaje de RES-048 si era la única), y aparece al elegir "Canceladas"

#### Escenario: Estado en el tema vigente

- Dadas reservas `PENDING`, `CONFIRMED` y `CANCELLED` y un tema vigente
- Cuando el jugador abre `/mis-reservas`
- Entonces cada estado es su palabra con una línea fina del color de aviso, éxito y error de ese tema, sin fondo lleno propio, y cada tarjeta tiene el fondo y el borde de pendiente, confirmada y cancelada de ese tema

#### Escenario: Tema del último negocio visitado

- Dado un jugador con reservas en un negocio con el tema "Lino" y en otro con "Cacao", que visitó por última vez el de "Lino"
- Cuando abre `/mis-reservas`
- Entonces toda la página se muestra en "Lino", también las tarjetas del negocio en "Cacao", y no ofrece ningún selector de tema

#### Escenario: Jugador sin negocio visitado

- Dado un jugador en un navegador sin negocio recordado
- Cuando abre `/mis-reservas`
- Entonces la página se muestra en "Oscuro"

#### Escenario: Color de cada tarjeta

- Dadas reservas `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` y `EXPIRED`
- Cuando se muestra la página
- Entonces sus tarjetas tienen fondo y borde naranja, verde, azul, rojo y gris respectivamente, y cada una conserva la palabra de su estado

#### Escenario: Textos legibles sobre la tarjeta

- Dada una reserva `PENDING` con monto en línea
- Cuando se miden los textos de su tarjeta en reposo
- Entonces el nombre del negocio, la fecha, la hora, el deporte, los montos, los avisos de pago y los botones dan al menos 4,5:1

### RES-022: Operación de reservas en el panel de administración (frontend)

El panel `AdminDashboard` DEBE mostrar la grilla diaria desde `GET /bookings/admin/daily`, permitir marcar una reserva como `COMPLETED` o `CANCELLED` mediante `PATCH /bookings/admin/:id/status` y registrar un turno manual de una hora con `POST /bookings/admin/create`, sin ofrecer elegir un medio de pago. En la grilla DEBE ofrecer "Marcar como jugado" solo en las reservas `CONFIRMED`, "Cancelar turno" solo en las reservas `PENDING` o `CONFIRMED` y "Desmarcar jugado" solo en las reservas `COMPLETED`, que envía `{ status: "CONFIRMED" }` (RES-014). El registro del cobro es una acción independiente de estas (ADM-025). DEBE funcionar con reservas sin usuario (de invitado), mostrándolas según ADM-016 y sin fallar por la ausencia de `user`. Un bloqueo (`BLOCKED`) NO es una reserva: la grilla NO DEBE ofrecer sobre él "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", ni acciones de contacto o de cobro; solo se libera (ADM-051).

Motivo: el dueño necesita desmarcar un turno jugado y ya no declara el medio al cargarlo; y el bloqueo de turnos aparece en la grilla pero no admite acciones de reserva.
(Previously: una reserva `COMPLETED` no ofrecía acciones y la carga manual pedía el medio de pago; la grilla no mostraba bloqueos.)

#### Escenario: Marcar como jugado

- Dada una reserva `CONFIRMED` en la grilla
- Cuando el administrador pulsa "Marcar como jugado"
- Entonces se envía `status: "COMPLETED"` y se recarga la grilla

#### Escenario: Reserva completada en la grilla

- Dada una reserva `COMPLETED` en la grilla
- Cuando se muestra la grilla
- Entonces la celda ofrece "Desmarcar jugado", sin "Cancelar turno" ni "Marcar como jugado"

#### Escenario: Desmarcar jugado

- Dada una reserva `COMPLETED` en la grilla
- Cuando el administrador pulsa "Desmarcar jugado"
- Entonces se envía `status: "CONFIRMED"` y se recarga la grilla

#### Escenario: Reserva pendiente en la grilla

- Dada una reserva `PENDING` vigente en la grilla
- Cuando se muestra la grilla
- Entonces la celda ofrece "Cancelar turno" y no "Marcar como jugado"

#### Escenario: Turno manual sin medio de pago

- Dado el formulario de turno manual
- Cuando el administrador lo envía
- Entonces no hay selector de medio de pago y el pedido no incluye `paymentMethod`

#### Escenario: Turno manual rechazado

- Dado un turno manual que el backend rechaza
- Cuando se envía el formulario
- Entonces se muestra el `detail` del error

#### Escenario: Reserva de invitado en la grilla

- Dada una reserva de invitado `CONFIRMED` en la grilla del día
- Cuando se muestra la grilla
- Entonces la celda se renderiza con los datos del invitado y sin errores

#### Escenario: Bloqueo en la grilla sin acciones de reserva

- Dado un bloqueo en la grilla del día
- Cuando se muestra la grilla
- Entonces su celda no ofrece "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", botón de contacto ni datos de cobro, y no se envía ningún `PATCH /bookings/admin/:id/status` por ella

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/reservas/spec.md`, además de la fusión de los requisitos:

- "Fuera de alcance": reemplazar el punto "Reserva de invitado, seña, política de cobro y aislamiento por negocio (objetivo, no implementado)." por uno que deje fuera solo la política de cobro por negocio; la reserva de invitado y el aislamiento ya están implementados.
- Observación 2: marcar como resuelta (la cancelación se ejecuta bajo el bloqueo de cancha, RES-011).
- Observación 3: marcar como resuelta (la transición se valida dentro del bloqueo de cancha).
- Observación 4: marcar como resuelta u obsoleta, verificando contra `pagos` (los cambios de estado por pago se rigen por PAG-012 a PAG-016).
- Observación 11: marcar como resuelta (la pestaña "Todas las Reservas" usa `GET /bookings/admin/all`, ADM-013).
- Observación 13: quitar lo relativo a "Marcar como jugado" en reservas `PENDING` y al rótulo "MP" (ya no ocurre; RES-022); conservar que `BookingsPage` usa `TRANSFER` para pagar con Mercado Pago y que este módulo no acepta `MERCADOPAGO`.

### RES-023: Creación de reserva de invitado

El sistema DEBE permitir, sin autenticación y dentro del negocio indicado por su slug (NEG-005), crear una reserva de invitado con cuerpo `courtId`, `startTime`, `endTime`, `guestFirstName`, `guestLastName`, `guestPhone` y `guestEmail` (opcional). La cancha DEBE pertenecer al negocio del slug (RES-004). DEBE aplicar `validarTurnoReservable` (RES-004 y RES-005), con la anticipación mínima de 60 minutos, y el no solapamiento (RES-007), y crear la reserva sin usuario (`userId` nulo), con el negocio de la cancha (RES-036), `totalPrice` igual al `pricePerSlot` de la cancha y el estado, el monto en línea y el vencimiento que fija la política del negocio (RES-037). El `courtId` y las fechas siguen las reglas de RES-002 y RES-019 (UTC).

Con política online DEBE responder 201 con `{ token, initPoint }`, donde `initPoint` es el de la preferencia (PAG-020), y aplica el tope de RES-031. Con pago en el lugar DEBE responder 201 con `{ token, initPoint: null }`, NO DEBE crear ninguna preferencia ni llamar a Mercado Pago, y aplica el tope de RES-039.

Con política online, si el negocio no tiene una conexión de Mercado Pago vigente (desconectado, revocado, nunca conectado, o inactivo con el token por renovar; NEG-013, NEG-022 y NEG-023), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007 ("Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.") antes de escribir la reserva: NO DEBE crear la reserva, ni ocupar el turno, ni contar para los topes, ni llamar a Mercado Pago. Si falta una variable de la aplicación (PAG-007), responde igualmente 503, también antes de escribir la reserva. Estas verificaciones ocurren después de resolver el negocio por el slug (un slug inexistente o de un negocio inactivo sigue respondiendo 404, NEG-005), de validar el cuerpo y de validar el turno, y antes del chequeo de solapamiento (RES-007): un turno ya ocupado en un negocio sin conexión responde 503, no 409.

Motivo: el invitado queda sujeto a la política de cobro del negocio.
(Previously: la reserva de invitado nacía siempre `PENDING` con la seña, exigía conexión y respondía siempre con `initPoint`.)

#### Escenario: Reserva de invitado con seña

- Dada una cancha activa del negocio del slug con `pricePerSlot` 1000, `depositPercent` 30, un turno libre a 60 minutos o más según el ahora del negocio y el negocio con política seña y conexión vigente
- Cuando un visitante sin sesión envía el cuerpo completo y válido
- Entonces responde 201 con `token` e `initPoint`, y la reserva queda `PENDING`, con `userId` nulo, `totalPrice` 1000, `depositAmount` 300, `expiresAt` 15 minutos después de la creación y el negocio del slug

#### Escenario: Reserva de invitado con total online

- Dado un negocio con política total online y conexión vigente
- Cuando un invitado reserva un turno de 1000
- Entonces responde 201 con `token` e `initPoint` y la reserva queda `PENDING` con `depositAmount` 1000

#### Escenario: Reserva de invitado con pago en el lugar

- Dado un negocio con política pago en el lugar y sin conexión de Mercado Pago
- Cuando un invitado envía un pedido válido
- Entonces responde 201 con `token` e `initPoint` nulo, la reserva queda `CONFIRMED` sin `depositAmount` ni `expiresAt` y no se llama a Mercado Pago

#### Escenario: Turno ocupado

- Dado un turno con una reserva activa (RES-007)
- Cuando un invitado pide ese turno en un negocio con conexión vigente o con pago en el lugar
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no crea la reserva

#### Escenario: Validación del turno

- Dada una cancha inactiva o un `startTime` ya pasado según el ahora del negocio
- Cuando un invitado envía el pedido
- Entonces responde 400 con el mismo mensaje que RES-004 y no crea la reserva

#### Escenario: Sin sesión permitida

- Dado un pedido sin cabecera `Authorization`
- Cuando llama a la creación pública con un slug válido y datos válidos
- Entonces no responde 401 y procesa el pedido

#### Escenario: Cancha de otro negocio

- Dados los negocios A y B y una cancha activa de B
- Cuando un invitado envía el pedido con el slug de A y el `courtId` de esa cancha
- Entonces responde 400 con "La cancha no existe." y no crea la reserva

#### Escenario: Slug inexistente o negocio inactivo

- Dado un slug inexistente o el de un negocio inactivo
- Cuando un invitado envía un pedido válido
- Entonces responde 404 "Negocio no encontrado" y no crea la reserva

#### Escenario: Negocio sin conexión de Mercado Pago

- Dado un negocio activo con política online sin conexión vigente, con una cancha y un turno libres
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con el mensaje de negocio sin conexión, no se crea ninguna reserva, el turno sigue libre y no se llama a Mercado Pago

#### Escenario: Turno ocupado en un negocio sin conexión

- Dado un negocio con política online sin conexión vigente y un turno con una reserva activa
- Cuando un invitado pide ese turno
- Entonces responde 503 con el mensaje de negocio sin conexión

#### Escenario: Validación del turno antes que la conexión

- Dado un negocio sin conexión vigente y un `startTime` ya pasado según el ahora del negocio
- Cuando un invitado envía el pedido
- Entonces responde 400 (RES-004), no 503

#### Escenario: Plataforma sin configurar

- Dada `MERCADOPAGO_CLAVE_CIFRADO` vacía, un negocio con política online y un turno libre
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se crea la reserva

#### Escenario: Sin conexión no consume el tope por teléfono

- Dado un negocio con política online sin conexión vigente y un teléfono sin reservas `PENDING`
- Cuando un invitado con ese teléfono envía un pedido y recibe 503
- Entonces ese teléfono no tiene ninguna reserva `PENDING` en el negocio

#### Escenario: Conexión revocada

- Dado un negocio con política online cuya conexión está revocada
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con el mensaje de negocio sin conexión y no se crea la reserva

#### Escenario: Invitado con menos de 1 hora

- Dado un negocio con conexión vigente y un turno libre que empieza dentro de 30 minutos según el ahora del negocio
- Cuando un invitado envía el pedido
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio.", no se crea la reserva y no se llama a Mercado Pago

#### Escenario: Menos de 1 hora antes que la conexión

- Dado un negocio sin conexión vigente y un turno que empieza dentro de 30 minutos
- Cuando un invitado envía el pedido
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio.", no 503

### RES-024: Datos del invitado

El sistema DEBE exigir `guestFirstName` y `guestLastName` no vacíos tras recortar espacios y de hasta 100 caracteres, y `guestPhone` con formato internacional: tras quitar espacios, guiones, paréntesis y un `+` inicial, solo dígitos y entre 8 y 15 de ellos. DEBE aceptar `guestEmail` solo si es un correo válido y tratarlo como opcional. DEBE persistir `guestPhone` normalizado (solo dígitos). Ante un dato inválido o ausente DEBE responder 400 con la lista `errors` (`field` y `message`) y NO DEBE crear la reserva.

#### Escenario: Teléfono con formato libre
- Dado `guestPhone` igual a "+54 9 11 5555-1234"
- Cuando se crea la reserva
- Entonces se persiste "5491155551234"

#### Escenario: Faltan datos obligatorios
- Dado un cuerpo sin `guestLastName`, o con `guestFirstName` formado solo por espacios
- Cuando se envía el pedido
- Entonces responde 400 con `errors` que indica el campo y no se crea la reserva

#### Escenario: Teléfono inválido
- Dado `guestPhone` igual a "abc" o con 5 dígitos
- Cuando se envía el pedido
- Entonces responde 400 con `errors` que indica `guestPhone`

#### Escenario: Correo omitido
- Dado un cuerpo válido sin `guestEmail`
- Cuando se crea la reserva
- Entonces responde 201 y la reserva se persiste sin correo

### RES-025: Token de acceso privado

El sistema DEBE generar para cada reserva de invitado un token aleatorio de 32 bytes codificado en base64url (43 caracteres), DEBE devolverlo una sola vez en la respuesta de creación (RES-023) y DEBE persistir únicamente su hash SHA-256 (`accessTokenHash`, único). NO DEBE persistir el token en claro ni devolverlo en ninguna otra respuesta.

#### Escenario: Token devuelto una vez
- Dada una reserva de invitado recién creada
- Cuando se inspecciona la respuesta de creación
- Entonces `token` tiene 43 caracteres del alfabeto base64url y su SHA-256 coincide con el `accessTokenHash` persistido

#### Escenario: Token no recuperable
- Dada una reserva de invitado existente
- Cuando se consultan las respuestas de `GET /public/bookings/:token` y del panel del administrador
- Entonces ninguna incluye el token ni su hash

#### Escenario: Tokens distintos
- Dadas dos reservas de invitado
- Cuando se crean
- Entonces sus tokens y sus hashes son distintos

### RES-026: Vencimiento de las reservas PENDING

El sistema DEBE pasar a `EXPIRED` toda reserva `PENDING` con `expiresAt` menor o igual al instante actual, de modo que el turno quede libre (RES-035). DEBE ejecutar ese cambio para la cancha involucrada dentro del bloqueo de cancha (RES-008) y antes de validar el solapamiento de cualquier creación de reserva en esa cancha. El vencimiento NO DEBE producir `CANCELLED`. Una reserva con `expiresAt` nulo NO DEBE vencer nunca, y una reserva que ya no está `PENDING` NO DEBE vencer aunque tenga `expiresAt`.

#### Escenario: Turno liberado por vencimiento
- Dada una reserva de invitado `PENDING` cuyo `expiresAt` ya pasó y que aún no fue pasada a `EXPIRED`
- Cuando otro pedido reserva el mismo turno
- Entonces la reserva vencida pasa a `EXPIRED` (no a `CANCELLED`) y el nuevo pedido responde 201

#### Escenario: Reserva sin vencimiento
- Dada una reserva `PENDING` creada por un administrador o por un jugador, con `expiresAt` nulo
- Cuando pasa cualquier lapso de tiempo
- Entonces no se cancela por vencimiento

#### Escenario: Reserva confirmada
- Dada una reserva `CONFIRMED` con `expiresAt` en el pasado
- Cuando corre la liberación de vencidas
- Entonces sigue `CONFIRMED`

#### Escenario: Aún no vencida
- Dada una reserva `PENDING` con `expiresAt` dentro de 5 minutos
- Cuando otro pedido reserva el mismo turno
- Entonces responde 409

### RES-027: Barrido periódico de reservas vencidas

El servidor DEBE ejecutar, cada 60 segundos, el paso a `EXPIRED` de todas las reservas `PENDING` vencidas de cualquier cancha (RES-026), para que los turnos se liberen aunque nadie intente reservarlos. Un error en una pasada NO DEBE detener el servidor ni las pasadas siguientes.

#### Escenario: Liberación sin actividad
- Dada una reserva de invitado `PENDING` que venció y ningún pedido sobre su cancha
- Cuando transcurre el siguiente barrido
- Entonces la reserva queda `EXPIRED`

#### Escenario: Falla de una pasada
- Dado un error de base de datos durante un barrido
- Cuando se ejecuta
- Entonces se registra el error y el siguiente barrido se ejecuta normalmente

### RES-028: Consulta de la reserva de invitado por token

El sistema DEBE devolver con `GET /api/v1/public/bookings/:token` (sin autenticación) la reserva cuyo `accessTokenHash` coincide con el SHA-256 del token, con solo los campos públicos: `status`, `startTime`, `endTime`, `expiresAt`, `segundosRestantes`, `totalPrice`, `depositAmount`, `depositStatus` (PAG-023), `guestFirstName`, `refundAtOwnerDiscretion`, `court` con `name` y `sport`, y `negocio` con `slug` (el del negocio de la reserva). `segundosRestantes` DEBE calcularse en el servidor como la cantidad entera de segundos completos que faltan desde el instante actual hasta `expiresAt` (ambos instantes reales), redondeada hacia abajo y nunca negativa, cuando el `status` informado es `PENDING` y la reserva tiene `expiresAt`; en cualquier otro caso es `null`. `refundAtOwnerDiscretion` es `true` cuando la reserva está `PENDING` o `CONFIRMED` y su seña está pagada (`depositStatus` `PAID`), es decir, cuando cancelarla dejaría la devolución a criterio del canchero (RES-029); en cualquier otro caso es `false`. NO DEBE exponer el teléfono, el correo, `userId`, ids internos del negocio, los pagos registrados (ni sus ids de Mercado Pago), `accessTokenHash` ni datos de reembolso. Una reserva `PENDING` vencida (aunque el barrido aún no la haya pasado a `EXPIRED`) DEBE informarse con `status` `EXPIRED`. Si el token no corresponde a ninguna reserva o no tiene un formato válido DEBE responder 404 con el mismo mensaje genérico en ambos casos.

Motivo: la cuenta regresiva no debe depender del reloj del navegador y la página necesita el slug para volver al negocio de la reserva.
(Previously: la vista pública no incluía `segundosRestantes` ni el slug del negocio.)

#### Escenario: Token válido

- Dada una reserva de invitado `PENDING` vigente
- Cuando se consulta con su token
- Entonces responde 200 con los campos públicos y sin teléfono, correo, pagos registrados ni hash

#### Escenario: Segundos restantes

- Dada una reserva `PENDING` cuyo `expiresAt` es 10 minutos posterior al instante de la consulta
- Cuando se consulta con su token
- Entonces `segundosRestantes` es 600

#### Escenario: Reserva sin plazo en curso

- Dada una reserva `CONFIRMED`, `CANCELLED`, `COMPLETED` o `EXPIRED`
- Cuando se consulta con su token
- Entonces `segundosRestantes` es `null`

#### Escenario: Slug del negocio

- Dada una reserva de invitado de un negocio con slug `canchas-norte`
- Cuando se consulta con su token
- Entonces `negocio.slug` es `canchas-norte` y la respuesta no contiene `negocioId`

#### Escenario: Token inexistente

- Dado un token con formato válido que no corresponde a ninguna reserva
- Cuando se consulta
- Entonces responde 404 con un mensaje genérico

#### Escenario: Token con formato inválido

- Dado un token con caracteres fuera del alfabeto base64url o de longitud distinta de 43
- Cuando se consulta
- Entonces responde 404 con el mismo mensaje genérico que en el caso anterior

#### Escenario: Reserva vencida no barrida

- Dada una reserva `PENDING` con `expiresAt` en el pasado que sigue `PENDING` en la base
- Cuando se consulta con su token
- Entonces `status` es `EXPIRED` y `segundosRestantes` es `null`

#### Escenario: Indicador de devolución a criterio del canchero

- Dada una reserva de invitado `CONFIRMED` con seña pagada
- Cuando se consulta con su token
- Entonces `refundAtOwnerDiscretion` es `true`; con una reserva `PENDING` sin pago es `false`

### RES-029: Cancelación de la reserva de invitado por token

El sistema DEBE permitir con `PATCH /api/v1/public/bookings/:token/cancel` (sin autenticación) cancelar la reserva identificada por el token cuando está `PENDING` vigente o `CONFIRMED`, pasándola a `CANCELLED` dentro del bloqueo de cancha y aplicando las transiciones de RES-014, y DEBE responder 200 con los campos públicos de RES-028. No hay límite de tiempo para cancelar una reserva `CONFIRMED`. DEBE responder 409 si la reserva está `CANCELLED`, `EXPIRED` (incluida una `PENDING` vencida aún no barrida) o `COMPLETED`, y 404 genérico (RES-028) si el token no corresponde a ninguna reserva. La cancelación NO DEBE reembolsar la seña: el reembolso lo decide el canchero o dueño (DP-11, PAG-024). Una reserva cancelada NO DEBE reactivarse ni volver a pagarse (PAG-021 y PAG-012): para pagar hay que hacer una reserva nueva. Al cancelar, el sistema DEBE registrar si la seña ya estaba pagada (PAG-023) e invalidar el link de pago vigente en Mercado Pago como mejor esfuerzo; si Mercado Pago falla, la cancelación se confirma igual y el error se registra (PAG-025). La respuesta DEBE incluir `refundAtOwnerDiscretion` igual a `true` cuando la seña estaba pagada al cancelar, para que el cliente informe de forma explícita que la devolución del dinero queda a criterio del canchero.

#### Escenario: Cancelación de una reserva pendiente
- Dada una reserva de invitado `PENDING` vigente
- Cuando el invitado la cancela con su token
- Entonces responde 200 con `status` `CANCELLED` y el turno queda libre

#### Escenario: Cancelación de una reserva confirmada con seña pagada
- Dada una reserva de invitado `CONFIRMED` con seña pagada
- Cuando el invitado la cancela
- Entonces responde 200 con `refundAtOwnerDiscretion` `true`, la reserva pasa a `CANCELLED`, su pago aceptado queda con motivo `OWNER_DISCRETION` y no se reembolsa de forma automática

#### Escenario: Cancelación sin seña pagada
- Dada una reserva de invitado `PENDING` vigente sin pago
- Cuando el invitado la cancela
- Entonces responde 200 con `refundAtOwnerDiscretion` `false`

#### Escenario: Cancelación sin límite de anticipación
- Dada una reserva de invitado `CONFIRMED` cuyo turno empieza dentro de 10 minutos
- Cuando el invitado la cancela
- Entonces responde 200 y la reserva pasa a `CANCELLED`

#### Escenario: Estado terminal
- Dada una reserva `CANCELLED`, `EXPIRED` o `COMPLETED`
- Cuando se intenta cancelar con su token
- Entonces responde 409 y no se modifica

#### Escenario: Token inexistente
- Dado un token que no corresponde a ninguna reserva
- Cuando se intenta cancelar
- Entonces responde 404 con el mensaje genérico de RES-028

#### Escenario: Cancelación invalida el link de pago
- Dada una reserva de invitado `PENDING` vigente con preferencia guardada
- Cuando el invitado la cancela con su token
- Entonces responde 200, la reserva queda `CANCELLED` y se pide a Mercado Pago que la preferencia expire en ese momento (PAG-025)

#### Escenario: Falla de Mercado Pago al invalidar el link
- Dada una reserva de invitado con preferencia guardada y Mercado Pago que falla
- Cuando el invitado la cancela
- Entonces responde 200, la reserva queda `CANCELLED` y el error se registra

#### Escenario: Una cancelada sin pago no se vuelve a pagar
- Dada una reserva de invitado que el invitado canceló sin pagar
- Cuando solicita un nuevo link de pago (PAG-021)
- Entonces responde 409 con el mensaje que indica hacer una reserva nueva

#### Escenario: Cancelación concurrente
- Dadas dos cancelaciones simultáneas de la misma reserva
- Cuando se procesan
- Entonces una responde 200 y la otra 409, sin deadlocks

### RES-030: Límite de solicitudes por IP en la creación pública

El sistema DEBE limitar por dirección IP las solicitudes a `POST /api/v1/negocios/:slug/bookings`, contando todas (las exitosas y las rechazadas, incluidas las de un slug inexistente) dentro de una ventana de tiempo configurable (15 minutos por defecto), y DEBE responder 429 sin crear la reserva cuando una IP supera el máximo configurado. El servidor DEBE tomar la IP del cliente según una configuración explícita de `trust proxy`, de modo que un cliente no pueda eludir el límite con cabeceras falsificadas. La consulta por token (`GET /api/v1/public/bookings/:token`, RES-028) DEBE tener un límite propio por IP, con un contador independiente del de la creación y del de la cancelación y el reintento de pago, con un máximo por defecto de 120 solicitudes por ventana. La cancelación por token (RES-029) y el reintento de pago (PAG-021) DEBEN compartir otro límite por IP, con un máximo por defecto de 60 solicitudes por ventana. Al superarse cualquiera de estos límites DEBE responder 429 sin ejecutar la operación.

Motivo: el sondeo de la página del invitado consumía el mismo cupo que pagar y cancelar; además, la ruta de creación citada no era la real.
(Previously: citaba `POST /api/v1/public/bookings` y solo decía que las consultas y cancelaciones por token deberían tener un límite propio, más permisivo.)

#### Escenario: Exceso de solicitudes

- Dada una IP que ya alcanzó el máximo de solicitudes de creación en la ventana
- Cuando envía otro `POST /api/v1/negocios/:slug/bookings`
- Entonces responde 429 y no crea la reserva

#### Escenario: Cuentan también las solicitudes inválidas

- Dada una IP que agotó el máximo con solicitudes rechazadas por validación (400)
- Cuando envía una solicitud válida dentro de la misma ventana
- Entonces responde 429

#### Escenario: Otra IP

- Dada una IP que superó el límite
- Cuando otra IP envía una solicitud válida
- Entonces la segunda se procesa con normalidad

#### Escenario: Cabecera falsificada

- Dada una IP que superó el límite
- Cuando cambia la cabecera `X-Forwarded-For` en cada solicitud sin que el proxy configurado la haya escrito
- Entonces el límite se sigue aplicando a su IP real

#### Escenario: La consulta agotada no bloquea pagar ni cancelar

- Dada una IP que agotó el límite de la consulta por token
- Cuando envía la cancelación o el reintento de pago de una reserva
- Entonces la solicitud se procesa con normalidad, y otra consulta responde 429

#### Escenario: Pagar y cancelar agotados no bloquean la consulta

- Dada una IP que agotó el límite compartido de cancelación y reintento
- Cuando consulta la reserva por su token
- Entonces la consulta se procesa con normalidad, y otra cancelación o reintento responde 429

#### Escenario: Máximo por defecto de la consulta

- Dada la configuración por defecto
- Cuando una IP envía 121 consultas por token dentro de la ventana
- Entonces las primeras 120 se procesan y la siguiente responde 429

### RES-031: Tope de reservas PENDING por teléfono

En un negocio con política online, el sistema DEBE limitar la cantidad de reservas `PENDING` vigentes (no vencidas) asociadas a un mismo `guestPhone` normalizado dentro de ese negocio, y DEBE responder 429 con un mensaje propio, sin crear la reserva, cuando el teléfono ya alcanzó el tope. Las reservas de otros negocios NO DEBEN contar: el mismo teléfono tiene un tope independiente en cada negocio. El tope DEBE ser configurable (valor por defecto: 2). Las reservas `PENDING` vencidas, `EXPIRED`, `CONFIRMED`, `CANCELLED` y `COMPLETED` NO DEBEN contar. La comprobación DEBE ejecutarse dentro del bloqueo de cancha o de una forma que no permita superar el tope con pedidos concurrentes, también entre canchas distintas del mismo negocio. Con pago en el lugar rige RES-039.

Motivo: con pago en el lugar las reservas no quedan pendientes y necesitan otro tope.
(Previously: el requisito no distinguía la política del negocio.)

#### Escenario: Tope alcanzado
- Dado un teléfono con 2 reservas `PENDING` vigentes en el negocio A
- Cuando crea una tercera en el negocio A
- Entonces responde 429 y no se crea la reserva

#### Escenario: Una reserva vencida no cuenta
- Dado un teléfono con 1 reserva `PENDING` vigente y 1 vencida en el negocio A
- Cuando crea otra reserva en A
- Entonces responde 201

#### Escenario: Una reserva confirmada no cuenta
- Dado un negocio con política online y un teléfono con 2 reservas `CONFIRMED` y ninguna `PENDING`
- Cuando crea otra reserva
- Entonces responde 201

#### Escenario: Mismo teléfono con distinto formato
- Dado un teléfono con 2 reservas `PENDING` vigentes cargado como "+54 9 11 5555-1234"
- Cuando se envía el mismo número como "5491155551234"
- Entonces responde 429

#### Escenario: Tope independiente por negocio
- Dado un teléfono con 2 reservas `PENDING` vigentes en el negocio A
- Cuando crea una reserva en el negocio B
- Entonces responde 201 y las reservas de A no consumen el tope de B

#### Escenario: Tope alcanzado en cada negocio
- Dado un teléfono con 2 reservas `PENDING` vigentes en A y 2 en B
- Cuando crea otra en A y otra en B
- Entonces ambas responden 429

### RES-032: Compensación ante falla de Mercado Pago en la creación

El sistema DEBE, si falla la creación de la preferencia después de crear una reserva de invitado con política online (por un error de Mercado Pago, o porque la conexión del negocio se revocó entre la verificación y la creación; NEG-023), pasar esa reserva a `CANCELLED` para liberar el turno, y DEBE responder con un error de servidor (5xx; 503 si la causa es la revocación) sin devolver `token` ni detalle interno. La falta de conexión del negocio y la configuración ausente de la plataforma se detectan antes de escribir la reserva y NO se compensan: no hay reserva que cancelar (RES-023). La reserva con cuenta no se compensa: queda `PENDING` y puede pagarse hasta que venza (PAG-019).

Motivo: la preferencia puede ser de seña o del total, y la reserva con cuenta pasa a tener pago pendiente.
(Previously: hablaba solo de la preferencia de seña y no mencionaba la reserva con cuenta.)

#### Escenario: Falla de Mercado Pago
- Dado que Mercado Pago rechaza la creación de la preferencia
- Cuando un invitado crea una reserva válida con política online
- Entonces responde 5xx, la reserva queda `CANCELLED` y el turno puede reservarse de nuevo

#### Escenario: Mercado Pago sin configurar
- Dada una variable requerida de la plataforma vacía (por ejemplo `MERCADOPAGO_WEBHOOK_SECRET`)
- Cuando un invitado crea una reserva válida con política online
- Entonces responde 503 con el mensaje de PAG-007, no se escribe la reserva (RES-023) y el turno sigue libre

#### Escenario: Conexión revocada durante la creación
- Dado un negocio con conexión vigente cuyo token Mercado Pago rechaza con 401 al crear la preferencia y cuya renovación también rechaza (NEG-023)
- Cuando un invitado crea una reserva válida
- Entonces responde 503, la reserva queda `CANCELLED` y el turno puede reservarse de nuevo

### RES-033: Titular obligatorio de la reserva

La base de datos DEBE rechazar toda reserva que no tenga titular, es decir, sin `userId` y sin `guestPhone`. Una reserva con `userId` NO DEBE requerir datos de invitado, y una reserva de invitado NO DEBE tener `userId`.

#### Escenario: Alta sin titular
- Dado un alta directa en base sin `userId` ni `guestPhone`
- Cuando se inserta
- Entonces la base la rechaza

#### Escenario: Reserva con cuenta
- Dada una reserva creada con sesión
- Cuando se persiste
- Entonces tiene `userId` y no tiene datos de invitado

### RES-034: Página de la reserva de invitado (frontend)

El frontend DEBE exponer, sin exigir sesión, la ruta `/reserva/:codigo`, que consulta `GET /public/bookings/:codigo` y muestra el estado de la reserva, la cancha, la fecha y la hora del turno en UTC (`getUTCHours()`, `getUTCMinutes()`), el monto en línea, si lo hay, y su estado (RES-040). Mientras la reserva está `PENDING` vigente DEBE mostrar una cuenta regresiva y un botón de pago: si la página recibió el `initPoint` de la creación (RES-020), el botón lleva a ese link; si no (por ejemplo, al recargar), usa el reintento (PAG-021). El plazo de la cuenta regresiva DEBE contarse desde el momento en que la página recibe la respuesta, usando `segundosRestantes` (RES-028), y NO DEBE depender de comparar `expiresAt` con el reloj del navegador.

Mientras la reserva está pendiente, la página DEBE volver a consultarla periódicamente, cada 20 segundos, con una frecuencia que con una sola pestaña abierta no agote el límite de la consulta (RES-030); mientras la pestaña está oculta NO DEBE hacer esas consultas periódicas, y al volver a estar visible DEBE consultar de nuevo sin esperar al siguiente intervalo, si se cumple la separación mínima, y mantener las consultas periódicas. Son consultas automáticas la periódica y la que dispara el regreso a la pestaña visible. La página NO DEBE enviar una consulta (automática o pedida con "Actualizar estado" o "Reintentar") si pasaron menos de 10 segundos desde que envió la consulta anterior de la reserva, cualquiera haya sido su origen (carga de la página, "Reintentar", "Actualizar estado" o una consulta automática) y haya tenido éxito o no. Una consulta omitida por esta separación NO DEBE quedar pendiente para enviarse al cumplirse los 10 segundos: la siguiente es la que corresponda al intervalo periódico, a un nuevo regreso a la pestaña con la separación cumplida o a una nueva acción del usuario. Mientras la separación no se cumple, los botones "Actualizar estado" y "Reintentar" NO DEBEN enviar la consulta. Una pestaña que sigue visible con la reserva pendiente DEBE volver a consultar a más tardar 30 segundos después de la consulta anterior. La separación mínima NO DEBE demorar la carga inicial de la página ni su recarga, que consultan de inmediato; pasados los 10 segundos, las consultas pedidas con "Reintentar" o "Actualizar estado" se envían de inmediato. Una cancelación exitosa DEBE actualizar la pantalla con la respuesta del pedido de cancelación, sin una consulta adicional.

Al llegar desde la creación DEBE destacar que el enlace es la única forma de volver a la reserva; al llegar a cero DEBE mostrar la reserva como vencida y retirar el botón de pago. Una reserva `EXPIRED` DEBE mostrarse como "Vencida", sin botón de pago ni de cancelación. Una reserva `CANCELLED` DEBE mostrarse como "Cancelada", sin botón de pago ni de cancelación, y DEBE ofrecer "Reservar de nuevo", un enlace a `/<slug>` del negocio de la reserva (RES-028), con una indicación de que para pagar hay que hacer una reserva nueva. DEBE ofrecer un botón de cancelación con confirmación mientras la reserva esté `PENDING` o `CONFIRMED`. Cuando `refundAtOwnerDiscretion` es `true`, la confirmación de la cancelación DEBE mostrar, antes de enviar el pedido, una advertencia explícita de que la devolución de la seña queda a criterio del canchero o dueño y no es automática; tras cancelar DEBE volver a mostrar ese aviso si la respuesta trae `refundAtOwnerDiscretion` `true`. Con un código inexistente DEBE mostrar un mensaje de reserva no encontrada. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: cada regreso a la pestaña visible disparaba una consulta sin separación mínima, y cambiar muchas veces de pestaña podía agotar el cupo de la consulta (RES-030), con lo que la confirmación del pago dejaba de actualizarse.
(Previously: al volver a estar visible la pestaña se consultaba siempre, sin separación mínima entre consultas, y no se fijaba el intervalo de las consultas periódicas.) Decisión posterior del usuario: "Actualizar estado" y "Reintentar" también respetan la separación; solo la carga inicial y la recarga quedan exentas.

#### Escenario: Reserva pendiente

- Dada una reserva de invitado `PENDING` a la que le restan 10 minutos
- Cuando el invitado abre `/reserva/<token>`
- Entonces ve el estado "pendiente de pago", la cuenta regresiva y el botón de pago

#### Escenario: Reloj del navegador desfasado

- Dado un navegador con el reloj adelantado o atrasado una hora y una respuesta con `segundosRestantes` 600
- Cuando se muestra la página
- Entonces la cuenta regresiva parte de 10:00 y la reserva se muestra pendiente

#### Escenario: Vencimiento en pantalla

- Dada la página abierta con la cuenta regresiva en cero
- Cuando se agota el tiempo
- Entonces la reserva se muestra vencida y el botón de pago desaparece

#### Escenario: Pestaña oculta

- Dada la página de una reserva pendiente con la pestaña oculta
- Cuando pasa el intervalo de consulta
- Entonces no se envía ninguna consulta

#### Escenario: La pestaña vuelve a estar visible

- Dada la página de una reserva pendiente cuya pestaña estuvo oculta y cuya última consulta se envió hace 10 segundos o más
- Cuando la pestaña vuelve a estar visible
- Entonces la página consulta la reserva de inmediato y mantiene las consultas periódicas

#### Escenario: Regreso antes de la separación mínima

- Dada la página de una reserva pendiente cuya última consulta se envió hace menos de 10 segundos
- Cuando la pestaña se oculta y vuelve a estar visible dentro de ese plazo, y sigue visible
- Entonces el regreso no envía ninguna consulta, tampoco al cumplirse los 10 segundos por ese regreso
- Y la siguiente consulta periódica con la separación cumplida se envía a más tardar 30 segundos después de la consulta anterior

#### Escenario: Cambios de pestaña repetidos

- Dada la página de una reserva pendiente
- Cuando el invitado cambia de pestaña y vuelve muchas veces seguidas
- Entonces ninguna consulta automática se envía a menos de 10 segundos de la consulta anterior

#### Escenario: Consulta periódica cercana a una actualización manual

- Dada la página de una reserva pendiente visible en la que el invitado pulsó "Actualizar estado" hace menos de 10 segundos
- Cuando corresponde una consulta periódica
- Entonces esa consulta no se envía y las consultas periódicas continúan

#### Escenario: Consulta fallida

- Dada la página de una reserva pendiente cuya última consulta, enviada hace menos de 10 segundos, falló
- Cuando la pestaña vuelve a estar visible
- Entonces no se envía una consulta por ese regreso

#### Escenario: Consultas pedidas por el usuario antes de la separación

- Dada la página con una consulta enviada hace menos de 10 segundos
- Cuando el invitado pulsa "Actualizar estado", o "Reintentar" tras una carga fallida
- Entonces no se envía ninguna consulta, tampoco al cumplirse los 10 segundos por ese clic

#### Escenario: Consultas pedidas por el usuario después de la separación

- Dada la página con una consulta enviada hace 10 segundos o más
- Cuando el invitado pulsa "Actualizar estado", o "Reintentar" tras una carga fallida
- Entonces la consulta se envía de inmediato

#### Escenario: Recarga de la página

- Dada una página que consultó la reserva hace menos de 10 segundos
- Cuando el invitado la recarga
- Entonces la página consulta la reserva de inmediato

#### Escenario: Después de cancelar

- Dada una reserva pendiente mostrada en la página
- Cuando el invitado la cancela y el servidor acepta la cancelación
- Entonces la pantalla muestra la reserva cancelada con los datos de esa respuesta, sin una consulta adicional ni nuevas consultas periódicas

#### Escenario: Cancelación con confirmación

- Dada una reserva `CONFIRMED`
- Cuando el invitado pulsa "Cancelar" y acepta la confirmación
- Entonces se llama a `PATCH /public/bookings/<token>/cancel` y la pantalla muestra la reserva cancelada

#### Escenario: Advertencia al cancelar con seña pagada

- Dada una reserva de invitado `CONFIRMED` con `refundAtOwnerDiscretion` `true`
- Cuando el invitado pulsa "Cancelar"
- Entonces la confirmación muestra que la devolución de la seña queda a criterio del canchero o dueño y no se envía el pedido hasta que el invitado acepta

#### Escenario: Cancelación sin seña pagada

- Dada una reserva `PENDING` sin pago, con `refundAtOwnerDiscretion` `false`
- Cuando el invitado pulsa "Cancelar"
- Entonces la confirmación no muestra la advertencia de devolución

#### Escenario: Rechazar la advertencia

- Dada la advertencia de devolución visible
- Cuando el invitado rechaza la confirmación
- Entonces no se envía ningún pedido y la reserva sigue sin cambios

#### Escenario: Reserva cancelada

- Dada una reserva con `status` `CANCELLED`, aunque el invitado todavía tenga abierta una pestaña con el botón de pago
- Cuando abre o recarga `/reserva/<token>`
- Entonces se muestra "Cancelada", no hay botón de pago ni de cancelación y se ofrece "Reservar de nuevo" hacia `/<slug>` del negocio de la reserva

#### Escenario: Reservar de nuevo

- Dada una reserva `CANCELLED` de un negocio con slug `canchas-norte` mostrada en la página
- Cuando el invitado pulsa "Reservar de nuevo"
- Entonces se lo lleva a `/canchas-norte`, sin reutilizar la reserva cancelada

#### Escenario: Reserva vencida

- Dada una reserva con `status` `EXPIRED`
- Cuando el invitado abre `/reserva/<token>`
- Entonces se muestra "Vencida" sin botón de pago ni de cancelación

#### Escenario: Código inexistente

- Dado un código que el servidor responde con 404
- Cuando se abre la página
- Entonces se muestra un mensaje de reserva no encontrada y ningún dato de reserva

#### Escenario: Retorno desde Mercado Pago

- Dado un invitado que vuelve de Mercado Pago a `/reserva/<token>` tras un pago aprobado
- Cuando la página consulta la reserva
- Entonces muestra el estado vigente devuelto por el servidor (`CONFIRMED` o, si la notificación aún no llegó, `PENDING`)

## Indicaciones para el archivo

Ediciones documentales que se hacen a mano al fusionar. No son deltas de requisitos y no agregan comportamiento. No se modifican las demás observaciones ni la sección Evidencia.

`openspec/specs/reservas/spec.md`, sección "Observaciones":

- Observación 4: marcar como resuelta. Un pago rechazado no cambia la reserva (PAG-016); la clasificación y la reactivación por un pago aprobado se hacen bajo el bloqueo de cancha; `PENDING` a `CONFIRMED` es una transición permitida, `EXPIRED` a `CONFIRMED` la autoriza RES-014 junto con PAG-012 y PAG-015, y una reserva `CANCELLED` nunca cambia por un pago.

`openspec/specs/pagos/spec.md`, sección "Observaciones" (este cambio no tiene delta de `pagos`):

- Observación 2: marcar como resuelta. El webhook ya no reconfirma reservas `CANCELLED` ni cancela por un pago rechazado, y los cambios de estado por un pago aprobado se hacen bajo el bloqueo de cancha (PAG-012, PAG-015 y PAG-016; RES-014).
- Observación 3: marcar como resuelta. Un pago `rejected` o `cancelled` ya no cancela ninguna reserva (PAG-016).

### RES-035: Estado EXPIRED

El sistema DEBE incorporar el estado de reserva `EXPIRED` (vencida), que se usa únicamente para una reserva `PENDING` cuyo `expiresAt` venció sin que se aprobara el pago (RES-026). `EXPIRED` NO DEBE ocupar el turno: se excluye del solapamiento (RES-007 y RES-009), de la disponibilidad (RES-012 y CAN-006) y de la agenda (RES-013), igual que `CANCELLED`. `EXPIRED` NO DEBE usarse para una cancelación del invitado, del jugador o del canchero (esas producen `CANCELLED`). Ningún pedido de cambio de estado del administrador (RES-015) NI de usuario DEBE poder fijar `EXPIRED`: se rechaza con 400. `EXPIRED` es terminal, con la única excepción de la reactivación por pago aprobado tardío con el turno libre (PAG-012). Glosario: `EXPIRED` = reserva `PENDING` que liberó su turno por no pagarse a tiempo.

#### Escenario: Estado producido solo por vencimiento
- Dada una reserva de invitado `PENDING` que el invitado cancela antes de vencer
- Cuando se cancela
- Entonces queda `CANCELLED` y no `EXPIRED`

#### Escenario: El administrador no puede fijar EXPIRED
- Dado un `DUENO` y una reserva `PENDING`
- Cuando envía `PATCH /bookings/admin/:id/status` con `status: "EXPIRED"`
- Entonces responde 400 y la reserva no cambia

#### Escenario: EXPIRED no ocupa turno
- Dada una reserva `EXPIRED` de 10:00 a 11:00 en una cancha
- Cuando otro pedido reserva ese turno
- Entonces responde 201

#### Escenario: EXPIRED es terminal
- Dada una reserva `EXPIRED`
- Cuando el administrador pide `CONFIRMED` o `CANCELLED` por la ruta de cambio de estado
- Entonces responde 409 y la reserva sigue `EXPIRED`

### RES-036: Negocio de la reserva

El sistema DEBE asignar a cada reserva, al crearla, el negocio de la cancha reservada (el del complejo de la cancha), sea cual sea la vía de creación (jugador, dueño o invitado), y NO DEBE modificarlo después. Toda reserva DEBE tener negocio. Esta asignación se hace en la validación compartida del turno (RES-005), nunca a partir de un valor enviado por el cliente.

#### Escenario: Negocio tomado de la cancha
- Dada una cancha del negocio A
- Cuando se crea una reserva sobre ella por cualquier vía
- Entonces la reserva queda con el negocio A

#### Escenario: Negocio enviado por el cliente
- Dado un cuerpo que incluye un negocio distinto del de la cancha
- Cuando se crea la reserva
- Entonces el valor enviado se ignora y la reserva queda con el negocio de la cancha

#### Escenario: Reserva sin negocio
- Dado un alta directa en la base de una reserva sin negocio
- Cuando se inserta
- Entonces la base la rechaza

### RES-037: Cobro de las reservas públicas según la política

El sistema DEBE crear toda reserva pública, es decir la del jugador (`POST /bookings`) y la de invitado, según la política de cobro vigente del negocio de la cancha (NEG-024), con la misma regla para ambas vías:

| Política | Estado inicial | Monto en línea (`depositAmount`) | Vencimiento (`expiresAt`) |
|---|---|---|---|
| Total online | `PENDING` | igual a `totalPrice` | creación más 15 minutos |
| Seña | `PENDING` | seña del complejo (PAG-022) | creación más 15 minutos |
| Pago en el lugar | `CONFIRMED` | nulo | nulo |

Con una política online, el sistema DEBE verificar antes de escribir la reserva que la plataforma esté configurada y que el negocio tenga una conexión de Mercado Pago vigente; si no, DEBE responder 503 con el mensaje que corresponda de PAG-007, sin crear la reserva, sin ocupar el turno y sin llamar a Mercado Pago. NO DEBE reemplazar la política online por el pago en el lugar. Esta verificación ocurre después de validar el cuerpo y el turno (RES-004) y antes de comprobar el solapamiento (RES-007). Con pago en el lugar NO DEBE exigirse ni consultarse la conexión. La reserva DEBE conservar su política: un cambio posterior de la política o del porcentaje NO DEBE alterarla (NEG-024). Las reservas creadas antes del cambio NO DEBEN modificarse.

Motivo: la reserva con cuenta ocupaba el turno de forma definitiva sin pago y el negocio no podía elegir cómo cobrar.

#### Escenario: Jugador con política de seña
- Dado un negocio con política seña, conexión vigente, `depositPercent` 30 y una cancha con `pricePerSlot` 1000
- Cuando un jugador reserva un turno libre
- Entonces responde 201 y la reserva queda `PENDING`, con `totalPrice` 1000, `depositAmount` 300 y `expiresAt` 15 minutos después de la creación

#### Escenario: Jugador con política de total online
- Dado un negocio con política total online, conexión vigente y una cancha con `pricePerSlot` 1000
- Cuando un jugador reserva un turno libre
- Entonces la reserva queda `PENDING` con `depositAmount` 1000 y `expiresAt` definido

#### Escenario: Jugador con pago en el lugar
- Dado un negocio con política pago en el lugar y sin conexión de Mercado Pago
- Cuando un jugador reserva un turno libre
- Entonces responde 201 y la reserva queda `CONFIRMED`, con `depositAmount` y `expiresAt` nulos

#### Escenario: Política online sin Mercado Pago
- Dado un negocio con política seña sin conexión vigente y un turno libre
- Cuando un jugador pide la reserva
- Entonces responde 503 con "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.", no se crea la reserva y el turno sigue libre

#### Escenario: Plataforma sin configurar
- Dado un negocio con política total online y `MERCADOPAGO_CLAVE_CIFRADO` vacía
- Cuando un jugador pide un turno libre
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se crea la reserva

#### Escenario: Turno inválido antes que la conexión
- Dado un negocio con política seña sin conexión vigente y un turno que empieza dentro de 30 minutos
- Cuando un jugador lo pide
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio.", no 503

#### Escenario: Pendiente con cuenta sin pagar
- Dada una reserva de un jugador `PENDING` con `expiresAt` ya pasado
- Cuando otro pedido reserva el mismo turno
- Entonces la reserva vencida pasa a `EXPIRED` (RES-026) y el pedido nuevo se crea

#### Escenario: Dueño que reserva como jugador
- Dado un usuario `DUENO` en un negocio con política seña y conexión vigente
- Cuando reserva con `POST /bookings`
- Entonces la reserva nace `PENDING`: la política depende de la vía y no del rol

### RES-038: Tope de reservas PENDING por cuenta

En un negocio con política online, el sistema DEBE limitar las reservas `PENDING` vigentes (no vencidas) de una misma cuenta dentro de ese negocio con el mismo tope que RES-031 (2 por defecto). Si la cuenta ya alcanzó el tope, DEBE responder 429 con un mensaje propio y NO DEBE crear la reserva. Las reservas de otros negocios, las vencidas, `EXPIRED`, `CONFIRMED`, `CANCELLED` y `COMPLETED` NO DEBEN contar. El tope de la cuenta y el del teléfono de invitado (RES-031) se cuentan por separado, aunque el teléfono de la cuenta coincida con el `guestPhone`. El tope NO DEBE poder superarse con pedidos concurrentes, tampoco entre canchas distintas del negocio.

Motivo: la ruta del jugador no tenía ningún tope y permitía acaparar turnos.

#### Escenario: Tope alcanzado
- Dada una cuenta con 2 reservas `PENDING` vigentes en el negocio A, con política seña
- Cuando pide una tercera en A
- Entonces responde 429 y no se crea la reserva

#### Escenario: Una vencida no cuenta
- Dada una cuenta con 1 `PENDING` vigente y 1 vencida en A
- Cuando pide otra en A
- Entonces responde 201

#### Escenario: Tope independiente por negocio
- Dada una cuenta con 2 `PENDING` vigentes en A
- Cuando pide una reserva en B
- Entonces las reservas de A no consumen el tope de B

#### Escenario: Pedidos concurrentes
- Dada una cuenta sin reservas en A que envía 5 pedidos simultáneos por turnos libres de distintas canchas
- Cuando se procesan
- Entonces como máximo 2 crean una reserva

### RES-039: Tope de reservas futuras con pago en el lugar

En un negocio con política pago en el lugar, el sistema DEBE permitir como máximo 2 reservas futuras activas por titular y negocio en las vías públicas; el tope DEBE ser configurable (valor por defecto: 2), con independencia del de RES-031. El titular es la cuenta (reserva del jugador) o el `guestPhone` normalizado (reserva de invitado), y cada uno se cuenta por separado: las reservas de una cuenta no consumen el cupo de un teléfono de invitado ni a la inversa, aunque el número coincida. Cuenta toda reserva de ese titular en ese negocio que esté `CONFIRMED`, o `PENDING` no vencida, y que todavía no haya empezado según el ahora del negocio (RES-004), cualquiera sea la política con la que nació. NO DEBEN contar las reservas ya iniciadas, `COMPLETED`, `CANCELLED`, `EXPIRED` ni las de otros negocios. Si el titular ya alcanzó el tope, DEBE responder 429 con un mensaje propio y NO DEBE crear la reserva. El tope NO DEBE poder superarse con pedidos concurrentes, tampoco entre canchas distintas del negocio. La carga manual del dueño NO está sujeta a este tope.

Motivo: sin pago previo, este tope es lo único que impide acaparar turnos.

#### Escenario: Tercera reserva de una cuenta
- Dada una cuenta con 2 reservas `CONFIRMED` futuras en un negocio con pago en el lugar
- Cuando pide una tercera
- Entonces responde 429 y no se crea la reserva

#### Escenario: Tercera reserva de un invitado
- Dado un teléfono con 2 reservas `CONFIRMED` futuras en ese negocio
- Cuando un invitado pide otra con el mismo número escrito con espacios y guiones
- Entonces responde 429 y no se crea la reserva

#### Escenario: Cuenta e invitado por separado
- Dada una cuenta con 2 reservas `CONFIRMED` futuras y un teléfono igual al suyo sin reservas de invitado
- Cuando un invitado reserva con ese teléfono
- Entonces responde 201

#### Escenario: Pendiente nacida con otra política
- Dada una cuenta con 1 `CONFIRMED` futura y 1 `PENDING` vigente futura creada cuando la política era seña
- Cuando pide una reserva con la política ya cambiada a pago en el lugar
- Entonces responde 429

#### Escenario: El turno iniciado libera el cupo
- Dado el ahora del negocio `2030-01-15T16:00:00.000Z` y una cuenta con dos reservas `CONFIRMED` con `startTime` `2030-01-15T16:00:00.000Z` y `2030-01-15T18:00:00.000Z`
- Cuando pide otra reserva futura
- Entonces responde 201

#### Escenario: Canceladas y completadas no cuentan
- Dada una cuenta con reservas futuras `CANCELLED` y una `COMPLETED`, y 1 sola `CONFIRMED` futura
- Cuando pide otra
- Entonces responde 201

### RES-040: Denominación del monto en la página del invitado

La página `/reserva/:codigo` (RES-034) DEBE denominar el monto en línea según la reserva: como seña cuando `depositAmount` es menor que `totalPrice`, y como pago del turno cuando es igual. La misma denominación DEBE usarse en la cuenta regresiva, el botón de pago, el aviso de vencimiento y la advertencia de devolución, y prevalece sobre las menciones a la seña de RES-034. Una reserva sin `depositAmount` (pago en el lugar) NO DEBE mostrar seña, cuenta regresiva ni botón de pago; DEBE indicar que se paga en el lugar mientras está `CONFIRMED`, y conserva la posibilidad de cancelar.

Motivo: la página hablaba siempre de seña, también cuando se cobra el total o nada en línea.

#### Escenario: Total online
- Dada una reserva `PENDING` con `totalPrice` 1000 y `depositAmount` 1000
- Cuando se abre su página
- Entonces el monto y el botón de pago no mencionan la palabra "seña"

#### Escenario: Seña
- Dada una reserva `PENDING` con `totalPrice` 1000 y `depositAmount` 300
- Cuando se abre su página
- Entonces el monto de 300 se muestra como seña

#### Escenario: Pago en el lugar
- Dada una reserva de invitado `CONFIRMED` sin `depositAmount`
- Cuando se abre su página
- Entonces se indica que se paga en el lugar, sin botón de pago ni cuenta regresiva, y con el botón de cancelación

### RES-041: Pedido de bloqueo de turnos

El sistema DEBE permitir al `DUENO` y a un `EMPLEADO` con el permiso `BLOQUEAR_TURNOS` (AUT-042) pedir el bloqueo de turnos de las canchas del negocio con un cuerpo común a la vista previa (RES-042, `POST /api/v1/bookings/admin/bloqueos/vista-previa`) y a la creación (RES-043, `POST /api/v1/bookings/admin/bloqueos`). Las dos rutas DEBEN exigir token válido y rol `DUENO` o `EMPLEADO` (401 sin token o con token inválido o vencido; 403 para `JUGADOR`, `SUPER_ADMIN` y un `EMPLEADO` sin `BLOQUEAR_TURNOS`, RES-017) y el negocio SIEMPRE sale del token, nunca del cuerpo.

El cuerpo DEBE tener:

- `fecha`: fecha base `YYYY-MM-DD`, una fecha de calendario que exista.
- `turnos`: arreglo de uno o más elementos `{ idCancha, horaInicio }`, con `idCancha` UUID y `horaInicio` texto `HH:MM` de 24 horas, múltiplo de 15 minutos. Un mismo par `idCancha` y `horaInicio` NO DEBE repetirse. Cada elemento identifica el turno de esa cancha que empieza a esa hora en el día calendario de `fecha` (CAN-022).
- `nota`: opcional, texto de hasta 200 caracteres. Se guarda sin espacios sobrantes al principio y al final; un texto vacío o solo de espacios equivale a no enviar nota (el bloqueo queda con `nota` nula).
- `repeticion`: opcional, `{ tipo, hasta, cantidad }` con `tipo` `NINGUNA`, `SEMANAL` o `DIARIA`; sin `repeticion`, rige `NINGUNA`. Con `SEMANAL`, el pedido incluye `fecha` y las fechas siguientes que caen el mismo día de la semana, de 7 en 7 días. Con `DIARIA`, incluye `fecha` y cada día siguiente. Con `SEMANAL` o `DIARIA` DEBE indicarse el fin de la repetición con exactamente uno de estos campos: `hasta` (`YYYY-MM-DD`; es la última fecha posible, inclusive) o `cantidad` (entero mayor o igual que 1: la cantidad total de fechas, contando `fecha`). Con `NINGUNA` NO DEBE enviarse `hasta` ni `cantidad`.

Las fechas del pedido son `fecha` y sus repeticiones. El turno equivalente de una cancha en cada fecha del pedido es el turno que empieza a la misma `horaInicio` según el horario de esa fecha (CAN-022), con el fin que le corresponde en esa fecha, aunque su duración sea distinta a la de la fecha base. Si en una fecha no existe un turno que empiece a esa hora (día cerrado, fuera de horario, otra alineación), no hay turno equivalente: se informa como omitido (RES-042) y no es un error. Los "turnos del pedido" son los turnos equivalentes que existen, en todas las fechas, sumados todas las canchas y horas; los inexistentes no cuentan.

DEBE responder 400, sin leer ni escribir ningún dato de reservas, con la lista `errors` con el campo que falla (formato de CAN-003), en estos casos:

- Falta un campo obligatorio, `fecha` no es una fecha de calendario que exista, `turnos` está vacío o repite un par, `idCancha` no es un UUID, o `horaInicio` no tiene el formato `HH:MM` válido: "El pedido de bloqueo no es válido.", en el campo que falla.
- `turnos` tiene más de 200 elementos: "El pedido no puede seleccionar más de 200 turnos a la vez.", en el campo `turnos`. Es un tope técnico sobre el tamaño del cuerpo, distinto del tope de 200 turnos reales del pedido (más abajo): se aplica a la cantidad de elementos de `turnos` (pares cancha y hora seleccionados) antes de leer ningún dato y de expandir las fechas, con otro mensaje, y no depende de las repeticiones ni de que los turnos existan.
- `horaInicio` no es múltiplo de 15 minutos: "La hora debe ser múltiplo de 15 minutos.".
- `nota` supera los 200 caracteres: "La nota no puede superar los 200 caracteres.".
- `tipo` es `SEMANAL` o `DIARIA` y no se envía ni `hasta` ni `cantidad`, o se envían los dos: "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos.", en el campo `repeticion`.
- `tipo` es `NINGUNA` y se envía `hasta` o `cantidad`: "Sin repetición no se indica una fecha final ni una cantidad.".
- `hasta` es anterior a `fecha`, o `cantidad` no es un entero mayor o igual que 1: "La fecha final no puede ser anterior a la fecha del bloqueo." y "La cantidad de repeticiones debe ser un entero mayor que 0.", respectivamente.
- El fin de la repetición (`hasta`, o la última fecha que resulta de `cantidad`) es posterior a `fecha` más 12 meses de calendario (el 31 de enero más 12 meses es el 31 de enero siguiente; si ese día no existe en el mes de destino, se toma el último día del mes): "El bloqueo no puede extenderse más de 12 meses.". Con `hasta`, la comprobación usa `hasta` tal como se envió, aunque la última repetición caiga antes.

Una vez validado el cuerpo, la cancha de cada elemento DEBE buscarse por su id y por el negocio del token a la vez: si alguna pertenece a otro negocio o no existe, DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin crear ni modificar nada (NEG-010). Una cancha inactiva NO se puede bloquear: DEBE responder 400 con "La cancha no está disponible.". Con las canchas verificadas, si los turnos del pedido superan 200, DEBE responder 400 con "El pedido no puede superar los 200 turnos.", sin crear nada.

Motivo: el empleado con ese acceso bloquea turnos como parte de la operación diaria.
(Previously: solo un `DUENO` podía pedir un bloqueo.)

#### Escenario: Empleado sin el permiso
- Dado un empleado activo sin `BLOQUEAR_TURNOS`
- Cuando llama a la vista previa o a la creación
- Entonces responde 403 y no se lee ni se escribe ninguna reserva

#### Escenario: Pedido válido sin repetición
- Dado un `DUENO` o un empleado con `BLOQUEAR_TURNOS` y una cancha activa de su negocio con un turno de 20:00 a 21:00 el 2030-02-12
- Cuando envía `fecha` "2030-02-12", `turnos` con ese turno (`horaInicio` "20:00") y sin `repeticion`
- Entonces el cuerpo es válido (la vista previa y la creación lo procesan)

#### Escenario: Sin token o sin rol del personal
- Dado un pedido sin token, o con un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a cualquiera de las dos rutas
- Entonces responde 401 sin token y 403 a los otros roles, y no se lee ni se escribe nada

#### Escenario: Fecha inexistente
- Dado un `DUENO`
- Cuando envía `fecha` "2030-02-31"
- Entonces responde 400 con `errors` que incluye el campo `fecha`

#### Escenario: Hora que no es múltiplo de 15
- Dado un elemento de `turnos` con `horaInicio` "20:10"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe ser múltiplo de 15 minutos." y no se crea nada

#### Escenario: Turnos vacío o repetido
- Dado un cuerpo con `turnos` vacío, o con el mismo par `idCancha` y `horaInicio` dos veces
- Cuando el dueño lo envía
- Entonces responde 400 con `errors` que incluye el campo `turnos`

#### Escenario: Más de 200 elementos en `turnos`
- Dado un cuerpo con 201 elementos distintos en `turnos`
- Cuando el dueño lo envía (a la vista previa o a la creación)
- Entonces responde 400 con "El pedido no puede seleccionar más de 200 turnos a la vez." en el campo `turnos`, sin leer ni escribir ningún dato de reservas; con 200 elementos distintos el cuerpo pasa esta validación

#### Escenario: Nota de 200 caracteres
- Dada una nota de exactamente 200 caracteres
- Cuando el dueño crea el bloqueo
- Entonces el pedido es válido; con 201 caracteres responde 400 con "La nota no puede superar los 200 caracteres."

#### Escenario: Nota vacía
- Dada una nota de solo espacios
- Cuando el dueño crea el bloqueo
- Entonces el bloqueo queda con `nota` nula

#### Escenario: Repetición sin fin
- Dado `tipo` `SEMANAL` sin `hasta` ni `cantidad`
- Cuando el dueño lo envía
- Entonces responde 400 con "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos." en el campo `repeticion` y no se crea nada

#### Escenario: Repetición con dos fines
- Dado `tipo` `DIARIA` con `hasta` y `cantidad`
- Cuando el dueño lo envía
- Entonces responde 400 con el mismo mensaje

#### Escenario: Sin repetición con fin
- Dado `tipo` `NINGUNA` con `cantidad` 3
- Cuando el dueño lo envía
- Entonces responde 400 con "Sin repetición no se indica una fecha final ni una cantidad."

#### Escenario: Fin anterior a la fecha base
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `hasta` "2030-02-05"
- Cuando el dueño lo envía
- Entonces responde 400 con "La fecha final no puede ser anterior a la fecha del bloqueo."

#### Escenario: Cantidad inválida
- Dado `tipo` `SEMANAL` con `cantidad` 0
- Cuando el dueño lo envía
- Entonces responde 400 con "La cantidad de repeticiones debe ser un entero mayor que 0."

#### Escenario: Exactamente 12 meses
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `hasta` "2031-02-12"
- Cuando el dueño lo envía
- Entonces el cuerpo es válido (el 12 de febrero de 2031 es el último `hasta` posible); con `hasta` "2031-02-13" responde 400 con "El bloqueo no puede extenderse más de 12 meses." aunque la última repetición semanal caiga antes

#### Escenario: Cantidad que pasa de 12 meses
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `cantidad` 60 (la última fecha cae unos 14 meses después)
- Cuando el dueño lo envía
- Entonces responde 400 con "El bloqueo no puede extenderse más de 12 meses." y no se crea nada

#### Escenario: Exactamente 200 turnos
- Dada una cancha con turnos de 60 minutos de 08:00 a 22:00 todos los días, `fecha` "2030-02-12", 4 turnos seleccionados, `tipo` `DIARIA` y `cantidad` 50
- Cuando el dueño lo envía
- Entonces el pedido es válido (4 por 50, 200 turnos del pedido); con `cantidad` 51 responde 400 con "El pedido no puede superar los 200 turnos." y no se crea nada

#### Escenario: Los turnos inexistentes no cuentan para el tope
- Dado un pedido `SEMANAL` por 52 fechas con 4 turnos (208 combinaciones), de los cuales 1 no existe en el horario en 26 de las fechas (182 turnos equivalentes que existen)
- Cuando el dueño lo envía
- Entonces el pedido es válido: el tope de 200 se mide sobre los turnos equivalentes que existen y no sobre el producto de fechas por turnos

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha de B
- Cuando el dueño o un empleado de A envía un turno de esa cancha, aun combinado con canchas propias
- Entonces responde 404 con "Cancha no encontrada" y no se crea ningún bloqueo en ninguna de las canchas

#### Escenario: Cancha inexistente
- Dado un UUID que no corresponde a ninguna cancha
- Cuando el dueño envía un turno de esa cancha
- Entonces responde 404 con "Cancha no encontrada", la misma respuesta que para una cancha de otro negocio

#### Escenario: Cancha inactiva
- Dada una cancha inactiva del negocio
- Cuando el dueño envía un turno de esa cancha
- Entonces responde 400 con "La cancha no está disponible." y no se crea nada

### RES-042: Vista previa del bloqueo de turnos

El sistema DEBE devolver con `POST /api/v1/bookings/admin/bloqueos/vista-previa` (cuerpo, validación y acceso de RES-041: `DUENO` o `EMPLEADO` con `BLOQUEAR_TURNOS`) el resultado que tendría la creación (RES-043) sin crear ningún bloqueo: 200 con `{ aBloquear, omitidos }`, donde `aBloquear` es la cantidad de turnos del pedido que se bloquearían y `omitidos` la lista de los turnos candidatos que no se bloquearían, cada uno con `idCancha`, `fecha` (`YYYY-MM-DD`), `horaInicio` (`HH:MM`) y `motivo`, ordenada por `fecha`, luego `horaInicio` y luego `idCancha` ascendentes. Un turno candidato es el de cada cancha seleccionada en cada fecha del pedido, exista o no. El `motivo` DEBE ser uno de:

- `FUERA_DE_HORARIO`: en esa fecha no existe un turno de esa cancha que empiece a esa hora (RES-041).
- `YA_INICIADO`: el turno equivalente ya empezó según el ahora del negocio (solo puede ocurrir en las fechas de hoy o anteriores).
- `OCUPADO_POR_RESERVA`: el intervalo del turno se solapa con una reserva de la cancha con estado distinto de `CANCELLED` y `EXPIRED` (RES-007), sin contar una `PENDING` vencida (RES-026), que no ocupa el turno.
- `OCUPADO_POR_BLOQUEO`: el intervalo se solapa solo con bloqueos. Si se solapa con una reserva y con un bloqueo, el motivo es `OCUPADO_POR_RESERVA`.

Cuando a un turno candidato le corresponden varios motivos, DEBE informarse un solo motivo: el primero de este orden de precedencia: `FUERA_DE_HORARIO`, `YA_INICIADO`, `OCUPADO_POR_RESERVA`, `OCUPADO_POR_BLOQUEO`. Un turno candidato aparece una sola vez en `omitidos`. Los turnos candidatos duplicados del pedido (el mismo `idCancha`, `fecha` y `horaInicio` obtenido más de una vez al expandir las fechas) se cuentan una sola vez y NO se informan como omitidos.

La vista previa NO DEBE crear, modificar ni borrar ningún bloqueo ni ninguna reserva (la liberación normal de las `PENDING` vencidas de RES-026 no cuenta como modificación). Un turno que no empieza a esa hora pero se solapa con la parte de otro turno (por ejemplo, una reserva de 90 minutos sobre un turno de 60) cuenta como ocupado. El resultado es una fotografía: la creación vuelve a calcularlo (RES-043). Con todos los turnos ocupados u omitidos, `aBloquear` es 0 y responde 200.

Motivo: el empleado con ese acceso bloquea turnos como parte de la operación diaria.
(Previously: la vista previa era solo del `DUENO`.)

#### Escenario: Vista previa sin el permiso
- Dado un empleado activo sin `BLOQUEAR_TURNOS`
- Cuando pide la vista previa de un turno libre
- Entonces responde 403 sin `aBloquear` ni `omitidos`

#### Escenario: Todo libre
- Dada una cancha con turnos de 60 minutos, libre el 2030-02-12 de 20:00 a 22:00
- Cuando el dueño o un empleado pide la vista previa de los turnos de las 20:00 y las 21:00 sin repetición
- Entonces responde 200 con `aBloquear` 2 y `omitidos` vacío, y no existe ningún bloqueo nuevo

#### Escenario: Semanal con un turno ocupado
- Dada una cancha con una reserva `CONFIRMED` de 20:00 a 21:00 el 2030-02-26
- Cuando el dueño pide la vista previa del turno de las 20:00 del 2030-02-12, `SEMANAL` con `cantidad` 4 (12/02, 19/02, 26/02 y 05/03)
- Entonces responde 200 con `aBloquear` 3 y `omitidos` con un elemento de `fecha` "2030-02-26", `horaInicio` "20:00" y `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Turno ocupado por otro bloqueo
- Dado un bloqueo existente de la misma cancha el 2030-02-19 a las 20:00
- Cuando el dueño pide la vista previa de ese turno con repetición semanal
- Entonces la fecha del 19 figura en `omitidos` con `motivo` `OCUPADO_POR_BLOQUEO`

#### Escenario: Turno inexistente en una fecha repetida
- Dada una cancha con turnos de 60 minutos de 18:00 a 23:00 los lunes a viernes y sábado cerrado
- Cuando el dueño pide la vista previa del turno de las 20:00 de un viernes con repetición `DIARIA` por 3 fechas (viernes, sábado y domingo con horario por defecto)
- Entonces el sábado figura en `omitidos` con `motivo` `FUERA_DE_HORARIO`, el domingo se bloquearía si existe el turno de las 20:00, y no es un error

#### Escenario: Turno ya iniciado
- Dado el ahora del negocio `2030-02-12T21:30:00.000Z` y el turno de las 20:00 de ese día
- Cuando el dueño lo incluye en el pedido con fecha base el 12
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` y las fechas futuras de la repetición se evalúan normalmente

#### Escenario: Pendiente vencida no ocupa
- Dada una reserva `PENDING` de invitado con `expiresAt` en el pasado que el barrido aún no pasó a `EXPIRED`
- Cuando el dueño pide la vista previa de ese turno
- Entonces el turno cuenta en `aBloquear` y no figura en `omitidos`

#### Escenario: Reserva de otra duración
- Dada una reserva `CONFIRMED` de 20:00 a 21:30 en una cancha con turnos de 60 minutos
- Cuando el dueño pide la vista previa del turno de las 21:00
- Entonces figura en `omitidos` con `motivo` `OCUPADO_POR_RESERVA` (el turno de 21:00 a 22:00 se solapa con la reserva)

#### Escenario: Precedencia entre fuera de horario y ya iniciado
- Dada una fecha de hoy en que el turno de las 07:00 no existe en el horario de la cancha (abre a las 10:00) y el ahora del negocio es las 09:00
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` (no `YA_INICIADO`)

#### Escenario: Precedencia entre fuera de horario y ocupado
- Dada una reserva `CONFIRMED` de 20:00 a 21:30 en una cancha con turnos de 60 minutos y el turno pedido de las 20:30, que no existe en el horario
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` (no `OCUPADO_POR_RESERVA`)

#### Escenario: Precedencia entre ya iniciado y ocupado por reserva
- Dados el ahora del negocio `2030-02-12T21:30:00.000Z` y una reserva `CONFIRMED` del turno de las 20:00 de ese día
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` (no `OCUPADO_POR_RESERVA`)

#### Escenario: Precedencia entre ya iniciado y ocupado por bloqueo
- Dados el mismo ahora y un bloqueo del turno de las 20:00 de ese día
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` (no `OCUPADO_POR_BLOQUEO`)

#### Escenario: Precedencia entre ocupado por reserva y ocupado por bloqueo
- Dado un turno futuro que se solapa con una reserva `CONFIRMED` y con un bloqueo
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura una sola vez en `omitidos` con `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Turno candidato duplicado
- Dado un pedido cuya expansión obtiene dos veces el mismo turno (misma cancha, misma fecha y misma `horaInicio`), por ejemplo por filas de horario superpuestas cargadas por SQL
- Cuando el dueño pide la vista previa
- Entonces ese turno cuenta una sola vez en `aBloquear` y no figura en `omitidos`

#### Escenario: Sin turnos libres
- Dado un pedido cuyos turnos están todos ocupados
- Cuando el dueño pide la vista previa
- Entonces responde 200 con `aBloquear` 0 y todos los turnos en `omitidos`

#### Escenario: La vista previa no escribe
- Dado un pedido válido con turnos libres
- Cuando el dueño pide la vista previa varias veces
- Entonces no se crea ningún bloqueo y la disponibilidad de esos turnos no cambia

### RES-043: Creación de bloqueos en lote, omitiendo los ocupados

El sistema DEBE crear con `POST /api/v1/bookings/admin/bloqueos` (cuerpo, validación y acceso de RES-041: `DUENO` o `EMPLEADO` con `BLOQUEAR_TURNOS`) un bloqueo por cada turno del pedido que esté libre, y omitir los demás (los mismos motivos que RES-042, con el mismo orden de precedencia), sin cancelar, mover ni modificar nunca una reserva ni un bloqueo existente. Cada bloqueo creado DEBE tener: estado `BLOCKED`, `userId` el de la cuenta autenticada que lo crea, el negocio de la cancha, `startTime` y `endTime` del turno equivalente de su fecha (CAN-022), `totalPrice` 0, sin monto en línea, sin vencimiento, `nota` la del pedido (o nula) y, cuando `repeticion.tipo` no es `NINGUNA`, el mismo `serieId` (un UUID nuevo por pedido) en todos los bloqueos creados por ese pedido, en todas las canchas y fechas; con `NINGUNA`, `serieId` nulo.

La escritura DEBE hacerse por cancha, dentro del bloqueo de esa cancha (RES-008), recalculando dentro de la transacción qué turnos están ocupados (lo que estaba libre al ver la grilla o la vista previa pudo ocuparse después) y creando los libres de esa cancha en una sola operación, de modo que es atómica dentro de cada cancha: o se crean todos los bloqueos libres de la cancha o ninguno. NO es atómica entre canchas. Un solape resuelto por la restricción de la base de datos (RES-009) NO DEBE producir un error: el turno se informa como omitido, con el motivo `OCUPADO_POR_RESERVA` u `OCUPADO_POR_BLOQUEO` según lo que lo ocupe cuando pueda determinarse y, si no, `OCUPADO_POR_RESERVA`, y el pedido sigue con las demás canchas. Si la escritura de una cancha falla por un error inesperado, DEBE responder 500, NO DEBE quedar ningún bloqueo parcial de esa cancha, y los bloqueos de las canchas que ya se escribieron se conservan (se ven en la grilla). Antes de calcular, una `PENDING` vencida deja de ocupar el turno (RES-026).

DEBE responder 201 con `{ serieId, creados, omitidos }` cuando se creó al menos un bloqueo, y 200 con el mismo cuerpo (`serieId` nulo, `creados` vacío) cuando todos se omitieron. `creados` es la lista de `{ id, idCancha, startTime, endTime }` de lo creado, ordenada por `startTime` y luego `idCancha`; `omitidos` tiene la forma y el orden de RES-042, calculados con el estado de la base dentro de la transacción de cada cancha.

Motivo: el empleado bloquea turnos; el bloqueo queda a nombre de quien lo crea.
(Previously: la creación era solo del `DUENO` y el `userId` era siempre el suyo.)

#### Escenario: Un turno sin repetición
- Dado un `DUENO` y el turno de las 20:00 a 21:00 libre el 2030-02-12 en una cancha de su negocio
- Cuando crea el bloqueo con la nota "Torneo" y sin repetición
- Entonces responde 201 con `serieId` nulo, un elemento en `creados` y `omitidos` vacío, y el bloqueo queda `BLOCKED` con `userId` del dueño, `totalPrice` 0, `nota` "Torneo", `startTime` `2030-02-12T20:00:00.000Z` y `endTime` `2030-02-12T21:00:00.000Z`

#### Escenario: Creación sin el permiso
- Dado un empleado activo sin `BLOQUEAR_TURNOS`
- Cuando intenta crear un bloqueo sobre un turno libre
- Entonces responde 403 y el turno sigue libre

#### Escenario: Bloqueo creado por un empleado
- Dado un empleado activo con `BLOQUEAR_TURNOS` y un turno libre de su negocio
- Cuando crea el bloqueo
- Entonces responde 201, el bloqueo queda con el `userId` del empleado y con el negocio de la cancha, y el dueño lo ve en la agenda

#### Escenario: Rectángulo de dos canchas y tres horas
- Dadas dos canchas con turnos de 60 minutos libres el 2030-02-12 de 19:00 a 22:00
- Cuando el dueño crea el bloqueo de los 6 turnos sin repetición
- Entonces responde 201 con 6 elementos en `creados` y los 6 turnos quedan ocupados en la disponibilidad pública

#### Escenario: Repetición semanal
- Dado el turno de las 20:00 libre en las cuatro fechas 12/02, 19/02, 26/02 y 05/03 de 2030
- Cuando el dueño lo bloquea con `SEMANAL` y `cantidad` 4
- Entonces responde 201 con 4 elementos en `creados`, todos con el mismo `serieId` (devuelto en la respuesta), y los turnos de las fechas intermedias (13/02 a 18/02) siguen libres

#### Escenario: Repetición diaria con `hasta`
- Dado `DIARIA` con `fecha` "2030-02-12" y `hasta` "2030-02-14"
- Cuando el dueño bloquea el turno de las 20:00 libre esos tres días
- Entonces se crean 3 bloqueos, uno por día, con el mismo `serieId`

#### Escenario: Omitir un turno ocupado
- Dada una reserva `CONFIRMED` de las 20:00 del 2030-02-26 en esa cancha
- Cuando el dueño bloquea ese turno con `SEMANAL` y `cantidad` 4 desde el 12/02
- Entonces responde 201 con 3 elementos en `creados` y uno en `omitidos` con `fecha` "2030-02-26", `horaInicio` "20:00" y `motivo` `OCUPADO_POR_RESERVA`, y la reserva del 26 sigue `CONFIRMED` sin cambios (estado, monto, pagos y titular)

#### Escenario: Nunca se cancela una reserva
- Dada una reserva `CONFIRMED` con seña pagada en uno de los turnos del pedido
- Cuando el dueño crea el lote
- Entonces el turno de esa reserva figura en `omitidos`, la reserva y su pago no cambian y no se llama a Mercado Pago

#### Escenario: Turno ocupado entre la vista previa y la creación
- Dada una vista previa con `aBloquear` 4 y una reserva de invitado creada después sobre uno de esos turnos
- Cuando el dueño confirma la creación
- Entonces responde 201 con 3 elementos en `creados` y ese turno en `omitidos` con `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Solape detectado por la base de datos
- Dados dos pedidos concurrentes que bloquean el mismo turno libre
- Cuando se procesan
- Entonces exactamente uno crea el bloqueo, el otro lo informa en `omitidos` (con `motivo` `OCUPADO_POR_BLOQUEO`), ninguno responde 409 ni 500 y no hay deadlocks

#### Escenario: Solape rechazado por la restricción de la base
- Dado un turno libre del pedido que la restricción de no solape de la base rechaza durante la escritura de su cancha
- Cuando el dueño crea el pedido
- Entonces ese turno figura en `omitidos` con `OCUPADO_POR_RESERVA` u `OCUPADO_POR_BLOQUEO` según lo que lo ocupe, no responde 409 ni 500 y no queda ningún bloqueo parcial de esa cancha

#### Escenario: Todo ocupado
- Dado un pedido cuyos turnos están todos ocupados
- Cuando el dueño lo crea
- Entonces responde 200 con `serieId` nulo, `creados` vacío y todos los turnos en `omitidos`, y no se crea ningún bloqueo

#### Escenario: Turno ya iniciado de la fecha base
- Dado el ahora del negocio `2030-02-12T21:30:00.000Z` y el turno de las 20:00 de ese día
- Cuando el dueño lo bloquea con fecha base el 12
- Entonces responde 200 con el turno en `omitidos` con `motivo` `YA_INICIADO` y no se crea el bloqueo

#### Escenario: Turno fuera del horario de una fecha repetida
- Dada una cancha que cierra los domingos
- Cuando el dueño bloquea un turno con `DIARIA` desde un sábado por 3 días
- Entonces el domingo figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` y no se crea un bloqueo fuera del horario

#### Escenario: Turno de madrugada
- Dada una cancha con el viernes de 18:00 a 01:00 con turnos de 60 minutos
- Cuando el dueño bloquea el turno de las 00:00 del sábado (`fecha` el sábado, `horaInicio` "00:00")
- Entonces el bloqueo queda con `startTime` a las 00:00 del sábado y pertenece al sábado calendario

#### Escenario: Atomicidad por cancha
- Dado un pedido de dos canchas en que la escritura de la segunda falla por un error inesperado
- Cuando el dueño lo envía
- Entonces responde 500, la segunda cancha no queda con ningún bloqueo del pedido y los bloqueos de la primera se conservan

#### Escenario: Nota solo del personal
- Dado un bloqueo con la nota "Mantenimiento"
- Cuando un jugador consulta la disponibilidad pública o sus reservas
- Entonces no ve la nota ni el estado; la nota solo la ve el personal del negocio en la agenda (RES-013)

#### Escenario: Sobre un turno ocupado por una pendiente vencida
- Dada una reserva `PENDING` con `expiresAt` en el pasado sobre el turno
- Cuando el dueño lo bloquea
- Entonces se crea el bloqueo (la vencida no ocupa el turno)

### RES-044: Liberación de bloqueos

El sistema DEBE permitir al `DUENO` y a un `EMPLEADO` con `BLOQUEAR_TURNOS` (AUT-042) liberar bloqueos de su negocio borrándolos, por turno con `DELETE /api/v1/bookings/admin/bloqueos/:id` o, desde un turno elegido y hacia adelante, con `DELETE /api/v1/bookings/admin/bloqueos/:id/serie`. Ambas rutas DEBEN exigir token válido y rol `DUENO` o `EMPLEADO` (401 y 403 como RES-017) y validar el `id` como UUID (400 con el campo `id`, CAN-015, después de verificar token y rol). El dueño y cualquier empleado con ese permiso pueden liberar un bloqueo del negocio, lo haya creado quien lo haya creado; un empleado sin él recibe 403.

- Liberar por turno DEBE borrar solo el bloqueo indicado.
- Liberar desde el turno elegido DEBE borrar el bloqueo indicado y todos los bloqueos del mismo `serieId`, de la misma cancha y de la misma hora de inicio (`HH:MM`) cuyo `startTime` sea posterior al del turno elegido. Si el bloqueo indicado no tiene `serieId` (se creó sin repetición), DEBE borrar solo ese bloqueo. NO DEBE borrar bloqueos de la misma serie de otras canchas ni de otras horas de inicio, ni de fechas anteriores al turno elegido.

Solo DEBEN poder liberarse turnos futuros: si el bloqueo indicado ya empezó según el ahora del negocio (`startTime` menor o igual), DEBE responder 409 con "El turno ya empezó y no se puede liberar." sin borrar nada. Como los siguientes del turno elegido son posteriores a él, todos son futuros. Los bloqueos ya iniciados quedan como registro.

Ambas rutas DEBEN responder 200 con `{ liberados }`, la cantidad de bloqueos borrados (1 por turno; 1 o más por serie). La lectura y el borrado DEBEN ejecutarse dentro del bloqueo de la cancha (RES-008), y solo DEBEN borrar filas con estado `BLOCKED`. El bloqueo DEBE buscarse por su id, por el negocio del token y por estado `BLOCKED` a la vez: si no existe, pertenece a otro negocio o no es un bloqueo (una reserva, aunque sea del propio negocio), DEBE responder 404 con "Bloqueo no encontrado.", con la misma respuesta en los tres casos y sin modificar nada (NEG-010). Tras la liberación el turno DEBE quedar disponible (CAN-006) y reservable. DEBE registrarse en el log de la aplicación quién liberó (el id de la cuenta autenticada) y qué (los ids liberados o el `serieId` y la cantidad); el borrado es físico y no deja fila en la base.

Motivo: el empleado también deshace un bloqueo suelto o lo que resta de una serie.
(Previously: la liberación era solo del `DUENO` y el log registraba su id.)

#### Escenario: Liberar un turno
- Dado un bloqueo futuro del negocio
- Cuando el dueño o un empleado con `BLOQUEAR_TURNOS` llama a `DELETE .../bloqueos/:id`
- Entonces responde 200 con `liberados` 1, la fila ya no existe y el turno vuelve a figurar disponible

#### Escenario: Liberar sin el permiso
- Dado un empleado activo sin `BLOQUEAR_TURNOS`, aunque él haya creado el bloqueo antes de perder el permiso
- Cuando llama a cualquiera de las dos rutas
- Entonces responde 403 y el bloqueo se conserva

#### Escenario: Liberar esta y las siguientes de la serie
- Dada una serie semanal de la misma cancha y hora de inicio con 4 bloqueos futuros (12/02, 19/02, 26/02 y 05/03)
- Cuando el dueño llama a `DELETE .../bloqueos/:id/serie` con el id del bloqueo del 19/02
- Entonces responde 200 con `liberados` 3 (19/02, 26/02 y 05/03), el bloqueo del 12/02 se conserva y los turnos liberados vuelven a estar disponibles

#### Escenario: Una serie de varias canchas y horas
- Dado un pedido semanal de 2 canchas y 2 horas de inicio (4 bloqueos por fecha) con el mismo `serieId`
- Cuando el dueño libera "esta y las siguientes" desde el bloqueo de la cancha 1 a las 20:00 de una fecha
- Entonces solo se borran los bloqueos de la cancha 1 a las 20:00 de esa fecha en adelante; los de la otra cancha y los de la otra hora de inicio se conservan

#### Escenario: Un bloqueo sin serie
- Dado un bloqueo creado sin repetición (`serieId` nulo)
- Cuando el dueño llama a `DELETE .../bloqueos/:id/serie`
- Entonces responde 200 con `liberados` 1 y solo se borra ese bloqueo

#### Escenario: Turno ya iniciado
- Dado un bloqueo cuyo `startTime` es anterior al ahora del negocio
- Cuando el personal intenta liberarlo por turno o por serie
- Entonces responde 409 con "El turno ya empezó y no se puede liberar." y la fila se conserva

#### Escenario: Turno que empieza en este momento
- Dado un bloqueo con `startTime` igual al ahora del negocio
- Cuando el dueño intenta liberarlo
- Entonces responde 409 y no se borra

#### Escenario: Los pasados de la serie se conservan
- Dada una serie con bloqueos pasados y futuros
- Cuando el dueño libera "esta y las siguientes" desde un bloqueo futuro
- Entonces los bloqueos pasados y los anteriores al elegido no se borran

#### Escenario: Bloqueo de otro negocio
- Dados los negocios A y B y un bloqueo de B
- Cuando el dueño o un empleado de A llama a cualquiera de las dos rutas con su id
- Entonces responde 404 con "Bloqueo no encontrado." y el bloqueo de B se conserva

#### Escenario: Bloqueo inexistente
- Dado un UUID que no corresponde a ninguna fila
- Cuando el dueño llama a la ruta
- Entonces responde 404 con "Bloqueo no encontrado.", la misma respuesta que para un bloqueo de otro negocio

#### Escenario: Id de una reserva
- Dado el id de una reserva `CONFIRMED` del propio negocio
- Cuando el dueño llama a cualquiera de las dos rutas
- Entonces responde 404 con "Bloqueo no encontrado." y la reserva no se modifica ni se borra

#### Escenario: Identificador mal formado
- Dado un `DUENO` autenticado
- Cuando llama a `DELETE .../bloqueos/abc`
- Entonces responde 400 con `errors` que incluye el campo `id`

#### Escenario: Sin permisos
- Dado un pedido sin token, o con un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a las rutas de liberación
- Entonces responde 401 sin token y 403 a los otros roles, y no se borra nada

#### Escenario: Registro en el log
- Dada una liberación correcta
- Cuando se completa
- Entonces el log de la aplicación registra el id de quien liberó y el id o el `serieId` liberado con la cantidad

#### Escenario: Turno liberado y reservable
- Dado un bloqueo recién liberado
- Cuando un jugador reserva ese turno
- Entonces responde 201

### RES-045: Un bloqueo no es una reserva

El sistema NO DEBE tratar un bloqueo (estado `BLOCKED`) como una reserva en ninguna operación ni vista que no sea la de los bloqueos (RES-041 a RES-044), salvo que ocupa el turno (RES-007, CAN-006). En concreto:

- **Listados.** `GET /bookings/my-bookings` (RES-010) y `GET /bookings/admin/all` (ADM-008) NO DEBEN incluirlo, con o sin filtros de fecha, mes o cancha, ni siquiera el bloqueo cuyo `userId` es el de quien consulta. `GET /bookings/admin/daily` (RES-013) SÍ lo incluye, porque la grilla del día lo muestra (ADM-012).
- **Vistas públicas y del jugador.** Ninguna respuesta que ve el jugador o el invitado (creación, `my-bookings`, cancelación, `/reserva/:codigo`, disponibilidad pública) DEBE incluir `status` `BLOCKED`, `nota` ni `serieId`; el turno bloqueado solo se ve como ocupado (CAN-006). La nota y el `serieId` solo los ve el personal del negocio del bloqueo.
- **Operaciones sobre reservas.** `PATCH /bookings/:id/cancel` sobre un bloqueo responde 404 (RES-011); `PATCH /bookings/admin/:id/status` responde 409 (RES-014); `PUT` y `DELETE /bookings/admin/:id/cobro` responden 409, igual que para toda reserva que no está `CONFIRMED` ni `COMPLETED` (PAG-030, PAG-031). El bloqueo no se cancela, no se cobra y no se marca jugado: solo se libera (RES-044).
- **Topes.** NO DEBE contar para el tope de `PENDING` por teléfono ni por cuenta (RES-031, RES-038) ni para el de reservas futuras con pago en el lugar (RES-039), ni siquiera el de la cuenta que lo creó.
- **Estadísticas.** NO DEBE contar en las métricas, la recaudación ni la ocupación (ADM-004, ADM-005, ADM-026, ADM-037).
- **Link de pago y webhook.** `POST /payments/create-preference` con el id de un bloqueo en `bookingId` responde 404, con la misma respuesta que para una reserva inexistente (no 409), sin crear ninguna preferencia ni llamar a Mercado Pago. El webhook de pagos NO DEBE registrar ningún pago contra un bloqueo (ni crear fila de pago ni cambiar el bloqueo): si un pago aprobado llega con el id de un bloqueo, DEBE dejar un aviso de revisión manual en el log de la aplicación, como para un pago que no se puede asignar a una reserva del negocio, y responder 200 como en ese caso.
- **Pagos tardíos.** Un pago aprobado de una reserva `EXPIRED` cuyo turno quedó bloqueado se trata como turno ocupado por otra reserva: la reserva no se reactiva y el pago queda con motivo `SLOT_TAKEN` (PAG-012, PAG-015).

Motivo: la nota del bloqueo la lee todo el personal del negocio. Además se corrige la forma de la ruta del link de pago: el id viaja en `bookingId`, en el cuerpo.
(Previously: la nota y el `serieId` solo los veía el dueño del negocio del bloqueo, y la ruta del link de pago figuraba como `POST /payments/create-preference/:id`.)

#### Escenario: "Mis reservas" de quien bloquea
- Dado un `DUENO` o un empleado con un bloqueo cargado (cuyo `userId` es el suyo) y una reserva manual
- Cuando consulta `GET /bookings/my-bookings`
- Entonces recibe solo la reserva manual

#### Escenario: Historial del negocio
- Dado un negocio con reservas y bloqueos
- Cuando el dueño o un empleado llama a `GET /bookings/admin/all`, también con `?date=`, `?month=` y `?courtId=` que cubren los bloqueos
- Entonces la lista no contiene ningún bloqueo

#### Escenario: Cancelar como jugador
- Dado un bloqueo
- Cuando un jugador, o quien lo creó por la vía del jugador, llama a `PATCH /bookings/:id/cancel` con su id
- Entonces responde 404 "Reserva no encontrada.", igual que para un id inexistente, y no responde 409

#### Escenario: Cambio de estado por el personal
- Dado un bloqueo
- Cuando el dueño o un empleado llama a `PATCH /bookings/admin/:id/status` con `CANCELLED`
- Entonces responde 409 con "No se puede cambiar una reserva de BLOCKED a CANCELLED." y el bloqueo sigue `BLOCKED`

#### Escenario: Registrar el cobro de un bloqueo
- Dado un bloqueo
- Cuando el personal llama a `PUT /bookings/admin/:id/cobro`
- Entonces responde 409 y no se registra ningún cobro

#### Escenario: Estado `BLOCKED` no aceptado como destino
- Dada una reserva `CONFIRMED`
- Cuando el dueño pide `status` `BLOCKED`
- Entonces responde 400 (el valor no es aceptado)

#### Escenario: Tope de pendientes y de futuras
- Dada una cuenta, o un teléfono de invitado, con 1 reserva futura y el negocio con bloqueos futuros a nombre de esa cuenta
- Cuando se pide una reserva por la vía pública
- Entonces los bloqueos no cuentan para ningún tope

#### Escenario: Vista del jugador
- Dado un jugador que crea una reserva y consulta `my-bookings` en un negocio con bloqueos
- Cuando recibe las respuestas
- Entonces ninguna incluye `BLOCKED`, `nota` ni `serieId`

#### Escenario: Link de pago sobre un bloqueo
- Dado un bloqueo
- Cuando alguien llama a `POST /payments/create-preference` con su id en `bookingId` (el personal o un jugador)
- Entonces responde 404, igual que para una reserva inexistente (no 409 "Esta reserva no se puede pagar."), y no se crea ninguna preferencia ni se llama a Mercado Pago

#### Escenario: Webhook con el id de un bloqueo
- Dado un bloqueo y un aviso del webhook con un pago aprobado cuya referencia es el id del bloqueo
- Cuando se procesa
- Entonces no se registra ningún pago, el bloqueo no cambia, el log de la aplicación deja un aviso de revisión manual y el bloqueo se puede liberar igual (RES-044)

#### Escenario: Pago tardío sobre un turno bloqueado
- Dada una reserva `EXPIRED` de invitado cuyo turno fue bloqueado después
- Cuando llega el pago aprobado por el monto esperado
- Entonces la reserva sigue `EXPIRED`, el pago queda registrado con motivo `SLOT_TAKEN` y el bloqueo no cambia

### RES-046: Filtro de "Mis reservas" por estado y por pago en línea

La página `MyBookingsPage` DEBE ofrecer un selector de una sola opción con cinco filtros, con estos rótulos y esta composición, y "Todas" seleccionado al abrir:

| Rótulo | Reservas que muestra |
|---|---|
| "Todas" | Todas |
| "Confirmadas" | Estado `CONFIRMED` o `COMPLETED` (las jugadas cuentan como confirmadas) |
| "Pendientes" | Estado `PENDING` (efectivo, sin contar las vencidas) |
| "Canceladas" | Estado `CANCELLED` o `EXPIRED` (las vencidas cuentan como canceladas) |
| "Con pago en línea" | Estado `CONFIRMED` o `COMPLETED` con `depositAmount` no nulo y `paymentMethod` `MERCADOPAGO` (el pago en línea se acreditó) |

Las opciones que nombran un estado DEBEN llevar su color: "Confirmadas" el de `CONFIRMED`, "Pendientes" el de `PENDING` y "Canceladas" el de `CANCELLED`, aunque agrupen además las jugadas o las vencidas. Sin elegir, el botón conserva el fondo de la página, con el borde del color del estado y un punto del mismo color antes del texto. Elegido, DEBE mostrar el fondo y el borde de la tarjeta de ese estado, el texto en el color de texto fuerte, una tilde en lugar del punto y un anillo interior del color del borde, de modo que la elección no dependa solo del color. El punto y la tilde son decorativos, ocupan el mismo espacio y el botón NO DEBE cambiar de ancho al elegirse. "Todas" y "Con pago en línea" no son estados y conservan el acento como marca de selección. Cada botón DEBE medir al menos 44 px de alto.

Cada tarjeta DEBE conservar su propio rótulo de estado ("Jugada", "Vencida", "Cancelada", etc.): agrupar no cambia lo que dice cada tarjeta. "Con pago en línea" se superpone con "Confirmadas" a propósito: una reserva puede aparecer en las dos. La selección DEBE quedar indicada de forma accesible (`aria-pressed`, `aria-checked` o equivalente) y NO DEBE guardarse en la URL ni en el navegador: al recargar o salir y volver, vuelve a "Todas". Cambiar de filtro NO DEBE hacer ningún pedido al servidor ni alterar las acciones de cada reserva (cancelar, pagar).

Motivo: el jugador quiere identificar en los filtros los mismos colores que en las tarjetas.
(Previously: las cinco opciones tenían el mismo estilo, con el acento como única marca de selección.)

#### Escenario: Opciones y selección inicial
- Dado un jugador con reservas
- Cuando abre `/mis-reservas`
- Entonces ve las cinco opciones "Todas", "Confirmadas", "Pendientes", "Canceladas" y "Con pago en línea", con "Todas" seleccionada y todas sus reservas visibles

#### Escenario: Color de las opciones
- Dado "Todas" elegida
- Cuando se muestran los filtros
- Entonces "Confirmadas", "Pendientes" y "Canceladas" tienen borde y punto verde, naranja y rojo, y "Todas" y "Con pago en línea" no tienen color de estado ni punto

#### Escenario: Opción elegida de un grupo de estados
- Dadas una reserva `CANCELLED` y una "Vencida"
- Cuando el jugador elige "Canceladas"
- Entonces el botón muestra el color de cancelada con tilde y sin cambiar de ancho, y cada tarjeta conserva el color de su propio estado (rojo y gris)

#### Escenario: Confirmadas incluye las jugadas
- Dadas reservas `CONFIRMED`, `COMPLETED` (jugada), `PENDING` y `CANCELLED`
- Cuando elige "Confirmadas"
- Entonces ve la `CONFIRMED` y la `COMPLETED` (con su rótulo "Jugada") y no ve las otras

#### Escenario: Pendientes no incluye las vencidas
- Dada una reserva `PENDING` vigente y una que figura como "Vencida" (`expiresAt` pasado, RES-035)
- Cuando elige "Pendientes"
- Entonces ve solo la vigente

#### Escenario: Canceladas incluye las vencidas
- Dadas una reserva `CANCELLED` y una "Vencida"
- Cuando elige "Canceladas"
- Entonces ve las dos, cada una con su rótulo ("Cancelada" y "Vencida")

#### Escenario: Con pago en línea
- Dadas una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`, una `COMPLETED` con `depositAmount` 800 y `paymentMethod` `MERCADOPAGO`, una `CONFIRMED` con `depositAmount` nulo (pago en el lugar) y una `PENDING` con `depositAmount` 300
- Cuando elige "Con pago en línea"
- Entonces ve la `CONFIRMED` con 300 y la `COMPLETED` con 800, y no ve la de pago en el lugar ni la `PENDING`

#### Escenario: Confirmación sin pago acreditado
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` distinto de `MERCADOPAGO` (por ejemplo `CASH`, confirmada a mano sin pago)
- Cuando elige "Con pago en línea"
- Entonces no la ve, y sigue viéndola en "Confirmadas"

#### Escenario: Superposición
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`
- Cuando elige "Confirmadas" y luego "Con pago en línea"
- Entonces la reserva aparece en las dos

#### Escenario: Sin pedidos nuevos
- Dado un jugador en `/mis-reservas`
- Cuando cambia de filtro varias veces
- Entonces no se envía ningún pedido al servidor

#### Escenario: Las acciones se conservan
- Dada una reserva `PENDING` vigente y el filtro "Pendientes"
- Cuando se muestra la tarjeta
- Entonces conserva su monto, su hora límite, el botón de pago y el botón "Cancelar" de RES-021

#### Escenario: El filtro no se recuerda
- Dado el filtro "Canceladas" elegido
- Cuando el jugador recarga la página
- Entonces el filtro vuelve a "Todas"

### RES-047: Filtro de "Mis reservas" por día y combinación con el estado

La página `MyBookingsPage` DEBE ofrecer un filtro de día opcional con el campo de fecha del proyecto (`CampoFecha`), vacío al abrir (sin filtro de día), y un botón para quitar la fecha elegida ("Quitar fecha") visible solo cuando hay una fecha. Con una fecha elegida, DEBE mostrar solo las reservas cuyo día (definido arriba) es esa fecha. El filtro de día se combina con el de estado (RES-046) con un Y lógico: se muestran las reservas que cumplen los dos. Un campo de fecha vaciado a mano equivale a quitarla. El filtro de día NO DEBE guardarse en la URL ni en el navegador y NO DEBE hacer pedidos al servidor.

Motivo: el jugador quiere ver qué tiene un día concreto, solo o junto con un estado.

#### Escenario: Día elegido
- Dadas reservas el 2030-01-15 (18:00 y 20:00) y el 2030-01-16 (18:00)
- Cuando elige el 15/01/2030
- Entonces ve las dos del 15 y no la del 16

#### Escenario: Hora del negocio sin conversión
- Dada una reserva con `startTime` `2030-01-15T23:00:00.000Z` (turno de las 23:00 del 15 en el negocio)
- Cuando elige el 15/01/2030
- Entonces ve la reserva (y no la ve al elegir el 16, aunque la zona horaria del navegador la ubique en otro día)

#### Escenario: Combinación
- Dadas el 15/01/2030 una reserva `CONFIRMED` y una `CANCELLED`
- Cuando elige el 15/01/2030 y el filtro "Confirmadas"
- Entonces ve solo la `CONFIRMED`

#### Escenario: Quitar la fecha
- Dada una fecha elegida y el filtro "Pendientes"
- Cuando pulsa "Quitar fecha"
- Entonces desaparece el filtro de día, el botón deja de verse y el filtro "Pendientes" se conserva

#### Escenario: Fecha vaciada a mano
- Dada una fecha elegida
- Cuando el jugador borra el contenido del campo de fecha
- Entonces se muestran de nuevo las reservas de todos los días (con el filtro de estado vigente)

#### Escenario: Día sin reservas
- Dado un día en el que el jugador no tiene reservas
- Cuando lo elige
- Entonces ve el mensaje de lista vacía de RES-048

### RES-048: Mensajes de lista vacía de los filtros

La página `MyBookingsPage` DEBE distinguir tres casos de lista vacía:

- Si el jugador no tiene ninguna reserva (la lista del servidor está vacía), DEBE mostrar el mensaje vigente "Aún no tenés turnos reservados." y NO DEBE mostrar los filtros.
- Si tiene reservas pero ninguna cumple los filtros, DEBE mostrar un mensaje que nombre la combinación elegida: "No hay reservas «<rótulo del filtro>» para el <DD/MM/AAAA>." con estado y día; "No hay reservas «<rótulo del filtro>»." con solo el estado (distinto de "Todas"); y "No hay reservas para el <DD/MM/AAAA>." con solo el día (estado "Todas"). El mensaje DEBE mantener visibles los filtros para poder cambiarlos.
- Si hubo un error al cargar, se rige por el aviso de error existente ("No se pudieron cargar tus reservas.") y NO DEBE mostrar un mensaje de lista vacía.

El mensaje de combinación sin resultados NO DEBE confundirse con la falta de reservas del jugador.

Motivo: sin un mensaje propio, un filtro sin resultados parece que el jugador no tiene reservas.

#### Escenario: Sin ninguna reserva
- Dado un jugador sin reservas
- Cuando abre `/mis-reservas`
- Entonces ve "Aún no tenés turnos reservados." y no ve los filtros

#### Escenario: Estado sin resultados
- Dado un jugador con reservas, ninguna `PENDING`
- Cuando elige "Pendientes"
- Entonces ve "No hay reservas «Pendientes»." y los filtros siguen visibles

#### Escenario: Día sin resultados
- Dado un jugador con reservas, ninguna el 20/01/2030
- Cuando elige el 20/01/2030 con "Todas"
- Entonces ve "No hay reservas para el 20/01/2030."

#### Escenario: Estado y día sin resultados
- Dado un jugador con una reserva `CONFIRMED` el 15/01/2030 y ninguna `CANCELLED`
- Cuando elige el 15/01/2030 y "Canceladas"
- Entonces ve "No hay reservas «Canceladas» para el 15/01/2030."

#### Escenario: Con pago en línea sin resultados
- Dado un jugador con reservas todas de pago en el lugar
- Cuando elige "Con pago en línea"
- Entonces ve "No hay reservas «Con pago en línea»."

#### Escenario: Error de carga
- Dado que el servidor responde un error al cargar las reservas
- Cuando se muestra la página
- Entonces ve "No se pudieron cargar tus reservas." y ningún mensaje de lista vacía

### RES-049: Teléfono de las reservas cargadas por el personal

El sistema DEBE decidir en el servidor, para cada reserva con cuenta de las vistas del negocio (RES-013, RES-016, ADM-008 y las respuestas de cambio de estado, cobro y reembolso), si la cargó el personal del negocio: la cuenta titular tiene rol `DUENO` o `EMPLEADO` **y** pertenece al mismo negocio que la reserva. En ese caso `user.phone` DEBE ser `null`, aunque la cuenta tenga teléfono. En cualquier otro caso `user.phone` es el de la cuenta (`null` si no tiene). La regla vale para un empleado desactivado o eliminado (NEG-040), que conserva su rol y su negocio: sus cargas siguen sin teléfono. En estas vistas, el `user.email` de una cuenta eliminada DEBE ser `null`: su correo interno NUNCA DEBE enviarse. El nombre y el apellido se conservan. Los datos del invitado (`guestPhone`, `guestEmail`) no cambian.

Motivo: el teléfono de quien carga el turno no es un contacto del cliente; una persona que trabaja en un negocio y reserva como cliente en otro sigue siendo contactable.

#### Escenario: Carga manual de un empleado
- Dado un empleado de A, con teléfono "5491155550000", que cargó un turno
- Cuando el dueño de A o el propio empleado consulta la agenda o el historial
- Entonces la reserva figura con `user.phone` `null` y la respuesta no contiene "5491155550000"

#### Escenario: Carga manual del dueño vista por un empleado
- Dada una reserva cargada por el dueño de A, con teléfono en su cuenta
- Cuando un empleado de A consulta la agenda
- Entonces `user.phone` es `null`

#### Escenario: Personal de otro negocio que reserva como cliente
- Dado un empleado o el dueño del negocio B que reservó con `POST /bookings` un turno del negocio A
- Cuando el personal de A consulta la agenda
- Entonces `user.phone` es el teléfono de esa cuenta

#### Escenario: Empleado desactivado
- Dada una reserva cargada por un empleado de A que después fue desactivado
- Cuando el dueño consulta el historial
- Entonces `user.phone` sigue siendo `null`

#### Escenario: Cuenta eliminada
- Dada una reserva cargada por un empleado de A que después fue eliminado
- Cuando el dueño consulta la agenda o el historial, o registra su cobro
- Entonces la reserva figura con su `firstName` y su `lastName`, con `user.email` y `user.phone` `null`, y la respuesta no contiene ningún correo interno

#### Escenario: Respuesta de una acción sobre la carga
- Dada una carga manual del personal
- Cuando se registra su cobro o se cambia su estado
- Entonces la reserva devuelta tiene `user.phone` `null`

## Fuera de alcance

- Creación de preferencia de pago y webhook de Mercado Pago (dominio `pagos`), salvo mención en Observaciones.
- Disponibilidad por cancha `GET /courts/:id/availability` y administración de canchas y métricas (dominios `canchas` y `administracion`).
- Autenticación y emisión de tokens (dominio `autenticacion`).
- Mover o redimensionar un bloqueo ya creado y editar su nota o su serie (se libera y se vuelve a crear).
- Selección de más de un día en una sola operación (la repetición cubre las fechas siguientes).
- Repetición mensual, por días de la semana elegidos o sin fin.
- Filtro de "Mis reservas" en el servidor o con paginación.
- "Totalmente pagada" contando el cobro en el lugar (exigiría un campo derivado en la vista del jugador).
- Selección múltiple de estados, filtros "Jugadas" o "Vencidas" por separado y rango de fechas.
- Guardar el filtro en la URL.

## Observaciones

1. **Resuelta por `politica-cobro` para las reservas públicas (RES-037)**; la carga del dueño sigue naciendo `CONFIRMED`. Las reservas nacen `CONFIRMED` antes de cualquier pago, aun con `TRANSFER` (punto A3 de la auditoría). El estado `PENDING` no lo produce este módulo; el valor por defecto del esquema también es `CONFIRMED`.
2. **Resuelta por `correccion-pertenencia-invitado`**: la cancelación se ejecuta bajo el bloqueo de cancha (RES-011). Antes, `cancelBooking` actualizaba sin `conBloqueoDeCancha`.
3. **Resuelta por `correccion-pertenencia-invitado`**: la transición se valida dentro del bloqueo de cancha. Antes, la lectura previa estaba fuera del bloqueo.
4. **Resuelta**: la clasificación y la reactivación por un pago aprobado se hacen bajo el bloqueo de cancha; un pago rechazado no cambia la reserva (PAG-016); `PENDING` a `CONFIRMED` es una transición permitida, `EXPIRED` a `CONFIRMED` la autoriza RES-014 junto con PAG-012 y PAG-015, y una reserva `CANCELLED` nunca cambia por un pago. Antes, el módulo de pagos modificaba el estado sin `TRANSICIONES_PERMITIDAS` ni el bloqueo de cancha (`payment.service.ts:190`, `:219`).
5. Disponibilidad duplicada: `GET /bookings/availability` (lista de `HH:MM`, sin horarios de cancha, no valida que la cancha exista ni esté activa) y `GET /courts/:id/availability` (slots con `CourtSchedule`, 404 si la cancha está inactiva, 422 por fecha inválida). Desde `horarios-por-cancha`, `BookingsPage` ya no usa la primera: usa la disponibilidad de `GET /courts/:id/availability` (RES-020, CAN-005), y `GET /bookings/availability` (RES-012) se conserva sin consumidores en el frontend.
6. `getOccupiedSlots` informa solo la hora de inicio: una reserva de más de una hora, o no alineada a la hora, no marca ocupados los demás horarios que cubre; una reserva iniciada el día anterior que cruza la medianoche no aparece.
7. **Resuelta por `horarios-por-cancha`**, ver RES-004 y CAN-022: la creación valida el turno contra el horario de la cancha (inicio alineado, duración y cierre), también para el dueño.
8. Cancha inexistente o inactiva responde 400 (no 404) al reservar.
9. La reserva del administrador queda a nombre del propio administrador; no hay forma de indicar el cliente, y la agenda mostrará al admin como titular.
10. Si el bloqueo de cancha agota `lock_timeout` la respuesta es 500 (confirmado por prueba), no un 409 ni 503. La detección del solapamiento depende de buscar el nombre de la restricción en el mensaje del error (`reservaSolapada.ts:7`), técnica frágil (Prisma 5 no entrega código).
11. **Resuelta por `correccion-pertenencia-invitado`**: la pestaña "Todas las Reservas" usa `GET /bookings/admin/all` (ADM-013). Antes llamaba a `GET /bookings`, que no existía.
12. **Resuelta en lo relativo a `EXPIRED` por `politica-cobro` (RES-021)**. `MyBookingsPage` usa un rótulo propio por estado ("Pendiente", "Confirmada", "Cancelada" y "Jugada"), muestra la hora y los minutos con `getUTCHours()` y `getUTCMinutes()`, formatea la fecha con `timeZone: "UTC"` y ofrece "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` no iniciadas, comparando con la hora del negocio (RES-021). El tipo de estado declarado en la página no incluye `EXPIRED`, por lo que no tiene rótulo ni estilo para ese estado.
13. **Resuelta por `politica-cobro` (RES-003 y RES-020)**. `BookingsPage` usa `TRANSFER` para pagar con Mercado Pago; `MERCADOPAGO` existe en el enum pero este módulo no lo acepta.
14. Respuestas 401 de `authenticate` y de los controladores usan `{ message }`, mientras que el resto de errores usa el formato `detail`; el frontend contempla ambos.
15. **Resuelta por `horarios-por-cancha`**, ver RES-020: la grilla de `BookingsPage` ya no es fija; muestra los turnos reales de cada cancha. Siguen vigentes la regla de 60 minutos (los horarios iniciados o a menos de 60 minutos se deshabilitan) y la renovación del ahora del negocio solo al cargar la disponibilidad; el backend rechaza con 400 lo que se cerró entretanto.
16. No se ejecutaron las pruebas para esta spec. `concurrenciaReservas.test.ts` solo corre con `DATABASE_URL_PRUEBA` y `integration.test.ts` requiere PostgreSQL con datos de seed; `validacionReservas.test.ts` y `rutasAdminReservas.test.ts` simulan Prisma (la segunda usa el Prisma real para cancha inexistente y listas vacías).
17. La regla de horario se valida fuera de la transacción de la reserva (antes del bloqueo de cancha, RES-008); una edición de horario concurrente con una reserva puede dejar una reserva validada contra el horario anterior, con el mismo resultado que una reserva conservada tras editar el horario (CAN-021).
18. El bloqueo reutiliza la fila de reserva (estado `BLOCKED`, `userId` del dueño, `totalPrice` 0) para ocupar el turno con la restricción `bookings_sin_solapamiento` y el bloqueo por cancha. El riesgo es que un consumidor lo cuente como reserva; RES-045 enumera las exclusiones y una prueba recorre cada consumidor con un bloqueo presente.
19. La liberación es un borrado físico y no deja rastro en la base: quién liberó y qué solo queda en el log de la aplicación (RES-044). Quién bloqueó sale de `userId` y `createdAt`.
20. La creación en lote es atómica por cancha y no entre canchas (RES-043): ante un error inesperado en la segunda cancha, la primera ya quedó bloqueada.
21. "Esta y las siguientes de la serie" libera solo la misma cancha y la misma hora de inicio; los bloqueos de la misma serie en otras canchas u otras horas se conservan (RES-044). El `serieId` es uno por pedido, no uno por celda.
22. La creación de bloqueos también deja una línea de log (`[BLOQUEO] El dueño <id> creó <n> bloqueos (serie <id> | sin serie).`, en `bloqueo.service.ts`), además de la de la liberación que exige RES-044. Se agregó en los arreglos finales de `bloqueo-de-turnos` y las specs no lo exigen; la prueba está en `backend/tests/bloqueoRutas.test.ts`.
23. "Con pago en línea" exige `paymentMethod` `MERCADOPAGO` para no contar una reserva que el dueño pasó de `PENDING` a `CONFIRMED` a mano sin pago con `depositAmount` no nulo (RES-014; el panel no ofrece esa transición, solo la API). Limitación conocida: un pago que llega cuando la reserva ya está `COMPLETED` no cambia `paymentMethod` y no cuenta. La excepción de uso de `paymentMethod` (dato heredado: RES-003 y PAG-032 dicen que no debe usarse para saber si una reserva se cobró) queda limitada a este filtro de presentación y no cambia el cobro ni la recaudación.
24. En los requisitos que nombran al `DUENO` o al "dueño" en una operación que la matriz de AUT-040 concede al personal (RES-005, RES-006, RES-007, RES-015, RES-031, RES-038 y RES-039), la regla rige igual para un empleado del mismo negocio que tenga el permiso que la matriz exija (AUT-039, AUT-042).

## Evidencia

- RES-001: `backend/src/modules/bookings/booking.routes.ts:19`; `booking.controller.ts:18-33`; `booking.service.ts:65-88` (userId en 74); `backend/tests/validacionReservas.test.ts:149-157`; `backend/tests/integration.test.ts:92-106`.
- RES-002: `booking.dto.ts:3-6,8-9,11-23,27-32,38-40,46-53`; `backend/src/core/middlewares/errorHandler.ts:12-25`; `validacionReservas.test.ts:88-102,280-288,343-349,411-433`.
- RES-003: `booking.dto.ts:25,31,34-36`; `booking.service.ts:80,249`; `validacionReservas.test.ts:159-169,205-215`; `backend/prisma/schema.prisma:41-45`.
- RES-004: `booking.service.ts:33-42` (`MENSAJE_FUERA_DE_HORARIO`, `validarTurnoEnHorario`), `:80-125` (`validarTurnoReservable`, paso del horario en `:125`); `backend/src/modules/courts/horarios.ts:131` (`validarTurno`); `validacionReservas.test.ts`; `backend/tests/horarioReservasRutas.test.ts`; `rutasAdminReservas.test.ts:128-140`.
- RES-005: `booking.service.ts:66,234`; `validacionReservas.test.ts:187-256`; `rutasAdminReservas.test.ts:104-117`.
- RES-006: `booking.service.ts:79,81,247-248`; `backend/prisma/schema.prisma:121`; `integration.test.ts:92-106`; `validacionReservas.test.ts:84`.
- RES-007: `booking.service.ts:72-87`; `backend/src/core/errors/reservaSolapada.ts:3-12`; `bloqueoCancha.ts:22-24`; `concurrenciaReservas.test.ts:98-124,135-177`; `integration.test.ts:108-121`.
- RES-008: `backend/src/modules/bookings/bloqueoCancha.ts:5,12-25`; `booking.service.ts:72,206,240`; `concurrenciaReservas.test.ts:215-231`.
- RES-009: `backend/prisma/migrations/20261104120000_reservas_sin_solapamiento/migration.sql:1-15`; `backend/prisma/schema.prisma:112-113`; `concurrenciaReservas.test.ts:233-245`.
- RES-010: `booking.routes.ts:20`; `booking.controller.ts:35-48`; `booking.service.ts:90-100`; `rutasAdminReservas.test.ts:119-126`.
- RES-011: `booking.routes.ts:21`; `booking.controller.ts:50-65`; `booking.service.ts:102-131`; `validacionReservas.test.ts:342-408`; `concurrenciaReservas.test.ts:168-177`.
- RES-012: `booking.routes.ts:11`; `booking.controller.ts:67-76`; `booking.service.ts:133-157`; `concurrenciaReservas.test.ts:201-213`; `validacionReservas.test.ts:435-442`.
- RES-013: `booking.routes.ts:14`; `booking.controller.ts:78-87`; `booking.service.ts:159-188`; `rutasAdminReservas.test.ts:95-102`.
- RES-014: `booking.service.ts:24-29,200-204`; `validacionReservas.test.ts:302-339`; `concurrenciaReservas.test.ts:179-199`.
- RES-015: `booking.routes.ts:15`; `booking.controller.ts:89-99`; `booking.service.ts:190-223`; `booking.dto.ts:42-44`; `validacionReservas.test.ts:269-300`; `concurrenciaReservas.test.ts:126-133`.
- RES-016: `booking.routes.ts:16`; `booking.controller.ts:101-116`; `booking.service.ts:225-264` (userId en 244); `validacionReservas.test.ts:258-266`; `concurrenciaReservas.test.ts:58-62,113-124`.
- RES-017: `booking.routes.ts:8,11,14-21`; `backend/src/core/middlewares/auth.ts:11-15,19-26`; `backend/src/core/middlewares/role.middleware.ts:6-16`; `booking.controller.ts:14-15`; `rutasAdminReservas.test.ts:26-93`.
- RES-018: `backend/src/core/middlewares/errorHandler.ts:12-47`; `backend/src/core/errors/AppError.ts:1-35`; `validacionReservas.test.ts:171-184`.
- RES-019: `booking.service.ts:134-135,151-156,160-161`; `AGENTS.md` (regla UTC); `concurrenciaReservas.test.ts:21-24,208-212`.
- RES-020: `frontend/src/pages/BookingsPage.tsx` (carga de `GET /negocios/:slug/courts/:id/availability` por cancha, botones de turno con `startTime` y `endTime` del servidor, rótulos "Ocupado", "Pasado" y "Cerrado", y "Esta cancha no ofrece turnos este día."); `frontend/src/types/index.ts` (`TurnoDisponible`, `DisponibilidadCancha`).
- RES-021: `frontend/src/pages/MyBookingsPage.tsx:33,56-85,124-125,146,174`.
- RES-022: `frontend/src/pages/AdminDashboard.tsx:175,233,251-262,268-276,363-368,627-652`.
- Observaciones: 1 `booking.service.ts:81`, `schema.prisma:121`; 2 `booking.service.ts:102-131`; 3 `booking.service.ts:191-206`; 4 `backend/src/modules/payments/payment.service.ts:21-22,190-191,219-221`; 5 `booking.service.ts:133-157`, `backend/src/modules/courts/court.routes.ts:9`, `court.service.ts:59-149`; 6 `booking.service.ts:134-156`; 7 `booking.service.ts:35-62`; 8 `booking.service.ts:49-55`; 9 `booking.service.ts:244`; 10 `concurrenciaReservas.test.ts:229-230`, `reservaSolapada.ts:5-7`; 11 `booking.routes.ts:11-21`, `AdminDashboard.tsx:204`; 12 `MyBookingsPage.tsx:13,27-39,109-111,145-161,176,211`; 13 `AdminDashboard.tsx:612-614,627`, `BookingsPage.tsx:189`; 14 `auth.ts:12-14`, `booking.controller.ts:14-15`, `errorHandler.ts:29-35`; 15 `BookingsPage.tsx:95-111`; 16 `concurrenciaReservas.test.ts:17,26`, `validacionReservas.test.ts:15-32`.
- RES-007 (bloqueos): `backend/src/modules/bookings/bloqueoCancha.ts`, `filtrosReserva.ts` (`filtroOcupaTurno`) y `booking.service.ts`; `backend/tests/bloqueoConsumidores.test.ts`.
- RES-010, RES-011, RES-013, RES-014 y RES-016 (exclusión de `BLOCKED`, vista con `nota` y `serieId`, sin transiciones): `backend/src/modules/bookings/booking.service.ts`, `filtrosReserva.ts` (`filtroReservaReal`), `vistaAdmin.ts` y `booking.dto.ts`; `backend/tests/bloqueoConsumidores.test.ts`, `filtrosReserva.test.ts` y `cancelacionBajoBloqueo.test.ts`.
- RES-022 (la grilla no ofrece acciones de reserva sobre un bloqueo): `frontend/src/components/CeldaBloqueoGrilla.tsx` y `frontend/src/pages/AdminDashboard.tsx` (sin pruebas automáticas: guion G1 del 2026-12-18 en Chromium y G5 en un teléfono real).
- RES-041 a RES-044: `backend/src/modules/bookings/bloqueos.ts` (reglas puras: fechas, repetición, expansión y clasificación), `bloqueo.dto.ts`, `bloqueo.service.ts`, `bloqueo.controller.ts` y `booking.routes.ts` (rutas bajo `/bookings/admin/bloqueos`); `backend/tests/bloqueos.test.ts`, `bloqueoDto.test.ts`, `bloqueoRutas.test.ts` y `bloqueoLiberacion.test.ts`; migraciones y restricción `bookings_bloqueo_coherente` en `backend/tests/migracionBloqueoTurnos.test.ts`.
- RES-045: `backend/src/modules/bookings/filtrosReserva.ts`, `backend/src/modules/admin/admin.service.ts`, `backend/src/modules/admin/ocupacion.ts` y `backend/src/modules/payments/payment.service.ts` (link de pago y webhook); `backend/tests/bloqueoConsumidores.test.ts`.
- Observaciones 18 a 22: `backend/src/modules/bookings/bloqueo.service.ts` y `bloqueoCancha.ts`.
- RES-021 y RES-046 a RES-048: `frontend/src/pages/MyBookingsPage.tsx`, `frontend/src/utils/filtroMisReservas.ts` y `frontend/src/components/CampoFecha.tsx` (`permitirVacio`); sin pruebas automáticas (`calidad-ci`, N.º 24): guiones G4 y G5.
- RES-021 (tema y estado): `frontend/src/pages/MyBookingsPage.tsx` y `frontend/src/utils/estilosEstado.ts`; sin pruebas automáticas (`calidad-ci`, N.º 24): guion G2 del cambio `sistema-de-temas`.
- RES-013 (`configuracion-y-empleados`): `backend/src/modules/bookings/booking.routes.ts:17`, `backend/src/modules/bookings/vistaAdmin.ts:104`, `backend/tests/telefonoDelPersonal.test.ts`.
- RES-014 (`configuracion-y-empleados`): `backend/src/modules/bookings/booking.routes.ts:19`, `backend/tests/empleadoOperacion.test.ts`.
- RES-016 (`configuracion-y-empleados`): `backend/src/modules/bookings/booking.routes.ts:20`, `backend/tests/empleadoOperacion.test.ts`, `backend/tests/telefonoDelPersonal.test.ts`.
- RES-017 (`configuracion-y-empleados`): `backend/src/core/middlewares/role.middleware.ts:23`, `backend/src/modules/bookings/booking.routes.ts:5`, `backend/tests/matrizDePermisos.test.ts`.
- RES-041 (`configuracion-y-empleados`): `backend/src/modules/bookings/bloqueo.service.ts`, `backend/src/modules/bookings/booking.routes.ts:13`, `backend/tests/bloqueoRutas.test.ts`, `backend/tests/empleadoOperacion.test.ts`.
- RES-042 (`configuracion-y-empleados`): `backend/src/modules/bookings/bloqueo.service.ts:23`, `backend/tests/bloqueoRutas.test.ts`.
- RES-043 (`configuracion-y-empleados`): `backend/src/modules/bookings/bloqueo.service.ts:99`, `backend/tests/bloqueoRutas.test.ts`.
- RES-044 (`configuracion-y-empleados`): `backend/src/modules/bookings/bloqueo.service.ts:21`, `backend/tests/bloqueoLiberacion.test.ts`.
- RES-045 (`configuracion-y-empleados`): `backend/tests/bloqueoRutas.test.ts`, `backend/tests/empleadoOperacion.test.ts`.
- RES-049 (`configuracion-y-empleados`): `backend/src/modules/bookings/vistaAdmin.ts:104`, `backend/tests/telefonoDelPersonal.test.ts`, `backend/tests/respuestasListaBlanca.test.ts`. Guiones G3 y G10 (`tasks.md`, orquestador).
