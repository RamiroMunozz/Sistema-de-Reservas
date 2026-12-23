# Delta spec: reservas (cambio `panel-estados-filtros-animaciones`)

"Mis reservas" muestra cada tarjeta y cada opción de filtro de un estado con el mismo color que ese estado tiene en el panel del dueño (ADM-013 y ADM-063). Es un cambio solo de frontend. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

## MODIFICADO

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago. La página DEBE ofrecer además los filtros de estado, de pago en línea y de día de RES-046 a RES-048, calculados en el navegador sobre la misma lista; cancelar una reserva con un filtro activo DEBE actualizar su estado en pantalla y reaplicar los filtros sobre el estado nuevo (la reserva cancelada sale de "Pendientes" y de "Confirmadas" y entra en "Canceladas"). La página DEBE mostrarse siempre en el tema "Oscuro" (ADM-059), sin importar el tema de los negocios de las reservas ni el del último negocio visitado, y presentar el estado de cada reserva según ADM-060, con el color de estado que corresponde a cada estado (ADM-013). Cada tarjeta DEBE tener además el fondo y el borde del estado de su reserva (ADM-013), con los colores de "Oscuro", sin cambiar su disposición, sus textos ni sus acciones. Todos sus textos DEBEN contrastar al menos 4,5:1 contra ese fondo en reposo (el texto de un botón con fondo propio, contra ese fondo).

Motivo: el jugador necesita reconocer el estado de cada reserva de un vistazo, con los mismos colores que usa el panel del dueño.
(Previously: las tarjetas tenían el mismo fondo en todos los estados.)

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

#### Escenario: Estado en el tema fijo

- Dadas reservas `PENDING`, `CONFIRMED` y `CANCELLED`
- Cuando el jugador abre `/mis-reservas`
- Entonces cada estado es su palabra con una línea fina del color de aviso, éxito y error de "Oscuro", sin fondo lleno propio, y cada tarjeta tiene el fondo y el borde de pendiente, confirmada y cancelada de "Oscuro"

#### Escenario: Tema fijo aunque los negocios tengan otro

- Dado un jugador con reservas en un negocio con el tema "Lino" y en otro con "Cacao", que visitó antes el de "Lino"
- Cuando abre `/mis-reservas`
- Entonces la página se muestra en "Oscuro" y no ofrece ningún selector de tema

#### Escenario: Color de cada tarjeta

- Dadas reservas `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` y `EXPIRED`
- Cuando se muestra la página
- Entonces sus tarjetas tienen fondo y borde naranja, verde, azul, rojo y gris respectivamente, y cada una conserva la palabra de su estado

#### Escenario: Textos legibles sobre la tarjeta

- Dada una reserva `PENDING` con monto en línea
- Cuando se miden los textos de su tarjeta en reposo
- Entonces el nombre del negocio, la fecha, la hora, el deporte, los montos, los avisos de pago y los botones dan al menos 4,5:1

### RES-046: Filtro de "Mis reservas" por estado y por pago en línea

La página `MyBookingsPage` DEBE ofrecer un selector de una sola opción con cinco filtros, con estos rótulos y esta composición, y "Todas" seleccionado al abrir:

| Rótulo | Reservas que muestra |
|---|---|
| "Todas" | Todas |
| "Confirmadas" | Estado `CONFIRMED` o `COMPLETED` (las jugadas cuentan como confirmadas) |
| "Pendientes" | Estado `PENDING` (efectivo, sin contar las vencidas) |
| "Canceladas" | Estado `CANCELLED` o `EXPIRED` (las vencidas cuentan como canceladas) |
| "Con pago en línea" | Estado `CONFIRMED` o `COMPLETED` con `depositAmount` no nulo y `paymentMethod` `MERCADOPAGO` (el pago en línea se acreditó) |

Las opciones que nombran un estado DEBEN llevar su color: "Confirmadas" el de `CONFIRMED`, "Pendientes" el de `PENDING` y "Canceladas" el de `CANCELLED`, aunque agrupen además las jugadas o las vencidas. Sin elegir, el botón conserva el fondo de la página, con el borde del color del estado y un punto del mismo color antes del texto. Elegido, DEBE mostrar el fondo y el borde de la tarjeta de ese estado, el texto en el color de texto fuerte, una tilde en lugar del punto y un anillo interior del color del borde, de modo que la elección no dependa solo del color. El punto y la tilde son decorativos, ocupan el mismo espacio y el botón NO DEBE cambiar de ancho al elegirse. "Todas" y "Con pago en línea" no son estados y conservan el acento como marca de selección. Cada botón DEBE medir al menos 44 px de alto.

Cada tarjeta DEBE conservar su propio rótulo de estado ("Jugada", "Vencida", "Cancelada", etc.): agrupar no cambia lo que dice cada tarjeta. "Con pago en línea" se superpone con "Confirmadas" a propósito: una reserva puede aparecer en las dos. La selección DEBE quedar indicada de forma accesible (`aria-pressed`, `aria-checked` o equivalente) y NO DEBE guardarse en la URL ni en el navegador: al recargar o salir y volver, vuelve a "Todas". Cambiar de filtro NO DEBE hacer ningún pedido al servidor ni alterar las acciones de cada reserva (cancelar, pagar).

Motivo: el jugador quiere identificar en los filtros los mismos colores que en las tarjetas.
(Previously: las cinco opciones tenían el mismo estilo, con el acento como única marca de selección.)

#### Escenario: Opciones y selección inicial
- Dado un jugador con reservas
- Cuando abre `/mis-reservas`
- Entonces ve las cinco opciones "Todas", "Confirmadas", "Pendientes", "Canceladas" y "Con pago en línea", con "Todas" seleccionada y todas sus reservas visibles

#### Escenario: Color de las opciones
- Dado "Todas" elegida
- Cuando se muestran los filtros
- Entonces "Confirmadas", "Pendientes" y "Canceladas" tienen borde y punto verde, naranja y rojo, y "Todas" y "Con pago en línea" no tienen color de estado ni punto

#### Escenario: Opción elegida de un grupo de estados
- Dadas una reserva `CANCELLED` y una "Vencida"
- Cuando el jugador elige "Canceladas"
- Entonces el botón muestra el color de cancelada con tilde y sin cambiar de ancho, y cada tarjeta conserva el color de su propio estado (rojo y gris)

#### Escenario: Confirmadas incluye las jugadas
- Dadas reservas `CONFIRMED`, `COMPLETED` (jugada), `PENDING` y `CANCELLED`
- Cuando elige "Confirmadas"
- Entonces ve la `CONFIRMED` y la `COMPLETED` (con su rótulo "Jugada") y no ve las otras

#### Escenario: Pendientes no incluye las vencidas
- Dada una reserva `PENDING` vigente y una que figura como "Vencida" (`expiresAt` pasado, RES-035)
- Cuando elige "Pendientes"
- Entonces ve solo la vigente

#### Escenario: Canceladas incluye las vencidas
- Dadas una reserva `CANCELLED` y una "Vencida"
- Cuando elige "Canceladas"
- Entonces ve las dos, cada una con su rótulo ("Cancelada" y "Vencida")

#### Escenario: Con pago en línea
- Dadas una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`, una `COMPLETED` con `depositAmount` 800 y `paymentMethod` `MERCADOPAGO`, una `CONFIRMED` con `depositAmount` nulo (pago en el lugar) y una `PENDING` con `depositAmount` 300
- Cuando elige "Con pago en línea"
- Entonces ve la `CONFIRMED` con 300 y la `COMPLETED` con 800, y no ve la de pago en el lugar ni la `PENDING`

#### Escenario: Confirmación sin pago acreditado
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` distinto de `MERCADOPAGO` (por ejemplo `CASH`, confirmada a mano sin pago)
- Cuando elige "Con pago en línea"
- Entonces no la ve, y sigue viéndola en "Confirmadas"

#### Escenario: Superposición
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`
- Cuando elige "Confirmadas" y luego "Con pago en línea"
- Entonces la reserva aparece en las dos

#### Escenario: Sin pedidos nuevos
- Dado un jugador en `/mis-reservas`
- Cuando cambia de filtro varias veces
- Entonces no se envía ningún pedido al servidor

#### Escenario: Las acciones se conservan
- Dada una reserva `PENDING` vigente y el filtro "Pendientes"
- Cuando se muestra la tarjeta
- Entonces conserva su monto, su hora límite, el botón de pago y el botón "Cancelar" de RES-021

#### Escenario: El filtro no se recuerda
- Dado el filtro "Canceladas" elegido
- Cuando el jugador recarga la página
- Entonces el filtro vuelve a "Todas"
