# Delta spec: reservas (cambio `panel-super-admin`)

El negocio suspendido no carga turnos y sigue cobrando lo que está en curso; un negocio eliminado no se enlaza. No se crean requisitos `RES`. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`; "Propósito", "Fuera de alcance" y "Observaciones" no cambian.

## MODIFICADO

### RES-001: Creación de reserva por el jugador

El sistema DEBE permitir que un usuario autenticado cree una reserva con `POST /api/v1/bookings`, a su propio nombre (el `userId` sale del token, nunca del cuerpo), en cualquier cancha activa de un negocio activo (la cuenta de jugador es global, D8), y DEBE responder 201 con la reserva creada en la vista del jugador. La reserva queda en el negocio de la cancha (RES-036) y nace según la política de cobro de ese negocio (RES-037).

La vista del jugador es una lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice`, `depositAmount` (monto a pagar en línea, nulo si no lo hay), `expiresAt` (nulo si no hay plazo), `status`, `paymentMethod`, `createdAt`, `updatedAt`, `court` (solo `name` y `sport`) y `negocio` (solo `nombre` y `slug`, los del negocio de la reserva; `slug` es nulo si el negocio fue eliminado, NEG-048). Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE informarse con `status` `EXPIRED`. La respuesta NO DEBE incluir ningún otro campo de la reserva, de la cancha ni del negocio; en particular, NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`.

Motivo: un negocio eliminado no tiene página a la que enlazar, y su dirección interna no debe salir.
(Previously: `negocio.slug` nunca era nulo.)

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

### RES-010: Consulta de las reservas propias

El sistema DEBE devolver con `GET /bookings/my-bookings` (autenticado) solo las reservas del usuario del token, de todos los negocios, cada una en la vista del jugador (RES-001), con su cancha (`name` y `sport`) y el negocio al que pertenece (`nombre` y `slug`, nulo si el negocio fue eliminado, NEG-048), ordenadas por `startTime` descendente, en cualquier estado salvo los bloqueos. NO DEBE incluir reservas de otras cuentas, aunque sean del mismo negocio. NO DEBE incluir los bloqueos (estado `BLOCKED`, RES-045), ni siquiera los que cargó el propio dueño que consulta. Ningún elemento de la lista DEBE incluir campos ajenos a la vista del jugador; en particular, `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`, `nota` ni `serieId`.

Motivo: un negocio eliminado no tiene página a la que enlazar, y su dirección interna no debe salir.
(Previously: `negocio.slug` nunca era nulo.)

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

#### Escenario: Reserva en un negocio eliminado

- Dado un jugador con una reserva pasada en un negocio eliminado
- Cuando consulta `my-bookings`
- Entonces la reserva figura con el `nombre` del negocio y `negocio.slug` nulo

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir al personal del negocio (`DUENO` o `EMPLEADO`, AUT-039) crear una reserva con `POST /bookings/admin/create` (`courtId`, `startTime` y `endTime`, sin elección de medio de pago, RES-003) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre de la propia cuenta autenticada que la carga, `CONFIRMED` y con el negocio de la cancha (RES-036). Con el negocio suspendido DEBE responder 403 con "El negocio está suspendido. Solo puedes atender las reservas existentes.", sin crear la reserva (NEG-044). La política de cobro del negocio NO se aplica: no exige conexión de Mercado Pago, no fija monto en línea ni vencimiento y no está sujeta a topes. El cobro se registra después (PAG-030). Una cancha de otro negocio DEBE rechazarse según RES-004. Esta es la vía de la reserva con cliente y cobro; el bloqueo de turnos (RES-041 a RES-045) es otra vía, distinta: no tiene cliente ni precio ni cobro, y un turno bloqueado rechaza la carga manual con 409 como cualquier solape (RES-007).

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono o si la reserva la cargó el personal, y `email` `null` si la cuenta fue eliminada, RES-049), `depositStatus`, `refundDue` (PAG-023), `payments` (PAG-026), los datos de cobro de PAG-032 (lo cobrado en línea, saldo pendiente, cobro en el lugar y medio de cobro final) y `nota` y `serieId` (nulos salvo en un bloqueo, RES-013). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: un negocio suspendido no carga turnos nuevos.
(Previously: el personal podía cargar turnos sin importar el estado del negocio.)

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

#### Escenario: Negocio suspendido
- Dado un negocio suspendido y un turno libre
- Cuando el dueño o un empleado intenta cargarlo
- Entonces responde 403 con el texto de suspensión y no se crea la reserva

### RES-023: Creación de reserva de invitado

El sistema DEBE permitir, sin autenticación y dentro del negocio indicado por su slug (NEG-005), crear una reserva de invitado con cuerpo `courtId`, `startTime`, `endTime`, `guestFirstName`, `guestLastName`, `guestPhone` y `guestEmail` (opcional). La cancha DEBE pertenecer al negocio del slug (RES-004). DEBE aplicar `validarTurnoReservable` (RES-004 y RES-005), con la anticipación mínima de 60 minutos, y el no solapamiento (RES-007), y crear la reserva sin usuario (`userId` nulo), con el negocio de la cancha (RES-036), `totalPrice` igual al `pricePerSlot` de la cancha y el estado, el monto en línea y el vencimiento que fija la política del negocio (RES-037). El `courtId` y las fechas siguen las reglas de RES-002 y RES-019 (UTC).

Con política online DEBE responder 201 con `{ token, initPoint }`, donde `initPoint` es el de la preferencia (PAG-020), y aplica el tope de RES-031. Con pago en el lugar DEBE responder 201 con `{ token, initPoint: null }`, NO DEBE crear ninguna preferencia ni llamar a Mercado Pago, y aplica el tope de RES-039.

Con política online, si el negocio no tiene una conexión de Mercado Pago vigente (desconectado, revocado o nunca conectado; NEG-013 y NEG-023), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007 ("Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.") antes de escribir la reserva: NO DEBE crear la reserva, ni ocupar el turno, ni contar para los topes, ni llamar a Mercado Pago. Si falta una variable de la aplicación (PAG-007), responde igualmente 503, también antes de escribir la reserva. Estas verificaciones ocurren después de resolver el negocio por el slug (un slug inexistente o de un negocio inactivo sigue respondiendo 404, NEG-005), de validar el cuerpo y de validar el turno, y antes del chequeo de solapamiento (RES-007): un turno ya ocupado en un negocio sin conexión responde 503, no 409.

Motivo: el invitado queda sujeto a la política de cobro del negocio; un negocio inactivo responde 404 antes de mirar la conexión y ya no se trata como sin conexión.
(Previously: la lista de casos sin conexión incluía "inactivo con el token por renovar".)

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

### RES-028: Consulta de la reserva de invitado por token

El sistema DEBE devolver con `GET /api/v1/public/bookings/:token` (sin autenticación) la reserva cuyo `accessTokenHash` coincide con el SHA-256 del token, con solo los campos públicos: `status`, `startTime`, `endTime`, `expiresAt`, `segundosRestantes`, `totalPrice`, `depositAmount`, `depositStatus` (PAG-023), `guestFirstName`, `refundAtOwnerDiscretion`, `court` con `name` y `sport`, y `negocio` con `slug` (el del negocio de la reserva, nulo si fue eliminado, NEG-048). `segundosRestantes` DEBE calcularse en el servidor como la cantidad entera de segundos completos que faltan desde el instante actual hasta `expiresAt` (ambos instantes reales), redondeada hacia abajo y nunca negativa, cuando el `status` informado es `PENDING` y la reserva tiene `expiresAt`; en cualquier otro caso es `null`. `refundAtOwnerDiscretion` es `true` cuando la reserva está `PENDING` o `CONFIRMED` y su seña está pagada (`depositStatus` `PAID`), es decir, cuando cancelarla dejaría la devolución a criterio del canchero (RES-029); en cualquier otro caso es `false`. NO DEBE exponer el teléfono, el correo, `userId`, ids internos del negocio, los pagos registrados (ni sus ids de Mercado Pago), `accessTokenHash` ni datos de reembolso. Una reserva `PENDING` vencida (aunque el barrido aún no la haya pasado a `EXPIRED`) DEBE informarse con `status` `EXPIRED`. Si el token no corresponde a ninguna reserva o no tiene un formato válido DEBE responder 404 con el mismo mensaje genérico en ambos casos.

Motivo: un negocio eliminado no tiene página a la que enlazar, y su dirección interna no debe salir.
(Previously: `negocio.slug` nunca era nulo.)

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

#### Escenario: Reserva de un negocio eliminado

- Dada una reserva de invitado pasada en un negocio eliminado
- Cuando se consulta con su token
- Entonces responde 200 con los campos públicos y `negocio.slug` nulo

### RES-034: Página de la reserva de invitado (frontend)

El frontend DEBE exponer, sin exigir sesión, la ruta `/reserva/:codigo`, que consulta `GET /public/bookings/:codigo` y muestra el estado de la reserva, la cancha, la fecha y la hora del turno en UTC (`getUTCHours()`, `getUTCMinutes()`), el monto en línea, si lo hay, y su estado (RES-040). Mientras la reserva está `PENDING` vigente DEBE mostrar una cuenta regresiva y un botón de pago: si la página recibió el `initPoint` de la creación (RES-020), el botón lleva a ese link; si no (por ejemplo, al recargar), usa el reintento (PAG-021). El plazo de la cuenta regresiva DEBE contarse desde el momento en que la página recibe la respuesta, usando `segundosRestantes` (RES-028), y NO DEBE depender de comparar `expiresAt` con el reloj del navegador.

Mientras la reserva está pendiente, la página DEBE volver a consultarla periódicamente, cada 20 segundos, con una frecuencia que con una sola pestaña abierta no agote el límite de la consulta (RES-030); mientras la pestaña está oculta NO DEBE hacer esas consultas periódicas, y al volver a estar visible DEBE consultar de nuevo sin esperar al siguiente intervalo, si se cumple la separación mínima, y mantener las consultas periódicas. Son consultas automáticas la periódica y la que dispara el regreso a la pestaña visible. La página NO DEBE enviar una consulta (automática o pedida con "Actualizar estado" o "Reintentar") si pasaron menos de 10 segundos desde que envió la consulta anterior de la reserva, cualquiera haya sido su origen (carga de la página, "Reintentar", "Actualizar estado" o una consulta automática) y haya tenido éxito o no. Una consulta omitida por esta separación NO DEBE quedar pendiente para enviarse al cumplirse los 10 segundos: la siguiente es la que corresponda al intervalo periódico, a un nuevo regreso a la pestaña con la separación cumplida o a una nueva acción del usuario. Mientras la separación no se cumple, los botones "Actualizar estado" y "Reintentar" NO DEBEN enviar la consulta. Una pestaña que sigue visible con la reserva pendiente DEBE volver a consultar a más tardar 30 segundos después de la consulta anterior. La separación mínima NO DEBE demorar la carga inicial de la página ni su recarga, que consultan de inmediato; pasados los 10 segundos, las consultas pedidas con "Reintentar" o "Actualizar estado" se envían de inmediato. Una cancelación exitosa DEBE actualizar la pantalla con la respuesta del pedido de cancelación, sin una consulta adicional.

Al llegar desde la creación DEBE destacar que el enlace es la única forma de volver a la reserva; al llegar a cero DEBE mostrar la reserva como vencida y retirar el botón de pago. Una reserva `EXPIRED` DEBE mostrarse como "Vencida", sin botón de pago ni de cancelación. Una reserva `CANCELLED` DEBE mostrarse como "Cancelada", sin botón de pago ni de cancelación, y DEBE ofrecer "Reservar de nuevo", un enlace a `/<slug>` del negocio de la reserva (RES-028), con una indicación de que para pagar hay que hacer una reserva nueva; si el negocio fue eliminado (NEG-048), NO DEBE ofrecer "Reservar de nuevo", esa indicación ni ningún otro enlace a su página. DEBE ofrecer un botón de cancelación con confirmación mientras la reserva esté `PENDING` o `CONFIRMED`. Cuando `refundAtOwnerDiscretion` es `true`, la confirmación de la cancelación DEBE mostrar, antes de enviar el pedido, una advertencia explícita de que la devolución de la seña queda a criterio del canchero o dueño y no es automática; tras cancelar DEBE volver a mostrar ese aviso si la respuesta trae `refundAtOwnerDiscretion` `true`. Con un código inexistente DEBE mostrar un mensaje de reserva no encontrada. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: un negocio eliminado no tiene página y su dirección puede pasar a otro negocio.
(Previously: una reserva `CANCELLED` ofrecía siempre "Reservar de nuevo".)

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

#### Escenario: Reserva cancelada de un negocio eliminado
- Dada una reserva `CANCELLED` de un negocio eliminado
- Cuando el invitado abre `/reserva/<token>`
- Entonces se muestra "Cancelada" con los datos de la reserva, sin "Reservar de nuevo" ni enlaces a la página del negocio
