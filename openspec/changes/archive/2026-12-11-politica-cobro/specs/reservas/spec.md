# Delta spec: reservas (cambio `politica-cobro`)

Las reservas públicas (con cuenta o de invitado) nacen según la política de cobro del negocio (NEG-024), con topes por titular; el jugador y el dueño dejan de elegir el medio de pago, y el dueño puede desmarcar un turno jugado. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

En esta delta, "política online" es total online o seña, y "política de la reserva" es la que tenía el negocio cuando la reserva se creó.

| Requisito | Tramo |
|---|---|
| RES-001, RES-003 (jugador), RES-006, RES-037, RES-038, RES-039 (cuenta) | T3 |
| RES-023, RES-031, RES-032, RES-039 (invitado) | T4 |
| RES-003 (carga del dueño), RES-014 | T5 |
| RES-020, RES-021, RES-040 | T6 |
| RES-016, RES-022 | T5 y T7 |

## AGREGADO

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

## MODIFICADO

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

### RES-014: Transiciones de estado permitidas

El sistema DEBE permitir únicamente las transiciones `PENDING` a `CONFIRMED` o `CANCELLED`, `CONFIRMED` a `COMPLETED` o `CANCELLED`, y `COMPLETED` a `CONFIRMED` (desmarcar "jugado"), por las rutas de cambio de estado y de cancelación. La vuelta de `COMPLETED` a `CONFIRMED` solo puede pedirla el dueño del negocio de la reserva (RES-015) y NO DEBE modificar el cobro registrado, los pagos, el monto ni el horario. `CANCELLED` y `EXPIRED` son estados terminales. La transición `PENDING` a `EXPIRED` la produce solo el vencimiento (RES-026), nunca un pedido de usuario o de administrador. La única transición que sale de `EXPIRED` es la reactivación a `CONFIRMED` por un pago aprobado con el turno libre (PAG-012). Cualquier otra transición (incluida la de un estado a sí mismo) NO DEBE aplicarse y DEBE responder 409 con "No se puede cambiar una reserva de <actual> a <nuevo>.".

Motivo: el dueño necesita corregir un turno marcado como jugado por error.
(Previously: `COMPLETED` era un estado terminal.)

#### Escenario: Transición permitida
- Dada una reserva `CONFIRMED`
- Cuando el administrador pide `COMPLETED`
- Entonces responde 200 y el estado cambia

#### Escenario: Desmarcar jugado
- Dada una reserva `COMPLETED` del negocio del dueño con un cobro registrado en `EFECTIVO`
- Cuando el dueño pide `CONFIRMED`
- Entonces responde 200, la reserva queda `CONFIRMED`, conserva el cobro registrado y el turno sigue ocupado

#### Escenario: Desmarcar una reserva de otro negocio
- Dada una reserva `COMPLETED` del negocio B
- Cuando el dueño de A pide `CONFIRMED`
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

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir a un `DUENO` crear una reserva con `POST /bookings/admin/create` (`courtId`, `startTime` y `endTime`, sin elección de medio de pago, RES-003) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre del propio dueño autenticado, `CONFIRMED` y con el negocio de la cancha (RES-036). La política de cobro del negocio NO se aplica: no exige conexión de Mercado Pago, no fija monto en línea ni vencimiento y no está sujeta a topes. El cobro se registra después (PAG-030). Una cancha de otro negocio DEBE rechazarse según RES-004.

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono), `depositStatus`, `refundDue` (PAG-023), `payments` (PAG-026) y los datos de cobro de PAG-032 (lo cobrado en línea, saldo pendiente, cobro en el lugar y medio de cobro final). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: el medio de pago deja de elegirse al crear y la vista suma los datos del cobro.
(Previously: `paymentMethod` era obligatorio y la vista no incluía datos de cobro.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva sin `paymentMethod`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Respuesta en la vista del dueño

- Dado un `DUENO` y una cancha de su negocio con `pricePerSlot` 25000 y un turno libre
- Cuando crea la reserva
- Entonces `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` son nulos, `payments` es una lista vacía, lo cobrado en línea es 0, el saldo pendiente es 25000, no hay cobro en el lugar ni medio final, `user` tiene solo `id`, `firstName`, `lastName`, `email` y `phone`, y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Política online sin Mercado Pago

- Dado un negocio con política total online sin conexión de Mercado Pago
- Cuando el dueño carga un turno libre
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Dueño sin teléfono

- Dado un `DUENO` cuya cuenta no tiene teléfono
- Cuando crea la reserva
- Entonces responde 201 y `user.phone` es `null`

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

### RES-020: Grilla de reserva del jugador (frontend)

La página `BookingsPage` DEBE mostrar, por cancha, una grilla fija de horarios de 08:00 a 22:00 en intervalos de una hora, deshabilitando los horarios devueltos por `GET /api/v1/negocios/:slug/bookings/availability` (RES-012) para el negocio de la página y la fecha elegida. La fecha inicial DEBE ser el día actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. DEBE deshabilitar además todo horario cuyo inicio menos el ahora del negocio (RES-004) sea menor que 60 minutos, con la misma regla para visitantes con y sin sesión, y DEBE habilitar el que está a 60 minutos o más si no está ocupado. Un horario no ocupado y ya iniciado DEBE rotularse "Pasado"; un horario no ocupado, aún no iniciado y a menos de 60 minutos DEBE rotularse "Cerrado"; un horario ocupado se rotula "Ocupado". El ahora del negocio usado por la grilla PUEDE renovarse solo al cargar la disponibilidad; si el turno se cerró entretanto, la página DEBE mostrar el rechazo del servidor.

La página DEBE ofrecer una sola acción de reserva, según la política de cobro del negocio (NEG-006), y NO DEBE ofrecer elegir un medio de pago: con política online la acción lleva a pagar en línea (la seña o el total, nombrados como corresponda), y con pago en el lugar reserva sin ofrecer pago en línea. Con la política seña DEBE mostrar antes de reservar el porcentaje de seña del complejo de la cancha (CAN-001), sin calcular el monto en el navegador. Con sesión DEBE enviar reservas de una hora (`startTime` y `endTime` en UTC) sin `paymentMethod`; si la reserva devuelta queda `PENDING`, continúa con el pago (PAG-019), y si queda `CONFIRMED`, informa la reserva hecha y refresca la disponibilidad. Sin sesión DEBE mostrar un formulario de invitado con nombre, apellido, teléfono y correo opcional; el teléfono DEBE pedirse con el prefijo fijo `+54 9` a la vista y 10 dígitos (código de área sin 0 y número sin 15), y DEBE enviarse en formato internacional (`549` seguido de esos dígitos) para que el enlace `wa.me` de ADM-016 funcione; enviar `POST /api/v1/negocios/:slug/bookings` con esos datos y el turno elegido (una hora, en UTC) y llevar al invitado a `/reserva/<token>`, con el `initPoint` si la respuesta lo trae, sin redirigir directo a Mercado Pago, para que vea y guarde su enlace. El `initPoint` nulo de una reserva con pago en el lugar NO es un error. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: la página ofrecía siempre pagar en el club o con Mercado Pago, sin relación con el cobro del negocio.
(Previously: con sesión ofrecía dos acciones fijas, `CASH` o `TRANSFER`, y sin sesión siempre la seña.)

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

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago.

Motivo: la reserva con cuenta ahora puede quedar pendiente de pago y vencer.
(Previously: no tenía estado "Vencida", monto, vencimiento ni botón de pago.)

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

### RES-022: Operación de reservas en el panel de administración (frontend)

El panel `AdminDashboard` DEBE mostrar la grilla diaria desde `GET /bookings/admin/daily`, permitir marcar una reserva como `COMPLETED` o `CANCELLED` mediante `PATCH /bookings/admin/:id/status` y registrar un turno manual de una hora con `POST /bookings/admin/create`, sin ofrecer elegir un medio de pago. En la grilla DEBE ofrecer "Marcar como jugado" solo en las reservas `CONFIRMED`, "Cancelar turno" solo en las reservas `PENDING` o `CONFIRMED` y "Desmarcar jugado" solo en las reservas `COMPLETED`, que envía `{ status: "CONFIRMED" }` (RES-014). El registro del cobro es una acción independiente de estas (ADM-025). DEBE funcionar con reservas sin usuario (de invitado), mostrándolas según ADM-016 y sin fallar por la ausencia de `user`.

Motivo: el dueño necesita desmarcar un turno jugado y ya no declara el medio al cargarlo.
(Previously: una reserva `COMPLETED` no ofrecía acciones y la carga manual pedía el medio de pago.)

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

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/reservas/spec.md`:

- RES-034, primer párrafo: reemplazar "la seña y su estado" por "el monto en línea, si lo hay, y su estado (RES-040)".
- "Fuera de alcance": quitar el punto "Política de cobro por negocio (objetivo, no implementado).".
- Observación 1: marcar como resuelta por `politica-cobro` para las reservas públicas (RES-037); la carga del dueño sigue naciendo `CONFIRMED`.
- Observación 12: marcar como resuelto lo relativo a `EXPIRED` (RES-021).
- Observación 13: marcar como resuelta (RES-003 y RES-020).
