# Delta spec: reservas (cambio `correccion-pruebas-sesion`)

Fija una separación mínima de 10 segundos entre las consultas de la página de la reserva de invitado, tanto las automáticas (las periódicas y las que dispara el regreso a la pestaña visible) como las que pide el usuario con "Actualizar estado" y "Reintentar". La carga inicial y la recarga de la página quedan exentas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

| Requisito | Tramo |
|---|---|
| RES-034 | T3 |

## MODIFICADO

### RES-034: Página de la reserva de invitado (frontend)

El frontend DEBE exponer, sin exigir sesión, la ruta `/reserva/:codigo`, que consulta `GET /public/bookings/:codigo` y muestra el estado de la reserva, la cancha, la fecha y la hora del turno en UTC (`getUTCHours()`, `getUTCMinutes()`), la seña y su estado. Mientras la reserva está `PENDING` vigente DEBE mostrar una cuenta regresiva y un botón de pago: si la página recibió el `initPoint` de la creación (RES-020), el botón lleva a ese link; si no (por ejemplo, al recargar), usa el reintento (PAG-021). El plazo de la cuenta regresiva DEBE contarse desde el momento en que la página recibe la respuesta, usando `segundosRestantes` (RES-028), y NO DEBE depender de comparar `expiresAt` con el reloj del navegador.

Mientras la reserva está pendiente, la página DEBE volver a consultarla periódicamente, cada 20 segundos, con una frecuencia que con una sola pestaña abierta no agote el límite de la consulta (RES-030); mientras la pestaña está oculta NO DEBE hacer esas consultas periódicas, y al volver a estar visible DEBE consultar de nuevo sin esperar al siguiente intervalo, si se cumple la separación mínima, y mantener las consultas periódicas. Son consultas automáticas la periódica y la que dispara el regreso a la pestaña visible. La página NO DEBE enviar una consulta (automática o pedida con "Actualizar estado" o "Reintentar") si pasaron menos de 10 segundos desde que envió la consulta anterior de la reserva, cualquiera haya sido su origen (carga de la página, "Reintentar", "Actualizar estado" o una consulta automática) y haya tenido éxito o no. Una consulta omitida por esta separación NO DEBE quedar pendiente para enviarse al cumplirse los 10 segundos: la siguiente es la que corresponda al intervalo periódico, a un nuevo regreso a la pestaña con la separación cumplida o a una nueva acción del usuario. Mientras la separación no se cumple, los botones "Actualizar estado" y "Reintentar" NO DEBEN enviar la consulta. Una pestaña que sigue visible con la reserva pendiente DEBE volver a consultar a más tardar 30 segundos después de la consulta anterior. La separación mínima NO DEBE demorar la carga inicial de la página ni su recarga, que consultan de inmediato; pasados los 10 segundos, las consultas pedidas con "Reintentar" o "Actualizar estado" se envían de inmediato. Una cancelación exitosa DEBE actualizar la pantalla con la respuesta del pedido de cancelación, sin una consulta adicional.

Al llegar desde la creación DEBE destacar que el enlace es la única forma de volver a la reserva; al llegar a cero DEBE mostrar la reserva como vencida y retirar el botón de pago. Una reserva `EXPIRED` DEBE mostrarse como "Vencida", sin botón de pago ni de cancelación. Una reserva `CANCELLED` DEBE mostrarse como "Cancelada", sin botón de pago ni de cancelación, y DEBE ofrecer "Reservar de nuevo", un enlace a `/<slug>` del negocio de la reserva (RES-028), con una indicación de que para pagar hay que hacer una reserva nueva. DEBE ofrecer un botón de cancelación con confirmación mientras la reserva esté `PENDING` o `CONFIRMED`. Cuando `refundAtOwnerDiscretion` es `true`, la confirmación de la cancelación DEBE mostrar, antes de enviar el pedido, una advertencia explícita de que la devolución de la seña queda a criterio del canchero o dueño y no es automática; tras cancelar DEBE volver a mostrar ese aviso si la respuesta trae `refundAtOwnerDiscretion` `true`. Con un código inexistente DEBE mostrar un mensaje de reserva no encontrada. DEBE mostrar el `detail` o `message` de error del servidor.

Motivo: cada regreso a la pestaña visible disparaba una consulta sin separación mínima, y cambiar muchas veces de pestaña podía agotar el cupo de la consulta (RES-030), con lo que la confirmación del pago dejaba de actualizarse.
(Previously: al volver a estar visible la pestaña se consultaba siempre, sin separación mínima entre consultas, y no se fijaba el intervalo de las consultas periódicas.) Decisión posterior del usuario: "Actualizar estado" y "Reintentar" también respetan la separación; solo la carga inicial y la recarga quedan exentas.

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

## Indicaciones para el archivo

Ediciones documentales que se hacen a mano al fusionar. No son deltas de requisitos y no agregan comportamiento. No se modifican las demás observaciones ni la sección Evidencia.

`openspec/specs/reservas/spec.md`, sección "Observaciones":

- Observación 4: marcar como resuelta. Un pago rechazado no cambia la reserva (PAG-016); la clasificación y la reactivación por un pago aprobado se hacen bajo el bloqueo de cancha; `PENDING` a `CONFIRMED` es una transición permitida, `EXPIRED` a `CONFIRMED` la autoriza RES-014 junto con PAG-012 y PAG-015, y una reserva `CANCELLED` nunca cambia por un pago.

`openspec/specs/pagos/spec.md`, sección "Observaciones" (este cambio no tiene delta de `pagos`):

- Observación 2: marcar como resuelta. El webhook ya no reconfirma reservas `CANCELLED` ni cancela por un pago rechazado, y los cambios de estado por un pago aprobado se hacen bajo el bloqueo de cancha (PAG-012, PAG-015 y PAG-016; RES-014).
- Observación 3: marcar como resuelta. Un pago `rejected` o `cancelled` ya no cancela ninguna reserva (PAG-016).
