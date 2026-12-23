# Delta spec: reservas (cambio `sistema-de-temas`)

"Mis reservas" pasa a mostrarse siempre en el tema "Oscuro" (mezcla reservas de varios negocios, así que no pertenece a ninguno) y con el estilo de estado común (ADM-059 y ADM-060, en la delta de `administracion`). No cambian los datos, los filtros ni las acciones. La página de la reserva de invitado (`/reserva/<código>`) no necesita un requisito propio de tema: toma el tema de su negocio por ADM-059. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

## MODIFICADO

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago. La página DEBE ofrecer además los filtros de estado, de pago en línea y de día de RES-046 a RES-048, calculados en el navegador sobre la misma lista; cancelar una reserva con un filtro activo DEBE actualizar su estado en pantalla y reaplicar los filtros sobre el estado nuevo (la reserva cancelada sale de "Pendientes" y de "Confirmadas" y entra en "Canceladas"). La página DEBE mostrarse siempre en el tema "Oscuro" (ADM-059), sin importar el tema de los negocios de las reservas ni el del último negocio visitado, y presentar el estado de cada reserva según ADM-060, con el color de estado que corresponde a cada estado (ADM-013).

Motivo: la lista de "Mis reservas" crece con los negocios y los meses; el jugador necesita filtrarla. Además no pertenece a un negocio, así que se ve en el tema fijo de las pantallas sin negocio.
(Previously: el requisito no fijaba el tema ni la presentación del estado, que era una píldora con fondo.)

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
- Entonces cada estado es su palabra con una línea fina del color de aviso, éxito y error de "Oscuro", sin fondo lleno

#### Escenario: Tema fijo aunque los negocios tengan otro

- Dado un jugador con reservas en un negocio con el tema "Lino" y en otro con "Cacao", que visitó antes el de "Lino"
- Cuando abre `/mis-reservas`
- Entonces la página se muestra en "Oscuro" y no ofrece ningún selector de tema

## Indicaciones para el archivo

- Requisito modificado (se reemplaza el bloque completo): RES-021.
- Depende de ADM-059 y ADM-060 (delta de `administracion`).
- Formato: la composición nativa del archivo no acepta los encabezados `### RES-NNN:` ni la sección `## MODIFICADO`; usar el puente de formato ya empleado en los archivos anteriores.
