# Delta spec: reservas (cambio `tema-pantallas-sin-negocio`)

"Mis reservas" deja de estar fija en "Oscuro" y usa el tema de las pantallas sin negocio de ADM-059. No cambian los datos, los filtros ni las acciones. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

## MODIFICADO

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago. La página DEBE ofrecer además los filtros de estado, de pago en línea y de día de RES-046 a RES-048, calculados en el navegador sobre la misma lista; cancelar una reserva con un filtro activo DEBE actualizar su estado en pantalla y reaplicar los filtros sobre el estado nuevo (la reserva cancelada sale de "Pendientes" y de "Confirmadas" y entra en "Canceladas"). La página DEBE mostrarse en el tema de las pantallas sin negocio propio (ADM-059), que sigue al negocio de la barra y no a los negocios de las reservas, y presentar el estado de cada reserva según ADM-060, con el color de estado que corresponde a cada estado (ADM-013). Cada tarjeta DEBE tener además el fondo y el borde del estado de su reserva (ADM-013), con los colores del tema vigente, sin cambiar su disposición, sus textos ni sus acciones. Todos sus textos DEBEN contrastar al menos 4,5:1 contra ese fondo en reposo (el texto de un botón con fondo propio, contra ese fondo).

Motivo: "Mis reservas" cambiaba a "Oscuro" aunque la barra siguiera mostrando un negocio con otro tema (decisión del 2026-12-23).
(Previously: la página se mostraba siempre en "Oscuro".)

#### Escenario: Pendiente de pago

- Dada una reserva `PENDING` vigente con `depositAmount` 300
- Cuando se muestra la página
- Entonces la reserva muestra 300, la hora límite y el botón de pago

#### Escenario: Reserva vencida

- Dada una reserva informada como `EXPIRED`
- Cuando se muestra la página
- Entonces figura como "Vencida", sin botón de pago ni "Cancelar"

#### Escenario: Pago en el lugar

- Dada una reserva `CONFIRMED` sin `depositAmount`
- Cuando se muestra la página
- Entonces no ofrece pago en línea

#### Escenario: Cancelación

- Dada una reserva `PENDING` o `CONFIRMED` no iniciada y confirmación del usuario
- Cuando pulsa "Cancelar"
- Entonces se llama al endpoint y la reserva se muestra "Cancelada"

#### Escenario: Error al cancelar

- Dado que el servidor responde un error
- Cuando se intenta cancelar
- Entonces se muestra el `message` o `detail` recibido

#### Escenario: Negocio visible

- Dado un jugador con reservas en los negocios A y B
- Cuando abre `/mis-reservas`
- Entonces cada reserva muestra el nombre de su negocio

#### Escenario: Turno próximo todavía cancelable

- Dada una reserva `CONFIRMED` con `startTime` `2030-01-15T18:00:00.000Z` y el ahora del negocio a las 17:59 del 15
- Cuando se muestra la página
- Entonces la reserva ofrece el botón "Cancelar"

#### Escenario: Turno ya iniciado

- Dada la misma reserva y el ahora del negocio a las 18:00 del 15
- Cuando se muestra la página
- Entonces la reserva no ofrece el botón "Cancelar"

#### Escenario: Cancelar con un filtro activo

- Dada una reserva `PENDING` vigente y el filtro "Pendientes" elegido
- Cuando el jugador la cancela
- Entonces la reserva se muestra "Cancelada" y deja de verse en "Pendientes" (con el mensaje de RES-048 si era la única), y aparece al elegir "Canceladas"

#### Escenario: Estado en el tema vigente

- Dadas reservas `PENDING`, `CONFIRMED` y `CANCELLED` y un tema vigente
- Cuando el jugador abre `/mis-reservas`
- Entonces cada estado es su palabra con una línea fina del color de aviso, éxito y error de ese tema, sin fondo lleno propio, y cada tarjeta tiene el fondo y el borde de pendiente, confirmada y cancelada de ese tema

#### Escenario: Tema del último negocio visitado

- Dado un jugador con reservas en un negocio con el tema "Lino" y en otro con "Cacao", que visitó por última vez el de "Lino"
- Cuando abre `/mis-reservas`
- Entonces toda la página se muestra en "Lino", también las tarjetas del negocio en "Cacao", y no ofrece ningún selector de tema

#### Escenario: Jugador sin negocio visitado

- Dado un jugador en un navegador sin negocio recordado
- Cuando abre `/mis-reservas`
- Entonces la página se muestra en "Oscuro"

#### Escenario: Color de cada tarjeta

- Dadas reservas `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` y `EXPIRED`
- Cuando se muestra la página
- Entonces sus tarjetas tienen fondo y borde naranja, verde, azul, rojo y gris respectivamente, y cada una conserva la palabra de su estado

#### Escenario: Textos legibles sobre la tarjeta

- Dada una reserva `PENDING` con monto en línea
- Cuando se miden los textos de su tarjeta en reposo
- Entonces el nombre del negocio, la fecha, la hora, el deporte, los montos, los avisos de pago y los botones dan al menos 4,5:1
