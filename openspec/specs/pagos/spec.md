# Spec: pagos

## Propósito

Describe el comportamiento vigente (multi-tenant) del cobro online con Mercado Pago: creación de la preferencia de pago para una reserva existente y procesamiento del webhook que confirma o cancela la reserva según el resultado. La creación, cancelación y estados de las reservas se documentan en `openspec/specs/reservas/spec.md` y no se repiten aquí.

## Requisitos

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

### PAG-002: Validación del cuerpo de la preferencia

El sistema DEBE rechazar con 400 los cuerpos donde `bookingId` falte o no sea un UUID válido, y NO DEBE consultar la reserva en ese caso.

#### Escenario: `bookingId` inválido

- Dado un usuario autenticado
- Cuando envía `bookingId: "no-es-uuid"` o un cuerpo vacío
- Entonces responde 400 y no se consulta la reserva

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

### PAG-006: URLs de retorno y de notificación

El sistema DEBE fijar, para las reservas con cuenta, `back_urls.success`, `failure` y `pending` en `<FRONTEND_URL>/mis-reservas` (con `http://localhost:5173` si `FRONTEND_URL` no está definida), y, para las reservas de invitado, en `<FRONTEND_URL>/reserva/<token>`. DEBE enviar `auto_return: "approved"` solo cuando las URLs de retorno usan `https`; con `http` (por ejemplo `localhost`) NO DEBE enviarlo. DEBE fijar `notification_url` en `<BACKEND_URL>/api/v1/payments/webhook?source_news=webhooks&negocio=<id del negocio de la reserva>` en ambos casos.

Motivo: el invitado vuelve a su link privado, que muestra el estado de la reserva. Mercado Pago rechaza `auto_return` con URLs de `localhost`, y sin `auto_return` la página de pago aprobado no garantiza el regreso (T-8.4). El webhook necesita el negocio para elegir el token con que consultar el pago (PAG-027).
(Previously: `notification_url` era `<BACKEND_URL>/api/v1/payments/webhook?source_news=webhooks` sin el negocio.)

#### Escenario: URL de notificación
- Dados `BACKEND_URL` igual a `https://api.ejemplo.test` y una reserva del negocio con `id` `N1`
- Cuando se crea la preferencia
- Entonces `notification_url` es `https://api.ejemplo.test/api/v1/payments/webhook?source_news=webhooks&negocio=N1`

#### Escenario: `FRONTEND_URL` ausente
- Dada `FRONTEND_URL` sin definir
- Cuando se crea la preferencia de una reserva con cuenta
- Entonces las URLs de retorno apuntan a `http://localhost:5173/mis-reservas`

#### Escenario: Retorno del invitado
- Dada una reserva de invitado con token `abc`
- Cuando se crea su preferencia
- Entonces las URLs de retorno apuntan a `<FRONTEND_URL>/reserva/abc`

#### Escenario: Regreso automático con `https`
- Dada `FRONTEND_URL` igual a `https://app.ejemplo.test`
- Cuando se crea una preferencia
- Entonces se envía `auto_return: "approved"`

#### Escenario: Sin regreso automático en desarrollo
- Dada `FRONTEND_URL` sin definir (`http://localhost:5173`)
- Cuando se crea una preferencia
- Entonces no se envía `auto_return`

### PAG-007: Variables requeridas, negocio sin conexión y error 503

El sistema DEBE exigir, para toda operación que use la conexión de un negocio (crear o vencer una preferencia, consultar un pago, reembolsar, renovar) y para iniciar la conexión, las cuatro variables de la aplicación: `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` (necesaria para cifrar y descifrar los tokens). Si falta cualquiera de ellas, DEBE responder 503 con "Los pagos con Mercado Pago no están configurados." (`ServiceUnavailableError`), sin generar el cobro. Si la plataforma está configurada pero el negocio de la operación no tiene conexión vigente (desconectado, revocado, nunca conectado, o inactivo con el token por renovar), DEBE responder 503 con el mensaje "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.", sin generar el cobro y sin llamar a Mercado Pago. DEBE exigir también `BACKEND_URL`; si falta, la respuesta es 502 sin detalle interno, no 503. Cualquier otro error al crear la preferencia en Mercado Pago DEBE responder 502 sin detalle interno, y el registro del error NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). El sistema NO DEBE leer `MERCADOPAGO_ACCESS_TOKEN`.

Motivo: el token de acceso deja de ser una variable global y pasa a ser un dato de cada negocio; un negocio sin conexión debe recibir un error claro y distinto del de la plataforma sin configurar (D2, D10). Los errores al crear la preferencia responden 502 sin detalle porque el error crudo del SDK puede traer encabezados con el token del negocio (revisión T-7.7, W1).
(Previously: se exigían `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_ACCESS_TOKEN`, y no existía el caso de negocio sin conexión.)

#### Escenario: Falta el secreto del webhook
- Dado `MERCADOPAGO_WEBHOOK_SECRET` vacío
- Cuando el dueño de una reserva pagable crea la preferencia
- Entonces responde 503 con el mensaje de no configurado y no se genera el cobro

#### Escenario: Falta la clave de cifrado
- Dada `MERCADOPAGO_CLAVE_CIFRADO` vacía
- Cuando se crea la preferencia
- Entonces responde 503 con el mensaje de no configurado y no se genera el cobro

#### Escenario: Falta el identificador de la aplicación
- Dada `MERCADOPAGO_CLIENT_ID` vacía
- Cuando se crea la preferencia de una reserva de un negocio conectado
- Entonces responde 503 con el mensaje de no configurado y no se genera el cobro

#### Escenario: Negocio sin conexión
- Dada la plataforma configurada y un negocio sin conexión vigente
- Cuando se crea la preferencia de una de sus reservas
- Entonces responde 503 con "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online." y no se llama a Mercado Pago

#### Escenario: Variable de entorno retirada
- Dada `MERCADOPAGO_ACCESS_TOKEN` definida y la conexión del negocio vigente
- Cuando se crea la preferencia
- Entonces se usa el token de la conexión del negocio, no el del entorno

#### Escenario: Falta `BACKEND_URL`
- Dado `BACKEND_URL` vacía
- Cuando se crea la preferencia
- Entonces responde 502 sin detalle interno y no se genera el cobro

#### Escenario: Error de Mercado Pago al crear la preferencia
- Dado un negocio conectado y un error de Mercado Pago que no revoca la conexión (NEG-023) al crear la preferencia, con el token en los encabezados del error
- Cuando se crea la preferencia
- Entonces responde 502 sin detalle interno y el token no aparece en la respuesta ni en los registros

### PAG-008: Aviso de configuración al arrancar

El servidor DEBE, al iniciar, emitir por consola una advertencia que liste las variables `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` que falten, y NO DEBE impedir el arranque por esa causa. NO DEBE advertir por `MERCADOPAGO_ACCESS_TOKEN`. Una `MERCADOPAGO_CLAVE_CIFRADO` presente pero inválida se rige por NEG-014 (el arranque falla).

Motivo: las variables de la aplicación de la plataforma reemplazan a la cuenta global.
(Previously: la advertencia listaba `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET`.)

#### Escenario: Configuración incompleta
- Dada la ausencia de `MERCADOPAGO_WEBHOOK_SECRET`
- Cuando arranca el servidor
- Entonces registra "Mercado Pago no está configurado (faltan: MERCADOPAGO_WEBHOOK_SECRET). Los pagos online responderán 503." y continúa iniciando

#### Escenario: Varias variables ausentes
- Dadas ausentes `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLAVE_CIFRADO`
- Cuando arranca el servidor
- Entonces el aviso lista ambas variables y el servidor continúa iniciando

#### Escenario: Variable retirada
- Dada solo `MERCADOPAGO_ACCESS_TOKEN` definida, sin las demás
- Cuando arranca el servidor
- Entonces el aviso lista las cuatro variables nuevas y no menciona `MERCADOPAGO_ACCESS_TOKEN`

### PAG-009: Verificación de firma del webhook

El sistema DEBE verificar la firma de toda notificación recibida en `POST /api/v1/payments/webhook` (sin autenticación de usuario) con `WebhookSignatureValidator` de Mercado Pago, usando `MERCADOPAGO_WEBHOOK_SECRET`, la cabecera `x-signature`, la cabecera `x-request-id` y el `data.id` de la URL, y DEBE responder 401 con "Firma de webhook inválida." sin consultar el pago si la firma falta o no es válida, o si el secreto no está definido. NO DEBE usar el identificador de pago del cuerpo. El secreto es uno por aplicación, común a las notificaciones de todos los negocios (no existe un secreto por negocio), y la firma se verifica antes de resolver el negocio (PAG-027).

Motivo: se documenta que el secreto del webhook es de la aplicación y no de cada vendedor.
(Previously: no indicaba el alcance del secreto ni el orden respecto de la resolución del negocio.)

#### Escenario: Sin firma o secreto distinto
- Dado un pedido sin firma, o firmado con otro secreto
- Cuando llega al webhook
- Entonces responde 401 y no consulta el pago

#### Escenario: Firma de otro pago
- Dada una firma válida calculada para el pago `999` y una URL con `data.id=123456789`
- Cuando llega al webhook
- Entonces responde 401

#### Escenario: Secreto no configurado
- Dado `MERCADOPAGO_WEBHOOK_SECRET` vacío
- Cuando llega una notificación firmada
- Entonces responde 401 y no consulta el pago

#### Escenario: ID del cuerpo ignorado
- Dada una notificación firmada con `data.id=123456789` en la URL y `data.id: "999"` en el cuerpo
- Cuando se procesa
- Entonces se consulta el pago `123456789`

#### Escenario: Mismo secreto para todos los negocios
- Dadas dos notificaciones firmadas con el secreto de la aplicación, una con `negocio=A` y otra con `negocio=B`
- Cuando llegan al webhook
- Entonces ambas pasan la verificación de firma y se procesan cada una con su negocio

#### Escenario: Firma antes que negocio
- Dada una notificación con firma inválida y `negocio` inexistente
- Cuando llega al webhook
- Entonces responde 401 (no 200) y no se consulta nada

### PAG-010: Notificaciones que no se procesan

El sistema DEBE responder 200 con `{ received: true }` sin consultar el pago cuando la firma es válida pero el tipo de evento no es `payment`, `payment.created` o `payment.updated` (el tipo se toma del cuerpo y, si falta, de la consulta), o el `data.id` no es numérico. DEBE tolerar cuerpo o consulta con formato inesperado (se tratan como vacíos).

#### Escenario: Evento ajeno a pagos

- Dada una notificación firmada con `type=plan`
- Cuando se procesa
- Entonces responde 200 con `{ received: true }` y no consulta el pago

#### Escenario: ID no numérico

- Dado un `data.id` firmado pero no numérico
- Cuando se procesa
- Entonces responde 200 y no consulta el pago

### PAG-011: Pago sin referencia válida o reserva inexistente

El sistema DEBE consultar el pago en Mercado Pago y, si su `external_reference` no es un UUID, NO DEBE modificar ninguna reserva; si el pago está aprobado y la reserva referenciada no existe, tampoco DEBE modificar nada. En ambos casos DEBE responder 200.

#### Escenario: Referencia ajena

- Dado un pago aprobado con `external_reference: "otra-referencia"`
- Cuando se procesa el webhook
- Entonces responde 200 y no consulta ni actualiza reservas

#### Escenario: Reserva inexistente

- Dado un pago aprobado cuya referencia es un UUID sin reserva
- Cuando se procesa
- Entonces responde 200 sin cambios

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

### PAG-013: Idempotencia del webhook

El sistema DEBE tolerar notificaciones repetidas del mismo pago sin efectos adicionales, usando el `mpPaymentId` único de los pagos registrados: si ya existe un pago con el id notificado, NO DEBE escribir nada (ni cambiar el estado de la reserva ni modificar el pago) y DEBE responder 200. Un pago NUEVO sobre una reserva `COMPLETED` sí se registra (con la precedencia de PAG-012) sin cambiar su estado. Un pago aprobado distinto que llega a una reserva que ya tiene un pago válido NO DEBE perderse en el log ni modificar la reserva: se registra como pago nuevo con motivo `DUPLICATE_PAYMENT` (PAG-012). La actualización condicional al estado leído no afecta filas si el estado cambió entre la lectura y la escritura, y dos notificaciones simultáneas del mismo pago NO DEBEN crear dos registros.

Motivo: resuelve la observación 5: la idempotencia deja de depender solo del estado de la reserva, se evita la escritura redundante y un pago duplicado queda registrado y reembolsable.
(Previously: una reserva ya `CONFIRMED` se reescribía con los mismos valores, no se registraba el id del pago y, en la revisión anterior, un pago distinto solo emitía la advertencia "requiere revisión manual".)

#### Escenario: Notificación repetida
- Dado un pago aprobado ya registrado
- Cuando Mercado Pago reenvía la notificación
- Entonces responde 200 y no se ejecuta ninguna escritura

#### Escenario: Reserva completada reenviada
- Dada una reserva `COMPLETED` y un pago ya registrado
- Cuando llega de nuevo la misma notificación aprobada
- Entonces no se actualiza nada

#### Escenario: Pago nuevo sobre una reserva completada
- Dada una reserva `COMPLETED` y un pago aprobado con un `mpPaymentId` que no estaba registrado
- Cuando se procesa
- Entonces el pago se registra (PAG-012) y la reserva sigue `COMPLETED`

#### Escenario: Segundo pago aprobado distinto
- Dada una reserva `CONFIRMED` con el pago válido "111"
- Cuando llega la notificación de otro pago aprobado "222" por el monto esperado
- Entonces el pago "111" no se modifica, "222" queda registrado con motivo `DUPLICATE_PAYMENT` y responde 200

#### Escenario: Notificaciones simultáneas
- Dadas dos notificaciones simultáneas del mismo pago
- Cuando se procesan
- Entonces queda un único pago registrado

#### Escenario: Reserva con `CASH` ya confirmada
- Dada una reserva con `CASH` `CONFIRMED` sin pagos
- Cuando llega un pago aprobado con monto coincidente
- Entonces el pago queda registrado como aceptado y el `paymentMethod` pasa a `MERCADOPAGO`

### PAG-014: Diferencia de monto

El sistema NO DEBE confirmar ni reactivar la reserva cuando `transaction_amount` del pago aprobado es distinto del monto esperado (comparación estricta numérica; la ausencia de monto sigue la excepción de PAG-026: advertencia en el log, sin fila ni confirmación); el monto esperado es el `depositAmount` si la reserva lo tiene y, si no, el `totalPrice`. En ese caso, en cualquier estado (incluida `COMPLETED`, donde solo se registra) y aunque ya exista un pago válido (PAG-012), DEBE registrar el pago con `isValid` falso y motivo `AMOUNT_MISMATCH` sin cambiar el estado ni el `paymentMethod` de la reserva, y responder 200. El pago NO cuenta como seña pagada (PAG-023). Una reserva `PENDING` con un pago de monto incorrecto sigue `PENDING` y vence normalmente (RES-026); si luego llega un pago por el monto esperado, la confirma (PAG-012), y el pago anterior sigue pendiente de reembolso.

Motivo: la reserva de invitado cobra solo la seña, y un pago cobrado con monto incorrecto debe quedar registrado y poder reembolsarse desde el panel, sin impedir que el invitado pague bien.
(Previously: el monto esperado era siempre el `totalPrice`, la reserva no se modificaba y el pago cobrado quedaba solo como advertencia de consola.)

#### Escenario: Monto distinto
- Dado un pago aprobado por 1 y una reserva `CONFIRMED` con `CASH` de 1000 sin pagos
- Cuando se procesa
- Entonces la reserva sigue `CONFIRMED` con `paymentMethod` `CASH`, el pago queda registrado con `isValid` falso y motivo `AMOUNT_MISMATCH`, y responde 200

#### Escenario: Pendiente con monto incorrecto
- Dada una reserva de invitado `PENDING` vigente con `depositAmount` 300
- Cuando llega un pago aprobado por 250
- Entonces la reserva sigue `PENDING`, el pago queda con motivo `AMOUNT_MISMATCH` y, al vencer la reserva, pasa a `EXPIRED` conservando el pago

#### Escenario: Monto incorrecto en reserva vencida o cancelada
- Dada una reserva `EXPIRED` o `CANCELLED` y un pago aprobado de monto distinto del esperado
- Cuando se procesa
- Entonces la reserva no se reactiva y el pago queda con motivo `AMOUNT_MISMATCH`

#### Escenario: Pago correcto posterior a uno incorrecto
- Dada una reserva de invitado `PENDING` vigente con un pago `AMOUNT_MISMATCH`
- Cuando llega un pago aprobado por el `depositAmount`
- Entonces la reserva queda `CONFIRMED`, el pago correcto queda aceptado y el pago anterior sigue pendiente de reembolso

#### Escenario: Seña de invitado
- Dada una reserva de invitado con `totalPrice` 1000 y `depositAmount` 300
- Cuando llega un pago aprobado por 300
- Entonces se confirma la reserva

#### Escenario: Pago por el precio completo de un invitado
- Dada una reserva de invitado con `totalPrice` 1000 y `depositAmount` 300
- Cuando llega un pago aprobado por 1000
- Entonces no se confirma, el pago queda registrado con motivo `AMOUNT_MISMATCH` y responde 200

### PAG-015: Turno ya ocupado al reactivar

El sistema DEBE, cuando el pago aprobado por el monto esperado corresponde a una reserva `EXPIRED` cuyo turno fue tomado por otra reserva activa (conversión a `ConflictError` por `conBloqueoDeCancha`), NO cambiar el estado de la reserva, registrar el pago con motivo `SLOT_TAKEN` (reembolso obligatorio, PAG-023, visible en el panel según ADM-017) y responder 200 (no se reintenta). El pago NO DEBE quedar solo en el log.

Motivo: resuelve la observación 7: el pago cobrado sin turno deja de ser solo un registro de consola y queda reembolsable.
(Previously: el requisito aplicaba a una reserva `CANCELLED` que se reconfirmaba; la reserva no se modificaba y solo se emitía la advertencia "requiere revisión manual", sin dejar rastro del pago.)

#### Escenario: Turno tomado por otra reserva
- Dado un pago aprobado por el monto esperado de una reserva `EXPIRED` cuyo turno fue tomado
- Cuando se procesa
- Entonces responde 200, la reserva sigue `EXPIRED` y el pago queda registrado con motivo `SLOT_TAKEN`

#### Escenario: Visible para reembolso obligatorio
- Dada esa reserva
- Cuando el `DUENO` consulta el historial
- Entonces la reserva figura con `refundDue` `REQUIRED` y el pago es reembolsable según PAG-024

#### Escenario: Notificación repetida del pago sin turno
- Dado el pago registrado con motivo `SLOT_TAKEN`
- Cuando llega de nuevo la misma notificación
- Entonces no se escribe nada y responde 200 (PAG-013)

### PAG-016: Pago rechazado o cancelado

El sistema NO DEBE modificar ninguna reserva, cualquiera sea su estado o su origen (con cuenta o de invitado), ante un pago `rejected` o `cancelled`, y DEBE responder 200. Una reserva `PENDING` de invitado sigue `PENDING` y vence por tiempo (RES-026); una reserva `CONFIRMED` sigue `CONFIRMED`. Los demás estados de pago (por ejemplo `pending` o `in_process`) tampoco DEBEN modificar reservas. Solo los pagos aprobados se registran (PAG-026).

Motivo: el usuario puede reintentar con otro medio de pago, y un rechazo no debe cancelar una reserva pagada con otro intento (observaciones 2 y 3).
(Previously: un pago `rejected` o `cancelled` pasaba a `CANCELLED` las reservas `PENDING` o `CONFIRMED`, sin el bloqueo de cancha.)

#### Escenario: Pago rechazado de una reserva pendiente
- Dado un pago `rejected` con referencia válida y una reserva de invitado `PENDING` vigente
- Cuando se procesa
- Entonces la reserva sigue `PENDING`, responde 200 y el invitado puede reintentar (PAG-021)

#### Escenario: Pago rechazado de una reserva confirmada
- Dado un pago `cancelled` para una reserva `CONFIRMED`
- Cuando se procesa
- Entonces la reserva sigue `CONFIRMED` y no se ejecuta ninguna escritura

#### Escenario: Pago pendiente
- Dado un pago con estado `pending`
- Cuando se procesa
- Entonces no se modifica la reserva, no se registra ningún pago y responde 200

### PAG-017: Errores del webhook y reintento

El sistema DEBE responder 500 genérico (sin detalle interno) ante cualquier error distinto de firma inválida, conflicto de turno o error de Mercado Pago (por ejemplo, falla de base de datos), y 502 sin detalle interno si falla la consulta del pago a Mercado Pago (incluida la relectura del monto) o si falla de forma transitoria la renovación del token del negocio (NEG-021), de modo que Mercado Pago reintente la notificación en todos los casos, con la única excepción del 404 de la consulta inicial del pago descrita más abajo. El registro de un error de Mercado Pago NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). Si falta alguna variable de la aplicación distinta del secreto del webhook (PAG-009) al consultar un pago firmado, DEBE responder 503 por `ServiceUnavailableError`. Si el negocio resuelto (PAG-027) no tiene conexión vigente al recibir la notificación (desconectado, revocado, nunca conectado, o inactivo con el token por renovar), DEBE responder 200 con `{ received: true }` sin consultar el pago, registrar una advertencia que identifique la notificación (id del pago y del negocio, sin datos sensibles) para revisión manual, y NO DEBE registrar el pago ni modificar reservas hasta esa revisión (decisión D9).

Si Mercado Pago responde 404 en la consulta inicial del pago (un pago inexistente o de otra cuenta), el sistema DEBE responder 200 con `{ received: true }` sin registrar el pago ni modificar reservas, y registrar una advertencia de revisión manual que identifique el pago y el negocio, sin datos sensibles. Esta regla solo aplica a la consulta inicial del pago: la relectura del monto bajo el bloqueo de la cancha conserva el 502 ante cualquier error, también un 404 (el pago se acaba de leer, así que un 404 ahí no es el caso permanente). Los errores 5xx, de red, el 401 que persiste tras renovar el token y el 403 siguen respondiendo 502. Un 404 no dispara la renovación del token.

Motivo: Mercado Pago reintenta cada 15 minutos ante un error 4xx o 5xx, así que un negocio sin conexión no debe generar reintentos infinitos; el pago queda para revisión manual y la reconciliación automática al reconectar no se hace (D9). La falla de la consulta a Mercado Pago responde 502 sin detalle, y no 500, porque el error crudo del SDK puede traer encabezados con el token del negocio (revisiones T-5.6, A1, y T-7.7, W2). Un 404 es un error permanente (por ejemplo, consultar con el token nuevo un pago de otra cuenta): responder 502 haría que Mercado Pago reintentara sin fin. Responder 200 ante cualquier 4xx queda descartado: un 400 o 401 transitorio podría perder un pago legítimo.
(Previously: todo error de la consulta del pago, también un 404, respondía 502; la falta de `MERCADOPAGO_ACCESS_TOKEN` al consultar un pago firmado producía 503.)

#### Escenario: Falla de base de datos
- Dado un pago aprobado con monto coincidente y una falla inesperada al actualizar
- Cuando se procesa
- Entonces responde 500

#### Escenario: Falta una variable de la aplicación
- Dada una notificación firmada y válida con `MERCADOPAGO_CLAVE_CIFRADO` vacía
- Cuando se procesa
- Entonces responde 503

#### Escenario: Negocio desconectado al llegar el pago
- Dado un pago aprobado de una preferencia creada cuando el negocio estaba conectado, y el negocio desconectado antes de la notificación
- Cuando llega la notificación firmada con el negocio de la preferencia
- Entonces responde 200, no se consulta el pago, no se modifica la reserva ni se registra el pago, y se registra una advertencia para revisión manual

#### Escenario: Conexión revocada al llegar el pago
- Dado un negocio con conexión revocada
- Cuando llega la notificación firmada de un pago de una reserva suya
- Entonces responde 200 con advertencia para revisión manual y sin registrar el pago

#### Escenario: Falla transitoria al consultar el pago
- Dada una conexión vigente y un error de red al consultar el pago en Mercado Pago
- Cuando se procesa
- Entonces responde 502 sin detalle interno, el token no aparece en los registros y Mercado Pago reintentará la notificación

#### Escenario: Falla transitoria al renovar el token
- Dada una conexión con el token por vencer y un error de red al renovarlo
- Cuando llega una notificación firmada del negocio
- Entonces responde 502 sin detalle interno y Mercado Pago reintentará la notificación

#### Escenario: Pago no reconciliado al reconectar
- Dado un pago omitido por falta de conexión y el negocio que luego se reconecta
- Cuando se completa la reconexión
- Entonces el pago omitido no se registra automáticamente

#### Escenario: Pago inexistente para el token del negocio
- Dada una conexión vigente y una notificación firmada cuya consulta del pago Mercado Pago responde 404
- Cuando se procesa
- Entonces responde 200 con `{ received: true }`, no se registra el pago ni se modifica ninguna reserva, y se emite una advertencia de revisión manual con el id del pago y del negocio, sin datos sensibles ni el objeto de error del SDK

#### Escenario: Los demás errores de la consulta siguen en 502
- Dada una conexión vigente y una consulta del pago que falla con un 5xx, con un error de red, con un 403, o con un 401 que persiste tras renovar el token
- Cuando se procesa
- Entonces responde 502 sin detalle interno y Mercado Pago reintentará la notificación

#### Escenario: Un 404 en la relectura del monto sigue en 502
- Dado un pago aprobado que se consultó bien y una relectura del monto bajo el bloqueo de la cancha que Mercado Pago responde con 404
- Cuando se procesa
- Entonces responde 502 sin detalle interno y Mercado Pago reintentará la notificación

### PAG-018: Formato de errores

El sistema DEBE responder los errores de pagos con el formato `type/title/status/detail/instance` (errores de negocio y validación Zod) y 500 genérico para los no controlados, salvo el 401 por falta de usuario en el controlador, que usa `{ message: "Usuario no autenticado." }`.

Motivo: el escenario de error de negocio usaba la reserva ajena con el mensaje de autorización, que deja de existir (PAG-003).
(Previously: el texto es el mismo; el escenario "Error de negocio" esperaba el mensaje de autorización para una reserva ajena.)

#### Escenario: Error de negocio

- Dada una reserva ajena
- Cuando se crea la preferencia
- Entonces responde 404 con el formato `type/title/status/detail/instance` y `detail` "Reserva no encontrada"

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

### PAG-021: Reintento de pago de la seña por token

El sistema DEBE permitir, sin autenticación y con el token de la reserva, obtener un nuevo `initPoint` de la seña (PAG-020) mientras la reserva de invitado está `PENDING` y vigente y todavía no tiene un pago válido (PAG-026), de modo que el invitado pueda reintentar con otro medio de pago tras un pago rechazado, abandonado o de monto incorrecto. Un pago previo con motivo `AMOUNT_MISMATCH` NO DEBE bloquear el reintento. DEBE responder 409 si la reserva ya tiene un pago válido, o si no está `PENDING` vigente (confirmada, cancelada, vencida o completada), y 404 genérico (RES-028) si el token no corresponde a ninguna reserva. Si la reserva está `CANCELLED`, el 409 DEBE llevar un mensaje que indique que la reserva fue cancelada y que, para pagar, hay que hacer una reserva nueva ("Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva."): una reserva cancelada nunca se vuelve a pagar. Si la reserva es pagable pero su negocio no tiene conexión vigente, DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin crear la preferencia, sin modificar la reserva ni su preferencia guardada. La nueva preferencia se crea con la conexión del negocio, vence junto con la reserva, NO DEBE extender `expiresAt` y DEBE guardar su id en la reserva reemplazando el anterior (PAG-025). Si la reserva cambió (se canceló, venció o recibió un pago válido) entre la lectura y el reemplazo del link, DEBE responder 409 con "La reserva cambió mientras se generaba el pago. Intenta de nuevo." y NO DEBE entregar el link nuevo.

Motivo: quien cancela sin pagar y quiere pagar hace una reserva nueva (regla única para cuenta e invitado); un pago de monto incorrecto no debe impedir pagar bien; el reemplazo del link no debe pisar un cambio concurrente; y un negocio desconectado no puede generar un link nuevo (D2).
(Previously: el reintento usaba la cuenta global y no existía el 503 por negocio sin conexión.)

#### Escenario: Reintento tras un rechazo
- Dada una reserva de invitado `PENDING` vigente cuyo primer pago fue rechazado
- Cuando el invitado solicita un nuevo link de pago con su token
- Entonces responde 200 con un `initPoint` y `expiresAt` no cambia

#### Escenario: Reintento tras un pago de monto incorrecto
- Dada una reserva de invitado `PENDING` vigente con un pago registrado con motivo `AMOUNT_MISMATCH`
- Cuando solicita un nuevo link de pago
- Entonces responde 200 con un `initPoint`

#### Escenario: Reserva con un pago válido
- Dada una reserva de invitado con un pago válido registrado
- Cuando solicita un nuevo link de pago
- Entonces responde 409 y no se crea ninguna preferencia

#### Escenario: Reserva vencida
- Dada una reserva `EXPIRED`, o una `PENDING` con `expiresAt` en el pasado
- Cuando se solicita un nuevo link de pago
- Entonces responde 409 y no se crea ninguna preferencia

#### Escenario: Reserva ya confirmada
- Dada una reserva de invitado `CONFIRMED`
- Cuando se solicita un nuevo link de pago
- Entonces responde 409 y no se crea ninguna preferencia

#### Escenario: Reserva cancelada sin pago
- Dada una reserva de invitado `CANCELLED` que el invitado canceló sin haber pagado
- Cuando se solicita un nuevo link de pago con su token
- Entonces responde 409 con el mensaje que indica hacer una reserva nueva y no se crea ninguna preferencia

#### Escenario: El reintento reemplaza la preferencia anterior
- Dada una reserva `PENDING` vigente con una preferencia guardada
- Cuando el invitado solicita un nuevo link de pago
- Entonces la reserva guarda el id de la preferencia nueva y la anterior se expira (si Mercado Pago falla al expirarla, igual se entrega el nuevo `initPoint` y se registra el error)

#### Escenario: Carrera al reemplazar el link
- Dada una reserva `PENDING` que se cancela o recibe un pago válido mientras se genera la preferencia nueva
- Cuando se intenta guardar el link nuevo
- Entonces responde 409 con "La reserva cambió mientras se generaba el pago. Intenta de nuevo." y no se entrega el link nuevo

#### Escenario: Token inexistente
- Dado un token que no corresponde a ninguna reserva
- Cuando se solicita un nuevo link de pago
- Entonces responde 404 con el mensaje genérico de RES-028

#### Escenario: Negocio sin conexión al reintentar
- Dada una reserva de invitado `PENDING` vigente cuyo negocio se desconectó después de crearla
- Cuando el invitado solicita un nuevo link de pago
- Entonces responde 503 con el mensaje de negocio sin conexión, no se crea ninguna preferencia y la reserva y su preferencia guardada no cambian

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
### PAG-025: Invalidación del link de pago al cancelar o reemplazar la preferencia

El sistema DEBE guardar en la reserva el id de la preferencia de Mercado Pago vigente (`mpPreferenceId`) cada vez que crea una preferencia, ya sea la de una reserva con cuenta (`POST /payments/create-preference`) o la de una reserva de invitado (PAG-020 y PAG-021). Cuando la reserva ya tenía una preferencia guardada, la nueva la reemplaza: el sistema DEBE guardar el id nuevo y vencer la anterior con la misma invalidación de mejor esfuerzo, tanto en la vía con cuenta como en el reintento por token (PAG-021); si Mercado Pago falla al vencer la anterior, igual se entrega la preferencia nueva y el error se registra. Al pasar una reserva a `CANCELLED` por cualquier vía (la ruta del jugador, RES-011; el token del invitado, RES-029; el cambio de estado del administrador, RES-015; o cualquier otra), DEBE actualizar esa preferencia en Mercado Pago, con la conexión del negocio de la reserva (PAG-029), para que expire en ese momento, de modo que el link ya no pueda pagarse. Es de mejor esfuerzo: si Mercado Pago falla, o si el negocio no tiene conexión vigente (en cuyo caso no se llama a Mercado Pago), la cancelación DEBE confirmarse igual (200), el error o la omisión DEBE registrarse y la reserva NO DEBE quedar sin cancelar. Si la reserva no tiene preferencia guardada, la cancelación NO DEBE llamar a Mercado Pago. Un pago aprobado que llegue igual (por ejemplo, con la preferencia ya abierta en el navegador) se registra según PAG-012 y PAG-026. La compensación por falla de Mercado Pago al crear la reserva (RES-032) no invalida nada, porque no llegó a guardarse ninguna preferencia.

Motivo: el vencimiento del link usa la cuenta del negocio que lo creó; un negocio desconectado no debe impedir cancelar (D1, D4).
(Previously: el vencimiento usaba la cuenta global y no contemplaba un negocio sin conexión.)

#### Escenario: Preferencia guardada al crearla
- Dado un invitado que crea una reserva, o un jugador con cuenta que crea la preferencia de una reserva
- Cuando Mercado Pago devuelve el id de la preferencia
- Entonces la reserva queda con ese id guardado

#### Escenario: La preferencia nueva reemplaza a la anterior (cuenta)
- Dada una reserva con cuenta con una preferencia guardada
- Cuando su dueño llama otra vez a `POST /payments/create-preference`
- Entonces la reserva guarda el id de la preferencia nueva y se pide a Mercado Pago que la anterior expire en ese momento

#### Escenario: Falla al vencer la preferencia anterior
- Dada una reserva con cuenta con una preferencia guardada y Mercado Pago que falla al vencerla
- Cuando su dueño crea una preferencia nueva
- Entonces responde 200 con la preferencia nueva guardada y el error se registra

#### Escenario: Cancelación del invitado invalida el link
- Dada una reserva de invitado `PENDING` con preferencia guardada
- Cuando el invitado la cancela con su token
- Entonces responde 200 y se actualiza la preferencia, con el token del negocio, para que expire en ese momento

#### Escenario: Cancelación del jugador invalida el link
- Dada una reserva con cuenta con preferencia guardada
- Cuando su dueño la cancela con `PATCH /bookings/:id/cancel`
- Entonces responde 200 y se actualiza la preferencia para que expire en ese momento

#### Escenario: Cancelación del administrador invalida el link
- Dada una reserva con preferencia guardada
- Cuando el `DUENO` la cancela con `PATCH /bookings/admin/:id/status`
- Entonces responde 200 y se actualiza la preferencia para que expire en ese momento

#### Escenario: Falla de Mercado Pago al expirar
- Dada una reserva con preferencia guardada y Mercado Pago que rechaza la actualización
- Cuando se cancela la reserva
- Entonces responde 200, la reserva queda `CANCELLED` y el error se registra

#### Escenario: Reserva sin preferencia
- Dada una reserva sin preferencia guardada (por ejemplo, creada en efectivo)
- Cuando se cancela
- Entonces responde 200 y no se llama a Mercado Pago

#### Escenario: Negocio sin conexión al cancelar
- Dada una reserva con preferencia guardada de un negocio desconectado
- Cuando se cancela
- Entonces responde 200, la reserva queda `CANCELLED`, no se llama a Mercado Pago y se registra que no se pudo vencer el link

### PAG-026: Registro de los pagos aprobados

El sistema DEBE registrar cada pago aprobado que Mercado Pago informa por el webhook para una reserva existente como un pago de la reserva (`BookingPayment`) con: su `mpPaymentId` (único en todo el sistema, base de la idempotencia), su `amount` (`transaction_amount`), `isValid` (verdadero si el monto es igual al esperado: `depositAmount` si la reserva lo tiene y, si no, `totalPrice`). Un pago aprobado sin `transaction_amount` NO DEBE confirmar la reserva ni crear fila (la columna `amount` es obligatoria): DEBE registrarse una advertencia en el log con el id del pago para revisarlo a mano. Mercado Pago informa el monto en todo pago aprobado, así que es un caso excepcional, su `refundReason` (nulo, o uno de `AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT`, `OWNER_DISCRETION`) su `refundedAt` (nulo hasta que se reembolsa) y su `createdAt`. NINGÚN pago aprobado de una reserva existente DEBE quedar solo en el log. El pago aceptado de una reserva es su pago válido sin motivo de reembolso (el que la confirmó o respalda). Un pago ya reembolsado (`refundedAt` no nulo) NO cuenta como pago válido sin reembolso: un pago válido nuevo posterior a un reembolso se acepta como tal (PAG-012). Al cancelar una reserva con un pago aceptado, ese pago DEBE pasar a motivo `OWNER_DISCRETION` (el reembolso lo decide el canchero, DP-11) y `depositPaidAtCancel` queda verdadero. Un pago aprobado cuya `external_reference` no corresponde a ninguna reserva de este sistema no es de este sistema: se rige por PAG-011 y NO se registra (solo advertencia).

#### Escenario: Pago registrado
- Dado un pago aprobado "111" por el monto esperado de una reserva `PENDING`
- Cuando se procesa el webhook
- Entonces queda un pago de la reserva con `mpPaymentId` "111", su `amount`, `isValid` verdadero, sin motivo y sin `refundedAt`

#### Escenario: Id único
- Dado un pago registrado con `mpPaymentId` "111"
- Cuando se intenta registrar otro pago con el mismo `mpPaymentId`
- Entonces no se crea un segundo registro

#### Escenario: Cancelar una reserva con pago aceptado
- Dada una reserva `CONFIRMED` con su pago aceptado
- Cuando se cancela por cualquier vía
- Entonces el pago queda con motivo `OWNER_DISCRETION`, `depositPaidAtCancel` es verdadero y no se reembolsa de forma automática

#### Escenario: Cancelar una reserva sin pago aceptado
- Dada una reserva `PENDING` con solo un pago `AMOUNT_MISMATCH`
- Cuando se cancela
- Entonces ese pago conserva su motivo y `depositPaidAtCancel` es falso

### PAG-027: Resolución del negocio en el webhook

El sistema DEBE tomar el negocio al que se atribuye una notificación del parámetro `negocio` (el `id` del negocio) de la URL del webhook, que PAG-006 fija en cada preferencia, y usarlo únicamente para elegir qué conexión (token) consulta el pago. Esto DEBE ocurrir después de verificar la firma (PAG-009) y de filtrar el tipo de evento y el `data.id` (PAG-010). Si el parámetro falta, no es un UUID o no corresponde a ningún negocio, DEBE responder 200 con `{ received: true }` sin consultar el pago ni registrar nada, con una advertencia en el log. El parámetro NO es una prueba de pertenencia: la pertenencia se verifica en PAG-028.

#### Escenario: Negocio resuelto
- Dada una notificación firmada con `negocio=<id del negocio A>` y A con conexión vigente
- Cuando se procesa
- Entonces el pago se consulta con el token de A

#### Escenario: Parámetro ausente
- Dada una notificación firmada y de tipo `payment` sin el parámetro `negocio`
- Cuando se procesa
- Entonces responde 200, no se consulta el pago y se registra una advertencia

#### Escenario: Valor que no es UUID
- Dada una notificación firmada con `negocio=abc`
- Cuando se procesa
- Entonces responde 200, no se consulta el pago, no se registra nada y se emite una advertencia

#### Escenario: Negocio inexistente
- Dada una notificación firmada con `negocio=<UUID sin negocio>`
- Cuando se procesa
- Entonces responde 200, no se registra nada y se emite una advertencia de revisión manual (se trata como un negocio sin conexión, PAG-017)

#### Escenario: Preferencia anterior al cambio
- Dada una notificación firmada de una preferencia creada con la cuenta global antes del cambio, sin parámetro `negocio`
- Cuando se procesa
- Entonces responde 200, no se consulta el pago y se emite una advertencia

### PAG-028: Verificación de la pertenencia del pago en el webhook

El sistema DEBE, después de consultar el pago con el token del negocio del parámetro (PAG-027), verificar que el `collector_id` del pago coincida con el `mpUserId` de la conexión de ese negocio y que el `external_reference` corresponda a una reserva de ese mismo negocio. Si el `collector_id` no coincide, o la reserva existe pero es de otro negocio, DEBE responder 200 con `{ received: true }`, NO DEBE modificar ninguna reserva ni registrar ningún pago, y DEBE registrar una advertencia sin datos sensibles. Una reserva de otro negocio se trata como inexistente (NEG-010). Cuando ambas verificaciones pasan, el procesamiento sigue PAG-011 a PAG-016 y PAG-026. Los pagos de preferencias creadas con la cuenta anterior de un negocio que reconectó otra cuenta (NEG-020) siguen aceptándose como hasta ahora (D9): no se registran, solo queda la advertencia en el registro del servidor, y la reserva `PENDING` de ese pago vence igual por su plazo. Mercado Pago responde 404 al consultar ese pago con el token nuevo, así que la salida es la de PAG-017, sin llegar a esta verificación. Si Mercado Pago devolviera el pago, el `collector_id` distinto lo descarta aquí; en ambos casos responde 200.

Motivo: el escenario de la cuenta anterior solo contemplaba el `collector_id` distinto, y la verificación manual mostró que Mercado Pago responde 404 antes de llegar a esa comprobación. La decisión D9 no cambia (sin tabla de revisión, sin panel y sin aviso).
(Previously: el escenario "Pago de un link creado con la cuenta anterior" describía solo el `collector_id` distinto.)

#### Escenario: Pago del negocio
- Dado un pago aprobado con `collector_id` igual al `mpUserId` del negocio A y `external_reference` de una reserva de A
- Cuando llega la notificación con `negocio=A`
- Entonces se procesa y registra según PAG-012 y PAG-026

#### Escenario: Parámetro falsificado
- Dados los negocios A y B, y un pago aprobado de la reserva de B
- Cuando llega una notificación con firma válida pero con `negocio=A`
- Entonces responde 200, la reserva de B no cambia y no se registra ningún pago

#### Escenario: `collector_id` distinto
- Dado un pago aprobado cuyo `collector_id` no coincide con el `mpUserId` de la conexión del negocio
- Cuando se procesa
- Entonces responde 200 sin cambios ni registro de pagos

#### Escenario: Referencia de otro sistema
- Dado un pago aprobado con `external_reference` que no es de ninguna reserva
- Cuando se procesa con la verificación de `collector_id` correcta
- Entonces se aplica PAG-011 y responde 200 sin cambios

#### Escenario: Pago de un link creado con la cuenta anterior
- Dado un negocio que reconectó otra cuenta de Mercado Pago (`mpUserId` distinto, NEG-020) y un pago aprobado de una preferencia creada con la cuenta anterior, que Mercado Pago responde con 404 al consultarlo con el token nuevo
- Cuando llega la notificación firmada con `negocio` igual al del negocio
- Entonces responde 200 por la regla del 404 de PAG-017 sin llegar a la verificación del `collector_id`, no se registra el pago y se emite una advertencia de revisión manual (como D9)

#### Escenario: Pago de la cuenta anterior que Mercado Pago devuelve
- Dado un negocio que reconectó otra cuenta de Mercado Pago y una consulta del pago de la cuenta anterior que Mercado Pago responde con el pago
- Cuando llega la notificación firmada con `negocio` igual al del negocio
- Entonces el `collector_id` no coincide con el `mpUserId` actual, responde 200, no se registra el pago y se emite una advertencia de revisión manual

#### Escenario: Reserva pendiente pagada con la cuenta anterior
- Dado un negocio que reconectó otra cuenta y una reserva de invitado `PENDING` pagada con un link de la cuenta anterior
- Cuando se procesa la notificación del pago y luego pasa el plazo de la reserva
- Entonces el pago no se registra y la reserva vence igual (RES-026), sin aviso al dueño ni al invitado

#### Escenario: Misma cuenta en dos negocios
- Dados los negocios A y B conectados a la misma cuenta de Mercado Pago (mismo `mpUserId`, D12) y un pago aprobado de una reserva de B
- Cuando llega una notificación firmada con `negocio=A`
- Entonces el `collector_id` coincide pero la reserva no es de A: responde 200 y no se registra el pago ni se modifica la reserva de B

### PAG-029: Token del negocio de la reserva en toda operación con Mercado Pago

El sistema DEBE usar, para crear preferencias, vencer preferencias, consultar pagos y reembolsar, únicamente la conexión del negocio dueño de la reserva (`negocioId` de la reserva) o, en el webhook, la del negocio resuelto por PAG-027. NO DEBE usar nunca la conexión de otro negocio ni credenciales globales de cuenta. Si el negocio no tiene conexión vigente (NEG-013, NEG-022 y NEG-023), la operación que necesita el token DEBE responder 503 con el mensaje de PAG-007 (salvo las excepciones propias de PAG-017 y PAG-025) sin llamar a Mercado Pago.

#### Escenario: Dos negocios, dos tokens
- Dados los negocios A y B con tokens distintos y una reserva de cada uno
- Cuando se crean ambas preferencias
- Entonces la de A se crea con el token de A y la de B con el token de B

#### Escenario: Token de otro negocio nunca usado
- Dados el negocio A con conexión vigente y el negocio B sin conexión
- Cuando se intenta cobrar una reserva de B
- Entonces responde 503 y ninguna llamada a Mercado Pago usa el token de A

#### Escenario: Sin credenciales globales
- Dada `MERCADOPAGO_ACCESS_TOKEN` definida en el entorno
- Cuando se crea una preferencia para un negocio sin conexión
- Entonces responde 503 y no se usa el valor del entorno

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

El sistema DEBE permitir a un `DUENO`, en una reserva `CONFIRMED` o `COMPLETED` de su negocio con un cobro en el lugar, cambiar el medio (`EFECTIVO` o `MERCADOPAGO`) y borrar el cobro. Cambiar el medio NO DEBE crear un segundo cobro, alterar el monto cubierto ni cambiar el instante del cobro, que es siempre el del registro del cobro vigente: solo un registro nuevo, hecho después de borrar el cobro, fija un instante nuevo. Borrar el cobro DEBE dejar la reserva con el saldo pendiente otra vez, sin cobro ni medio registrado, de modo que pueda registrarse de nuevo. Ninguna corrección DEBE cambiar el estado, los pagos en línea ni llamar a Mercado Pago. Desmarcar "jugado" (RES-014) y corregir el cobro son acciones independientes. Rigen los permisos y el aislamiento de PAG-030; borrar cuando no hay cobro registrado, o corregir en una reserva `CANCELLED` o `EXPIRED`, DEBE responder 409 sin cambios. Cancelar una reserva con cobro registrado NO DEBE borrarlo.

Motivo: el instante del cobro es la fecha de ingreso de ese dinero en la recaudación (ADM-028); si cambiar el medio lo renovara, un cobro ya contado en un día se movería a otro.
(Previously: cambiar el medio actualizaba el instante del cobro, que era el del último registro o cambio.)

#### Escenario: Cambiar el medio
- Dada una reserva con un cobro registrado en `EFECTIVO`
- Cuando el dueño lo cambia a `MERCADOPAGO`
- Entonces responde 200 y la reserva tiene un único cobro, con medio `MERCADOPAGO` y el instante del registro original

#### Escenario: Cambiar el medio días después
- Dada una reserva con un cobro registrado el 5 de diciembre en `EFECTIVO`
- Cuando el dueño lo cambia a `MERCADOPAGO` el 9 de diciembre
- Entonces el instante del cobro sigue siendo el del 5 y el monto sigue sumando en la recaudación de ese día (ADM-028)

#### Escenario: Cambiar el medio dos veces
- Dada una reserva con un cobro cuyo medio ya se cambió una vez
- Cuando el dueño lo cambia otra vez
- Entonces el instante del cobro no cambia

#### Escenario: Borrar el cobro
- Dada una reserva `COMPLETED` con `totalPrice` 1000, un pago aceptado de 300 y un cobro en el lugar
- Cuando el dueño borra el cobro
- Entonces responde 200, el saldo pendiente vuelve a 700, no hay medio final y la reserva sigue `COMPLETED`

#### Escenario: Borrar y volver a registrar
- Dada una reserva cuyo cobro del 5 de diciembre se borra
- Cuando el dueño registra el cobro de nuevo el 12 de diciembre
- Entonces el instante del cobro es el del nuevo registro y es posterior al primero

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

## Fuera de alcance

- Creación, cancelación y transiciones de estado de reservas (dominio `reservas`).
- Autenticación y emisión de tokens (dominio `autenticacion`).
- Retorno del usuario desde Mercado Pago: la página `/mis-reservas` no procesa parámetros de retorno.

## Observaciones

1. **Resuelta por `politica-cobro` para las reservas creadas desde el cambio**. Las reservas nacen `CONFIRMED` antes del pago (ver `reservas`, RES-006): quien inicia el pago ya ocupa el turno aunque nunca pague. El flujo de `BookingsPage` crea la reserva y luego la preferencia; si el usuario abandona Mercado Pago, la reserva queda `CONFIRMED` sin cobro.
2. **Resuelta**: el webhook ya no reconfirma reservas `CANCELLED` ni cancela por un pago rechazado, y los cambios de estado por un pago aprobado se hacen bajo el bloqueo de cancha (PAG-012, PAG-015 y PAG-016; RES-014). Antes, el webhook cambiaba estados (a `CONFIRMED` y a `CANCELLED`) sin pasar por `TRANSICIONES_PERMITIDAS`: reconfirmaba reservas `CANCELLED`, transición que `reservas` RES-014 prohíbe. La cancelación por pago rechazado no usaba el bloqueo de cancha; la confirmación sí.
3. **Resuelta**: un pago `rejected` o `cancelled` ya no cancela ninguna reserva (PAG-016). Antes, cancelaba también una reserva `CONFIRMED` que pudo haberse pagado con otro intento, o una creada con `CASH`, ya que solo se filtra por referencia. No hay prueba de ese caso; no se pudo confirmar si es intencional.
4. El webhook fija `paymentMethod` en `TRANSFER` al aprobarse, aunque se pague con Mercado Pago: `MERCADOPAGO` existe en el enum `PaymentMethod` y en el tipo de `AdminDashboard.tsx`, pero ninguna ruta lo escribe ni acepta.
5. No se registra el identificador de pago procesado: la idempotencia depende solo del estado de la reserva. Un pago aprobado sobre una reserva `CONFIRMED` realiza una escritura redundante y una reserva pagada con `CASH` pasa a `TRANSFER`.
6. El pago aprobado se confirma aunque llegue tras una cancelación del propio usuario si el turno sigue libre (cubierto por prueba), reviviendo una reserva cancelada.
7. Si el turno ya está ocupado al reconfirmar, se responde 200 y solo se emite una advertencia de consola: el pago queda cobrado sin reserva y sin mecanismo de aviso ni reembolso (revisión manual).
8. Una diferencia de monto responde 200 sin reintento y solo con advertencia de consola; el pago cobrado queda sin vincular a una reserva confirmada. Si `transaction_amount` es `undefined` también cuenta como diferencia.
9. Se pueden crear varias preferencias por la misma reserva sin límite, y no se guarda `preferenceId` ni el pago en el modelo (`Booking` no tiene campos de pago aparte de `paymentMethod` y `totalPrice`).
10. **Resuelta por `politica-cobro`**. `createPaymentPreference` no restringe el medio de pago de la reserva: una reserva `CASH` también puede pagarse online.
11. Los estados de pago intermedios (`pending`, `in_process`, `authorized`, etc.) se ignoran sin cambios; no existe un estado de reserva "pago en curso".
12. La firma se valida antes de comprobar el tipo de evento, por lo que los eventos ajenos sin firma válida reciben 401 y los firmados reciben 200.
13. `BACKEND_URL` ausente produce 500 genérico (`Error` plano), mientras que las otras dos variables producen 503; la validación al arrancar (`server.ts`) solo advierte por las variables de Mercado Pago y no por `BACKEND_URL`.
14. Se desactiva `auto_return` para evitar un error 400 en localhost (según comentario del código); el usuario vuelve a `/mis-reservas` solo si pulsa el enlace, y la página no consulta el resultado del pago.
15. El 401 del controlador de preferencias usa `{ message }`, distinto del formato `detail` del resto de errores.
16. No se ejecutaron las pruebas para esta spec. `preferenciaPago.test.ts` y `webhookPago.test.ts` simulan Prisma y el SDK de Mercado Pago (el webhook usa el validador de firma real). No hay pruebas del aviso de arranque, del 503 por token ausente en el webhook, ni del frontend.
17. **Resuelta por `politica-cobro`**. En `BookingsPage` el nombre de la función (`handlePayWithMercadoPago`) y el valor enviado (`TRANSFER`) evidencian que `TRANSFER` se usa como sinónimo de Mercado Pago, contradiciendo su significado en el glosario (transferencia).
18. Un invitado que pagó con un link de la cuenta anterior (el negocio reconectó otra cuenta de Mercado Pago, NEG-020) ve su reserva `PENDING` vencer, y el pago solo queda en el registro del servidor como advertencia de revisión manual: no hay aviso al dueño ni al invitado, ni tabla o panel de pagos en revisión, ni reconciliación (decisión D9, consecuencia aceptada).

## Evidencia

- PAG-001: `backend/src/modules/payments/payments.routes.ts:9-13`; `payment.controller.ts:16-38`; `payment.service.ts:66-127`; `backend/tests/preferenciaPago.test.ts:65-74,138-156`.
- PAG-002: `payment.dto.ts:3-5`; `payment.controller.ts:28`; `preferenciaPago.test.ts:119-136`.
- PAG-003: `payment.service.ts:75-83`; `preferenciaPago.test.ts:76-89,107-117`.
- PAG-004: `payment.service.ts:20-23,85-87`; `preferenciaPago.test.ts:91-105,138-156`.
- PAG-005: `payment.service.ts:95-120`.
- PAG-006: `payment.service.ts:93,110-117`; `preferenciaPago.test.ts:158-169`.
- PAG-007: `payment.service.ts:38-63,89-92`; `backend/src/core/errors/AppError.ts:45-49`; `preferenciaPago.test.ts:171-220`.
- PAG-008: `backend/src/server.ts:8-23,28`.
- PAG-009: `payment.service.ts:129-130,144-166`; `payment.controller.ts:40-56`; `payments.routes.ts:16`; `backend/tests/webhookPago.test.ts:86-134`.
- PAG-010: `payment.service.ts:25,27,132-141`; `payment.dto.ts:7-16`; `payment.controller.ts:42-50`; `webhookPago.test.ts:234-254`.
- PAG-011: `payment.service.ts:29,168-177,201-207`; `webhookPago.test.ts:256-277`.
- PAG-012: `payment.service.ts:179-184,196-225`; `webhookPago.test.ts:137-190,203-211`; `backend/src/modules/bookings/bloqueoCancha.ts:12-25`.
- PAG-013: `payment.service.ts:205-207,219-223`; `webhookPago.test.ts:138-152,203-211`.
- PAG-014: `payment.service.ts:209-214`; `webhookPago.test.ts:154-162`.
- PAG-015: `payment.service.ts:226-234`; `webhookPago.test.ts:164-177`.
- PAG-016: `payment.service.ts:185-193`; `webhookPago.test.ts:214-232`.
- PAG-017: `payment.service.ts:60-63,159-165`; `backend/src/core/middlewares/errorHandler.ts:39-47`; `webhookPago.test.ts:192-201`.
- PAG-018: `errorHandler.ts:12-47`; `payment.controller.ts:24-26`; `preferenciaPago.test.ts:85-87`.
- PAG-019: `frontend/src/pages/BookingsPage.tsx` función `handlePayWithMercadoPago` (alrededor de 173-217) y botón "Pagar con Mercado Pago" (alrededor de 377-384); `frontend/src/pages/MyBookingsPage.tsx:12`.
- Observaciones: 1 `payment.service.ts:85`, `booking.service.ts:81`; 2 `payment.service.ts:189-193,216-225`; 3 `payment.service.ts:189-192`; 4 `payment.service.ts:220-223`, `backend/prisma/schema.prisma:41-45`, `AdminDashboard.tsx:41`; 5 `payment.service.ts:205-225`, `schema.prisma:120-122`; 6 `webhookPago.test.ts:179-190`; 7 `payment.service.ts:231-233`; 8 `payment.service.ts:209-214`; 9 `payment.service.ts:122-126`; 10 `payment.service.ts:85-87`; 11 `payment.service.ts:179-193`; 12 `payment.service.ts:129-141`; 13 `payment.service.ts:38-46,91`, `server.ts:8-11`; 14 `payment.service.ts:115`; 15 `payment.controller.ts:24-26`; 16 `webhookPago.test.ts:1-33`, `preferenciaPago.test.ts:6-21`; 17 `BookingsPage.tsx:173,189`, `docs/producto/glosario.md:14`.
