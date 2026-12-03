# Delta spec: administracion (cambio `anticipacion-reserva`)

El período de las métricas, el mes que pide el panel y la fecha inicial de la grilla pasan a calcularse según el calendario del negocio (`America/Argentina/Buenos_Aires`). Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

## MODIFICADO

### ADM-004: Período de las métricas

El sistema DEBE considerar las reservas cuyo `createdAt` (fecha de creación de la reserva, un instante real) cae, según la hora de `America/Argentina/Buenos_Aires`, entre las `00:00:00.000` de `startDate` y las `23:59:59.999` de `endDate`, ambos extremos incluidos. Con el desfase vigente de esa zona (UTC-3), el período de agosto de 2026 va de `2026-08-01T03:00:00.000Z` a `2026-09-01T02:59:59.999Z`. El resultado NO DEBE depender de la zona horaria del servidor. NO DEBE filtrar por la fecha del turno (`startTime`), por la cancha ni por el estado, con una única excepción: NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual. Las reservas vencidas se EXCLUYEN de las métricas: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador (en particular, NO cuentan en `cancelledCount`), de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`.

Motivo: con límites UTC, las reservas creadas entre las 21:00 y las 24:00 del último día local quedaban en el mes siguiente.
(Previously: los límites del período eran `startDate` a las `00:00:00.000Z` y `endDate` a las `23:59:59.999Z`, en UTC.)

#### Escenario: Límite final inclusivo

- Dada una reserva con `createdAt` `2026-09-01T02:59:59.999Z` (23:59:59.999 del 31 de agosto en el negocio)
- Cuando se consulta el período del `2026-08-01` al `2026-08-31`
- Entonces la reserva se cuenta en el período

#### Escenario: Posterior al límite final

- Dada una reserva con `createdAt` `2026-09-01T03:00:00.000Z`
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva no se cuenta, y sí se cuenta en el período de septiembre

#### Escenario: Límite inicial

- Dadas una reserva con `createdAt` `2026-08-01T03:00:00.000Z` y otra con `2026-08-01T02:59:59.999Z`
- Cuando se consulta el período de agosto de 2026
- Entonces se cuenta la primera y no la segunda

#### Escenario: Reserva creada de noche el último día del mes

- Dada una reserva creada a las 22:00 del 31 de agosto en el negocio (`2026-09-01T01:00:00.000Z`)
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva se cuenta en agosto

#### Escenario: Fin de año

- Dada una reserva con `createdAt` `2027-01-01T02:00:00.000Z` (23:00 del 31 de diciembre de 2026 en el negocio)
- Cuando se consulta el período del `2026-12-01` al `2026-12-31`
- Entonces la reserva se cuenta en el período

#### Escenario: Turno futuro creado dentro del período

- Dada una reserva creada el `2026-08-10` para un turno del `2026-09-20`
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva se cuenta, porque se filtra por su fecha de creación y no por la del turno

#### Escenario: Reserva pendiente vencida

- Dada una reserva de invitado `PENDING` con `expiresAt` en el pasado, creada dentro del período, que aún no fue pasada a `EXPIRED` por el barrido
- Cuando se consultan las métricas
- Entonces no se cuenta en `totalBookings` ni figura en `details`

#### Escenario: Reserva EXPIRED

- Dada una reserva `EXPIRED` creada dentro del período
- Cuando se consultan las métricas
- Entonces no se cuenta en `totalBookings`, no figura en `details` y `cancelledCount` no aumenta

#### Escenario: Mismo resultado antes y después del barrido

- Dada una reserva de invitado vencida
- Cuando se consultan las métricas antes y después de que el barrido la pase a `EXPIRED`
- Entonces ambos resultados son idénticos

#### Escenario: Reserva pendiente vigente

- Dada una reserva de invitado `PENDING` con `expiresAt` en el futuro, creada dentro del período
- Cuando se consultan las métricas
- Entonces se cuenta en `totalBookings` pero no en `confirmedCount`, `cancelledCount` ni en la recaudación

### ADM-011: Tarjetas de métricas del mes

Al montarse, el panel DEBE pedir `GET /admin/metrics` con `startDate` igual al día 1 y `endDate` igual al último día del mes actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador, y mostrar tres tarjetas: "Recaudación del Mes" (`totalRevenueARS` formateado `es-AR` con prefijo `$`), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`). Mientras carga DEBE mostrar "..." y, si no hay valor, 0. La solicitud de métricas y la de canchas (`GET /courts`) se hacen juntas.

Motivo: el panel debe mostrar el mes local, en línea con ADM-004.
(Previously: el mes actual se calculaba en UTC.)

#### Escenario: Carga correcta

- Dado un administrador y reservas creadas en el mes en curso
- Cuando se monta el panel
- Entonces las tarjetas muestran la recaudación, las confirmadas y las canceladas del `summary` recibido

#### Escenario: Falla la carga

- Dado que `GET /admin/metrics` o `GET /courts` fallan
- Cuando se monta el panel
- Entonces se registra el error en la consola, no se informa nada en pantalla y las tarjetas muestran `$0` y 0

#### Escenario: Última noche del mes

- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando se monta el panel
- Entonces pide las métricas con `startDate=2026-08-01` y `endDate=2026-08-31`

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una columna por cancha cargada y una fila por cada hora de 08:00 a 22:00. La carga de un turno manual DEBE partir de esa misma fecha inicial. Cada celda DEBE mostrar "Libre" o la reserva cuya cancha coincide y cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con la fila, ignorando las reservas `CANCELLED`. La reserva DEBE mostrar el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la etiqueta "Transferencia" si el medio de pago es `TRANSFER` (en cualquier otro caso "Efectivo") y el precio formateado `es-AR`. La operación sobre esas reservas y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

Motivo: desde las 21:00 locales la grilla se abría en el día siguiente.
(Previously: la fecha inicial era la de hoy en UTC.)

#### Escenario: Turno ocupado

- Dada una reserva `CONFIRMED` de una cancha a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "18:00 hs" muestra a su usuario, el medio de pago y el precio

#### Escenario: Reserva cancelada

- Dada una reserva `CANCELLED` en ese horario
- Cuando se muestra la grilla
- Entonces la celda muestra "Libre"

#### Escenario: Apertura de noche

- Dado el instante real `2030-01-16T01:00:00.000Z` (22:00 del 15 en el negocio)
- Cuando se abre el panel
- Entonces la fecha de la grilla y la del turno manual es `2030-01-15`
