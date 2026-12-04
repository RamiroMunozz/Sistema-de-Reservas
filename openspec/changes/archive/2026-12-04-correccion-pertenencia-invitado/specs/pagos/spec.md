# Delta spec: pagos (cambio `correccion-pertenencia-invitado`)

Iguala la reserva ajena con la inexistente al crear la preferencia de pago y ajusta el reembolso manual al comportamiento real (reembolso total). Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`.

| Requisito | Tramo |
|---|---|
| PAG-001 | U2 |
| PAG-003 | U2 |
| PAG-018 | U2 |
| PAG-024 | U4 |

## MODIFICADO

### PAG-001: Creación de preferencia de pago

El sistema DEBE permitir que un usuario autenticado cree una preferencia de pago con `POST /api/v1/payments/create-preference` y cuerpo `{ bookingId }`, y DEBE responder 200 con `{ initPoint, sandboxInitPoint, preferenceId }` tomados de la respuesta de Mercado Pago. La preferencia DEBE crearse con la conexión de Mercado Pago del negocio de la reserva (PAG-029). Si el negocio de la reserva no tiene conexión vigente, DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin generar el cobro (decisión D10); esta verificación ocurre después de las de PAG-002, PAG-003 y PAG-004, de modo que una reserva inexistente o ajena (404) o no pagable (409) responde igual que antes de verificar la conexión.

Motivo: una reserva ajena pasa a responder 404, igual que una inexistente.
(Previously: una reserva ajena respondía 403.)

#### Escenario: Preferencia creada

- Dado el dueño de una reserva en estado `CONFIRMED` o `PENDING` y el negocio de la reserva con conexión vigente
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

### PAG-003: Existencia y titularidad de la reserva

El sistema DEBE responder 404 con "Reserva no encontrada" si la reserva no existe, si el `userId` de la reserva no coincide con el del token o si es una reserva de invitado (sin `userId`), con la misma respuesta en los tres casos, cualquiera sea el estado de la reserva, sin generar ningún cobro ni modificar la reserva. Esto aplica también al rol `DUENO`: no hay excepción por rol.

Motivo: responder 403 revelaba que la reserva existe y contradecía la regla de que un recurso ajeno responde igual que uno inexistente.
(Previously: una reserva de otro usuario respondía 403 con "No tienes autorización para pagar esta reserva.".)

#### Escenario: Reserva inexistente

- Dado un UUID sin reserva
- Cuando el usuario crea la preferencia
- Entonces responde 404 y no se genera el cobro

#### Escenario: Reserva ajena

- Dada una reserva de otro usuario
- Cuando el usuario intenta pagarla
- Entonces responde 404 con "Reserva no encontrada", igual que para una reserva inexistente, y no se genera el cobro

#### Escenario: Reserva de invitado

- Dada una reserva de invitado
- Cuando un usuario autenticado intenta pagarla por esta ruta
- Entonces responde 404 con "Reserva no encontrada" y no se genera el cobro

#### Escenario: Reserva ajena no pagable

- Dada una reserva `CANCELLED` de otro usuario
- Cuando el usuario intenta pagarla
- Entonces responde 404, no 409

#### Escenario: Dueño sobre una reserva ajena

- Dado un usuario `DUENO` y una reserva de un jugador en su negocio
- Cuando intenta crear la preferencia por esta ruta
- Entonces responde 404 y no se genera el cobro

### PAG-018: Formato de errores

El sistema DEBE responder los errores de pagos con el formato `type/title/status/detail/instance` (errores de negocio y validación Zod) y 500 genérico para los no controlados, salvo el 401 por falta de usuario en el controlador, que usa `{ message: "Usuario no autenticado." }`.

Motivo: el escenario de error de negocio usaba la reserva ajena con el mensaje de autorización, que deja de existir (PAG-003).
(Previously: el texto es el mismo; el escenario "Error de negocio" esperaba el mensaje de autorización para una reserva ajena.)

#### Escenario: Error de negocio

- Dada una reserva ajena
- Cuando se crea la preferencia
- Entonces responde 404 con el formato `type/title/status/detail/instance` y `detail` "Reserva no encontrada"

### PAG-024: Reembolso manual de un pago

El sistema DEBE permitir a un `DUENO` reembolsar un pago registrado de una reserva de su negocio con `POST /api/v1/payments/admin/payments/:paymentId/refund` (`:paymentId` es el `id` del `BookingPayment`, NO el id de Mercado Pago; 401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN`, 400 si no es un UUID). La operación DEBE reembolsar en Mercado Pago, con la conexión del negocio de la reserva del pago (PAG-029), el pago cuyo `mpPaymentId` es el del `BookingPayment`, de forma total: el pedido NO DEBE indicar un monto, de modo que Mercado Pago devuelva el saldo completo del pago. Solo si Mercado Pago lo acepta DEBE registrar `refundedAt` con el instante actual, y responder 200 con la reserva del pago actualizada. DEBE responder 404 si el pago no existe o si su reserva pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin llamar a Mercado Pago ni modificar el pago, y 409, sin llamar a Mercado Pago, si el pago no tiene motivo de reembolso (un pago válido aceptado de una reserva activa no se reembolsa por esta vía) o si ya fue reembolsado (`refundedAt` no nulo): repetir el reembolso de un pago ya reembolsado responde 409 y no genera un segundo reembolso. Si el negocio no tiene conexión vigente (desconectado, revocado o nunca conectado), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin llamar a Mercado Pago y dejando `refundedAt` nulo: el reembolso queda pendiente hasta que el negocio se reconecte (D13), sin bloquear la desconexión (NEG-019). Si el negocio se reconectó con otra cuenta de Mercado Pago (NEG-020), el reembolso de un pago cobrado con la cuenta anterior no se puede hacer con el token nuevo: Mercado Pago lo rechaza, DEBE responder un error de servidor (5xx) y dejar `refundedAt` nulo. Si Mercado Pago falla, DEBE responder un error de servidor (5xx) sin detalle interno y dejar `refundedAt` nulo, de modo que pueda reintentarse. Aplica a los cinco motivos (`AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT`, `OWNER_DISCRETION`) y a cualquier estado de la reserva. El reembolso NO se ejecuta de forma automática en ningún caso (DP-11). Se conserva la clave de idempotencia por intento del reembolso y la consulta previa del pago.

Motivo: el reembolso real es total (devuelve el saldo completo) y no envía el monto registrado; además, la respuesta es la reserva en la vista del dueño.
(Previously: indicaba que el pago se reembolsaba por su `amount` y que la respuesta era el pago actualizado.)

#### Escenario: Reembolso exitoso

- Dado un pago con motivo `OWNER_DISCRETION` y sin `refundedAt`, de una reserva del negocio del dueño con conexión vigente
- Cuando el `DUENO` solicita el reembolso y Mercado Pago lo acepta
- Entonces responde 200, se pide a Mercado Pago el reembolso total del pago, sin monto, con el token del negocio, y `refundedAt` queda definido

#### Escenario: Pago de monto incorrecto en una reserva activa

- Dado un pago con motivo `AMOUNT_MISMATCH` de una reserva `PENDING` o `CONFIRMED` del negocio del dueño
- Cuando el `DUENO` solicita el reembolso y Mercado Pago lo acepta
- Entonces responde 200, `refundedAt` queda definido y la reserva conserva su estado

#### Escenario: Pago de una reserva vencida

- Dado un pago con motivo `SLOT_TAKEN` de una reserva `EXPIRED` del negocio del dueño
- Cuando el `DUENO` solicita el reembolso y Mercado Pago lo acepta
- Entonces responde 200 y `refundedAt` queda definido

#### Escenario: Pago aceptado de una reserva activa

- Dado el pago válido aceptado (sin motivo) de una reserva `CONFIRMED` del negocio del dueño
- Cuando el `DUENO` solicita el reembolso
- Entonces responde 409 y no se llama a Mercado Pago

#### Escenario: Pago ya reembolsado

- Dado un pago ya reembolsado
- Cuando el `DUENO` solicita otra vez el reembolso
- Entonces responde 409, no se llama a Mercado Pago y `refundedAt` no cambia

#### Escenario: Identificador del pago

- Dado un pago con `mpPaymentId` "111" y `id` de `BookingPayment` igual a un UUID
- Cuando el `DUENO` llama a la operación con "111" como `:paymentId`
- Entonces responde 400 (no es un UUID) y no se llama a Mercado Pago

#### Escenario: Falla de Mercado Pago

- Dado que Mercado Pago rechaza el reembolso
- Cuando el `DUENO` lo solicita
- Entonces responde 5xx y `refundedAt` sigue nulo

#### Escenario: Sin permisos

- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando solicita el reembolso
- Entonces responde 403 y no se llama a Mercado Pago

#### Escenario: Pago inexistente

- Dado un UUID sin pago registrado
- Cuando el `DUENO` solicita el reembolso
- Entonces responde 404

#### Escenario: Pago de otro negocio

- Dados los negocios A y B y un pago con motivo de reembolso y sin `refundedAt` de una reserva de B
- Cuando el dueño de A solicita su reembolso
- Entonces responde 404, igual que para un pago inexistente, no se llama a Mercado Pago y `refundedAt` sigue nulo

#### Escenario: Negocio sin conexión

- Dado un pago con motivo de reembolso de una reserva de un negocio desconectado o con conexión revocada
- Cuando su dueño solicita el reembolso
- Entonces responde 503 con el mensaje de negocio sin conexión, no se llama a Mercado Pago y `refundedAt` sigue nulo

#### Escenario: Reembolso pendiente hasta reconectar

- Dado un pago con motivo de reembolso de un negocio desconectado, que el dueño reembolsa y recibe 503, y luego reconecta la misma cuenta
- Cuando el dueño solicita otra vez el reembolso y Mercado Pago lo acepta
- Entonces responde 200 y `refundedAt` queda definido

#### Escenario: Reembolso con una cuenta distinta de la que cobró

- Dado un pago cobrado con la cuenta "111" de un negocio que se reconectó con la cuenta "222"
- Cuando su dueño solicita el reembolso y Mercado Pago lo rechaza porque el pago no pertenece a la cuenta "222"
- Entonces responde 5xx sin detalle interno y `refundedAt` sigue nulo

#### Escenario: Token del negocio que cobró

- Dados los negocios A y B conectados con tokens distintos y un pago de una reserva de B
- Cuando el dueño de B solicita el reembolso
- Entonces la llamada a Mercado Pago usa el token de B

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/pagos/spec.md`, además de la fusión de los requisitos:

- "Fuera de alcance": reemplazar el punto "Seña, política de cobro por negocio, reserva de invitado, reembolsos y aislamiento por negocio (objetivo, no implementado)." por uno que deje fuera solo la política de cobro por negocio; lo demás ya está implementado.
