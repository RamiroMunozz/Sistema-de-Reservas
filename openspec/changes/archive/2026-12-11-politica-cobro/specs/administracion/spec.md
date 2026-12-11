# Delta spec: administracion (cambio `politica-cobro`)

El dueño configura la política de cobro, registra y corrige el cobro en el lugar desde el panel, ve el medio final de cada reserva y la recaudación pasa a reflejar lo cobrado. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

| Requisito | Tramo |
|---|---|
| ADM-023 | T1 |
| ADM-006 | T5 |
| ADM-012, ADM-016, ADM-024, ADM-025 | T7 |

## AGREGADO

### ADM-023: Configuración de la política de cobro

El sistema DEBE permitir a un `DUENO` consultar y modificar la política de cobro de su propio negocio (NEG-024), identificado siempre por su token. DEBE aceptar solo total online, seña o pago en el lugar, y responder 400 con la lista `errors` ante cualquier otro valor o su ausencia, sin modificar nada. DEBE aceptar una política online aunque el negocio no tenga Mercado Pago conectado. DEBE responder 200 con la política vigente, 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`. El cambio solo afecta a las reservas creadas después.

Motivo: cada negocio elige cómo cobra sus reservas.

#### Escenario: Consulta inicial
- Dado un dueño cuyo negocio nunca cambió la política
- Cuando la consulta
- Entonces responde 200 con la seña

#### Escenario: Cambio válido
- Dado un dueño autenticado
- Cuando fija pago en el lugar
- Entonces responde 200 con ese valor y las reservas públicas nuevas siguen esa política

#### Escenario: Valor inválido
- Dado un valor fuera de las tres políticas, o un cuerpo sin política
- Cuando se envía el cambio
- Entonces responde 400 y la política no cambia

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando intenta consultar o modificar la política
- Entonces responde 403 y nada cambia

#### Escenario: Solo el propio negocio
- Dados los negocios A y B
- Cuando el dueño de A cambia la política, aunque el pedido incluya un identificador de B
- Entonces solo puede cambiar la de A y la de B no se modifica

### ADM-024: Política de cobro en el panel

El panel DEBE mostrar la política vigente del negocio y permitir cambiarla entre las tres opciones, mediante ADM-023. Cuando la política es online (total online o seña) y el negocio no tiene una conexión de Mercado Pago vigente (NEG-018), DEBE mostrar un aviso visible de que las reservas públicas se rechazan hasta conectar Mercado Pago o elegir pago en el lugar; el aviso NO DEBE impedir el cambio. Ante un error del servidor DEBE mostrar el `detail` o `message` y conservar la política anterior. El ajuste del porcentaje de seña sigue en ADM-018.

Motivo: sin aviso, el dueño no sabría por qué su negocio dejó de recibir reservas.

#### Escenario: Cambio desde el panel
- Dado un dueño con la política seña
- Cuando elige pago en el lugar y guarda
- Entonces el panel muestra pago en el lugar

#### Escenario: Aviso sin Mercado Pago
- Dado un negocio con política seña y sin conexión vigente
- Cuando el dueño abre el panel
- Entonces ve el aviso de que las reservas públicas se rechazan

#### Escenario: Sin aviso
- Dado un negocio conectado, o con política pago en el lugar
- Cuando el dueño abre el panel
- Entonces no ve el aviso

#### Escenario: Error al guardar
- Dado que el servidor responde un error
- Cuando el dueño cambia la política
- Entonces se muestra el mensaje y la política mostrada es la anterior

### ADM-025: Cobro y medio final en el panel

El panel DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", para cada reserva `CONFIRMED` o `COMPLETED` (PAG-032): la seña o el monto cobrado en línea, si lo hay, el saldo pendiente y el medio de cobro final ("Efectivo", "Mercado Pago" o "Sin registrar"). En las reservas `CONFIRMED` o `COMPLETED` con saldo pendiente DEBE ofrecer "Registrar cobro", que pide elegir el medio (efectivo o Mercado Pago), sin campo de monto, e invoca PAG-030. En las que tienen un cobro en el lugar DEBE permitir cambiar el medio y borrar el cobro, esto último con confirmación (PAG-031). El registro del cobro NO DEBE marcar la reserva como jugada, ni marcarla DEBE registrar el cobro. Tras una respuesta correcta DEBE reflejar los datos devueltos por el servidor sin recargar la página; ante un error DEBE mostrar el `detail` o `message` y conservar lo anterior.

Motivo: el dueño marca el cobro en la cancha y necesita ver con qué medio se pagó cada reserva.

#### Escenario: Registrar el saldo
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300 en la grilla
- Cuando el dueño registra el cobro en efectivo
- Entonces la reserva muestra saldo 0 y medio "Efectivo", y sigue sin estar marcada como jugada

#### Escenario: Sin saldo pendiente
- Dada una reserva con el total pagado en línea
- Cuando se muestra en el panel
- Entonces indica "Mercado Pago" y no ofrece "Registrar cobro"

#### Escenario: Corregir el medio
- Dada una reserva con cobro registrado en efectivo
- Cuando el dueño lo cambia a Mercado Pago
- Entonces la reserva muestra "Mercado Pago"

#### Escenario: Borrar el cobro
- Dada una reserva con cobro registrado
- Cuando el dueño lo borra y confirma
- Entonces vuelve a mostrar saldo pendiente, "Sin registrar" y "Registrar cobro"

#### Escenario: Reserva anterior al cambio
- Dada una reserva `COMPLETED` anterior al cambio, sin pagos ni cobro
- Cuando se muestra en el historial
- Entonces figura "Sin registrar" y ofrece "Registrar cobro"

#### Escenario: Estados sin cobro
- Dada una reserva `PENDING`, `CANCELLED` o `EXPIRED`
- Cuando se muestra en el panel
- Entonces no ofrece "Registrar cobro" ni correcciones

## MODIFICADO

### ADM-006: Recaudación de las métricas

El sistema DEBE calcular `totalRevenueARS` como la suma, como número, de lo efectivamente cobrado por las reservas del período. Para las reservas creadas desde este cambio, incluidas las cargadas por el dueño (RES-016), y para las anteriores que tengan un cobro en el lugar registrado, DEBE sumar, si están `CONFIRMED` o `COMPLETED`, lo cobrado en línea (pagos aceptados sin reembolso, PAG-026) más el saldo cubierto por el cobro en el lugar (`totalPrice` menos lo cobrado en línea, PAG-030), si está registrado. Una reserva creada desde este cambio sin pagos ni cobro registrado suma 0. Las reservas creadas antes del cambio y sin cobro registrado conservan el criterio anterior: solo si están `CONFIRMED`, suman lo cobrado en línea cuando tienen `depositAmount` y el `totalPrice` cuando no lo tienen. Los pagos con motivo `AMOUNT_MISMATCH` o `DUPLICATE_PAYMENT` no suman. NO DEBE incluir las reservas `CANCELLED`, `EXPIRED` ni `PENDING`.

Motivo: la recaudación debe sumar lo cobrado en el lugar y reflejar lo realmente cobrado.
(Previously: sumaba solo reservas `CONFIRMED`, con el `totalPrice` para las reservas con cuenta.)

#### Escenario: Seña más saldo en el lugar
- Dada una reserva `CONFIRMED` nueva de 25000 con un pago aceptado de 7500 y el cobro en el lugar registrado
- Cuando se consultan las métricas
- Entonces `totalRevenueARS` es 25000

#### Escenario: Reserva completada y cobrada
- Dada una reserva `COMPLETED` nueva de 25000, sin pagos en línea y con el cobro registrado
- Cuando se consultan las métricas
- Entonces `totalRevenueARS` es 25000

#### Escenario: Confirmada sin cobrar
- Dada una reserva `CONFIRMED` nueva con pago en el lugar, sin cobro registrado
- Cuando se consultan las métricas
- Entonces suma 0

#### Escenario: Solo la seña
- Dada una reserva `CONFIRMED` nueva de 25000 con un pago aceptado de 7500 y sin cobro registrado
- Cuando se consultan las métricas
- Entonces suma 7500

#### Escenario: Carga manual del dueño
- Dada una reserva de 25000 cargada por el dueño después del cambio
- Cuando se consultan las métricas antes y después de registrar su cobro
- Entonces suma 0 antes y 25000 después

#### Escenario: Cobro borrado
- Dada una reserva nueva cuyo cobro en el lugar se borró y no tiene pagos
- Cuando se consultan las métricas
- Entonces suma 0

#### Escenario: Anterior sin cobro registrado
- Dadas, creadas antes del cambio y sin cobro registrado, una reserva con cuenta `CONFIRMED` de 25000 y otra `COMPLETED` de 25000
- Cuando se consultan las métricas
- Entonces `totalRevenueARS` es 25000

#### Escenario: Anterior con cobro registrado
- Dada una reserva con cuenta `COMPLETED` de 25000 anterior al cambio, con el cobro registrado
- Cuando se consultan las métricas
- Entonces suma 25000, una sola vez

#### Escenario: Pagos que no suman
- Dada una reserva `CONFIRMED` con un pago aceptado de 7500, otro `DUPLICATE_PAYMENT` de 7500 y sin cobro registrado
- Cuando se consultan las métricas
- Entonces suma 7500

#### Escenario: Canceladas, pendientes y vencidas
- Dadas una reserva `CANCELLED` con cobro registrado, una `PENDING` y una `EXPIRED`
- Cuando se consultan las métricas
- Entonces ninguna suma

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una fila por cada hora de 08:00 a 22:00 y una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida en la fecha elegida (las que devuelve la agenda, RES-013). La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas. Cada celda DEBE mostrar la reserva cuya cancha coincide y cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con la fila, ignorando las reservas `CANCELLED`; si no hay ninguna, DEBE mostrar "Libre" en una cancha activa y "No disponible" en una inactiva. La reserva DEBE mostrar el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), los datos de cobro de ADM-025 y el precio formateado `es-AR`. NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago.
(Previously: la celda mostraba "Transferencia" si el medio de pago era `TRANSFER` y "Efectivo" en cualquier otro caso.)

#### Escenario: Turno ocupado

- Dada una reserva `CONFIRMED` de una cancha a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "18:00 hs" muestra a su usuario, los datos de cobro y el precio

#### Escenario: Pago por Mercado Pago

- Dada una reserva con el total pagado en línea
- Cuando se muestra la grilla
- Entonces la celda dice "Mercado Pago" y no "Efectivo"

#### Escenario: Reserva cancelada

- Dada una reserva `CANCELLED` en ese horario en una cancha activa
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

- Dada la columna de una cancha inactiva con una reserva a las 18:00 UTC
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

### ADM-016: Reservas de invitado en el panel

El panel `AdminDashboard` DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", las reservas de invitado con una marca de invitado, el nombre y el apellido del invitado (en lugar del usuario), su teléfono y, cuando la reserva tiene monto en línea, el estado de ese pago (`depositStatus`: pendiente, pagado o reembolsado) y el monto. El estado y el monto en línea DEBEN mostrarse del mismo modo en las reservas con cuenta que lo tengan. Una reserva sin monto en línea NO DEBE mostrar un estado de seña. DEBE ofrecer un botón de contacto que abra un enlace `https://wa.me/<teléfono>?text=<mensaje>`, con el teléfono reducido a solo dígitos y un mensaje armado y codificado en URL que incluya al menos el nombre del titular, la cancha, y la fecha y la hora del turno en UTC. NO DEBE usar la API de WhatsApp Business (DP-13). Las reservas con cuenta se muestran según ADM-012 y ADM-013, sin marca de invitado y, cuando el usuario tiene teléfono, DEBEN mostrar además ese teléfono y el mismo botón de contacto; sin teléfono NO DEBEN mostrar teléfono ni botón. En una reserva cuyo titular es el propio dueño autenticado (RES-016), el panel NO DEBE mostrar teléfono ni botón de contacto. Una reserva `PENDING` vencida o `EXPIRED` NO DEBE aparecer en la grilla (RES-013). En "Todas las Reservas" una reserva `EXPIRED` DEBE mostrarse con el estado "Vencida" y sin el botón "Cancelar" (ADM-013).

Motivo: las reservas con cuenta también pueden tener seña o pago total, y las de pago en el lugar no tienen ninguno.
(Previously: solo las reservas de invitado mostraban el estado y el monto de la seña, y todas las de invitado los tenían.)

#### Escenario: Reserva de invitado en la grilla
- Dada una reserva de invitado `CONFIRMED` con seña pagada a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda muestra la marca de invitado, su nombre, su teléfono y la seña como pagada

#### Escenario: Reserva con cuenta con seña
- Dada una reserva con cuenta `PENDING` vigente con `depositAmount` 300
- Cuando se muestra en la grilla
- Entonces figura el monto de 300 como pendiente

#### Escenario: Invitado con pago en el lugar
- Dada una reserva de invitado sin monto en línea
- Cuando se muestra en el panel
- Entonces no figura ningún estado de seña

#### Escenario: Enlace de contacto
- Dado un invitado con `guestPhone` "5491155551234"
- Cuando el administrador pulsa el botón de contacto
- Entonces se abre un enlace que empieza con `https://wa.me/5491155551234?text=` y contiene el mensaje codificado

#### Escenario: Reserva con cuenta
- Dada una reserva de un jugador con teléfono "5491155551234"
- Cuando se muestra en la grilla y en el historial
- Entonces figura sin marca de invitado, con su nombre, su teléfono y un botón de contacto cuyo enlace empieza con `https://wa.me/5491155551234?text=`

#### Escenario: Teléfono guardado con símbolos
- Dada una reserva con cuenta cuyo usuario tiene un teléfono anterior guardado como "+54 9 11 5555-1234"
- Cuando el administrador pulsa el botón de contacto
- Entonces el enlace empieza con `https://wa.me/5491155551234?text=`

#### Escenario: Cuenta sin teléfono
- Dada una reserva con cuenta cuyo `user.phone` es `null`
- Cuando se muestra el panel
- Entonces se muestra como en ADM-012 y ADM-013, sin teléfono ni botón de contacto

#### Escenario: Carga manual del propio dueño
- Dada una reserva cuyo usuario es el dueño autenticado y ese dueño tiene teléfono
- Cuando se muestra en la grilla y en el historial
- Entonces no se muestran teléfono ni botón de contacto

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` vigente
- Cuando se muestra el panel
- Entonces figura con la seña pendiente y el botón de contacto

#### Escenario: Reserva vencida en el historial
- Dada una reserva `EXPIRED` en "Todas las Reservas"
- Cuando se muestra el historial
- Entonces figura como "Vencida", sin botón "Cancelar" y no aparece en la grilla del día

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Observaciones 6 y 7: marcar como resueltas por `politica-cobro` para las reservas creadas desde el cambio (ADM-006); las anteriores sin cobro registrado conservan el criterio previo.
- Observación 13: marcar como resuelta (ADM-012 y ADM-025).
