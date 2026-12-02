# Delta spec: pagos (cambio `mercadopago-por-negocio`)

Los cobros dejan de usar la cuenta global (`MERCADOPAGO_ACCESS_TOKEN`) y pasan a usar la conexión de Mercado Pago del negocio dueño de la reserva (NEG-013 a NEG-023): preferencias, vencimiento de links, consulta de pagos del webhook y reembolsos. La seña y el cálculo de montos no cambian (PAG-022 y PAG-023). Se mantienen la clave de idempotencia por intento del reembolso, el margen de una hora al vencer, no enviar `expiration_date_from` y `auto_return` solo con `https`. No se envía `marketplace_fee`. Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`.

Variables de la plataforma tras el cambio: `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` (uno por aplicación, no por negocio) y `MERCADOPAGO_CLAVE_CIFRADO`. `MERCADOPAGO_ACCESS_TOKEN` se retira y no se lee en ningún caso.

Regla de nomenclatura: en los requisitos y escenarios de `pagos` no modificados, `ADMIN` se lee `DUENO` y `USER` se lee `JUGADOR` (AUT-015).

## AGREGADO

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

El sistema DEBE, después de consultar el pago con el token del negocio del parámetro (PAG-027), verificar que el `collector_id` del pago coincida con el `mpUserId` de la conexión de ese negocio y que el `external_reference` corresponda a una reserva de ese mismo negocio. Si el `collector_id` no coincide, o la reserva existe pero es de otro negocio, DEBE responder 200 con `{ received: true }`, NO DEBE modificar ninguna reserva ni registrar ningún pago, y DEBE registrar una advertencia sin datos sensibles. Una reserva de otro negocio se trata como inexistente (NEG-010). Cuando ambas verificaciones pasan, el procesamiento sigue PAG-011 a PAG-016 y PAG-026.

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
- Dado un negocio que reconectó otra cuenta de Mercado Pago (`mpUserId` distinto, NEG-020) y un pago aprobado de una preferencia creada con la cuenta anterior
- Cuando llega la notificación firmada con `negocio` igual al del negocio
- Entonces el `collector_id` no coincide con el `mpUserId` actual, responde 200, no se registra el pago y se emite una advertencia de revisión manual (como D9)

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

## MODIFICADO

### PAG-001: Creación de preferencia de pago

El sistema DEBE permitir que un usuario autenticado cree una preferencia de pago con `POST /api/v1/payments/create-preference` y cuerpo `{ bookingId }`, y DEBE responder 200 con `{ initPoint, sandboxInitPoint, preferenceId }` tomados de la respuesta de Mercado Pago. La preferencia DEBE crearse con la conexión de Mercado Pago del negocio de la reserva (PAG-029). Si el negocio de la reserva no tiene conexión vigente, DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin generar el cobro (decisión D10); esta verificación ocurre después de las de PAG-002, PAG-003 y PAG-004, de modo que una reserva inexistente (404), ajena (403) o no pagable (409) responde igual que antes.

Motivo: la preferencia se crea con el token del negocio de la reserva y un negocio sin conexión responde 503 claro (D1, D10).
(Previously: la preferencia se creaba con la cuenta global del entorno y no existía el caso de negocio sin conexión.)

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

### PAG-005: Contenido de la preferencia

El sistema DEBE crear la preferencia de una reserva con cuenta (`POST /payments/create-preference`) con un único ítem de cantidad 1, `unit_price` igual al `totalPrice` de la reserva (leído de la base, nunca del cliente), `currency_id` `ARS`, título "Reserva - <nombre de la cancha>", `payer.email` igual al correo del usuario de la reserva y `external_reference` igual al `id` de la reserva, con el token del negocio de la reserva (PAG-029) y sin `marketplace_fee`. La preferencia de una reserva de invitado se rige por PAG-020 y cobra el `depositAmount`. Cada preferencia creada DEBE guardar su id en la reserva y vencer la anterior, si la había (PAG-025).

Motivo: la reserva de invitado no tiene usuario ni correo obligatorio y cobra solo la seña, y una preferencia nueva no debe dejar vivo el link anterior; además, el cobro entra en la cuenta del negocio y no cobra comisión.
(Previously: el requisito no indicaba con qué cuenta se creaba la preferencia, que era siempre la global.)

#### Escenario: Referencia y monto
- Dada una reserva con `totalPrice` 1000
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 1000 en `ARS` y `external_reference` es el `id` de la reserva

#### Escenario: Reserva de invitado
- Dada una reserva de invitado con `depositAmount` 300
- Cuando se crea su preferencia
- Entonces el ítem lleva `unit_price` 300 (PAG-020)

#### Escenario: Segunda preferencia de una reserva con cuenta
- Dada una reserva con cuenta que ya tiene una preferencia guardada
- Cuando su dueño crea otra preferencia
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

### PAG-017: Errores del webhook y reintento

El sistema DEBE responder 500 genérico (sin detalle interno) ante cualquier error distinto de firma inválida, conflicto de turno o error de Mercado Pago (por ejemplo, falla de base de datos), y 502 sin detalle interno si falla la consulta del pago a Mercado Pago (incluida la relectura del monto) o si falla de forma transitoria la renovación del token del negocio (NEG-021), de modo que Mercado Pago reintente la notificación en todos los casos. El registro de un error de Mercado Pago NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). Si falta alguna variable de la aplicación distinta del secreto del webhook (PAG-009) al consultar un pago firmado, DEBE responder 503 por `ServiceUnavailableError`. Si el negocio resuelto (PAG-027) no tiene conexión vigente al recibir la notificación (desconectado, revocado, nunca conectado, o inactivo con el token por renovar), DEBE responder 200 con `{ received: true }` sin consultar el pago, registrar una advertencia que identifique la notificación (id del pago y del negocio, sin datos sensibles) para revisión manual, y NO DEBE registrar el pago ni modificar reservas hasta esa revisión (decisión D9).

Motivo: Mercado Pago reintenta cada 15 minutos ante un error 4xx o 5xx, así que un negocio sin conexión no debe generar reintentos infinitos; el pago queda para revisión manual y la reconciliación automática al reconectar no se hace (D9). La falla de la consulta a Mercado Pago responde 502 sin detalle, y no 500, porque el error crudo del SDK puede traer encabezados con el token del negocio (revisiones T-5.6, A1, y T-7.7, W2).
(Previously: la falta de `MERCADOPAGO_ACCESS_TOKEN` al consultar un pago firmado producía 503.)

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

### PAG-019: Inicio del pago en el frontend

La página `BookingsPage` DEBE, al pulsar "Pagar con Mercado Pago", crear primero la reserva con `POST /bookings` y `paymentMethod: "TRANSFER"` (una hora, en UTC), luego llamar a `POST /payments/create-preference` con el `id` de la reserva y redirigir el navegador a `initPoint`. DEBE mostrar el `detail` o `message` del servidor, o un texto genérico, si alguna llamada falla (incluido el 503 de negocio sin conexión, PAG-007, cuyo mensaje se muestra tal cual); y "No se pudo obtener el link de pago de Mercado Pago." si no hay `initPoint`.

Motivo: un negocio sin conexión hace que `create-preference` responda 503 y la página debe mostrar su mensaje claro (D10).
(Previously: el requisito no mencionaba el 503 de negocio sin conexión.)

#### Escenario: Pago exitoso al iniciar
- Dado un jugador con un horario libre elegido
- Cuando confirma "Pagar con Mercado Pago"
- Entonces se crea la reserva, se crea la preferencia y se redirige a `initPoint`

#### Escenario: Falla de la preferencia
- Dado que `create-preference` responde un error
- Cuando se confirma el pago
- Entonces el modal muestra el mensaje de error del servidor y la reserva ya creada permanece

#### Escenario: Negocio sin conexión
- Dado que `create-preference` responde 503 con el mensaje de negocio sin conexión
- Cuando el jugador confirma el pago
- Entonces el modal muestra ese mensaje y la reserva ya creada permanece

`MyBookingsPage` no contiene lógica de pago; solo declara el campo `paymentMethod` en su tipo.

### PAG-020: Preferencia de seña de la reserva de invitado

El sistema DEBE crear, al crearse una reserva de invitado (RES-023), una preferencia de Mercado Pago con la conexión del negocio de la reserva (PAG-029), con un único ítem de cantidad 1, `unit_price` igual al `depositAmount` de la reserva (nunca un valor del cliente), `currency_id` `ARS`, título "Seña - <nombre de la cancha>" y `external_reference` igual al `id` de la reserva, sin `marketplace_fee`. DEBE fijar la expiración de la preferencia en el `expiresAt` de la reserva, de modo que no pueda pagarse después. DEBE fijar `back_urls.success`, `failure` y `pending` en `<FRONTEND_URL>/reserva/<token>` y `notification_url` como en PAG-006. Si la reserva tiene `guestEmail`, DEBE enviarlo como `payer.email`; si no lo tiene, NO DEBE enviar `payer.email`. Las variables requeridas y los errores 503 siguen PAG-007; la falta de conexión del negocio se detecta antes de escribir la reserva (RES-023).

Motivo: el cobro de la seña entra en la cuenta de Mercado Pago del negocio (D1).
(Previously: la preferencia se creaba con la cuenta global.)

#### Escenario: Monto y referencia
- Dada una reserva de invitado con `totalPrice` 1000 y `depositAmount` 300
- Cuando se crea la preferencia
- Entonces el ítem lleva `unit_price` 300 en `ARS` y `external_reference` es el `id` de la reserva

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

### PAG-024: Reembolso manual de un pago

El sistema DEBE permitir a un `DUENO` reembolsar un pago registrado de una reserva de su negocio con `POST /api/v1/payments/admin/payments/:paymentId/refund` (`:paymentId` es el `id` del `BookingPayment`, NO el id de Mercado Pago; 401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN`, 400 si no es un UUID). La operación DEBE reembolsar en Mercado Pago, con la conexión del negocio de la reserva del pago (PAG-029), el pago cuyo `mpPaymentId` es el del `BookingPayment`, por su `amount`, y solo si Mercado Pago lo acepta registrar `refundedAt` con el instante actual, y responder 200 con el pago actualizado. DEBE responder 404 si el pago no existe o si su reserva pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin llamar a Mercado Pago ni modificar el pago, y 409, sin llamar a Mercado Pago, si el pago no tiene motivo de reembolso (un pago válido aceptado de una reserva activa no se reembolsa por esta vía) o si ya fue reembolsado (`refundedAt` no nulo): repetir el reembolso de un pago ya reembolsado responde 409 y no genera un segundo reembolso. Si el negocio no tiene conexión vigente (desconectado, revocado o nunca conectado), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007, sin llamar a Mercado Pago y dejando `refundedAt` nulo: el reembolso queda pendiente hasta que el negocio se reconecte (D13), sin bloquear la desconexión (NEG-019). Si el negocio se reconectó con otra cuenta de Mercado Pago (NEG-020), el reembolso de un pago cobrado con la cuenta anterior no se puede hacer con el token nuevo: Mercado Pago lo rechaza, DEBE responder un error de servidor (5xx) y dejar `refundedAt` nulo. Si Mercado Pago falla, DEBE responder un error de servidor (5xx) sin detalle interno y dejar `refundedAt` nulo, de modo que pueda reintentarse. Aplica a los cinco motivos (`AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT`, `OWNER_DISCRETION`) y a cualquier estado de la reserva. El reembolso NO se ejecuta de forma automática en ningún caso (DP-11). Se conserva la clave de idempotencia por intento del reembolso y la consulta previa del pago.

Motivo: el reembolso sale de la cuenta de Mercado Pago del negocio que cobró, no de la cuenta global (D1).
(Previously: el reembolso se hacía con la cuenta global y no contemplaba un negocio sin conexión.)

#### Escenario: Reembolso exitoso
- Dado un pago con motivo `OWNER_DISCRETION` y sin `refundedAt`, de una reserva del negocio del dueño con conexión vigente
- Cuando el `DUENO` solicita el reembolso y Mercado Pago lo acepta
- Entonces responde 200, se reembolsa el pago en Mercado Pago con el token del negocio por su `amount` y `refundedAt` queda definido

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
