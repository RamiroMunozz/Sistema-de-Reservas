# Delta spec: pagos (cambio `correccion-mercadopago`)

Dos cambios en el webhook, ambos del tramo T2:

- (c) Un 404 de Mercado Pago al consultar el pago responde 200 con una advertencia de revisión manual, en lugar de un 502 que Mercado Pago reintentaría sin fin (PAG-017).
- (d) PAG-028 describe lo que pasa con los pagos de la cuenta anterior tras reconectar otra cuenta (decisión D9: siguen aceptados como hoy, solo registro en el log).

Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`. PAG-027 no cambia.

> **PENDIENTE DE VERIFICACIÓN MANUAL (condiciona PAG-017 y el segundo escenario de PAG-028).** La regla del 404 supone que Mercado Pago responde 404 al consultar un pago de otra cuenta con el token del vendedor nuevo. Eso NO está verificado: la prueba la hace el usuario (consultar `GET /v1/payments/<id de un pago de la cuenta A>` con el access token de prueba del vendedor B, y opcionalmente simular una notificación con un `data.id` inexistente para confirmar que el SDK expone `status: 404`). Esta delta NO debe tratarse como confirmada ni fusionarse en las specs vigentes hasta registrar el resultado. Según el paso 1: 404, se cumple la suposición; 200 con el pago, lo cubre el chequeo de `collector_id` y la regla del 404 vale solo para pagos inexistentes; 401, 403 u otro, la suposición es falsa, no se fija la regla para ese caso y se vuelve al usuario con la evidencia.

| Requisito | Qué cambia | Tramo |
|---|---|---|
| PAG-017 | El 404 de la consulta inicial del pago responde 200 con advertencia (sujeto a la verificación manual) | T2 |
| PAG-028 | Aclaración de los pagos de la cuenta anterior (sujeto a la verificación manual) | T2 |
| Observaciones | Observación 18: reserva `PENDING` pagada con la cuenta anterior que vence sin aviso | T2 |

## MODIFICADO

### PAG-017: Errores del webhook y reintento

El sistema DEBE responder 500 genérico (sin detalle interno) ante cualquier error distinto de firma inválida, conflicto de turno o error de Mercado Pago (por ejemplo, falla de base de datos), y 502 sin detalle interno si falla la consulta del pago a Mercado Pago (incluida la relectura del monto) o si falla de forma transitoria la renovación del token del negocio (NEG-021), de modo que Mercado Pago reintente la notificación en todos los casos, con la única excepción del 404 de la consulta inicial del pago descrita más abajo. El registro de un error de Mercado Pago NO DEBE incluir el objeto de error del SDK (solo su nombre y estado HTTP). Si falta alguna variable de la aplicación distinta del secreto del webhook (PAG-009) al consultar un pago firmado, DEBE responder 503 por `ServiceUnavailableError`. Si el negocio resuelto (PAG-027) no tiene conexión vigente al recibir la notificación (desconectado, revocado, nunca conectado, o inactivo con el token por renovar), DEBE responder 200 con `{ received: true }` sin consultar el pago, registrar una advertencia que identifique la notificación (id del pago y del negocio, sin datos sensibles) para revisión manual, y NO DEBE registrar el pago ni modificar reservas hasta esa revisión (decisión D9).

> **PENDIENTE DE VERIFICACIÓN MANUAL (no confirmado):** si Mercado Pago responde 404 en la consulta inicial del pago, el sistema DEBE responder 200 con `{ received: true }` sin registrar el pago ni modificar reservas, y registrar una advertencia de revisión manual que identifique el pago y el negocio, sin datos sensibles. Esta regla solo aplica a la consulta inicial del pago: la relectura del monto bajo el bloqueo de la cancha conserva el 502 ante cualquier error, también un 404 (el pago se acaba de leer, así que un 404 ahí no es el caso permanente). Los errores 5xx, de red, el 401 que persiste tras renovar el token y el 403 siguen respondiendo 502. Un 404 no dispara la renovación del token. La regla solo se fija en la spec vigente si la verificación manual confirma que Mercado Pago responde 404 ante un pago de otra cuenta (ver nota al inicio de esta delta).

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

#### Escenario: Pago inexistente para el token del negocio (pendiente de verificación manual)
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

### PAG-028: Verificación de la pertenencia del pago en el webhook

El sistema DEBE, después de consultar el pago con el token del negocio del parámetro (PAG-027), verificar que el `collector_id` del pago coincida con el `mpUserId` de la conexión de ese negocio y que el `external_reference` corresponda a una reserva de ese mismo negocio. Si el `collector_id` no coincide, o la reserva existe pero es de otro negocio, DEBE responder 200 con `{ received: true }`, NO DEBE modificar ninguna reserva ni registrar ningún pago, y DEBE registrar una advertencia sin datos sensibles. Una reserva de otro negocio se trata como inexistente (NEG-010). Cuando ambas verificaciones pasan, el procesamiento sigue PAG-011 a PAG-016 y PAG-026. Los pagos de preferencias creadas con la cuenta anterior de un negocio que reconectó otra cuenta (NEG-020) siguen aceptándose como hasta ahora (D9): no se registran, solo queda la advertencia en el registro del servidor, y la reserva `PENDING` de ese pago vence igual por su plazo. Según lo que devuelva Mercado Pago al consultar ese pago con el token nuevo, la salida es el 404 de PAG-017 (sin llegar a esta verificación) o el `collector_id` distinto de esta verificación; en ambos casos responde 200.

> **PENDIENTE DE VERIFICACIÓN MANUAL:** cuál de las dos salidas ocurre en la práctica no está verificado (ver nota al inicio de esta delta). Si el resultado es 200 con el pago, el escenario del `collector_id` distinto describe el caso real; si es 404, lo describe el escenario de PAG-017; si es 401, 403 u otro, este texto se revisa con el usuario antes de fusionarse.

Motivo: el escenario de la cuenta anterior solo contemplaba el `collector_id` distinto. La aclaración describe las dos salidas posibles sin cambiar el código ni la regla (decisión D9: sin tabla de revisión, sin panel y sin aviso).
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
- Dado un negocio que reconectó otra cuenta de Mercado Pago (`mpUserId` distinto, NEG-020), un pago aprobado de una preferencia creada con la cuenta anterior, y Mercado Pago que devuelve ese pago con el token nuevo
- Cuando llega la notificación firmada con `negocio` igual al del negocio
- Entonces el `collector_id` no coincide con el `mpUserId` actual, responde 200, no se registra el pago y se emite una advertencia de revisión manual (como D9)

#### Escenario: Pago de la cuenta anterior que Mercado Pago responde con 404 (pendiente de verificación manual)
- Dado un negocio que reconectó otra cuenta de Mercado Pago (NEG-020) y un pago aprobado de una preferencia creada con la cuenta anterior, que Mercado Pago responde con 404 al consultarlo con el token nuevo
- Cuando llega la notificación firmada con `negocio` igual al del negocio
- Entonces responde 200 por la regla del 404 de PAG-017 sin llegar a la verificación del `collector_id`, no se registra el pago y se emite una advertencia de revisión manual

#### Escenario: Reserva pendiente pagada con la cuenta anterior
- Dado un negocio que reconectó otra cuenta y una reserva de invitado `PENDING` pagada con un link de la cuenta anterior
- Cuando se procesa la notificación del pago y luego pasa el plazo de la reserva
- Entonces el pago no se registra y la reserva vence igual (RES-032), sin aviso al dueño ni al invitado

#### Escenario: Misma cuenta en dos negocios
- Dados los negocios A y B conectados a la misma cuenta de Mercado Pago (mismo `mpUserId`, D12) y un pago aprobado de una reserva de B
- Cuando llega una notificación firmada con `negocio=A`
- Entonces el `collector_id` coincide pero la reserva no es de A: responde 200 y no se registra el pago ni se modifica la reserva de B

## OBSERVACIONES

Se agrega al final de la sección `## Observaciones` de `openspec/specs/pagos/spec.md` al archivar:

18. Un invitado que pagó con un link de la cuenta anterior (el negocio reconectó otra cuenta de Mercado Pago, NEG-020) ve su reserva `PENDING` vencer, y el pago solo queda en el registro del servidor como advertencia de revisión manual: no hay aviso al dueño ni al invitado, ni tabla o panel de pagos en revisión, ni reconciliación (decisión D9, consecuencia aceptada).
