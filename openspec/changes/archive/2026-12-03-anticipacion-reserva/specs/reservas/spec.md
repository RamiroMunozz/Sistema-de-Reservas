# Delta spec: reservas (cambio `anticipacion-reserva`)

Las reglas temporales de las reservas se evalúan contra la hora de reloj del negocio, y jugadores e invitados pueden reservar hasta 1 hora antes del inicio del turno. El formato de guardado no cambia. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

## MODIFICADO

### RES-004: Validación de turno reservable

El sistema DEBE validar, en este orden, antes de crear una reserva: que `startTime` sea anterior a `endTime`; que la cancha exista y pertenezca a un negocio activo y, cuando la operación tiene un negocio de contexto (el del dueño en la creación por el administrador, el del slug en la reserva de invitado), a ese negocio; que la cancha esté activa (`isActive`); y que `startTime` cumpla la regla temporal de la vía de creación. Una cancha de otro negocio o de un negocio inactivo DEBE tratarse como inexistente. Cada incumplimiento DEBE responder 400 con un mensaje propio y NO DEBE crear la reserva.

La regla temporal DEBE comparar `startTime` con el "ahora del negocio": la hora de reloj de `America/Argentina/Buenos_Aires` en el momento del pedido, expresada con rótulo UTC igual que `startTime` (RES-019). Por ejemplo, en el instante real `2030-01-15T19:00:00.000Z` el ahora del negocio es `2030-01-15T16:00:00.000Z`. La comparación NO DEBE hacerse contra el instante real ni depender de la zona horaria del servidor.

- Un turno iniciado (`startTime` menor o igual al ahora del negocio) DEBE rechazarse en todas las vías con "No se puede reservar un turno pasado.".
- En la reserva del jugador (`POST /bookings`) y en la de invitado, un turno no iniciado cuyo `startTime` menos el ahora del negocio es menor que 60 minutos DEBE rechazarse con "Los turnos se pueden reservar hasta 1 hora antes de su inicio.". Una diferencia de 60 minutos o más DEBE permitirse.
- En la creación por el dueño (`POST /bookings/admin/create`) DEBE permitirse cualquier turno no iniciado, sin anticipación mínima.

Motivo: los turnos se guardan como hora de reloj del negocio, y compararlos con el instante real cerraba cada turno 3 horas antes; además se agrega la anticipación mínima de 1 hora para jugadores e invitados.
(Previously: se exigía que `startTime` fuera posterior al instante actual, con la misma regla y un único mensaje temporal para todas las vías.)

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

- Dado el instante real `2030-01-16T01:00:00.000Z` (ahora del negocio `22:00` del 15) y un turno libre con `startTime` `2030-01-15T23:00:00.000Z`
- Cuando un jugador lo solicita
- Entonces responde 201

#### Escenario: Turno de la medianoche siguiente

- Dado el ahora del negocio `2030-12-31T23:30:00.000Z` y un turno libre con `startTime` `2031-01-01T00:00:00.000Z`
- Cuando un jugador lo solicita
- Entonces responde 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio."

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

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir a un `DUENO` crear una reserva con `POST /bookings/admin/create` (mismo cuerpo que RES-001 con `paymentMethod` obligatorio) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva, su cancha y su usuario; la reserva queda a nombre del propio dueño autenticado, `CONFIRMED` y con el negocio de la cancha (RES-036). Una cancha de otro negocio DEBE rechazarse según RES-004.

Motivo: el dueño puede cargar turnos de último momento.
(Previously: la regla temporal del dueño era la misma que la del jugador y se evaluaba contra el instante real.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva con `paymentMethod` `CASH`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Turno ocupado

- Dado un turno ya reservado
- Cuando el `DUENO` intenta crearlo
- Entonces responde 409

#### Escenario: Cancha de otro negocio

- Dados los negocios A y B y una cancha activa de B con el turno libre
- Cuando el dueño de A intenta crear una reserva sobre esa cancha
- Entonces responde 400 con "La cancha no existe." (RES-004), igual que para una cancha inexistente, y no se crea ninguna reserva

#### Escenario: Turno que empieza en 10 minutos

- Dado un `DUENO` y un turno libre de su negocio que empieza dentro de 10 minutos según el ahora del negocio
- Cuando crea la reserva
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Turno ya iniciado

- Dado un turno que empezó hace 1 minuto según el ahora del negocio
- Cuando el `DUENO` intenta crearlo
- Entonces responde 400 con "No se puede reservar un turno pasado." y no se crea la reserva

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

La página `BookingsPage` DEBE mostrar, por cancha, una grilla fija de horarios de 08:00 a 22:00 en intervalos de una hora, deshabilitando los horarios devueltos por `GET /bookings/availability` para la fecha elegida. La fecha inicial DEBE ser el día actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. DEBE deshabilitar además todo horario cuyo inicio menos el ahora del negocio (RES-004) sea menor que 60 minutos, con la misma regla para visitantes con y sin sesión, y DEBE habilitar el que está a 60 minutos o más si no está ocupado. Un horario no ocupado y ya iniciado DEBE rotularse "Pasado"; un horario no ocupado, aún no iniciado y a menos de 60 minutos DEBE rotularse "Cerrado"; un horario ocupado se rotula "Ocupado". El ahora del negocio usado por la grilla PUEDE renovarse solo al cargar la disponibilidad; si el turno se cerró entretanto, la página DEBE mostrar el rechazo del servidor. Con sesión DEBE enviar reservas de una hora (`startTime` y `endTime` en UTC) con `CASH` (pago en el club) o con `TRANSFER` seguido de `POST /payments/create-preference` (Mercado Pago). Sin sesión DEBE mostrar un formulario de invitado con nombre, apellido, teléfono y correo opcional; el teléfono DEBE pedirse con el prefijo fijo `+54 9` a la vista y 10 dígitos (código de área sin 0 y número sin 15), y DEBE enviarse en formato internacional (`549` seguido de esos dígitos) para que el enlace `wa.me` de ADM-016 funcione; enviar `POST /public/bookings` con esos datos y el turno elegido (una hora, en UTC) y llevar al invitado a `/reserva/<token>` con el `initPoint` recibido, sin redirigir directo a Mercado Pago, para que vea y guarde su enlace antes de pagar. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: la grilla marcaba como pasados turnos que no habían empezado, mostraba el día siguiente desde las 21:00 y debe reflejar la anticipación de 1 hora.
(Previously: solo se describían los horarios ocupados como deshabilitados, sin regla de fecha inicial ni de anticipación.)

#### Escenario: Reserva en efectivo

- Dado un jugador con sesión que elige un horario libre
- Cuando confirma "Abonar en Efectivo en el Club"
- Entonces se envía `POST /bookings` con `paymentMethod: "CASH"` y se refresca la disponibilidad

#### Escenario: Conflicto

- Dado que el turno fue tomado entretanto
- Cuando el jugador confirma
- Entonces el modal muestra "El turno seleccionado ya fue reservado."

#### Escenario: Invitado sin sesión

- Dado un visitante sin sesión que elige un horario libre y completa nombre, apellido y teléfono
- Cuando confirma
- Entonces se envía `POST /public/bookings` y el navegador va a `/reserva/<token>` de la respuesta, con su `initPoint`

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

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación.

Motivo: el botón se ocultaba 3 horas antes del turno por comparar con el instante real, y la spec no describía la condición por hora.
(Previously: ofrecía cancelar mientras la reserva no estuviera `CANCELLED`, sin condición temporal.)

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

### RES-023: Creación de reserva de invitado

El sistema DEBE permitir, sin autenticación y dentro del negocio indicado por su slug (NEG-005), crear una reserva de invitado con cuerpo `courtId`, `startTime`, `endTime`, `guestFirstName`, `guestLastName`, `guestPhone` y `guestEmail` (opcional). La cancha DEBE pertenecer al negocio del slug (RES-004). DEBE aplicar `validarTurnoReservable` (RES-004 y RES-005), con la anticipación mínima de 60 minutos, y el no solapamiento (RES-007), crear la reserva sin usuario (`userId` nulo) con estado `PENDING`, el negocio de la cancha (RES-036), `totalPrice` igual al `pricePerSlot` de la cancha, `depositAmount` calculado según PAG-022 y `expiresAt` igual al instante de creación más 15 minutos, y DEBE responder 201 con `{ token, initPoint }`. El `courtId` y las fechas siguen las reglas de RES-002 y RES-019 (UTC). El `initPoint` es el de la preferencia de seña (PAG-020). Si el negocio no tiene una conexión de Mercado Pago vigente (desconectado, revocado, nunca conectado, o inactivo con el token por renovar; NEG-013, NEG-022 y NEG-023), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007 ("Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.") antes de escribir la reserva: NO DEBE crear la reserva, ni ocupar el turno, ni contar para el tope por teléfono (RES-031), ni llamar a Mercado Pago. Si falta una variable de la aplicación (PAG-007), responde igualmente 503, también antes de escribir la reserva. Estas verificaciones ocurren después de resolver el negocio por el slug (un slug inexistente o de un negocio inactivo sigue respondiendo 404, NEG-005), de validar el cuerpo y de validar el turno (`validarTurnoReservable`, RES-004 y RES-005), y antes del chequeo de solapamiento (RES-007): un turno ya ocupado en un negocio sin conexión responde 503, no 409.

Motivo: el invitado queda sujeto a la anticipación mínima de 1 hora.
(Previously: la creación solo rechazaba turnos pasados, evaluados contra el instante real.)

#### Escenario: Reserva de invitado válida

- Dada una cancha activa del negocio del slug con `pricePerSlot` 1000, `depositPercent` 30, un turno libre a 60 minutos o más según el ahora del negocio y el negocio con conexión vigente
- Cuando un visitante sin sesión envía el cuerpo completo y válido
- Entonces responde 201 con `token` e `initPoint`, y la reserva queda `PENDING`, con `userId` nulo, `totalPrice` 1000, `depositAmount` 300, `expiresAt` 15 minutos después de la creación y el negocio del slug

#### Escenario: Turno ocupado

- Dado un turno con una reserva activa (RES-007)
- Cuando un invitado pide ese turno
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

- Dado un negocio activo sin conexión vigente de Mercado Pago, con una cancha y un turno libres
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con el mensaje de negocio sin conexión, no se crea ninguna reserva, el turno sigue libre y no se llama a Mercado Pago

#### Escenario: Turno ocupado en un negocio sin conexión

- Dado un negocio sin conexión vigente y un turno con una reserva activa
- Cuando un invitado pide ese turno
- Entonces responde 503 con el mensaje de negocio sin conexión

#### Escenario: Validación del turno antes que la conexión

- Dado un negocio sin conexión vigente y un `startTime` ya pasado según el ahora del negocio
- Cuando un invitado envía el pedido
- Entonces responde 400 (RES-004), no 503

#### Escenario: Plataforma sin configurar

- Dada `MERCADOPAGO_CLAVE_CIFRADO` vacía y un turno libre
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se crea la reserva

#### Escenario: Sin conexión no consume el tope por teléfono

- Dado un negocio sin conexión vigente y un teléfono sin reservas `PENDING`
- Cuando un invitado con ese teléfono envía un pedido y recibe 503
- Entonces ese teléfono no tiene ninguna reserva `PENDING` en el negocio

#### Escenario: Conexión revocada

- Dado un negocio cuya conexión está revocada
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

## Observaciones a actualizar al archivar

La observación 15 de `openspec/specs/reservas/spec.md` se reemplaza por:

15. La grilla de `BookingsPage` es fija (08:00 a 22:00) e ignora el horario de cada cancha. Los horarios iniciados o a menos de 60 minutos se deshabilitan (RES-020); el ahora del negocio solo se renueva al cargar la disponibilidad, y el backend rechaza con 400 lo que se cerró entretanto.
