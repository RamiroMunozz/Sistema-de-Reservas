# Delta spec: pagos (cambio `politica-cobro`)

El pago en línea sigue la política de cada reserva (NEG-024 y RES-037), y se agrega el registro del cobro en el lugar y el medio con el que se cobró al final. Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`.

En esta delta, "cobrado en línea" es el monto de los pagos aceptados de la reserva (válidos, sin motivo que los excluya y sin reembolso, PAG-026).

| Requisito | Tramo |
|---|---|
| PAG-001, PAG-005 | T2 |
| PAG-004 | T2 (transitorio) y T3 (definitivo) |
| PAG-022, PAG-023 | T3 |
| PAG-020 | T4 |
| PAG-012, PAG-030, PAG-031, PAG-032 | T5 |
| PAG-019 | T6 |

## AGREGADO

### PAG-030: Registro del cobro en el lugar

El sistema DEBE permitir a un `DUENO` registrar que una reserva de su negocio se cobró en el lugar, indicando el medio: `EFECTIVO` o `MERCADOPAGO`. Solo DEBE aceptarlo en reservas `CONFIRMED` o `COMPLETED` con saldo pendiente (PAG-032), incluidas las creadas antes del cambio y las cargadas por el dueño. El registro cubre siempre el saldo exacto: NO DEBE aceptar un monto, descuentos ni pagos parciales. DEBE guardar el medio y el instante real del registro, y NO DEBE cambiar el estado, `paymentMethod`, `totalPrice`, `depositAmount` ni los pagos de la reserva, ni generar un link de pago. Si la reserva tiene un link de pago guardado, registrar el cobro DEBE vencerlo con la invalidación de mejor esfuerzo de PAG-025 (si Mercado Pago falla o no hay conexión vigente, el cobro queda registrado igual); es la única llamada a Mercado Pago que produce. Un pago que llegue igual se rige por PAG-012. Es una acción independiente de "Marcar como jugado". Una reserva tiene a lo sumo un cobro en el lugar. La validación del estado y del saldo DEBE hacerse de forma serializada con los demás cambios de la reserva (RES-008).

DEBE responder 200 con la reserva en la vista del dueño (RES-016); 400 si el medio o el identificador son inválidos; 401 sin token; 403 para `JUGADOR` y `SUPER_ADMIN`; 404 si la reserva no existe o es de otro negocio, con la misma respuesta en ambos casos (NEG-010); y 409, sin registrar nada, si la reserva está `PENDING`, `CANCELLED` o `EXPIRED`, o no tiene saldo pendiente ni un cobro en el lugar. Sobre una reserva que ya tiene un cobro, el pedido es un cambio de medio (PAG-031).

Motivo: el sistema no registraba con qué medio se cobraba el saldo o el total en la cancha.

#### Escenario: Saldo después de la seña
- Dada una reserva `CONFIRMED` con `totalPrice` 1000 y un pago aceptado de 300
- Cuando el dueño registra el cobro en `EFECTIVO`
- Entonces responde 200, el saldo pendiente pasa a 0, el medio final es `EFECTIVO` y la reserva sigue `CONFIRMED`

#### Escenario: Total en el lugar de una reserva jugada
- Dada una reserva `COMPLETED` sin pagos en línea con `totalPrice` 1000
- Cuando el dueño registra el cobro en `MERCADOPAGO`
- Entonces responde 200, queda cubierto el total y la reserva sigue `COMPLETED`

#### Escenario: Reserva anterior al cambio
- Dada una reserva `CONFIRMED` creada antes del cambio y sin pagos
- Cuando el dueño registra el cobro
- Entonces responde 200 y la reserva muestra el medio registrado

#### Escenario: Link de pago vivo
- Dada una reserva que el dueño confirmó a mano, con un link de pago guardado
- Cuando el dueño registra el cobro
- Entonces responde 200 y se pide a Mercado Pago que ese link expire en ese momento

#### Escenario: Falla al vencer el link
- Dada la misma reserva y Mercado Pago que falla al vencer el link
- Cuando el dueño registra el cobro
- Entonces responde 200, el cobro queda registrado y el error se registra en el log

#### Escenario: Reserva pagada por completo en línea
- Dada una reserva `CONFIRMED` con `totalPrice` 1000 y un pago aceptado de 1000
- Cuando el dueño intenta registrar un cobro
- Entonces responde 409 y no se registra nada

#### Escenario: Estado no cobrable
- Dada una reserva `PENDING`, `CANCELLED` o `EXPIRED`
- Cuando el dueño intenta registrar el cobro
- Entonces responde 409 y no se registra nada

#### Escenario: Medio inválido
- Dado un medio `TRANSFER`, `CASH` o ausente
- Cuando el dueño envía el registro
- Entonces responde 400 y no se registra nada

#### Escenario: Reserva de otro negocio
- Dada una reserva con saldo del negocio B
- Cuando el dueño de A intenta registrar su cobro
- Entonces responde 404, igual que para una reserva inexistente, y la reserva no cambia

#### Escenario: Registro y cancelación simultáneos
- Dados un registro de cobro y una cancelación simultáneos de la misma reserva
- Cuando se procesan
- Entonces se serializan y el registro solo prospera si ocurre antes de la cancelación

### PAG-031: Corrección del cobro en el lugar

El sistema DEBE permitir a un `DUENO`, en una reserva `CONFIRMED` o `COMPLETED` de su negocio con un cobro en el lugar, cambiar el medio (`EFECTIVO` o `MERCADOPAGO`) y borrar el cobro. Cambiar el medio NO DEBE crear un segundo cobro ni alterar el monto cubierto, y DEBE actualizar el instante del cobro, que es siempre el del último registro o cambio. Borrar el cobro DEBE dejar la reserva con el saldo pendiente otra vez, sin cobro ni medio registrado, de modo que pueda registrarse de nuevo. Ninguna corrección DEBE cambiar el estado, los pagos en línea ni llamar a Mercado Pago. Desmarcar "jugado" (RES-014) y corregir el cobro son acciones independientes. Rigen los permisos y el aislamiento de PAG-030; borrar cuando no hay cobro registrado, o corregir en una reserva `CANCELLED` o `EXPIRED`, DEBE responder 409 sin cambios. Cancelar una reserva con cobro registrado NO DEBE borrarlo.

Motivo: el dueño debe poder corregir un cobro cargado por error.

#### Escenario: Cambiar el medio
- Dada una reserva con un cobro registrado en `EFECTIVO`
- Cuando el dueño lo cambia a `MERCADOPAGO`
- Entonces responde 200 y la reserva tiene un único cobro, con medio `MERCADOPAGO` y el instante del cambio

#### Escenario: Borrar el cobro
- Dada una reserva `COMPLETED` con `totalPrice` 1000, un pago aceptado de 300 y un cobro en el lugar
- Cuando el dueño borra el cobro
- Entonces responde 200, el saldo pendiente vuelve a 700, no hay medio final y la reserva sigue `COMPLETED`

#### Escenario: Borrar sin cobro registrado
- Dada una reserva sin cobro en el lugar
- Cuando el dueño intenta borrarlo
- Entonces responde 409

#### Escenario: Corrección en una cancelada
- Dada una reserva con cobro registrado que luego se canceló
- Cuando el dueño intenta cambiar o borrar el cobro
- Entonces responde 409 y el cobro se conserva

#### Escenario: Corrección de otro negocio
- Dada una reserva con cobro del negocio B
- Cuando el dueño de A intenta cambiarlo o borrarlo
- Entonces responde 404 y no cambia nada

### PAG-032: Saldo pendiente y medio de cobro final

El sistema DEBE derivar para toda reserva, sin usar `paymentMethod`:

- **Saldo pendiente**: 0 si hay un cobro en el lugar registrado; en otro caso, `totalPrice` menos lo cobrado en línea, nunca menor que 0.
- **Medio de cobro final**: `MERCADOPAGO` si lo cobrado en línea cubre el `totalPrice`; en otro caso, el medio del cobro en el lugar si está registrado; en otro caso, nulo ("sin registrar").

La vista del dueño (agenda RES-013, listado ADM-008 y las respuestas de alta, cambio de estado, reembolso y registro o corrección del cobro) DEBE incluir lo cobrado en línea, el saldo pendiente, el cobro en el lugar (medio e instante, o nulo) y el medio de cobro final. La vista del jugador y la vista pública del invitado NO DEBEN incluir el cobro en el lugar.

Motivo: en toda reserva debe figurar con qué medio se pagó al final.

#### Escenario: Total pagado en línea
- Dada una reserva con `totalPrice` 1000 y un pago aceptado de 1000
- Cuando el dueño la consulta
- Entonces el saldo es 0 y el medio final es `MERCADOPAGO`

#### Escenario: Seña sin saldo cobrado
- Dada una reserva con `totalPrice` 1000 y un pago aceptado de 300
- Cuando el dueño la consulta
- Entonces el saldo es 700 y el medio final es nulo

#### Escenario: Pago reembolsado
- Dada una reserva cuyo único pago fue reembolsado y sin cobro en el lugar
- Cuando el dueño la consulta
- Entonces el saldo es `totalPrice` y el medio final es nulo

#### Escenario: Dato heredado
- Dada una reserva anterior al cambio con `paymentMethod` `CASH`, sin pagos ni cobro registrado
- Cuando el dueño la consulta
- Entonces el medio final es nulo

## MODIFICADO

### PAG-001: Creación de preferencia de pago

El sistema DEBE permitir que un usuario autenticado cree una preferencia de pago con `POST /api/v1/payments/create-preference` y cuerpo `{ bookingId }`, y DEBE responder 200 con `{ initPoint, sandboxInitPoint, preferenceId }` tomados de la respuesta de Mercado Pago. La preferencia DEBE crearse con la conexión de Mercado Pago del negocio de la reserva (PAG-029). Si el negocio de la reserva no tiene conexión vigente, DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin generar el cobro (decisión D10); esta verificación ocurre después de las de PAG-002, PAG-003 y PAG-004, de modo que una reserva inexistente o ajena (404) o no pagable (409) responde igual que antes de verificar la conexión.

Motivo: no toda reserva `PENDING` o `CONFIRMED` es pagable en línea.
(Previously: el escenario de éxito aceptaba cualquier reserva `PENDING` o `CONFIRMED`.)

#### Escenario: Preferencia creada

- Dado el titular de una reserva pagable (PAG-004) y el negocio de la reserva con conexión vigente
- Cuando envía su `bookingId`
- Entonces responde 200 con `initPoint`, `sandboxInitPoint` y `preferenceId`

#### Escenario: Sin token

- Dado un pedido sin token válido
- Cuando llama a `POST /payments/create-preference`
- Entonces responde 401 y no se genera el cobro

#### Escenario: Negocio sin conexión

- Dada una reserva con cuenta pagable de un negocio sin conexión vigente (desconectado, revocado o nunca conectado)
- Cuando su dueño crea la preferencia
- Entonces responde 503 con el mensaje de negocio sin conexión, no se llama a Mercado Pago y la reserva no cambia

#### Escenario: Reserva cancelada de un negocio sin conexión

- Dada una reserva `CANCELLED` de un negocio sin conexión vigente
- Cuando su dueño crea la preferencia
- Entonces responde 409 (PAG-004), no 503

#### Escenario: Reserva ajena de un negocio sin conexión

- Dada una reserva de otro usuario en un negocio sin conexión vigente
- Cuando el usuario intenta crear su preferencia
- Entonces responde 404 (PAG-003), no 503

### PAG-004: Estados pagables

El sistema DEBE permitir crear la preferencia solo para una reserva cuyo estado efectivo sea `PENDING` y que haya nacido con una política online (total online o seña). Una reserva `PENDING` vencida cuenta como `EXPIRED` aunque el barrido no la haya pasado. En cualquier otro caso DEBE responder 409, sin generar ningún cobro, con el primer mensaje que corresponda en este orden:

1. Reserva `CANCELLED`: "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva."; reserva `COMPLETED` o `EXPIRED`: "Esta reserva no se puede pagar.".
2. Reserva nacida con pago en el lugar: un mensaje propio.
3. Reserva ya pagada, es decir, con un pago aceptado (PAG-026) o un cobro en el lugar registrado: un mensaje propio. No hay segundo link para el saldo.
4. Cualquier otra reserva `CONFIRMED`, incluidas las creadas antes del cambio y las que el dueño confirmó a mano: "Esta reserva no se puede pagar.".

Rige la política con la que nació la reserva, no la vigente del negocio. Las reservas `CONFIRMED` anteriores se cobran con el registro del cobro en el lugar (PAG-030).

Motivo: se podía pagar una reserva vencida aún no barrida o ya pagada, y solo una reserva pendiente de pago en línea necesita un link.
(Previously: se validaba el estado guardado y se aceptaba cualquier `PENDING` o `CONFIRMED`.)

#### Escenario: Reserva cancelada
- Dada una reserva `CANCELLED` del usuario
- Cuando crea la preferencia
- Entonces responde 409 con "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva." y no se genera el cobro

#### Escenario: Reserva completada o vencida
- Dada una reserva `COMPLETED` o `EXPIRED` del usuario
- Cuando crea la preferencia
- Entonces responde 409 con "Esta reserva no se puede pagar." y no se genera el cobro

#### Escenario: Pendiente vencida no barrida
- Dada una reserva `PENDING` del usuario con `expiresAt` en el pasado
- Cuando crea la preferencia
- Entonces responde 409 con "Esta reserva no se puede pagar."

#### Escenario: Nacida con pago en el lugar
- Dada una reserva `CONFIRMED` nacida con pago en el lugar, de un negocio que después cambió a total online
- Cuando su titular crea la preferencia
- Entonces responde 409 y no se llama a Mercado Pago

#### Escenario: Seña ya pagada
- Dada una reserva `CONFIRMED` con la seña pagada
- Cuando su titular crea la preferencia
- Entonces responde 409 y no se genera ningún link por el saldo

#### Escenario: Cobro registrado en el lugar
- Dada una reserva `CONFIRMED` con un cobro en el lugar registrado
- Cuando su titular crea la preferencia
- Entonces responde 409

#### Escenario: Confirmada anterior al cambio sin pago
- Dada una reserva con cuenta `CONFIRMED` creada antes del cambio, sin pagos ni cobro registrado
- Cuando crea la preferencia
- Entonces responde 409 con "Esta reserva no se puede pagar." y no se genera el cobro

#### Escenario: Confirmada a mano por el dueño
- Dada una reserva con cuenta nacida `PENDING` con seña que el dueño pasó a `CONFIRMED` sin pago
- Cuando su titular crea la preferencia
- Entonces responde 409 y no se llama a Mercado Pago

### PAG-005: Contenido de la preferencia

El sistema DEBE crear la preferencia de una reserva con cuenta (`POST /payments/create-preference`) con un único ítem de cantidad 1, `unit_price` igual al `depositAmount` de la reserva (leído de la base, nunca del cliente), `currency_id` `ARS`, título "Reserva - <nombre de la cancha>", `payer.email` igual al correo del usuario de la reserva y `external_reference` igual al `id` de la reserva, con el token del negocio de la reserva (PAG-029) y sin `marketplace_fee`. DEBE fijar la expiración de la preferencia en el `expiresAt` de la reserva y NO DEBE extender ese plazo. La preferencia de una reserva de invitado se rige por PAG-020. Cada preferencia creada DEBE guardar su id en la reserva y vencer la anterior, si la había (PAG-025).

Motivo: cobrar el `totalPrice` de una reserva con seña dejaría cada pago como `AMOUNT_MISMATCH`, y el link no debe sobrevivir a la reserva.
(Previously: `unit_price` era siempre el `totalPrice` y la preferencia no vencía.)

#### Escenario: Referencia y monto
- Dada una reserva con cuenta con `totalPrice` 1000 y `depositAmount` 300
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 300 en `ARS` y `external_reference` es el `id` de la reserva

#### Escenario: Vencimiento
- Dada una reserva con cuenta `PENDING` con `expiresAt` a las 15:15 UTC
- Cuando se crea la preferencia
- Entonces su fecha de expiración es las 15:15 UTC y `expiresAt` no cambia

#### Escenario: Total online
- Dada una reserva con cuenta `PENDING` con `totalPrice` y `depositAmount` 1000
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 1000

#### Escenario: Reserva de invitado
- Dada una reserva de invitado con `depositAmount` 300
- Cuando se crea su preferencia
- Entonces el ítem lleva `unit_price` 300 (PAG-020)

#### Escenario: Segunda preferencia de una reserva con cuenta
- Dada una reserva con cuenta pagable que ya tiene una preferencia guardada
- Cuando su titular crea otra preferencia
- Entonces se guarda el id nuevo y la anterior se vence (PAG-025)

#### Escenario: Sin comisión
- Dada una reserva de un negocio con conexión vigente
- Cuando se crea la preferencia
- Entonces la solicitud a Mercado Pago no incluye `marketplace_fee`

### PAG-012: Pago aprobado

El sistema DEBE, ante un pago con estado `approved`, leer la reserva referenciada con sus pagos y validar la transición dentro del bloqueo de la cancha, y registrar el pago (PAG-026). Si ya existe un pago con ese `mpPaymentId`, NO DEBE hacer nada (PAG-013). El resultado depende de la reserva y del monto, con esta precedencia:
1. Monto distinto del esperado (PAG-014), en cualquier estado (incluida `COMPLETED`) y aunque ya exista un pago válido: motivo `AMOUNT_MISMATCH`, sin cambio de estado.
2. Monto esperado y la reserva ya tiene un pago válido sin reembolso o un cobro en el lugar registrado (PAG-030), en cualquier estado (incluidas `COMPLETED` y `CANCELLED`): motivo `DUPLICATE_PAYMENT`, sin cambio de estado ni de `paymentMethod`. Un pago ya reembolsado (`refundedAt` no nulo) NO cuenta como pago válido sin reembolso.
3. Monto esperado y reserva `COMPLETED` sin pago válido sin reembolso: el pago se registra como válido, sin motivo (cubre la reserva), y el estado no cambia.
4. Monto esperado y reserva `PENDING` (vigente o vencida aún no pasada a `EXPIRED`): pasa a `CONFIRMED`, sin motivo (pago aceptado).
5. Monto esperado y reserva `EXPIRED` (pago tardío): con el turno libre se reactiva a `CONFIRMED` (excepción deliberada a RES-014 y RES-035), sin motivo; con el turno ocupado el estado no cambia y el motivo es `SLOT_TAKEN` (PAG-015).
6. Monto esperado y reserva `CANCELLED`: NO se reactiva; el estado no cambia y el motivo es `PAID_AFTER_CANCEL`. Esta regla es única para reservas con cuenta y de invitado: una reserva `CANCELLED` nunca se reactiva.
7. Monto esperado y reserva `CONFIRMED` sin pago válido sin reembolso (por ejemplo, anterior al cambio, confirmada por el administrador o con un pago anterior ya reembolsado): el pago queda como pago aceptado, sin motivo.
El pago de una reserva `COMPLETED` se registra siempre y NUNCA cambia su estado. Queda fuera de alcance de este requisito un pago aprobado cuya `external_reference` no corresponde a ninguna reserva de este sistema: no es un pago de este sistema, NO se registra y solo emite una advertencia (PAG-011). Al confirmar o aceptar un pago sin motivo, DEBE fijar `paymentMethod` `MERCADOPAGO`. La actualización de estado DEBE ser condicional al estado leído (`where: { id, status: <estado leído> }`). Responde 200 en todos los casos no erróneos.

Motivo: la reserva con cuenta puede cobrar solo la seña, y un pago en línea posterior al cobro en el lugar es un pago de más que hay que devolver.
(Previously: el escenario de la reserva con cuenta usaba el `totalPrice` como monto esperado y no existía el cobro en el lugar.)

#### Escenario: Reserva de invitado pendiente
- Dado un pago aprobado con monto igual al `depositAmount` y una reserva de invitado `PENDING` vigente
- Cuando se procesa
- Entonces la reserva queda `CONFIRMED` con `paymentMethod` `MERCADOPAGO`, el pago queda registrado como válido y sin motivo, y responde 200

#### Escenario: Reserva con cuenta pendiente
- Dada una reserva con cuenta `PENDING` vigente con `totalPrice` 1000 y `depositAmount` 300
- Cuando llega un pago aprobado por 300
- Entonces la reserva queda `CONFIRMED` y el pago queda aceptado sin motivo de reembolso

#### Escenario: Reserva con cuenta con seña pagada por el total
- Dada la misma reserva `PENDING` con `depositAmount` 300
- Cuando llega un pago aprobado por 1000
- Entonces la reserva sigue `PENDING` y el pago queda con motivo `AMOUNT_MISMATCH`

#### Escenario: Reserva sin monto en línea
- Dado un pago aprobado con monto igual al `totalPrice` y una reserva `CONFIRMED` sin `depositAmount` ni pago válido
- Cuando se procesa
- Entonces la reserva sigue `CONFIRMED` con `paymentMethod` `MERCADOPAGO` y el pago registrado como aceptado

#### Escenario: Pago sobre una pendiente vencida no pasada a EXPIRED
- Dada una reserva de invitado `PENDING` con `expiresAt` en el pasado que sigue `PENDING` y ninguna otra reserva activa en su turno
- Cuando llega el pago aprobado por el monto esperado
- Entonces la reserva queda `CONFIRMED`

#### Escenario: Pago tardío con el turno libre
- Dado un pago aprobado por el monto esperado y una reserva `EXPIRED` cuyo turno sigue libre
- Cuando se procesa
- Entonces la reserva vuelve a `CONFIRMED` con `paymentMethod` `MERCADOPAGO` y el pago queda registrado sin motivo

#### Escenario: Pago tardío con el turno ocupado
- Dado un pago aprobado por el monto esperado y una reserva `EXPIRED` cuyo turno fue tomado por otra reserva activa
- Cuando se procesa
- Entonces la reserva sigue `EXPIRED` y el pago queda registrado con motivo `SLOT_TAKEN`

#### Escenario: Pago sobre una reserva cancelada
- Dado un pago aprobado por el monto esperado que llega después de que se canceló una reserva sin pago, con el turno libre
- Cuando se procesa
- Entonces la reserva sigue `CANCELLED`, responde 200 y el pago queda registrado con motivo `PAID_AFTER_CANCEL`

#### Escenario: Segundo pago válido
- Dada una reserva `CONFIRMED` con un pago válido aceptado "111"
- Cuando llega un pago aprobado "222" por el monto esperado
- Entonces la reserva no cambia y el pago "222" queda registrado con motivo `DUPLICATE_PAYMENT`

#### Escenario: Reserva con pago aceptado cancelada y pago nuevo
- Dada una reserva `CANCELLED` cuyo pago aceptado "111" pasó a `OWNER_DISCRETION`
- Cuando llega un pago aprobado "222" por el monto esperado
- Entonces la reserva sigue `CANCELLED` y el pago "222" queda con motivo `DUPLICATE_PAYMENT`

#### Escenario: Pago después del cobro en el lugar
- Dada una reserva `CONFIRMED` o `COMPLETED` con un cobro en el lugar registrado y sin pagos en línea
- Cuando llega un pago aprobado por el monto esperado
- Entonces la reserva y su cobro no cambian, y el pago queda registrado con motivo `DUPLICATE_PAYMENT` (reembolso obligatorio, PAG-023)

#### Escenario: Cobro borrado después del pago duplicado
- Dada una reserva con un pago `DUPLICATE_PAYMENT` recibido con el cobro registrado
- Cuando el dueño borra el cobro
- Entonces el pago conserva su motivo y sigue pendiente de reembolso

#### Escenario: Reserva completada, primer pago válido
- Dado un pago aprobado por el monto esperado y una reserva `COMPLETED` sin pago válido
- Cuando se procesa
- Entonces el pago queda registrado como válido y sin motivo, la reserva sigue `COMPLETED` y responde 200

#### Escenario: Reserva completada con pago válido previo
- Dado un pago aprobado por el monto esperado y una reserva `COMPLETED` que ya tenía un pago válido sin reembolso
- Cuando se procesa
- Entonces el pago queda registrado con motivo `DUPLICATE_PAYMENT` y la reserva sigue `COMPLETED`

#### Escenario: Reserva completada con monto incorrecto
- Dado un pago aprobado de monto distinto del esperado y una reserva `COMPLETED`, con o sin pago válido previo
- Cuando se procesa
- Entonces el pago queda registrado con motivo `AMOUNT_MISMATCH` y la reserva sigue `COMPLETED`

#### Escenario: Monto incorrecto con pago válido previo
- Dada una reserva `CONFIRMED` con un pago válido sin reembolso
- Cuando llega un pago aprobado de monto distinto del esperado
- Entonces el pago queda registrado con motivo `AMOUNT_MISMATCH` (no `DUPLICATE_PAYMENT`)

#### Escenario: Pago válido después de un reembolso
- Dada una reserva `CONFIRMED` cuyo único pago válido ya fue reembolsado (`refundedAt` definido)
- Cuando llega un pago aprobado por el monto esperado
- Entonces el pago queda registrado como válido y sin motivo (no es `DUPLICATE_PAYMENT`) y `depositStatus` es `PAID`

#### Escenario: Pago de otro sistema
- Dado un pago aprobado cuya `external_reference` no corresponde a ninguna reserva de este sistema
- Cuando se procesa
- Entonces no se registra ningún pago, se emite una advertencia y responde 200

#### Escenario: Validación bajo el bloqueo
- Dados un pago aprobado y una cancelación simultáneos sobre la misma reserva
- Cuando se procesan
- Entonces ambas operaciones se serializan por el bloqueo de la cancha y el resultado final es coherente con una de las dos secuencias posibles

### PAG-019: Inicio del pago en el frontend

El frontend DEBE iniciar el pago en línea de una reserva con cuenta llamando a `POST /payments/create-preference` con su `id` y redirigiendo el navegador a `initPoint`, en dos casos: en `BookingsPage`, después de crear la reserva (`POST /bookings`, una hora en UTC y sin `paymentMethod`) cuando queda `PENDING`; y en `MyBookingsPage`, con el botón de pago de una reserva pendiente (RES-021), sin crear otra reserva. NO DEBE ofrecer ni iniciar el pago en línea de una reserva con pago en el lugar. DEBE mostrar el `detail` o `message` del servidor, o un texto genérico, si alguna llamada falla (incluido el 503 de negocio sin conexión, PAG-007, cuyo mensaje se muestra tal cual); y "No se pudo obtener el link de pago de Mercado Pago." si no hay `initPoint`.

Motivo: el pago depende de la política y debe poder retomarse mientras la reserva está pendiente.
(Previously: solo `BookingsPage` iniciaba el pago, con `paymentMethod` `TRANSFER`, y `MyBookingsPage` no tenía lógica de pago.)

#### Escenario: Pago al reservar
- Dado un jugador con un horario libre en un negocio con política online
- Cuando confirma la reserva
- Entonces se crea la reserva, se crea la preferencia y se redirige a `initPoint`

#### Escenario: Pago desde Mis reservas
- Dada una reserva `PENDING` vigente con monto en línea
- Cuando el jugador pulsa el botón de pago
- Entonces se crea la preferencia de esa reserva y se redirige a `initPoint`, sin crear otra reserva

#### Escenario: Falla de la preferencia
- Dado que `create-preference` responde un error
- Cuando se confirma el pago
- Entonces se muestra el mensaje de error del servidor y la reserva ya creada permanece pendiente

#### Escenario: Pago en el lugar
- Dada una reserva creada que queda `CONFIRMED`
- Cuando termina la creación
- Entonces no se llama a `create-preference`

### PAG-020: Preferencia de la reserva de invitado

El sistema DEBE crear, al crearse una reserva de invitado con política online (RES-023), una preferencia de Mercado Pago con la conexión del negocio de la reserva (PAG-029), con un único ítem de cantidad 1, `unit_price` igual al `depositAmount` de la reserva (la seña o, en total online, el `totalPrice`; nunca un valor del cliente), `currency_id` `ARS`, título "Seña - <nombre de la cancha>" cuando el monto es menor que el `totalPrice` y "Reserva - <nombre de la cancha>" cuando es igual, y `external_reference` igual al `id` de la reserva, sin `marketplace_fee`. DEBE fijar la expiración de la preferencia en el `expiresAt` de la reserva, de modo que no pueda pagarse después. DEBE fijar `back_urls.success`, `failure` y `pending` en `<FRONTEND_URL>/reserva/<token>` y `notification_url` como en PAG-006. Si la reserva tiene `guestEmail`, DEBE enviarlo como `payer.email`; si no lo tiene, NO DEBE enviar `payer.email`. Las variables requeridas y los errores 503 siguen PAG-007; la falta de conexión del negocio se detecta antes de escribir la reserva (RES-023). Con pago en el lugar NO DEBE crearse ninguna preferencia.

Motivo: el invitado puede pagar el total o no pagar en línea.
(Previously: toda reserva de invitado creaba una preferencia de seña con título "Seña - <cancha>".)

#### Escenario: Monto y referencia
- Dada una reserva de invitado con `totalPrice` 1000 y `depositAmount` 300
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 300 en `ARS` y `external_reference` es el `id` de la reserva

#### Escenario: Total online
- Dada una reserva de invitado con `totalPrice` y `depositAmount` 1000
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 1000 y su título no dice "Seña"

#### Escenario: Pago en el lugar
- Dada una reserva de invitado nacida con pago en el lugar
- Cuando se crea, o se pide un nuevo link con su token (PAG-021)
- Entonces no se crea ninguna preferencia y el pedido de link responde 409

#### Escenario: Vencimiento de la preferencia
- Dada una reserva con `expiresAt` a las 15:15 UTC
- Cuando se crea la preferencia
- Entonces su fecha de expiración es las 15:15 UTC

#### Escenario: Retorno al link privado
- Dado un token `abc` y `FRONTEND_URL` igual a `https://app.ejemplo.test`
- Cuando se crea la preferencia
- Entonces las tres `back_urls` son `https://app.ejemplo.test/reserva/abc`

#### Escenario: Invitado sin correo
- Dada una reserva de invitado sin `guestEmail`
- Cuando se crea la preferencia
- Entonces la preferencia no incluye `payer.email`

#### Escenario: Token del negocio de la reserva
- Dados los negocios A y B conectados con tokens distintos
- Cuando un invitado crea una reserva en B
- Entonces la preferencia se crea con el token de B y `notification_url` lleva el `id` de B

### PAG-022: Cálculo del monto en línea

El sistema DEBE calcular el `depositAmount` de una reserva pública, con cuenta o de invitado, según la política del negocio al crearla (RES-037), y DEBE persistirlo: con seña, `totalPrice` multiplicado por `depositPercent` del complejo de la cancha y dividido por 100, redondeado a 2 decimales (mitad hacia arriba); con total online, el `totalPrice`; con pago en el lugar, nulo. Las reservas cargadas por el dueño NO DEBEN tener `depositAmount`. Un cambio posterior de `depositPercent` o de la política NO DEBE modificar el `depositAmount` de las reservas ya creadas. Con `depositPercent` igual a 100 la seña es igual al `totalPrice`.

Motivo: la seña pasa a aplicarse también a las cuentas y existe el cobro del total.
(Previously: solo las reservas de invitado tenían `depositAmount`.)

#### Escenario: Porcentaje por defecto
- Dado `totalPrice` 1000, `depositPercent` 30 (valor por defecto) y política seña
- Cuando un jugador o un invitado crea la reserva
- Entonces `depositAmount` es 300.00

#### Escenario: Redondeo
- Dado `totalPrice` 10.05 y `depositPercent` 33
- Cuando se calcula la seña
- Entonces `depositAmount` es 3.32

#### Escenario: Cobro del precio completo
- Dado `depositPercent` 100 con política seña, o la política total online con cualquier porcentaje
- Cuando se crea la reserva
- Entonces `depositAmount` es igual a `totalPrice`

#### Escenario: Pago en el lugar
- Dada la política pago en el lugar
- Cuando se crea la reserva
- Entonces `depositAmount` es nulo

#### Escenario: Cambio posterior
- Dada una reserva con `depositAmount` 300 y luego el porcentaje o la política modificados
- Cuando se consulta la reserva
- Entonces `depositAmount` sigue en 300

### PAG-023: Estado de la seña y reembolso pendiente de la reserva

El sistema DEBE derivar de los pagos registrados de la reserva (PAG-026), sin campos propios en la reserva, dos valores. `depositStatus`: `PAID` si existe un pago válido (`isValid`) sin reembolso; en otro caso `REFUNDED` si existe un pago válido y todos los pagos válidos fueron reembolsados; en otro caso `PENDING`. Un pago con motivo `AMOUNT_MISMATCH` NO cuenta como seña pagada. Las reservas sin `depositAmount` (pago en el lugar, cargas del dueño y reservas con cuenta anteriores al cambio) DEBEN informar `depositStatus` nulo. El cobro en el lugar NO modifica `depositStatus` ni `refundDue`. `refundDue`: `REQUIRED` si existe algún pago sin reembolso con motivo de reembolso distinto de `OWNER_DISCRETION`; en otro caso `AT_DISCRETION` si los únicos pagos sin reembolso con motivo son `OWNER_DISCRETION` (el canchero decide, DP-11, también cuando se pagó el total); en otro caso `null` (nada por reembolsar). Al pasar una reserva a `CANCELLED` por cualquier vía, DEBE registrar `depositPaidAtCancel`: verdadero si en ese momento tenía un pago válido aceptado (PAG-026), falso si no. Las reservas sin pagos registrados anteriores a los pagos registrados tienen `refundDue` `null` y su `depositPaidAtCancel` no se usa para derivar nada.

Motivo: las reservas con cuenta pueden tener monto en línea y el total pagado se devuelve con el mismo criterio.
(Previously: se identificaba a las reservas sin `depositAmount` con las reservas con cuenta.)

#### Escenario: Seña pendiente
- Dada una reserva con `depositAmount` sin pagos registrados
- Cuando se informa su estado
- Entonces `depositStatus` es `PENDING` y `refundDue` es nulo

#### Escenario: Seña pagada
- Dada una reserva con un pago válido sin reembolso
- Cuando se informa su estado
- Entonces `depositStatus` es `PAID`

#### Escenario: Seña reembolsada
- Dada una reserva cuyo único pago válido tiene `refundedAt`
- Cuando se informa su estado
- Entonces `depositStatus` es `REFUNDED` y `refundDue` es nulo

#### Escenario: Reserva sin monto en línea
- Dada una reserva sin `depositAmount`
- Cuando se informa su estado
- Entonces `depositStatus` es nulo

#### Escenario: Monto no coincide
- Dada una reserva `PENDING` con un único pago con motivo `AMOUNT_MISMATCH` sin reembolso
- Cuando se informa su estado
- Entonces `depositStatus` es `PENDING` y `refundDue` es `REQUIRED`

#### Escenario: Reembolso obligatorio por turno ocupado
- Dada una reserva `EXPIRED` con un pago con motivo `SLOT_TAKEN` sin reembolso
- Cuando se informa su estado
- Entonces `refundDue` es `REQUIRED`

#### Escenario: Pagó después de cancelar
- Dada una reserva `CANCELLED` con un pago con motivo `PAID_AFTER_CANCEL` sin reembolso
- Cuando se informa su estado
- Entonces `refundDue` es `REQUIRED`

#### Escenario: A criterio del canchero
- Dada una reserva `CANCELLED` cuyo único pago sin reembolso tiene motivo `OWNER_DISCRETION`
- Cuando se informa su estado
- Entonces `refundDue` es `AT_DISCRETION`

#### Escenario: Obligatorio tiene precedencia
- Dada una reserva con un pago `OWNER_DISCRETION` y otro `DUPLICATE_PAYMENT`, ambos sin reembolso
- Cuando se informa su estado
- Entonces `refundDue` es `REQUIRED`; si se reembolsa el duplicado, pasa a `AT_DISCRETION`

#### Escenario: Registro al cancelar
- Dada una reserva con un pago válido aceptado que se cancela, y otra sin pagos que se cancela
- Cuando se persisten las cancelaciones
- Entonces la primera queda con `depositPaidAtCancel` verdadero y la segunda con falso

#### Escenario: Sin reembolso pendiente
- Dada una reserva `CONFIRMED` con su pago válido aceptado, o una reserva sin pagos
- Cuando se informa su estado
- Entonces `refundDue` es nulo

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/pagos/spec.md`:

- Eliminar la línea suelta bajo PAG-019 "`MyBookingsPage` no contiene lógica de pago; solo declara el campo `paymentMethod` en su tipo.".
- "Fuera de alcance": quitar el punto "Política de cobro por negocio (objetivo, no implementado)." y el pago en efectivo del primer punto, que pasa a PAG-030 a PAG-032.
- Observaciones 1, 10 y 17: marcar como resueltas por `politica-cobro` (la observación 1, para las reservas creadas desde el cambio).
