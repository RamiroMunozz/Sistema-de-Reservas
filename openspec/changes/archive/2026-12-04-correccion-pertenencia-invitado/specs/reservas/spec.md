# Delta spec: reservas (cambio `correccion-pertenencia-invitado`)

Limita las respuestas al jugador y al dueño a una lista de campos permitidos, iguala la reserva ajena con la inexistente al cancelar, corrige la página del invitado (cuenta regresiva, sondeo, límite de consultas y "Reservar de nuevo") y actualiza requisitos con rutas desactualizadas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

| Requisito | Tramo |
|---|---|
| RES-001 | U1 |
| RES-010 | U1 |
| RES-016 | U1 |
| RES-011 | U2 |
| RES-028 | U3 |
| RES-030 | U3 |
| RES-034 | U3 |
| RES-020 | U4 |
| RES-022 | U4 |

## MODIFICADO

### RES-001: Creación de reserva por el jugador

El sistema DEBE permitir que un usuario autenticado cree una reserva con `POST /api/v1/bookings`, a su propio nombre (el `userId` sale del token, nunca del cuerpo), en cualquier cancha activa de un negocio activo (la cuenta de jugador es global, D8), y DEBE responder 201 con la reserva creada en la vista del jugador. La reserva queda en el negocio de la cancha (RES-036).

La vista del jugador es una lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice`, `status`, `paymentMethod`, `createdAt`, `updatedAt`, `court` (solo `name` y `sport`) y `negocio` (solo `nombre` y `slug`, los del negocio de la reserva). La respuesta NO DEBE incluir ningún otro campo de la reserva, de la cancha ni del negocio; en particular, NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`.

Motivo: la respuesta devolvía la fila completa de la reserva, con datos internos que el jugador no usa.
(Previously: respondía 201 con la reserva completa y su cancha completa incluida.)

#### Escenario: Reserva válida

- Dado un usuario autenticado y una cancha activa
- Cuando envía `courtId`, `startTime` y `endTime` válidos en el futuro
- Entonces responde 201 y la reserva queda asociada al `userId` del token

#### Escenario: Respuesta con lista blanca

- Dado un usuario autenticado y una cancha activa
- Cuando crea una reserva válida
- Entonces la respuesta contiene solo los campos de la vista del jugador, con `court.name`, `court.sport`, `negocio.nombre` y `negocio.slug`, y no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reserva en dos negocios

- Dado un jugador y canchas activas de los negocios A y B
- Cuando reserva una cancha de A y otra de B
- Entonces ambas respuestas son 201, cada reserva queda en el negocio de su cancha y cada respuesta trae el `nombre` y el `slug` de ese negocio

#### Escenario: Sin token

- Dado un pedido sin cabecera `Authorization: Bearer`
- Cuando llama a `POST /api/v1/bookings`
- Entonces responde 401 y no crea la reserva

### RES-010: Consulta de las reservas propias

El sistema DEBE devolver con `GET /bookings/my-bookings` (autenticado) solo las reservas del usuario del token, de todos los negocios, cada una en la vista del jugador (RES-001), con su cancha (`name` y `sport`) y el negocio al que pertenece (`nombre` y `slug`), ordenadas por `startTime` descendente, en cualquier estado. NO DEBE incluir reservas de otras cuentas, aunque sean del mismo negocio. Ningún elemento de la lista DEBE incluir campos ajenos a la vista del jugador; en particular, `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`.

Motivo: la lista devolvía la fila completa de cada reserva y de su cancha.
(Previously: devolvía las reservas completas del usuario, con su cancha completa y el `nombre` y el `slug` del negocio.)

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

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir a un `DUENO` crear una reserva con `POST /bookings/admin/create` (mismo cuerpo que RES-001 con `paymentMethod` obligatorio) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre del propio dueño autenticado, `CONFIRMED` y con el negocio de la cancha (RES-036). Una cancha de otro negocio DEBE rechazarse según RES-004.

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName` y `email`), `depositStatus`, `refundDue` (PAG-023) y `payments` (PAG-026). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: el alta del dueño devolvía la fila completa de la reserva, a diferencia de las demás rutas del dueño.
(Previously: respondía 201 con la reserva completa, su cancha y su usuario, sin lista de campos permitidos.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva con `paymentMethod` `CASH`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Respuesta en la vista del dueño

- Dado un `DUENO` y una cancha de su negocio con `pricePerSlot` 25000 y un turno libre
- Cuando crea la reserva
- Entonces `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` son nulos, `payments` es una lista vacía, `user` tiene solo `id`, `firstName`, `lastName` y `email`, y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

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

### RES-011: Cancelación de la reserva propia

El sistema DEBE permitir a un usuario autenticado cancelar con `PATCH /bookings/:id/cancel` solo sus propias reservas en estado `PENDING` o `CONFIRMED`, pasándolas a `CANCELLED`. La lectura del estado y la actualización DEBEN ejecutarse dentro del bloqueo de la cancha (RES-008). Una reserva cancelada NO DEBE reactivarse nunca, ni por pago (PAG-012). Al cancelar, el sistema DEBE registrar si la seña ya estaba pagada (PAG-023) e invalidar el link de pago vigente en Mercado Pago como mejor esfuerzo, sin impedir la cancelación si falla (PAG-025). Al cancelar con éxito DEBE responder 200 con la reserva limitada a los campos de la vista del jugador (RES-001), donde `court` y `negocio` PUEDEN omitirse; la respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`. DEBE responder 404 si la reserva no existe, si pertenece a otro usuario o si es una reserva de invitado (sin usuario), con la misma respuesta en los tres casos, cualquiera sea el estado de la reserva, sin modificarla ni llamar a Mercado Pago. Esto aplica también al rol `DUENO`: no hay excepción por rol en esta ruta. DEBE responder 409 si la reserva es propia y ya está `CANCELLED`, `EXPIRED` o `COMPLETED`.

Motivo: responder 403 revelaba que la reserva existe y contradecía la regla de que un recurso ajeno responde igual que uno inexistente.
(Previously: una reserva de otro usuario o de invitado respondía 403.)

#### Escenario: Cancelación propia

- Dada una reserva `CONFIRMED` del usuario
- Cuando la cancela
- Entonces responde 200, el estado pasa a `CANCELLED` y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reserva ajena

- Dada una reserva de otro usuario
- Cuando la intenta cancelar (incluso con rol `DUENO` por esta ruta)
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Reserva ajena en estado terminal

- Dada una reserva `CANCELLED` de otro usuario
- Cuando el usuario la intenta cancelar
- Entonces responde 404, no 409

#### Escenario: Reserva de invitado

- Dada una reserva de invitado (sin `userId`)
- Cuando un usuario autenticado intenta cancelarla por esta ruta
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Estado terminal

- Dada una reserva propia `CANCELLED`, `EXPIRED` o `COMPLETED`
- Cuando se intenta cancelar
- Entonces responde 409

#### Escenario: Inexistente

- Dado un UUID de reserva que no existe
- Cuando se intenta cancelar
- Entonces responde 404

#### Escenario: Cancelación invalida el link de pago

- Dada una reserva con cuenta `PENDING` o `CONFIRMED` con una preferencia de pago guardada
- Cuando su dueño la cancela
- Entonces la reserva pasa a `CANCELLED` y se pide a Mercado Pago que la preferencia expire en ese momento (PAG-025)

#### Escenario: Falla al invalidar el link

- Dada una reserva con preferencia guardada y Mercado Pago que falla
- Cuando su dueño la cancela
- Entonces responde 200, la reserva queda `CANCELLED` y el error se registra

#### Escenario: Una cancelada no se reactiva

- Dada una reserva `CANCELLED` sin pago
- Cuando llega un pago aprobado (PAG-012) o se intenta crear su preferencia (PAG-004)
- Entonces la reserva sigue `CANCELLED`

#### Escenario: Cancelación bajo el bloqueo

- Dadas una cancelación y una creación simultáneas sobre la misma cancha
- Cuando se procesan
- Entonces se serializan por el bloqueo de esa cancha y ninguna produce un estado inconsistente

### RES-028: Consulta de la reserva de invitado por token

El sistema DEBE devolver con `GET /api/v1/public/bookings/:token` (sin autenticación) la reserva cuyo `accessTokenHash` coincide con el SHA-256 del token, con solo los campos públicos: `status`, `startTime`, `endTime`, `expiresAt`, `segundosRestantes`, `totalPrice`, `depositAmount`, `depositStatus` (PAG-023), `guestFirstName`, `refundAtOwnerDiscretion`, `court` con `name` y `sport`, y `negocio` con `slug` (el del negocio de la reserva). `segundosRestantes` DEBE calcularse en el servidor como la cantidad entera de segundos completos que faltan desde el instante actual hasta `expiresAt` (ambos instantes reales), redondeada hacia abajo y nunca negativa, cuando el `status` informado es `PENDING` y la reserva tiene `expiresAt`; en cualquier otro caso es `null`. `refundAtOwnerDiscretion` es `true` cuando la reserva está `PENDING` o `CONFIRMED` y su seña está pagada (`depositStatus` `PAID`), es decir, cuando cancelarla dejaría la devolución a criterio del canchero (RES-029); en cualquier otro caso es `false`. NO DEBE exponer el teléfono, el correo, `userId`, ids internos del negocio, los pagos registrados (ni sus ids de Mercado Pago), `accessTokenHash` ni datos de reembolso. Una reserva `PENDING` vencida (aunque el barrido aún no la haya pasado a `EXPIRED`) DEBE informarse con `status` `EXPIRED`. Si el token no corresponde a ninguna reserva o no tiene un formato válido DEBE responder 404 con el mismo mensaje genérico en ambos casos.

Motivo: la cuenta regresiva no debe depender del reloj del navegador y la página necesita el slug para volver al negocio de la reserva.
(Previously: la vista pública no incluía `segundosRestantes` ni el slug del negocio.)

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

### RES-030: Límite de solicitudes por IP en la creación pública

El sistema DEBE limitar por dirección IP las solicitudes a `POST /api/v1/negocios/:slug/bookings`, contando todas (las exitosas y las rechazadas, incluidas las de un slug inexistente) dentro de una ventana de tiempo configurable (15 minutos por defecto), y DEBE responder 429 sin crear la reserva cuando una IP supera el máximo configurado. El servidor DEBE tomar la IP del cliente según una configuración explícita de `trust proxy`, de modo que un cliente no pueda eludir el límite con cabeceras falsificadas. La consulta por token (`GET /api/v1/public/bookings/:token`, RES-028) DEBE tener un límite propio por IP, con un contador independiente del de la creación y del de la cancelación y el reintento de pago, con un máximo por defecto de 120 solicitudes por ventana. La cancelación por token (RES-029) y el reintento de pago (PAG-021) DEBEN compartir otro límite por IP, con un máximo por defecto de 60 solicitudes por ventana. Al superarse cualquiera de estos límites DEBE responder 429 sin ejecutar la operación.

Motivo: el sondeo de la página del invitado consumía el mismo cupo que pagar y cancelar; además, la ruta de creación citada no era la real.
(Previously: citaba `POST /api/v1/public/bookings` y solo decía que las consultas y cancelaciones por token deberían tener un límite propio, más permisivo.)

#### Escenario: Exceso de solicitudes

- Dada una IP que ya alcanzó el máximo de solicitudes de creación en la ventana
- Cuando envía otro `POST /api/v1/negocios/:slug/bookings`
- Entonces responde 429 y no crea la reserva

#### Escenario: Cuentan también las solicitudes inválidas

- Dada una IP que agotó el máximo con solicitudes rechazadas por validación (400)
- Cuando envía una solicitud válida dentro de la misma ventana
- Entonces responde 429

#### Escenario: Otra IP

- Dada una IP que superó el límite
- Cuando otra IP envía una solicitud válida
- Entonces la segunda se procesa con normalidad

#### Escenario: Cabecera falsificada

- Dada una IP que superó el límite
- Cuando cambia la cabecera `X-Forwarded-For` en cada solicitud sin que el proxy configurado la haya escrito
- Entonces el límite se sigue aplicando a su IP real

#### Escenario: La consulta agotada no bloquea pagar ni cancelar

- Dada una IP que agotó el límite de la consulta por token
- Cuando envía la cancelación o el reintento de pago de una reserva
- Entonces la solicitud se procesa con normalidad, y otra consulta responde 429

#### Escenario: Pagar y cancelar agotados no bloquean la consulta

- Dada una IP que agotó el límite compartido de cancelación y reintento
- Cuando consulta la reserva por su token
- Entonces la consulta se procesa con normalidad, y otra cancelación o reintento responde 429

#### Escenario: Máximo por defecto de la consulta

- Dada la configuración por defecto
- Cuando una IP envía 121 consultas por token dentro de la ventana
- Entonces las primeras 120 se procesan y la siguiente responde 429

### RES-034: Página de la reserva de invitado (frontend)

El frontend DEBE exponer, sin exigir sesión, la ruta `/reserva/:codigo`, que consulta `GET /public/bookings/:codigo` y muestra el estado de la reserva, la cancha, la fecha y la hora del turno en UTC (`getUTCHours()`, `getUTCMinutes()`), la seña y su estado. Mientras la reserva está `PENDING` vigente DEBE mostrar una cuenta regresiva y un botón de pago: si la página recibió el `initPoint` de la creación (RES-020), el botón lleva a ese link; si no (por ejemplo, al recargar), usa el reintento (PAG-021). El plazo de la cuenta regresiva DEBE contarse desde el momento en que la página recibe la respuesta, usando `segundosRestantes` (RES-028), y NO DEBE depender de comparar `expiresAt` con el reloj del navegador. Mientras la reserva está pendiente, la página DEBE volver a consultarla periódicamente, con una frecuencia que con una sola pestaña abierta no agote el límite de la consulta (RES-030); mientras la pestaña está oculta NO DEBE hacer esas consultas periódicas, y al volver a estar visible DEBE consultar de nuevo y reanudarlas. Al llegar desde la creación DEBE destacar que el enlace es la única forma de volver a la reserva; al llegar a cero DEBE mostrar la reserva como vencida y retirar el botón de pago. Una reserva `EXPIRED` DEBE mostrarse como "Vencida", sin botón de pago ni de cancelación. Una reserva `CANCELLED` DEBE mostrarse como "Cancelada", sin botón de pago ni de cancelación, y DEBE ofrecer "Reservar de nuevo", un enlace a `/<slug>` del negocio de la reserva (RES-028), con una indicación de que para pagar hay que hacer una reserva nueva. DEBE ofrecer un botón de cancelación con confirmación mientras la reserva esté `PENDING` o `CONFIRMED`. Cuando `refundAtOwnerDiscretion` es `true`, la confirmación de la cancelación DEBE mostrar, antes de enviar el pedido, una advertencia explícita de que la devolución de la seña queda a criterio del canchero o dueño y no es automática; tras cancelar DEBE volver a mostrar ese aviso si la respuesta trae `refundAtOwnerDiscretion` `true`. Con un código inexistente DEBE mostrar un mensaje de reserva no encontrada. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: la cuenta regresiva fallaba con el reloj del navegador desfasado, el sondeo seguía con la pestaña oculta y "Reservar de nuevo" llevaba siempre al mismo negocio.
(Previously: la cuenta regresiva iba hasta `expiresAt` según el reloj del navegador, no se describía el sondeo y "Reservar de nuevo" enlazaba a la página de reservas sin distinguir el negocio.)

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

- Dada la página de una reserva pendiente cuya pestaña estuvo oculta
- Cuando la pestaña vuelve a estar visible
- Entonces la página consulta la reserva y reanuda las consultas periódicas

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

### RES-020: Grilla de reserva del jugador (frontend)

La página `BookingsPage` DEBE mostrar, por cancha, una grilla fija de horarios de 08:00 a 22:00 en intervalos de una hora, deshabilitando los horarios devueltos por `GET /api/v1/negocios/:slug/bookings/availability` (RES-012) para el negocio de la página y la fecha elegida. La fecha inicial DEBE ser el día actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. DEBE deshabilitar además todo horario cuyo inicio menos el ahora del negocio (RES-004) sea menor que 60 minutos, con la misma regla para visitantes con y sin sesión, y DEBE habilitar el que está a 60 minutos o más si no está ocupado. Un horario no ocupado y ya iniciado DEBE rotularse "Pasado"; un horario no ocupado, aún no iniciado y a menos de 60 minutos DEBE rotularse "Cerrado"; un horario ocupado se rotula "Ocupado". El ahora del negocio usado por la grilla PUEDE renovarse solo al cargar la disponibilidad; si el turno se cerró entretanto, la página DEBE mostrar el rechazo del servidor. Con sesión DEBE enviar reservas de una hora (`startTime` y `endTime` en UTC) con `CASH` (pago en el club) o con `TRANSFER` seguido de `POST /payments/create-preference` (Mercado Pago). Sin sesión DEBE mostrar un formulario de invitado con nombre, apellido, teléfono y correo opcional; el teléfono DEBE pedirse con el prefijo fijo `+54 9` a la vista y 10 dígitos (código de área sin 0 y número sin 15), y DEBE enviarse en formato internacional (`549` seguido de esos dígitos) para que el enlace `wa.me` de ADM-016 funcione; enviar `POST /api/v1/negocios/:slug/bookings` con esos datos y el turno elegido (una hora, en UTC) y llevar al invitado a `/reserva/<token>` con el `initPoint` recibido, sin redirigir directo a Mercado Pago, para que vea y guarde su enlace antes de pagar. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: la disponibilidad y la creación de invitado se resuelven por el slug del negocio y el requisito citaba las rutas anteriores.
(Previously: citaba `GET /bookings/availability` y `POST /public/bookings`.)

#### Escenario: Reserva en efectivo

- Dado un jugador con sesión que elige un horario libre
- Cuando confirma "Abonar en Efectivo en el Club"
- Entonces se envía `POST /bookings` con `paymentMethod: "CASH"` y se refresca la disponibilidad

#### Escenario: Conflicto

- Dado que el turno fue tomado entretanto
- Cuando el jugador confirma
- Entonces el modal muestra "El turno seleccionado ya fue reservado."

#### Escenario: Invitado sin sesión

- Dado un visitante sin sesión en `/<slug>` que elige un horario libre y completa nombre, apellido y teléfono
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

### RES-022: Operación de reservas en el panel de administración (frontend)

El panel `AdminDashboard` DEBE mostrar la grilla diaria desde `GET /bookings/admin/daily`, permitir marcar una reserva como `COMPLETED` o `CANCELLED` mediante `PATCH /bookings/admin/:id/status` y registrar un turno manual de una hora con `POST /bookings/admin/create`. En la grilla DEBE ofrecer "Marcar como jugado" solo en las reservas `CONFIRMED` y "Cancelar turno" solo en las reservas `PENDING` o `CONFIRMED` (RES-014): una reserva `COMPLETED` NO DEBE ofrecer ninguna de las dos acciones. DEBE funcionar con reservas sin usuario (de invitado), mostrándolas según ADM-016 y sin fallar por la ausencia de `user`.

Motivo: la grilla ofrecía cancelar reservas `COMPLETED`, que el servidor rechaza con 409.
(Previously: no se indicaba en qué estados la grilla ofrecía cada acción.)

#### Escenario: Marcar como jugado

- Dada una reserva `CONFIRMED` en la grilla
- Cuando el administrador pulsa "Marcar como jugado"
- Entonces se envía `status: "COMPLETED"` y se recarga la grilla

#### Escenario: Reserva completada en la grilla

- Dada una reserva `COMPLETED` en la grilla
- Cuando se muestra la grilla
- Entonces la celda muestra la reserva sin "Cancelar turno" ni "Marcar como jugado"

#### Escenario: Reserva pendiente en la grilla

- Dada una reserva de invitado `PENDING` vigente en la grilla
- Cuando se muestra la grilla
- Entonces la celda ofrece "Cancelar turno" y no "Marcar como jugado"

#### Escenario: Turno manual rechazado

- Dado un turno manual que el backend rechaza
- Cuando se envía el formulario
- Entonces se muestra el `detail` del error

#### Escenario: Reserva de invitado en la grilla

- Dada una reserva de invitado `CONFIRMED` en la grilla del día
- Cuando se muestra la grilla
- Entonces la celda se renderiza con los datos del invitado y sin errores

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/reservas/spec.md`, además de la fusión de los requisitos:

- "Fuera de alcance": reemplazar el punto "Reserva de invitado, seña, política de cobro y aislamiento por negocio (objetivo, no implementado)." por uno que deje fuera solo la política de cobro por negocio; la reserva de invitado y el aislamiento ya están implementados.
- Observación 2: marcar como resuelta (la cancelación se ejecuta bajo el bloqueo de cancha, RES-011).
- Observación 3: marcar como resuelta (la transición se valida dentro del bloqueo de cancha).
- Observación 4: marcar como resuelta u obsoleta, verificando contra `pagos` (los cambios de estado por pago se rigen por PAG-012 a PAG-016).
- Observación 11: marcar como resuelta (la pestaña "Todas las Reservas" usa `GET /bookings/admin/all`, ADM-013).
- Observación 13: quitar lo relativo a "Marcar como jugado" en reservas `PENDING` y al rótulo "MP" (ya no ocurre; RES-022); conservar que `BookingsPage` usa `TRANSFER` para pagar con Mercado Pago y que este módulo no acepta `MERCADOPAGO`.
