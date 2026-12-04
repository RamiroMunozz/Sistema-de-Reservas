# Delta spec: administracion (cambio `correccion-pertenencia-invitado`)

Corrige el panel: estados en español, rótulos de reembolso de la reserva, "Cancelar" solo donde el servidor lo admite, actualización del historial con la respuesta del servidor y la ruta real de los complejos. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

| Requisito | Tramo |
|---|---|
| ADM-011 | U4 |
| ADM-013 | U4 |
| ADM-014 | U4 |
| ADM-017 | U4 |

## MODIFICADO

### ADM-011: Tarjetas de métricas del mes

Al montarse, el panel DEBE pedir `GET /admin/metrics` con `startDate` igual al día 1 y `endDate` igual al último día del mes actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador, y mostrar tres tarjetas: "Recaudación del Mes" (`totalRevenueARS` formateado `es-AR` con prefijo `$`), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`). Mientras carga DEBE mostrar "..." y, si no hay valor, 0. La solicitud de métricas y la de complejos con sus canchas (`GET /admin/complexes`) se hacen juntas.

Motivo: el panel obtiene sus canchas con `GET /admin/complexes`.
(Previously: citaba `GET /courts` como la solicitud de canchas.)

#### Escenario: Carga correcta

- Dado un administrador y reservas creadas en el mes en curso
- Cuando se monta el panel
- Entonces las tarjetas muestran la recaudación, las confirmadas y las canceladas del `summary` recibido

#### Escenario: Falla la carga

- Dado que `GET /admin/metrics` o `GET /admin/complexes` fallan
- Cuando se monta el panel
- Entonces se registra el error en la consola, no se informa nada en pantalla y las tarjetas muestran `$0` y 0

#### Escenario: Última noche del mes

- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando se monta el panel
- Entonces pide las métricas con `startDate=2026-08-01` y `endDate=2026-08-31`

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el deporte, el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Completada" y `EXPIRED` "Vencida", con un color propio por estado (ámbar para `PENDING`, verde para `CONFIRMED`, rojo para `CANCELLED` y gris para `COMPLETED` y `EXPIRED`). Los rótulos de reembolso de la reserva se rigen por ADM-017. Si no hay reservas DEBE mostrar "No hay reservas registradas en el sistema.". DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

Motivo: el historial mostraba estados en inglés, pintaba `PENDING` y `COMPLETED` como confirmadas y ofrecía cancelar reservas que el servidor rechaza con 409.
(Previously: listaba el estado sin definir su etiqueta ni su color y ofrecía "Cancelar" en toda reserva distinta de `CANCELLED`.)

#### Escenario: Listado con reservas

- Dado un administrador con reservas en su negocio en distintos estados
- Cuando abre la pestaña "Todas las Reservas"
- Entonces se listan con su estado y solo las `PENDING` y `CONFIRMED` tienen el botón "Cancelar"

#### Escenario: Estados en español

- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra el historial
- Entonces figuran como "Pendiente", "Confirmada", "Cancelada", "Completada" y "Vencida", y ninguna muestra el valor en inglés

#### Escenario: Color por estado

- Dadas una reserva `PENDING`, una `CONFIRMED` y una `COMPLETED`
- Cuando se muestra el historial
- Entonces la `PENDING` y la `COMPLETED` no se muestran con el color de la confirmada

#### Escenario: Reserva completada

- Dada una reserva `COMPLETED`
- Cuando se muestra el historial
- Entonces no tiene el botón "Cancelar"

#### Escenario: Sin reservas

- Dado un negocio sin reservas
- Cuando abre la pestaña
- Entonces se muestra "No hay reservas registradas en el sistema."

### ADM-014: Cancelación desde el historial

Al pulsar "Cancelar" en el historial, el panel DEBE pedir confirmación con "¿Seguro que deseás cancelar este turno como administrador?" y, si se acepta, enviar `PATCH /bookings/admin/:id/status` con `{ status: "CANCELLED" }`. Si el pedido tiene éxito DEBE actualizar la reserva en la lista con la reserva que devuelve el servidor, de modo que su estado, su seña, su reembolso pendiente y sus pagos se vean sin recargar, y ajustar las tarjetas localmente: canceladas más uno y, solo si la reserva estaba `CONFIRMED` antes de cancelar, confirmadas menos uno (con mínimo 0). Si falla DEBE mostrar el aviso "No se pudo cancelar el turno." sin modificar la lista ni las tarjetas.

Motivo: el historial solo cambiaba el estado local, sin mostrar los pagos ni el reembolso resultantes, y restaba de las confirmadas aunque la reserva no lo estuviera.
(Previously: marcaba la reserva como `CANCELLED` en la lista y siempre restaba uno a las confirmadas.)

#### Escenario: Cancelación confirmada

- Dada una reserva `CONFIRMED` en el historial
- Cuando el administrador acepta la confirmación
- Entonces se envía `status: "CANCELLED"`, la reserva pasa a "Cancelada" en pantalla, la tarjeta de canceladas aumenta en uno y la de confirmadas disminuye en uno

#### Escenario: Cancelación de una reserva pendiente

- Dada una reserva `PENDING` en el historial
- Cuando el administrador acepta la confirmación
- Entonces la tarjeta de canceladas aumenta en uno y la de confirmadas no cambia

#### Escenario: Reserva con seña pagada

- Dada una reserva de invitado `CONFIRMED` con la seña pagada
- Cuando el administrador la cancela desde el historial
- Entonces, sin recargar, la reserva muestra "Seña sin reembolsar" y su pago con la etiqueta "a criterio del canchero" y el botón "Reembolsar" (ADM-017)

#### Escenario: Confirmación rechazada

- Dada una reserva `PENDING` o `CONFIRMED`
- Cuando el administrador rechaza la confirmación
- Entonces no se envía ningún pedido y la lista no cambia

#### Escenario: Error del servidor

- Dado que el servidor responde un error
- Cuando se acepta la cancelación
- Entonces se muestra "No se pudo cancelar el turno.", y la reserva y las tarjetas no cambian

### ADM-017: Reembolso pendiente y reembolso manual en el panel

El panel DEBE mostrar, en "Todas las Reservas", para cada reserva con pagos pendientes de reembolso, la lista de esos pagos (los que tienen motivo de reembolso y no tienen `refundedAt`, PAG-026) con su monto y la etiqueta de su motivo: `AMOUNT_MISMATCH` "monto no coincide", `SLOT_TAKEN` "pago sin turno", `PAID_AFTER_CANCEL` "pagó después de cancelar", `DUPLICATE_PAYMENT` "pago duplicado" y `OWNER_DISCRETION` "a criterio del canchero" (DP-11). Los motivos distintos de `OWNER_DISCRETION` se presentan como "Reembolso obligatorio" (`refundDue` `REQUIRED`, PAG-023) y `OWNER_DISCRETION` como "Seña sin reembolsar" (`AT_DISCRETION`). El rótulo de reembolso de la reserva DEBE usar esos mismos textos según su `refundDue`: "Reembolso obligatorio" con `REQUIRED`, "Seña sin reembolsar" con `AT_DISCRETION` y ninguno si es nulo. DEBE ofrecer un botón "Reembolsar" por cada pago de la lista. Al pulsarlo DEBE pedir confirmación y, si se acepta, invocar el reembolso de ese pago (PAG-024) y quitarlo de la lista de pendientes cuando el servidor responde con éxito, sin afectar a los demás pagos de la reserva. Si falla, DEBE mostrar el aviso de error y mantener el pago en la lista. NO DEBE ofrecer el botón en pagos sin motivo de reembolso ni en pagos ya reembolsados.

Motivo: el rótulo de la reserva usaba textos distintos de los definidos para el reembolso.
(Previously: no se fijaba el texto del rótulo a nivel de reserva y el panel mostraba "Reembolso pendiente" y "Reembolso a criterio".)

#### Escenario: Rótulo de reembolso obligatorio

- Dada una reserva con `refundDue` `REQUIRED`
- Cuando se muestra el historial
- Entonces la reserva muestra el rótulo "Reembolso obligatorio"

#### Escenario: Rótulo de seña sin reembolsar

- Dada una reserva con `refundDue` `AT_DISCRETION`
- Cuando se muestra el historial
- Entonces la reserva muestra el rótulo "Seña sin reembolsar"

#### Escenario: Reembolso confirmado

- Dada una reserva `CANCELLED` con un pago `OWNER_DISCRETION` sin reembolsar
- Cuando el administrador pulsa "Reembolsar" en ese pago y acepta
- Entonces se invoca el reembolso de ese pago y deja de figurar entre los pendientes

#### Escenario: Pago sin turno

- Dada una reserva `EXPIRED` con un pago `SLOT_TAKEN` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pago sin turno" como reembolso obligatorio y el botón "Reembolsar"

#### Escenario: Monto no coincide

- Dada una reserva `PENDING` o `CONFIRMED` con un pago `AMOUNT_MISMATCH` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "monto no coincide", con el botón "Reembolsar" y sin cambiar el estado visible de la reserva

#### Escenario: Pagó después de cancelar

- Dada una reserva `CANCELLED` con un pago `PAID_AFTER_CANCEL` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pagó después de cancelar" y el botón "Reembolsar"

#### Escenario: Pago duplicado

- Dada una reserva con un pago `DUPLICATE_PAYMENT` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pago duplicado" y el botón "Reembolsar"

#### Escenario: A criterio del canchero

- Dada una reserva `CANCELLED` por el invitado que ya tenía la seña pagada al cancelarse
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "a criterio del canchero" y el botón "Reembolsar"

#### Escenario: Varios pagos a reembolsar

- Dada una reserva con un pago `AMOUNT_MISMATCH` y otro `DUPLICATE_PAYMENT` sin reembolsar
- Cuando el administrador reembolsa solo el primero
- Entonces el segundo sigue en la lista con su botón

#### Escenario: Confirmación rechazada

- Dado un pago pendiente de reembolso
- Cuando el administrador rechaza la confirmación
- Entonces no se envía ningún pedido

#### Escenario: Falla del reembolso

- Dado que el servidor responde un error
- Cuando se acepta el reembolso
- Entonces se muestra el aviso de error y el pago sigue en la lista de pendientes

#### Escenario: Reserva sin pagos a reembolsar

- Dada una reserva sin pagos, o cuyos pagos no tienen motivo de reembolso o ya fueron reembolsados
- Cuando se muestra el panel
- Entonces no se ofrece ningún botón "Reembolsar"

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/administracion/spec.md`, además de la fusión de los requisitos:

- "Fuera de alcance": eliminar el punto "Roles `SUPER_ADMIN`, dueño y aislamiento por negocio (objetivo multi-tenant, no implementado)."; ya está implementado.
- Observación 11: quitar la parte que dice que la cancelación desde el historial resta uno a confirmadas aunque la reserva no estuviera `CONFIRMED` (ADM-014); conservar el resto.
- Observación 12: reemplazar `GET /courts` por `GET /admin/complexes`.
- Observación 13: quitar la parte sobre el botón de cancelar en reservas `COMPLETED` de la grilla (RES-022); conservar lo relativo a la etiqueta "Efectivo".
- Observación 14: reemplazar `GET /courts` por `GET /admin/complexes`.
- Observación 15: marcar como obsoleta la referencia al rol `ADMIN`; el rol del panel es `DUENO` (ADM-001 y ADM-009).
- Observación 16: marcar como resuelta; métricas, listado y agenda se limitan al negocio del dueño (ADM-002, ADM-008 y RES-013).
