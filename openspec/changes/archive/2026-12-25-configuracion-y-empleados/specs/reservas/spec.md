# Delta spec: reservas (cambio `configuracion-y-empleados`)

La operación diaria de reservas pasa del dueño al personal del negocio: el dueño y sus empleados activos (AUT-039). El teléfono de una reserva cargada por el personal deja de viajar como contacto del cliente. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

En los requisitos que no se copian aquí y que nombran al `DUENO` o al "dueño" en una operación que la matriz de AUT-040 concede al personal (RES-005, RES-006, RES-007, RES-015, RES-031, RES-038, RES-039), la regla rige igual para un empleado del mismo negocio que tenga el permiso que la matriz exija (AUT-039, AUT-042). En los escenarios, "un empleado" que ejecuta una operación con permiso se entiende como un empleado que lo tiene.

## AGREGADO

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

## MODIFICADO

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
