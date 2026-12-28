# Delta spec: pagos (cambio `panel-super-admin`)

Un negocio suspendido conserva su conexión y renueva el token, así que deja de tratarse como sin conexión. No se crean requisitos `PAG`. Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`; "Propósito", "Fuera de alcance" y "Observaciones" no cambian.

## MODIFICADO

### PAG-007: Variables requeridas, negocio sin conexión y error 503

El sistema DEBE exigir, para toda operación que use la conexión de un negocio (crear o vencer una preferencia, consultar un pago, reembolsar, renovar) y para iniciar la conexión, las cuatro variables de la aplicación: `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` (necesaria para cifrar y descifrar los tokens). Si falta cualquiera de ellas, DEBE responder 503 con "Los pagos con Mercado Pago no están configurados." (`ServiceUnavailableError`), sin generar el cobro. Si la plataforma está configurada pero el negocio de la operación no tiene conexión vigente (desconectado, revocado o nunca conectado), DEBE responder 503 con el mensaje "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.", sin generar el cobro y sin llamar a Mercado Pago. Un negocio suspendido con conexión vigente NO se considera sin conexión, aunque haya que renovar el token (NEG-022). DEBE exigir también `BACKEND_URL`; si falta, la respuesta es 502 sin detalle interno, no 503. Cualquier otro error al crear la preferencia en Mercado Pago DEBE responder 502 sin detalle interno, y el registro del error NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). El sistema NO DEBE leer `MERCADOPAGO_ACCESS_TOKEN`.

Motivo: las devoluciones de un negocio suspendido fallaban cuando había que renovar el token.
(Previously: un negocio inactivo con el token por renovar se trataba como sin conexión vigente.)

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

#### Escenario: Devolución en un negocio suspendido con el token por renovar
- Dado un negocio suspendido con conexión vigente, el token por vencer y un pago reembolsable
- Cuando el dueño lo reembolsa
- Entonces el token se renueva y la devolución se procesa

### PAG-017: Errores del webhook y reintento

El sistema DEBE responder 500 genérico (sin detalle interno) ante cualquier error distinto de firma inválida, conflicto de turno o error de Mercado Pago (por ejemplo, falla de base de datos), y 502 sin detalle interno si falla la consulta del pago a Mercado Pago (incluida la relectura del monto) o si falla de forma transitoria la renovación del token del negocio (NEG-021), de modo que Mercado Pago reintente la notificación en todos los casos, con la única excepción del 404 de la consulta inicial del pago descrita más abajo. El registro de un error de Mercado Pago NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). Si falta alguna variable de la aplicación distinta del secreto del webhook (PAG-009) al consultar un pago firmado, DEBE responder 503 por `ServiceUnavailableError`. Si el negocio resuelto (PAG-027) no tiene conexión vigente al recibir la notificación (desconectado, revocado o nunca conectado, incluido un negocio eliminado, NEG-048), DEBE responder 200 con `{ received: true }` sin consultar el pago, registrar una advertencia que identifique la notificación (id del pago y del negocio, sin datos sensibles) para revisión manual, y NO DEBE registrar el pago ni modificar reservas hasta esa revisión (decisión D9). La notificación de un negocio suspendido con conexión vigente DEBE procesarse como la de un negocio activo, renovando el token si hace falta (NEG-022).

Si Mercado Pago responde 404 en la consulta inicial del pago (un pago inexistente o de otra cuenta), el sistema DEBE responder 200 con `{ received: true }` sin registrar el pago ni modificar reservas, y registrar una advertencia de revisión manual que identifique el pago y el negocio, sin datos sensibles. Esta regla solo aplica a la consulta inicial del pago: la relectura del monto bajo el bloqueo de la cancha conserva el 502 ante cualquier error, también un 404 (el pago se acaba de leer, así que un 404 ahí no es el caso permanente). Los errores 5xx, de red, el 401 que persiste tras renovar el token y el 403 siguen respondiendo 502. Un 404 no dispara la renovación del token.

Motivo: Mercado Pago reintenta cada 15 minutos ante un error 4xx o 5xx, así que un negocio sin conexión no debe generar reintentos infinitos; el pago queda para revisión manual y la reconciliación automática al reconectar no se hace (D9). La falla de la consulta a Mercado Pago responde 502 sin detalle, y no 500, porque el error crudo del SDK puede traer encabezados con el token del negocio (revisiones T-5.6, A1, y T-7.7, W2). Un 404 es un error permanente (por ejemplo, consultar con el token nuevo un pago de otra cuenta): responder 502 haría que Mercado Pago reintentara sin fin. Responder 200 ante cualquier 4xx queda descartado: un 400 o 401 transitorio podría perder un pago legítimo. Un pago en curso de un negocio suspendido no debe perderse.
(Previously: un negocio inactivo con el token por renovar se trataba como sin conexión vigente y el pago quedaba sin registrar.)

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

#### Escenario: Negocio suspendido con el token por renovar
- Dado un negocio suspendido con conexión vigente y el token vencido, y una reserva `PENDING` vigente
- Cuando llega la notificación firmada de su pago aprobado
- Entonces el token se renueva, el pago se registra y la reserva queda `CONFIRMED`

#### Escenario: Pago que llega tras eliminar el negocio
- Dado un negocio eliminado y la notificación de un pago de una reserva suya
- Cuando se procesa
- Entonces responde 200 con advertencia de revisión manual, sin registrar el pago ni modificar reservas
