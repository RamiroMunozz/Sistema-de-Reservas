# Delta spec: administracion (cambio `horarios-por-cancha`)

El dueño ve el horario de cada cancha, lo edita desde la pestaña "Canchas" (con aviso de las reservas que quedan fuera) y la "Grilla del Día" muestra los turnos reales de cada cancha, con filas que son la unión de los inicios de turno y de las reservas del día; la capacidad ofrecida del tablero se calcula en minutos con el mismo horario, incluido el cierre pasada la medianoche. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. Los dominios `canchas` (regla del horario, disponibilidad y `PUT` de horarios) y `reservas` (validación estricta y grilla del jugador) tienen sus propias deltas; `pagos` no cambia.

En esta delta:

- "Horario del día", "turno", "día calendario" y las reglas de horario (sin fila, día cerrado, cruce de la medianoche, turno de madrugada) son los definidos en `canchas` (CAN-022).
- "Fila de la grilla" es una fila horaria de la tabla de ADM-012; ya no es una hora fija de 08:00 a 22:00.
- "Turno de la cancha" es un turno de su horario que empieza el día calendario mostrado; "inicio de turno" es su hora de inicio.
- El alto fijo de fila, el scroll en dos ejes y la tarjeta compacta de ADM-044 NO cambian y rigen para todas las filas, incluidas las de madrugada. ADM-045 (ventana de detalle) tampoco cambia.

| Requisito | Tramo |
|---|---|
| ADM-038 (capacidad en minutos y cruce de la medianoche) | T2a |
| ADM-046 (`schedules` en `GET /admin/complexes`) | T2b |
| ADM-012 (grilla del día con filas por unión y turno manual con fin real) | T3 |
| ADM-047 (editor de horarios y aviso) | T5 |

## AGREGADO

### ADM-046: Horario de cada cancha en el listado del panel

`GET /api/v1/admin/complexes` (CAN-016) DEBE incluir además, en cada cancha de cada complejo, activa o inactiva, `schedules`: la lista de las filas de horario guardadas de esa cancha, ordenadas por `dayOfWeek` ascendente, cada una con `dayOfWeek` (0 a 6, 0 es domingo), `openTime` y `closeTime` (texto `HH:MM` de 24 horas, hora de reloj del negocio con rótulo UTC, sin conversión) y `slotDurationMinutes`. Son las filas guardadas, no la semana efectiva: un `dayOfWeek` ausente de `schedules` significa que ese día rige el horario por defecto (08:00 a 23:00 con turnos de 60 minutos, CAN-022), y una cancha sin filas DEBE devolver `schedules` como lista vacía; el servidor NO DEBE inventar filas para los días que no tienen ni agregar otro campo para marcarlo. Una fila con `openTime` igual a `closeTime` es un día cerrado, distinto de un día ausente. El resto del contenido, el orden y el aislamiento por negocio de CAN-016 NO cambian. NO DEBE incluir horarios de canchas de otros negocios.

Motivo: el panel necesita el horario de cada cancha para dibujar la grilla del día y editarlo; hasta ahora no había forma de leerlo.

#### Escenario: Cancha con horario
- Dada una cancha con 7 filas de horario, el viernes de 18:00 a 01:00 con turnos de 60 minutos
- Cuando el dueño llama a `GET /api/v1/admin/complexes`
- Entonces la cancha trae `schedules` con 7 elementos ordenados por `dayOfWeek` y el viernes (5) con `openTime` "18:00", `closeTime` "01:00" y `slotDurationMinutes` 60

#### Escenario: Cancha sin horario cargado
- Dada una cancha sin filas de `CourtSchedule`
- Cuando el dueño consulta sus complejos
- Entonces la cancha trae `schedules` vacío, no 7 filas inventadas

#### Escenario: Cancha con filas de algunos días
- Dada una cancha con filas solo de lunes a viernes
- Cuando el dueño consulta sus complejos
- Entonces `schedules` trae 5 elementos y no incluye el sábado ni el domingo

#### Escenario: Cancha inactiva
- Dada una cancha inactiva con horario
- Cuando el dueño consulta sus complejos
- Entonces la cancha figura con su `schedules`

#### Escenario: Hora en HH:MM
- Dada una fila de `openTime` 08:30 guardada como hora de reloj del negocio
- Cuando el dueño consulta sus complejos
- Entonces `openTime` es "08:30", sin conversión de zona horaria

#### Escenario: Aislamiento entre negocios
- Dados los negocios A y B, cada uno con canchas con horario
- Cuando el dueño de A consulta sus complejos
- Entonces la respuesta solo contiene los horarios de las canchas de A

### ADM-047: Editor de horarios de la pestaña "Canchas"

La pestaña "Canchas" DEBE ofrecer "Horarios" en cada cancha de la lista, activa o inactiva, que abre un editor con los 7 días de la semana, de lunes a domingo. Cada día DEBE permitir dejarlo cerrado o elegir la apertura, el cierre y la duración del turno. Las horas DEBEN ofrecerse en pasos de 15 minutos (de 00:00 a 23:45) y la duración entre 15 minutos y 4 horas en pasos de 15 minutos, con los mismos límites del servidor (CAN-020). El editor DEBE partir de `schedules` de la cancha (ADM-046); un día sin fila DEBE mostrarse con el horario por defecto (08:00 a 23:00 con turnos de 60 minutos), abierto, y un día con `openTime` igual a `closeTime` DEBE mostrarse cerrado.

Con un cierre menor que la apertura el editor DEBE aceptarlo y mostrar la nota "cierra al día siguiente a las HH:MM" (con la hora de cierre elegida, también si es 00:00), para que no parezca un error. El editor DEBE impedir el guardado y mostrar un aviso junto al día, sin enviar el pedido, en los dos casos de la semana que el servidor rechaza (CAN-020), que el servidor valida igual: cuando el cierre de un día que cruza la medianoche pasa de la apertura del día siguiente, con "El cierre no puede pasar de la apertura del día siguiente.", y cuando la ventana de un día abierto es más corta que su duración de turno, con "La ventana de apertura es más corta que la duración del turno.".

Al guardar DEBE enviar `PUT /admin/courts/:id/horarios` con los 7 días (CAN-020), también si no se modificó ningún día. Tras una respuesta correcta DEBE reflejar los horarios devueltos por el servidor en la lista, en la grilla del día y en el turno manual, sin recargar la página, conservando el resto de los datos de la cancha (incluido `reservasFuturas`), y DEBE mostrar el aviso de CAN-021 con la cantidad devuelta: "Horario guardado." si `reservasFueraDelHorario` es 0, "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "Horario guardado. N reservas futuras quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1. Ante un error DEBE mostrar el `detail` o `message` del servidor seguido de los mensajes de `errors` cuando la respuesta los trae (un 400 de validación trae los mensajes de CAN-020 en `errors`), o un mensaje genérico si no hay ninguno, y conservar los horarios mostrados antes. Cerrar el editor sin guardar NO DEBE enviar ningún pedido ni cambiar ningún dato.

Motivo: el modelo de horarios existía, pero el dueño solo podía dejar a todas sus canchas con el mismo horario fijo.

#### Escenario: Abrir el editor
- Dada una cancha con horario de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos y sábado y domingo cerrados
- Cuando el dueño pulsa "Horarios"
- Entonces ve los 7 días de lunes a domingo con esos valores y el sábado y el domingo marcados cerrados

#### Escenario: Cancha sin horario cargado
- Dada una cancha sin filas de horario
- Cuando el dueño abre el editor
- Entonces los 7 días figuran abiertos de 08:00 a 23:00 con turnos de 60 minutos

#### Escenario: Guardar un horario
- Dado el editor con el sábado cambiado a 10:00 a 22:00 con turnos de 90 minutos y el domingo cerrado
- Cuando el dueño guarda y el servidor responde 200 con `reservasFueraDelHorario` 0
- Entonces se envía `PUT /admin/courts/:id/horarios` con los 7 días, el editor muestra "Horario guardado." y la grilla del día del sábado y el turno manual usan los turnos nuevos sin recargar

#### Escenario: Cierre pasada la medianoche
- Dado el viernes con apertura 18:00 y cierre 01:00
- Cuando el dueño elige ese cierre
- Entonces el día muestra la nota "cierra al día siguiente a las 01:00" y el guardado no se bloquea

#### Escenario: Superposición con la apertura siguiente
- Dado el viernes de 18:00 a 03:00 y el sábado que abre a las 02:00
- Cuando el dueño intenta guardar
- Entonces el editor muestra "El cierre no puede pasar de la apertura del día siguiente." junto al viernes y no envía el pedido

#### Escenario: Ventana más corta que el turno
- Dado el martes de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño intenta guardar
- Entonces el editor muestra "La ventana de apertura es más corta que la duración del turno." junto al martes y no envía el pedido

#### Escenario: Guardar sin cambios
- Dada una cancha sin filas de horario y el editor abierto sin modificar ningún día
- Cuando el dueño guarda
- Entonces se envía el `PUT` con los 7 días de 08:00 a 23:00 con turnos de 60 minutos y la cancha queda con 7 filas

#### Escenario: Error de validación del servidor
- Dado que el servidor responde 400 con `errors` que incluye "La ventana de apertura es más corta que la duración del turno."
- Cuando el dueño guarda
- Entonces el editor muestra ese mensaje y conserva lo escrito

#### Escenario: Aviso de reservas fuera del nuevo horario
- Dada una cancha con 3 reservas futuras que el nuevo horario deja fuera
- Cuando el dueño guarda y el servidor responde `reservasFueraDelHorario` 3
- Entonces el editor muestra "Horario guardado. 3 reservas futuras quedan fuera del nuevo horario: se conservan sin cambios."

#### Escenario: Una sola reserva fuera
- Dado que el servidor responde `reservasFueraDelHorario` 1
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios."

#### Escenario: Error del servidor
- Dado que el servidor responde 400 o 500 con un `detail`
- Cuando el dueño guarda
- Entonces el editor muestra ese `detail`, no cambia los horarios mostrados en la lista y conserva lo escrito en el editor

#### Escenario: Cerrar sin guardar
- Dado el editor con un día modificado
- Cuando el dueño lo cierra sin guardar
- Entonces no se envía ningún pedido y la cancha conserva su horario

#### Escenario: Cancha inactiva
- Dada una cancha inactiva
- Cuando el dueño abre y guarda su horario
- Entonces se guarda igual y la cancha sigue inactiva

#### Escenario: Duración fuera de rango
- Dada una duración de 5 o de 300 minutos
- Cuando el dueño intenta elegirla
- Entonces el editor no la ofrece (solo múltiplos de 15 de 15 a 240 minutos)

## MODIFICADO

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida en la fecha elegida (las que devuelve la agenda, RES-013), y con las filas que se definen más abajo. La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas.

Las filas de la tabla DEBEN ser la unión, sin repetir, de las horas de inicio de los turnos de las canchas con columna en el día calendario elegido (CAN-022: incluidos los turnos de madrugada que provienen del horario del día anterior, y las canchas sin horario cargado, que ofrecen 08:00 a 23:00 con turnos de 60 minutos) y de las horas de inicio de las reservas no canceladas del día que devuelve la agenda, ordenadas de forma ascendente por hora de inicio (00:00 primero), con la hora de cada fila como "HH:MM hs". La grilla del día cubre hasta las 24:00: los turnos de un horario que empiezan el día siguiente (por ejemplo, de 00:00 a 01:00 de un viernes que cierra a la 01:00) se muestran en la grilla de ese día siguiente. Una reserva del día NUNCA DEBE quedar fuera de la grilla: si su hora de inicio no coincide con ningún turno de ninguna cancha (por ejemplo, porque se cambió el horario o la duración después de reservar), igual DEBE tener su fila. Una cancha sin ningún turno ni reserva ese día y sin otras canchas con turnos produce una grilla sin filas, con un aviso "No hay turnos para este día.".

Cada celda de una cancha en una fila (hora de inicio `t`) DEBE mostrar, en este orden de precedencia: (1) la tarjeta de la reserva de esa cancha, no cancelada, cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con `t`; (2) si no, y si una reserva de esa cancha, no cancelada, empezó antes de `t` y termina después de `t`, una celda atenuada "En curso" (sin tarjeta, sin acciones); (3) si no, y la cancha es inactiva, "No disponible"; (4) si no, y la cancha tiene un turno que empieza exactamente en `t`, "Libre"; (5) en cualquier otro caso, una celda atenuada "Fuera de horario". Las reservas `CANCELLED` no cuentan para (1) ni (2). La reserva DEBE mostrarse como una tarjeta compacta de tamaño fijo (ADM-044) con: el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la marca de invitado cuando corresponde (ADM-016), un único chip de estado de cobro (ADM-025), el precio formateado `es-AR` y, a un clic, las acciones de contacto (ADM-016), "Marcar como jugado" o "Desmarcar jugado" (el mismo botón, en el mismo lugar de la tarjeta, según el estado de la reserva) y "Cancelar turno" (RES-022). Tocar la tarjeta abre el detalle de la reserva (ADM-045). La tarjeta NO DEBE mostrar el teléfono, el medio de cobro, la fecha del cobro ni botones de cobro, que están en el detalle, y NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. Las celdas "En curso" y "Fuera de horario" NO DEBEN ofrecer ninguna acción ni abrir el detalle. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La carga de un turno manual DEBE ofrecer en su selector de horario únicamente los turnos de la cancha elegida en la fecha elegida (CAN-022), con el rótulo de su hora de inicio ("HH:MM hs"); si la cancha no tiene turnos ese día, el selector DEBE quedar vacío con "La cancha no tiene turnos este día." y NO DEBE permitir confirmar. DEBE enviar `startTime` y `endTime` del turno elegido tal como los informa su horario (el fin real, no el inicio más una hora). El turno manual se valida igual que cualquier reserva (RES-004): el dueño NO puede cargar turnos fuera del horario de la cancha.

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha de 200 px, y la columna del horario tiene un ancho fijo. Todas las filas tienen el mismo alto (ADM-044), también las de las celdas "En curso" y "Fuera de horario" y las de madrugada. Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento; el desplazamiento vertical y el encabezado fijo se rigen por ADM-044. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba; la celda ocupada, sin alto propio, hacía que las filas y las tarjetas vecinas midieran distinto; y la grilla era fija (08:00 a 22:00, una fila por hora) y buscaba la reserva por coincidencia exacta de la hora de inicio, por lo que no podía mostrar turnos de otra duración, con minutos o de madrugada, y una reserva fuera de esas horas desaparecía.
(Previously: la tabla tenía una fila por cada hora de 08:00 a 22:00 y las celdas eran "Libre" o "No disponible"; el turno manual enviaba un fin de una hora después del inicio.)

#### Escenario: Turno ocupado

- Dada una reserva `CONFIRMED` de una cancha a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "18:00 hs" muestra la tarjeta con su usuario, el chip de estado de cobro y el precio, sin teléfono ni botones de cobro

#### Escenario: Pago por Mercado Pago

- Dada una reserva con el total pagado en línea
- Cuando se muestra la grilla
- Entonces la tarjeta muestra el chip "Pagada", sin la palabra "Efectivo" ni una etiqueta de medio de pago, y su detalle (ADM-045) dice "Mercado Pago" como medio de cobro

#### Escenario: Acciones de la tarjeta

- Dada una reserva `CONFIRMED` en la grilla
- Cuando se muestra la tarjeta
- Entonces ofrece a un clic el botón de contacto (si tiene teléfono y no es del propio dueño), "Marcar como jugado" y "Cancelar turno", y no ofrece "Registrar cobro"

#### Escenario: Mismo lugar para jugado y desmarcar

- Dada una reserva `CONFIRMED` con su tarjeta en la grilla
- Cuando el dueño pulsa "Marcar como jugado" y la reserva pasa a `COMPLETED`
- Entonces "Desmarcar jugado" aparece en el mismo lugar de la tarjeta en que estaba "Marcar como jugado"

#### Escenario: Reserva cancelada

- Dada una reserva `CANCELLED` en ese horario en una cancha activa con un turno que empieza a esa hora
- Cuando se muestra la grilla
- Entonces la celda muestra "Libre"

#### Escenario: Apertura de noche

- Dado el instante real `2030-01-16T01:00:00.000Z` (22:00 del 15 en el negocio)
- Cuando se abre el panel
- Entonces la fecha de la grilla y la del turno manual es `2030-01-15`

#### Escenario: Cancha inactiva con reservas ese día

- Dada una cancha inactiva con una reserva `CONFIRMED` en la fecha elegida
- Cuando se muestra la grilla
- Entonces aparece su columna rotulada "Inactiva" con la reserva y sus acciones habituales

#### Escenario: Hora vacía en una cancha inactiva

- Dada la columna de una cancha inactiva con una reserva a las 18:00 UTC y una fila "19:00 hs" que existe por las otras canchas
- Cuando se muestra la grilla
- Entonces la celda de esa columna en la fila "19:00 hs" muestra "No disponible"

#### Escenario: Cancha inactiva sin reservas ese día

- Dada una cancha inactiva sin reservas en la fecha elegida, o solo con reservas `CANCELLED` o vencidas
- Cuando se muestra la grilla
- Entonces la cancha no tiene columna

#### Escenario: Cambio de fecha

- Dada una cancha inactiva con reservas un día y sin reservas al siguiente
- Cuando el dueño cambia la fecha de uno al otro
- Entonces la columna aparece solo en el día con reservas

#### Escenario: Turno manual sin canchas inactivas

- Dado un negocio cuya primera cancha está inactiva y que tiene otra activa
- Cuando el dueño abre la carga de un turno manual
- Entonces el selector no ofrece la inactiva y la cancha preseleccionada es una activa

#### Escenario: Desactivación de la cancha preseleccionada

- Dada la cancha preseleccionada para el turno manual
- Cuando el dueño la desactiva y vuelve a abrir la carga manual
- Entonces esa cancha no está seleccionada ni se ofrece

#### Escenario: Muchas canchas

- Dado un negocio con 12 canchas (una inactiva con reservas ese día)
- Cuando se muestra la grilla
- Entonces las 12 columnas de canchas tienen el mismo ancho, no menor de 200 px, y la tabla se desplaza en horizontal

#### Escenario: Pocas canchas

- Dado un negocio con 2 canchas
- Cuando se muestra la grilla en una pantalla ancha
- Entonces las dos columnas se reparten el ancho disponible por igual

#### Escenario: Horario fijo al desplazar

- Dada una grilla con más columnas de las que caben en pantalla
- Cuando el dueño se desplaza hacia la derecha
- Entonces la columna del horario permanece visible y sin transparencia sobre las celdas

#### Escenario: Nombre largo

- Dada una cancha con un nombre más largo que su columna
- Cuando se muestra la grilla
- Entonces el encabezado lo recorta, no ensancha la columna y su texto completo está disponible como título

#### Escenario: Pantalla angosta

- Dado un ancho de pantalla de 375 píxeles
- Cuando se muestra la grilla
- Entonces cada cancha conserva su ancho mínimo y la tabla se desplaza en horizontal

#### Escenario: Canchas sin horario cargado

- Dado un negocio cuyas canchas no tienen filas de horario
- Cuando se muestra la grilla de cualquier día
- Entonces tiene 15 filas, de "08:00 hs" a "22:00 hs", igual que antes del cambio, con "Libre" en las celdas sin reserva

#### Escenario: Filas por unión de turnos de distinta duración

- Dado un negocio con una cancha de turnos de 60 minutos de 10:00 a 13:00 y otra de turnos de 90 minutos de 10:00 a 14:30, y sin reservas
- Cuando se muestra la grilla
- Entonces las filas son 10:00, 11:00, 11:30, 12:00 y 13:00; la primera cancha muestra "Libre" en 10:00, 11:00 y 12:00 y "Fuera de horario" en 11:30 y 13:00; la segunda muestra "Libre" en 10:00, 11:30 y 13:00 y "Fuera de horario" en 11:00 y 12:00

#### Escenario: Celda en curso

- Dada una reserva `CONFIRMED` de la cancha de 90 minutos de 10:00 a 11:30
- Cuando se muestra la grilla del escenario anterior
- Entonces la tarjeta está en la fila "10:00 hs" de esa cancha y su celda en la fila "11:00 hs" se muestra atenuada con "En curso", sin acciones, y las filas conservan el mismo alto

#### Escenario: Reserva fuera del horario actual

- Dada una reserva `CONFIRMED` de las 07:00 a las 08:00 en una cancha cuyo horario actual abre a las 10:00
- Cuando se muestra la grilla de ese día
- Entonces existe la fila "07:00 hs" con la tarjeta de la reserva en esa cancha y la celda "Fuera de horario" en las demás canchas sin turno a esa hora

#### Escenario: Reserva con otra duración

- Dada una reserva `CONFIRMED` de las 10:00 a las 11:30 en una cancha cuyo horario actual tiene turnos de 60 minutos
- Cuando se muestra la grilla
- Entonces la tarjeta figura en la fila "10:00 hs", la celda de las 11:00 de esa cancha dice "En curso" y no se ve "Libre" en un turno ocupado

#### Escenario: Turnos de madrugada en el día siguiente

- Dada una cancha con el viernes de 18:00 a 01:00 y el sábado de 18:00 a 23:00 con turnos de 60 minutos
- Cuando se muestra la grilla del sábado
- Entonces la primera fila es "00:00 hs" con "Libre" en esa cancha, las siguientes son 18:00 a 22:00, y no hay filas entre las 01:00 y las 18:00 salvo que otra cancha o una reserva las genere

#### Escenario: Reserva de madrugada

- Dado el mismo horario y una reserva `CONFIRMED` del sábado de 00:00 a 01:00
- Cuando se muestra la grilla del sábado
- Entonces la fila "00:00 hs" tiene la tarjeta de esa reserva, y la grilla del viernes no la muestra

#### Escenario: El viernes llega hasta las 24:00

- Dado el mismo horario
- Cuando se muestra la grilla del viernes
- Entonces las filas son de 18:00 a 23:00 (más las de otras canchas) y el turno de 00:00 a 01:00 no figura en el viernes

#### Escenario: Mismo alto en filas de madrugada y de celdas especiales

- Dada la grilla del sábado con filas de madrugada, celdas "En curso" y "Fuera de horario"
- Cuando se muestra
- Entonces todas las filas miden lo mismo, con una diferencia máxima de 1 px (ADM-044)

#### Escenario: Sin ningún turno

- Dado un negocio con una sola cancha cerrada el día elegido y sin reservas ni turnos de madrugada
- Cuando se muestra la grilla
- Entonces muestra "No hay turnos para este día." y ninguna fila

#### Escenario: Turno manual con el fin real

- Dada una cancha con turnos de 90 minutos y el turno de 10:00 a 11:30 libre
- Cuando el dueño lo elige en el turno manual y confirma
- Entonces se envía `POST /bookings/admin/create` con `startTime` de las 10:00 y `endTime` de las 11:30 (UTC)

#### Escenario: Horarios del turno manual

- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos, elegida en el turno manual
- Cuando el dueño abre el selector de horario
- Entonces ofrece solo los 9 turnos de esa cancha ese día, de 08:30 a 20:30

#### Escenario: Turno manual fuera del horario

- Dado un turno manual con un horario que el servidor rechaza con "El turno está fuera del horario de la cancha."
- Cuando el dueño confirma
- Entonces el modal muestra ese mensaje y no se crea la reserva

### ADM-038: Capacidad ofrecida por cancha

El sistema DEBE calcular la capacidad ofrecida de cada cancha activa para cada día calendario del período con la misma regla que la disponibilidad pública (CAN-022): los minutos de la ventana abierta del horario de la cancha que caen en ese día calendario, medidos con horas y minutos (`openTime`, `closeTime`, horas de reloj del negocio tomadas en UTC sin conversión), no con horas enteras. Para un día calendario `D` la capacidad es la suma de: (a) los minutos de la fila del día de la semana de `D`, desde su apertura hasta su cierre si no cruza la medianoche, o hasta las 24:00 si la cruza; y (b) si la fila del día anterior cruza la medianoche, los minutos de madrugada de esa fila, de las 00:00 a su cierre. Si la cancha no tiene fila para un día de la semana, ese día es de 08:00 a 23:00 (900 minutos). Un día cerrado (apertura igual a cierre) aporta 0 de (a). Los minutos corresponden a la ventana abierta del horario, aunque el último tramo no alcance para un turno completo.

Un cierre menor que la apertura NO es capacidad 0: el horario cruza la medianoche y sus minutos se reparten entre el día de la apertura y el siguiente. Una cancha inactiva DEBE tener `minutosOfrecidos` nulo y NO DEBE sumar a la capacidad ofrecida (no hay historial de activación). Una cancha creada dentro del período DEBE ofrecer capacidad desde el día de su creación en el negocio (`America/Argentina/Buenos_Aires`) y 0 los días anteriores. La capacidad ofrecida del negocio de un día o del período es la suma de la de sus canchas activas.

Los minutos en horario (`minutosEnHorario`) de una cancha en un día calendario DEBEN ser los minutos de sus turnos ocupados (ADM-037) que caen dentro de la ventana abierta de ese día calendario; la parte de un turno fuera del horario, o todo un turno en un día de capacidad 0 o en un día anterior a la creación de la cancha, NO DEBE contarse. Un turno que cruza la medianoche DEBE repartirse por día calendario: la parte anterior a las 24:00 en el día en que empieza y el resto en el día siguiente, igual que la capacidad; así, la ocupación de un día nunca supera el 100 %. Los turnos de canchas inactivas NO DEBEN sumar a `minutosEnHorario`. Así, `minutosEnHorario` nunca supera a `minutosOfrecidos` y la ocupación (`minutosEnHorario / minutosOfrecidos`) NO DEBE superar el 100 %. Los turnos fuera del horario SÍ DEBEN contar en `turnos` y en `minutosReservados` (el dueño los atendió, antes de este cambio, o la reserva se hizo antes de editar el horario); `turnos` y `minutosReservados` siguen asignándose al día calendario en que empieza el turno (ADM-037). Cuando `minutosOfrecidos` es 0, la ocupación DEBE considerarse no disponible y no un cociente (sin dividir por 0).

Motivo: la capacidad usaba horas enteras en UTC, repetía el horario por defecto en dos lugares y trataba un cierre anterior a la apertura como capacidad 0; con minutos y cierres pasada la medianoche el cálculo debe salir del mismo módulo que la disponibilidad y la validación, y coincidir con lo que se ofrece al público.
(Previously: la capacidad tomaba las horas enteras de `openTime` y `closeTime`; "cierra antes de abrir" daba capacidad 0; y el motivo citaba el cambio `horarios-por-cancha` (N.º 13) como pendiente.)

#### Escenario: Capacidad por defecto
- Dada una cancha activa sin horario propio, en un período de una semana
- Cuando se consulta
- Entonces su `minutosOfrecidos` es 6300 (7 días de 900 minutos)

#### Escenario: Horario propio por día de la semana
- Dada una cancha con horario de 10:00 a 14:00 los sábados y sin horario los demás días
- Cuando se consulta una semana completa
- Entonces ofrece 240 minutos el sábado y 900 cada uno de los otros seis días, 5640 en total

#### Escenario: Apertura con minutos
- Dada una cancha con horario de 08:30 a 22:30 un día
- Cuando se consulta ese día
- Entonces ofrece 840 minutos (no 900 ni 780)

#### Escenario: Cierra pasada la medianoche
- Dada una cancha con el viernes de 18:00 a 01:00, el sábado de 18:00 a 23:00 y sin otras filas, en una semana de lunes a domingo
- Cuando se consulta
- Entonces el viernes ofrece 360 minutos (18:00 a 24:00), el sábado ofrece 360 (60 de madrugada del viernes más 300 propios) y la semana suma 5.220 (de lunes a jueves y el domingo, sin fila, 900 cada uno: 4.500, más 360 y 360)

#### Escenario: Cierre "00:00"
- Dada una cancha con un día de 08:00 a 00:00
- Cuando se consulta ese día
- Entonces ofrece 960 minutos y el día siguiente no suma madrugada por ese horario

#### Escenario: Cierra a la hora que abre
- Dada una cancha con horario de 10:00 a 10:00 un día y un turno de 60 minutos a las 10:00 ese día
- Cuando se consulta ese día
- Entonces `minutosOfrecidos` es 0, `minutosEnHorario` es 0, el turno cuenta en `turnos` y `minutosReservados` y la ocupación no está disponible

#### Escenario: Día cerrado con madrugada del día anterior
- Dada una cancha con el viernes de 18:00 a 01:00 y el sábado cerrado
- Cuando se consulta el sábado
- Entonces ofrece 60 minutos (la madrugada del viernes) y no 0

#### Escenario: Turno de madrugada
- Dada la cancha anterior y un turno de 60 minutos del sábado de 00:00 a 01:00
- Cuando se consulta el sábado
- Entonces el turno cuenta en `turnos`, `minutosReservados` y `minutosEnHorario` del sábado (60) y no del viernes, y la ocupación del sábado es del 100 %

#### Escenario: Turno que cruza la medianoche
- Dada una cancha con el viernes de 19:00 a 01:00 con turnos de 120 minutos y un turno del viernes de 23:00 a 01:00
- Cuando se consulta el viernes y el sábado
- Entonces el turno cuenta en `turnos` y en `minutosReservados` (120) del viernes; `minutosEnHorario` suma 60 el viernes y 60 el sábado, y ningún día supera el 100 %

#### Escenario: Turno fuera del horario
- Dada una cancha con horario de 10:00 a 22:00 y un turno de 60 minutos de las 23:00 a las 24:00
- Cuando se consulta ese día
- Entonces el turno cuenta en `turnos`, `minutosReservados` y la hora 23 de `porHora`, no suma en `minutosEnHorario`, y la ocupación de la cancha no supera el 100 %

#### Escenario: Turno que cruza el cierre
- Dada una cancha con horario de 10:00 a 22:00 y un turno de las 21:00 a las 22:30
- Cuando se consulta ese día
- Entonces suma 90 en `minutosReservados` y 60 en `minutosEnHorario`

#### Escenario: Día completo ocupado
- Dada una cancha con horario de 08:00 a 10:00 con turnos de 60 minutos a las 08:00 y a las 09:00
- Cuando se consulta ese día
- Entonces `minutosEnHorario` es 120, igual a `minutosOfrecidos`, y la ocupación es exactamente 100 %

#### Escenario: Cancha inactiva
- Dada una cancha inactiva con un turno confirmado en el período
- Cuando se consulta el período
- Entonces su `minutosOfrecidos` es nulo, el turno cuenta en `turnos` y `minutosReservados` del período, y no suma en `minutosEnHorario` ni en la capacidad ofrecida del negocio

#### Escenario: Cancha creada a mitad del período
- Dada una cancha activa sin horario creada a las 10:00 del 11 de diciembre de 2026 en el negocio
- Cuando se consulta del 1 al 14 de diciembre
- Entonces ofrece 4 días de 900 minutos (del 11 al 14) y 0 minutos del 1 al 10

#### Escenario: Capacidad del negocio
- Dadas dos canchas activas sin horario y una inactiva
- Cuando se consulta un día
- Entonces `minutosOfrecidos` del `total` de ese día es 1800

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- ADM-012 y ADM-038: en la spec vigente cada requisito se reemplaza completo por su bloque MODIFICADO de esta delta (texto, línea "Motivo", línea "(Previously: ...)" y todos los escenarios).
- ADM-046 y ADM-047: se agregan después de ADM-045, antes de "Fuera de alcance". Los números se confirmaron contra el último ID vigente (ADM-045); la propuesta preveía solo ADM-046 y el requisito del editor y del aviso se separó en ADM-047 para que cada requisito exprese una sola regla.
- ADM-044 y ADM-045: sin cambios de texto. El alto fijo de fila, el scroll y la tarjeta compacta rigen también con las filas por unión; a cambio, ADM-044 menciona "la grilla de 15 filas" en un escenario: es el caso de canchas sin horario cargado y sigue siendo válido.
- ADM-037, ADM-039 a ADM-043: sin cambios (los turnos se asignan al día de su `startTime`; la ocupación del tablero usa la capacidad de ADM-038). Los rótulos del tablero que dicen "08:00 a 23:00" (nota de ocupación de los gráficos y las tarjetas) DEBEN reescribirse sin fijar el horario (por ejemplo, "el horario de cada cancha, o 08:00 a 23:00 si no tiene") al implementar; no es un requisito nuevo.
- ADM-001, ADM-008, ADM-013, ADM-016 y ADM-025: sin cambios.
- Propósito: agregar que el dueño edita el horario de cada cancha y que la grilla del día muestra los turnos reales de cada cancha.
- Observación 14: **Resuelta por `horarios-por-cancha`**, ver ADM-012: la grilla ya no usa una lista fija de horas; sus filas son la unión de los turnos de las canchas y de las reservas del día, y una reserva fuera del horario actual sigue visible.
- Observación 20: reescribirla para que diga que la capacidad ofrecida (denominador de la ocupación) usa el horario de la cancha por día de la semana, en minutos y con el cierre pasada la medianoche, desde el mismo módulo que la disponibilidad y la validación de reservas (ADM-038, CAN-022), o 08:00 a 23:00 si la cancha no tiene fila para ese día; se quita la referencia al "N.º 13". Una cancha inactiva hoy no suma capacidad y una creada a mitad del período ofrece desde su creación.
- Observación 21: la última oración ("Los turnos cargados fuera del horario de la cancha cuentan en `turnos` pero no en la ocupación") sigue vigente para reservas anteriores al cambio o hechas antes de editar el horario; desde este cambio el dueño ya no puede cargar un turno fuera del horario (RES-004).
- Agregar las observaciones 26 a 29 (las últimas vigentes son 1 a 25):
  - 26. La "Grilla del Día" no muestra una reserva que empezó el día anterior y termina el siguiente (por ejemplo, 23:30 a 00:30): la agenda trae solo las reservas que empiezan en el día elegido, así que en la fila de las 00:00 del día siguiente no figura como "En curso" y la celda puede verse "Libre" o "Fuera de horario". Con horarios consistentes (PUT de CAN-020) un turno nuevo no se superpone con ese, pero puede ocurrir con reservas anteriores a un cambio de horario.
  - 27. Con canchas de distinta duración la grilla tiene más filas que antes (inicios de 15 en 15 minutos como máximo) y el desplazamiento vertical es más largo (ADM-044).
  - 28. `minutosEnHorario` se reparte por día calendario para los turnos que cruzan la medianoche, mientras `turnos` y `minutosReservados` siguen asignándose al día en que empieza el turno: la suma de `minutosEnHorario` de un período puede diferir en esos casos de la de `minutosReservados` sin que haya turnos fuera del horario.
  - 29. El editor de horarios no reordena ni mueve las reservas conservadas fuera del nuevo horario (CAN-021); el dueño las ve en la grilla ("Fuera de horario" en las demás canchas, tarjeta en la propia) y en "Todas las Reservas" hasta que se cancelen o se jueguen.
- Evidencia: agregar las referencias de ADM-046 y ADM-047 al implementar y actualizar las de ADM-012 y ADM-038.
