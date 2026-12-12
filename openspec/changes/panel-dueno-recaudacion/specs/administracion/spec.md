# Delta spec: administracion (cambio `panel-dueno-recaudacion`)

El dueño ve cuánto dinero entró en un mes elegido y en el día o el período que mira en la grilla o en el historial, separado en línea y en el lugar, con las devoluciones restadas el día en que ocurrieron; filtra "Todas las reservas" por día o por mes; y la grilla del día se mantiene simétrica con cualquier cantidad de canchas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

En esta delta:

- "Día del negocio" es el día del calendario de `America/Argentina/Buenos_Aires` al que pertenece un instante real. No depende de la zona horaria del servidor ni del navegador.
- "Cobrado en línea" es el monto de los pagos aceptados de la reserva (válidos, sin motivo que los excluya, PAG-026).
- "Reserva anterior" es una reserva sin política de cobro ni medio de cobro en el lugar registrados (las creadas antes de `politica-cobro` que no recibieron un cobro).

| Requisito | Tramo |
|---|---|
| ADM-012, ADM-034 | T1 |
| ADM-004, ADM-005, ADM-006 (aclaraciones), ADM-026 a ADM-030 | T2a2 |
| ADM-011, ADM-014, ADM-031, ADM-032, ADM-033 | T2b |
| ADM-008, ADM-013 | T3 |
| ADM-011, ADM-024, ADM-032 (ajustes de interfaz del 2026-12-12) | Fase 5b |
| ADM-032 (sin lista por día), ADM-033, ADM-035 (estadísticas según la fecha elegida) | Fase 5c |

## AGREGADO

### ADM-026: Recaudación por fecha de ingreso

El sistema DEBE devolver con `GET /api/v1/admin/recaudacion` (solo `DUENO`) la recaudación del negocio del dueño por fecha de ingreso del dinero, para el período indicado por los parámetros de consulta `startDate` y `endDate`, ambos obligatorios, con el formato `YYYY-MM-DD` y una fecha de calendario que exista (ADM-003). El negocio DEBE tomarse siempre del token: la ruta no recibe identificadores del cliente, y los datos de otros negocios NO DEBEN contarse ni figurar.

DEBE responder 400 con la lista `errors`, sin consultar los datos, si falta un parámetro, si el formato es incorrecto, si la fecha no existe, si `startDate` es posterior a `endDate` (a diferencia de `GET /admin/metrics`, ADM-003) o si el período supera 31 días, ambos extremos incluidos. DEBE responder 401 sin token y 403 a `JUGADOR` y `SUPER_ADMIN`.

La respuesta 200 DEBE tener la forma `{ periodo, total, porDia }`:

- `periodo`: `{ desde, hasta }`, iguales a los parámetros recibidos.
- `porDia`: un elemento por cada día del negocio entre `desde` y `hasta`, ambos incluidos, en orden ascendente, también los días sin movimientos (con todos los valores en 0). Cada elemento tiene `fecha` (`YYYY-MM-DD`), `enLinea`, `enLugar`, `devuelto` y `neto`.
- `total`: `{ enLinea, enLugar, devuelto, neto }`, igual a la suma de los elementos de `porDia`.

Los montos DEBEN ser números. `devuelto` es positivo y `neto` es `enLinea + enLugar - devuelto`, que PUEDE ser negativo. La imputación de cada monto a un día se rige por ADM-027 a ADM-030.

Motivo: la recaudación por fecha de creación de la reserva (ADM-004) no refleja cuándo entra el dinero: una seña pagada hoy por un turno futuro o un saldo cobrado semanas después de reservar caían en el mes de la creación.

#### Escenario: Mes completo
- Dado un `DUENO` con una seña de 7500 pagada el 2 de diciembre de 2026 y un saldo de 17500 cobrado en el lugar el 5 de diciembre
- Cuando consulta `startDate=2026-12-01&endDate=2026-12-31`
- Entonces responde 200 con `periodo` `{ desde: "2026-12-01", hasta: "2026-12-31" }`, 31 elementos en `porDia`, `total` con `enLinea` 7500, `enLugar` 17500, `devuelto` 0 y `neto` 25000, y el 2 y el 5 con esos montos

#### Escenario: Días sin movimientos
- Dado un negocio sin movimientos en el período
- Cuando consulta una semana
- Entonces `porDia` tiene 7 elementos con todos los valores en 0 y `total` también

#### Escenario: Mes bisiesto
- Dado un `DUENO` autenticado
- Cuando consulta `startDate=2028-02-01&endDate=2028-02-29`
- Entonces responde 200 con 29 elementos en `porDia`, el último con `fecha` "2028-02-29"

#### Escenario: Un solo día
- Dado un `DUENO` autenticado
- Cuando consulta `startDate=2026-12-05&endDate=2026-12-05`
- Entonces responde 200 con un único elemento en `porDia`

#### Escenario: Rango máximo
- Dado un `DUENO` autenticado
- Cuando consulta `startDate=2026-12-01&endDate=2026-12-31` (31 días) y luego `startDate=2026-12-01&endDate=2027-01-01` (32 días)
- Entonces la primera responde 200 y la segunda 400 con `errors` que contiene el campo `endDate`

#### Escenario: Rango invertido
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-12-31&endDate=2026-12-01`
- Entonces responde 400 con `errors` que contiene el campo `endDate`, y no devuelve un período vacío

#### Escenario: Fecha inexistente
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-02-31&endDate=2026-03-15` o `startDate=2026-02-29&endDate=2026-03-15`
- Entonces responde 400 con `errors` que contiene el campo `startDate`, sin desbordar la fecha al mes siguiente

#### Escenario: Formato incorrecto o parámetro faltante
- Dado un `DUENO` autenticado
- Cuando envía `startDate=01/12/2026&endDate=2026-12-31`, o solo `startDate`
- Entonces responde 400 con `errors` que contiene el campo inválido o faltante

#### Escenario: Neto negativo
- Dado un día en que se devuelve una seña de 7500 pagada en un mes anterior y no entra ningún otro dinero
- Cuando se consulta ese día
- Entonces `devuelto` es 7500, `enLinea` y `enLugar` son 0 y `neto` es -7500

#### Escenario: Negocio ajeno
- Dados los negocios A y B, con pagos y cobros en B dentro del período
- Cuando el dueño de A consulta el mismo período
- Entonces el resultado no incluye ningún monto de B, aunque el pedido incluya un identificador de B

#### Escenario: Sin permisos
- Dado un pedido sin token, o con un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/admin/recaudacion`
- Entonces responde 401 sin token y 403 con "No tienes los permisos necesarios para realizar esta acción" a los otros roles

### ADM-027: Pagos en línea y devoluciones en la recaudación

La recaudación (ADM-026) DEBE sumar cada pago en línea válido de una reserva con política de cobro o con medio de cobro en el lugar registrados (por lo tanto, no una "reserva anterior", ADM-029) en el día del negocio de su `createdAt` (el instante en que se registró el pago), como `enLinea`, y DEBE restar su devolución en el día del negocio de su `refundedAt`, como `devuelto`. El mes y el día del pago original NO DEBEN cambiar cuando el pago se devuelve después.

Un pago cuenta aunque la reserva esté `CANCELLED`: la seña de una reserva cancelada que el dueño no devolvió suma. NO DEBE filtrarse por el estado de la reserva. Los pagos no válidos (`isValid` falso: `AMOUNT_MISMATCH`, `DUPLICATE_PAYMENT`, `PAID_AFTER_CANCEL` o `SLOT_TAKEN`) NO DEBEN sumar y su devolución NO DEBE restar, porque ese dinero nunca entró al total. Un pago o una devolución fuera del período consultado NO DEBE influir en él; el pago de un período devuelto en otro suma solo en el primero y resta solo en el segundo.

Motivo: el dinero cuenta el día en que entra y el día en que sale, sin reescribir períodos ya vistos.

#### Escenario: Seña de un turno de otro mes
- Dada una seña de 7500 pagada el 28 de noviembre de 2026 por un turno del 15 de diciembre
- Cuando se consultan noviembre y diciembre de 2026
- Entonces suma 7500 en `enLinea` el 28 de noviembre y 0 en diciembre

#### Escenario: Devolución en otro mes
- Dada una seña de 7500 pagada el 28 de noviembre y devuelta el 3 de diciembre (`refundedAt`)
- Cuando se consultan noviembre y diciembre
- Entonces noviembre conserva 7500 en `enLinea` y `devuelto` 0, y diciembre tiene `devuelto` 7500 el día 3 con `enLinea` 0 y `neto` -7500

#### Escenario: Pago y devolución el mismo día
- Dada una seña de 7500 pagada y devuelta el mismo día
- Cuando se consulta ese día
- Entonces `enLinea` es 7500, `devuelto` es 7500 y `neto` es 0

#### Escenario: Devolución dentro del período de un pago anterior al período
- Dado un pago de noviembre devuelto en diciembre
- Cuando se consulta solo diciembre
- Entonces la devolución resta en el día de `refundedAt` y el pago no suma en diciembre

#### Escenario: Seña de una reserva cancelada sin devolver
- Dada una reserva `CANCELLED` con una seña de 7500 válida, sin `refundedAt`
- Cuando se consulta el día del pago
- Entonces la seña suma 7500 en `enLinea`

#### Escenario: Seña de una reserva cancelada y devuelta
- Dada la misma reserva cancelada cuya seña se devuelve días después
- Cuando se consulta el día de la devolución
- Entonces resta 7500 en `devuelto` ese día y el día del pago conserva los 7500

#### Escenario: Pago no válido
- Dado un pago `DUPLICATE_PAYMENT` o `AMOUNT_MISMATCH` (no válido) de 7500
- Cuando se consulta el día del pago
- Entonces no suma en `enLinea`

#### Escenario: Devolución de un pago no válido
- Dado un pago no válido de 7500 que se devolvió
- Cuando se consulta el día de la devolución
- Entonces no resta nada en `devuelto` y el día no queda en negativo por ese pago

### ADM-028: Cobro en el lugar en la recaudación

La recaudación (ADM-026) DEBE sumar, como `enLugar`, el saldo cubierto por el cobro en el lugar de una reserva (`totalPrice` menos lo cobrado en línea vigente, PAG-030, nunca menor que 0) en el día del negocio de `cobradoEnLugarEn`, el instante del registro del cobro. Solo DEBE sumar mientras la reserva esté `CONFIRMED` o `COMPLETED`: el cobro en el lugar de una reserva `CANCELLED` NO DEBE sumar, aunque siga registrado. Cambiar el medio del cobro NO DEBE mover su monto de día (PAG-031); borrar el cobro DEBE quitarlo de la recaudación; y marcar o desmarcar la reserva como jugada NO DEBE moverlo.

Motivo: el dinero cobrado en la cancha entra el día del cobro, no el de la creación ni el del turno, y un cobro anulado o una reserva cancelada no deben quedar como ingreso.

#### Escenario: Saldo después de la seña
- Dada una reserva `CONFIRMED` de 25000 con una seña de 7500 pagada el 2 de diciembre y el cobro en el lugar registrado el 20 de diciembre
- Cuando se consulta diciembre
- Entonces el 2 suma 7500 en `enLinea` y el 20 suma 17500 en `enLugar`, y la reserva no suma en ningún otro día

#### Escenario: Total en el lugar de una reserva jugada
- Dada una reserva `COMPLETED` de 25000 sin pagos en línea y con el cobro registrado el 20 de diciembre
- Cuando se consulta el 20 de diciembre
- Entonces suma 25000 en `enLugar`

#### Escenario: Cambio de medio
- Dada una reserva con un cobro registrado el 5 de diciembre en efectivo
- Cuando el dueño lo cambia a Mercado Pago el 9 de diciembre
- Entonces el monto sigue sumando en `enLugar` el 5 y no el 9

#### Escenario: Cobro borrado
- Dada una reserva con un cobro registrado en el período
- Cuando el dueño borra el cobro
- Entonces la recaudación de ese día deja de incluir ese monto

#### Escenario: Cobro borrado y vuelto a registrar
- Dada una reserva cuyo cobro del 5 de diciembre se borra y se registra de nuevo el 12
- Cuando se consulta diciembre
- Entonces el monto suma el 12 y no el 5

#### Escenario: Cancelación de una reserva cobrada en el lugar
- Dada una reserva con el cobro en el lugar registrado el 5 de diciembre que se cancela el 6
- Cuando se consulta diciembre
- Entonces el monto del cobro en el lugar deja de sumar el 5, y la seña en línea, si no se devolvió, sigue sumando el día en que se pagó

#### Escenario: Cancelación y devolución de la seña
- Dada una reserva de 25000 con una seña de 7500 pagada el 2 de diciembre y el cobro en el lugar del 5, que se cancela el 6 y cuya seña se devuelve el 7
- Cuando se consulta diciembre
- Entonces el cobro del 5 no suma, la seña suma 7500 el 2 y resta 7500 el 7

#### Escenario: Reserva pagada por completo en línea
- Dada una reserva con el total pagado en línea
- Cuando se consulta el período
- Entonces suma solo `enLinea` y no aparece nada en `enLugar` (no admite cobro en el lugar, PAG-030)

#### Escenario: Marcar como jugada
- Dada una reserva con el cobro registrado el 5 de diciembre
- Cuando el dueño la marca como jugada el 20 de diciembre
- Entonces el monto sigue sumando el 5 y no el 20

### ADM-029: Reservas anteriores y partición sin doble conteo

Para las reservas anteriores (sin política de cobro ni medio de cobro en el lugar registrados), la recaudación (ADM-026) DEBE conservar el criterio de ADM-006 para las reservas anteriores sin cobro registrado: solo si están `CONFIRMED`, DEBE sumar lo cobrado en línea cuando tienen `depositAmount` y el `totalPrice` cuando no lo tienen, en un único movimiento imputado al día del negocio de su `createdAt`. El aporte DEBE repartirse en `enLinea` (hasta lo cobrado en línea vigente) y `enLugar` (el resto). NO DEBE restar devoluciones por fecha, porque ese criterio excluye los pagos devueltos.

Cada reserva DEBE contarse por una sola fuente, según sus datos actuales: las que tienen política de cobro o medio de cobro en el lugar registrados, por ADM-027 y ADM-028; las anteriores, por este requisito. Ningún pago de una reserva anterior DEBE entrar por ADM-027 y ninguna reserva con política o medio registrado DEBE entrar por este requisito, de modo que el mismo dinero no se cuente dos veces. Si el dueño registra un cobro en el lugar en una reserva anterior, esta pasa a contarse por ADM-027 y ADM-028; si lo borra, vuelve a este criterio.

Motivo: las reservas anteriores no tienen instante de cobro confiable y no se rellenan datos; deben seguir contando una sola vez.

#### Escenario: Anterior confirmada sin seña
- Dada una reserva anterior `CONFIRMED` de 25000 sin pagos, creada el 10 de diciembre
- Cuando se consulta diciembre
- Entonces suma 25000 en `enLugar` el 10 de diciembre

#### Escenario: Anterior con seña pagada
- Dada una reserva anterior `CONFIRMED` con `depositAmount` y un pago de 7500 registrado el 20 de diciembre, creada el 10 de diciembre
- Cuando se consulta diciembre
- Entonces suma 7500 en `enLinea` el 10 de diciembre (el día de la creación de la reserva) y nada el 20

#### Escenario: Doble conteo imposible
- Dada una reserva anterior con una seña de 7500 válida
- Cuando se consulta el período que contiene el pago y la creación
- Entonces el monto suma una sola vez y el pago no entra además por el libro de pagos

#### Escenario: Anterior jugada o cancelada
- Dadas una reserva anterior `COMPLETED` y otra `CANCELLED` sin cobro registrado
- Cuando se consulta el período
- Entonces ninguna suma

#### Escenario: Anterior pagada por completo en línea
- Dada una reserva anterior `CONFIRMED` sin `depositAmount` cuyo `totalPrice` de 25000 se pagó con un pago válido de 25000
- Cuando se consulta el día de su creación
- Entonces suma 25000 en `enLinea` y nada en `enLugar`

#### Escenario: Anterior con cobro registrado
- Dada una reserva anterior `CONFIRMED` de 25000 con una seña de 7500 creada el 10 de diciembre, a la que el dueño registra el cobro el 20 de diciembre
- Cuando se consulta diciembre
- Entonces el pago suma 7500 en `enLinea` el día de su `createdAt`, el saldo 17500 suma en `enLugar` el 20, y la reserva no suma además el 10 por el criterio anterior

#### Escenario: Cobro de una anterior borrado
- Dada la misma reserva cuyo cobro se borra
- Cuando se consulta diciembre
- Entonces vuelve a contarse por el criterio anterior, una sola vez

#### Escenario: Reembolso de una anterior
- Dada una reserva anterior `CONFIRMED` con un pago devuelto
- Cuando se consulta el período
- Entonces el pago devuelto no suma y no resta ningún día

### ADM-030: Día del negocio en la recaudación

La recaudación (ADM-026) DEBE agrupar cada movimiento por el día del negocio de su instante real (`BookingPayment.createdAt`, `BookingPayment.refundedAt`, `Booking.cobradoEnLugarEn` o, en las reservas anteriores, `Booking.createdAt`), convertido con la hora de `America/Argentina/Buenos_Aires`, y los límites del período DEBEN ser las `00:00:00.000` de `startDate` y las `23:59:59.999` de `endDate` en esa zona. NO DEBE comparar esos instantes con `startTime` y `endTime` (hora de reloj del negocio con rótulo UTC) ni depender de la zona horaria del servidor.

Motivo: con límites o agrupado en UTC, el dinero que entra entre las 21:00 y las 24:00 caería en el día siguiente.

#### Escenario: Pago de noche
- Dado un pago registrado a las 22:30 del 31 de agosto de 2026 en el negocio (`2026-09-01T01:30:00.000Z`)
- Cuando se consultan agosto y septiembre de 2026
- Entonces suma el 31 de agosto y no el 1 de septiembre

#### Escenario: Límite final del día
- Dados un pago con `createdAt` `2026-09-01T02:59:59.999Z` y otro con `2026-09-01T03:00:00.000Z`
- Cuando se consultan agosto y septiembre
- Entonces el primero suma el 31 de agosto y el segundo el 1 de septiembre

#### Escenario: Fin de año
- Dado un cobro en el lugar con `cobradoEnLugarEn` `2027-01-01T02:00:00.000Z` (23:00 del 31 de diciembre de 2026 en el negocio)
- Cuando se consulta diciembre de 2026
- Entonces suma el 31 de diciembre de 2026

#### Escenario: Devolución de noche
- Dada una devolución con `refundedAt` `2026-12-01T01:30:00.000Z` (22:30 del 30 de noviembre en el negocio)
- Cuando se consultan noviembre y diciembre
- Entonces resta el 30 de noviembre

#### Escenario: Turno y pago en días distintos
- Dada una reserva de las 22:00 del 31 de agosto (`startTime` `2026-08-31T22:00:00.000Z`) pagada a las 10:00 del 1 de septiembre en el negocio
- Cuando se consultan agosto y septiembre
- Entonces el pago suma el 1 de septiembre, sin relación con el día del turno

### ADM-031: Selector de mes del panel

El panel DEBE ofrecer un selector de mes con una flecha "Mes anterior", una etiqueta con el mes en español (por ejemplo "diciembre de 2026") y una flecha "Mes siguiente", con las flechas como botones que no envían formularios y con nombres accesibles. La etiqueta DEBE anunciarse a los lectores de pantalla al cambiar. El mes inicial DEBE ser el mes actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. En el resumen del mes (ADM-011), "Mes siguiente" DEBE estar deshabilitado cuando el mes mostrado es el mes actual, porque no hay ingresos futuros; en "Todas las reservas" (ADM-013) NO DEBE tener máximo, porque hay turnos futuros. Al pasar de diciembre a enero DEBE cambiar el año.

Motivo: el campo nativo de mes varía entre navegadores; un componente propio se ve igual en todos y se reutiliza.

#### Escenario: Mes inicial de noche
- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando se abre el panel
- Entonces el selector muestra "agosto de 2026"

#### Escenario: Cambio de mes
- Dado el selector en "diciembre de 2026"
- Cuando el dueño pulsa "Mes anterior"
- Entonces muestra "noviembre de 2026"

#### Escenario: Cambio de año
- Dado el selector en "diciembre de 2026" en "Todas las reservas"
- Cuando el dueño pulsa "Mes siguiente"
- Entonces muestra "enero de 2027"

#### Escenario: Mes actual en el resumen
- Dado el resumen del mes mostrando el mes actual
- Cuando se muestra el selector
- Entonces "Mes siguiente" está deshabilitado y "Mes anterior" no

#### Escenario: Sin máximo en el historial
- Dado el selector de "Todas las reservas" en el mes actual
- Cuando el dueño pulsa "Mes siguiente"
- Entonces avanza al mes siguiente

#### Escenario: Febrero bisiesto
- Dado el selector en "febrero de 2028" en el resumen del mes
- Cuando se pide el período
- Entonces las fechas son `startDate=2028-02-01` y `endDate=2028-02-29`

### ADM-032: Recaudación por día en el panel

El panel NO DEBE listar los días del mes en el resumen del mes (ADM-011): el resumen muestra solo las tres tarjetas del mes elegido. La recaudación de un día DEBE verse como las tarjetas de estadística de ese día (ADM-035), con el mismo formato que las del resumen: ícono, etiqueta y valor, y en la tarjeta "Recaudación" el desglose "En línea", "En el lugar" y "Devuelto" debajo, formateados `es-AR` con prefijo `$`. El neto del día PUEDE ser negativo (por devoluciones de períodos anteriores) y se muestra con su signo (`formatearNeto`).

Motivo: la lista "Por día" repetía en tarjetas todos los días del mes; el dueño necesita ver un día concreto, el que elige en la grilla o en el historial.
(Previously: el resumen del mes mostraba debajo de las tarjetas la lista "Por día", con una tarjeta por cada día con movimientos, del más reciente al más antiguo, una aclaración sobre la seña y el saldo en dos días y "No hubo ingresos en este mes.".)

#### Escenario: Sin lista por día
- Dado el resumen de un mes con ingresos en varios días
- Cuando el dueño lo ve
- Entonces muestra solo las tarjetas "Recaudación", "Reservas Confirmadas" y "Reservas Canceladas" del mes, sin lista de días ni la aclaración de la seña y el saldo

#### Escenario: Formato de las tarjetas del día
- Dado un día con movimientos
- Cuando el dueño lo elige en la grilla del día
- Entonces sus tarjetas tienen el mismo formato que las del mes y debajo de "Recaudación" figuran "En línea", "En el lugar" y "Devuelto" de ese día

#### Escenario: Día con devolución
- Dado un día con una devolución y ningún ingreso
- Cuando el dueño lo elige en la grilla del día
- Entonces la tarjeta "Recaudación" muestra el neto negativo y el monto en "Devuelto"

#### Escenario: Día sin ingresos
- Dado un día sin movimientos
- Cuando el dueño lo elige en la grilla del día
- Entonces la tarjeta "Recaudación" muestra $0 con el desglose en $0

### ADM-033: Actualización del resumen tras las acciones del dueño

El panel DEBE volver a pedir el resumen del mes mostrado (`GET /admin/metrics` y `GET /admin/recaudacion`, ADM-011) y las estadísticas del período mostradas en la pestaña activa (ADM-035) cada vez que una acción del dueño termina con una respuesta correcta y cambia dinero o estados: registrar, cambiar o borrar el cobro en el lugar; marcar o desmarcar una reserva como jugada o cancelarla desde la "Grilla del Día"; cancelar desde "Todas las Reservas" (ADM-014); reembolsar un pago; y cargar un turno manual. La nueva consulta NO DEBE mostrar el indicador de carga ni borrar los valores mostrados; si falla, DEBE conservarlos y avisar según ADM-011. El panel NO DEBE ajustar las tarjetas localmente.

Motivo: las tarjetas solo se pedían al montar el panel y el ajuste local fallaba cuando la reserva era de otro mes.

#### Escenario: Registrar un cobro
- Dado el resumen del mes en curso en pantalla
- Cuando el dueño registra el cobro en el lugar de una reserva y el servidor responde 200
- Entonces la recaudación del mes y, si hay tarjetas del día o del período en pantalla, también las de ese período se vuelven a pedir y reflejan el cobro, sin recargar la página

#### Escenario: Cancelar desde la grilla
- Dada una reserva `CONFIRMED` en la grilla
- Cuando el dueño la cancela con éxito
- Entonces las tarjetas del mes y las del día de la grilla se vuelven a pedir

#### Escenario: Reembolso
- Dado un pago reembolsable de una reserva cancelada
- Cuando el dueño lo reembolsa con éxito
- Entonces el resumen se vuelve a pedir y el monto aparece en "devuelto" el día del reembolso, si cae en el mes mostrado

#### Escenario: Acción fallida
- Dada cualquiera de esas acciones
- Cuando el servidor responde un error
- Entonces el resumen no se vuelve a pedir y las tarjetas conservan sus valores

#### Escenario: Mes distinto del mostrado
- Dado el resumen de noviembre en pantalla
- Cuando el dueño cancela una reserva creada en diciembre
- Entonces se vuelve a pedir noviembre y sus valores quedan correctos

### ADM-034: Campo de fecha del panel

Los campos de fecha del panel (la fecha de la "Grilla del Día", la de "Todas las Reservas" y la de "Mis reservas" del jugador) DEBEN usar un campo de fecha con aspecto oscuro, con el icono del calendario visible sobre el fondo oscuro y un botón con el nombre accesible "Abrir calendario" que abre el selector de fechas del navegador. Si el navegador no puede abrirlo, el botón DEBE llevar el foco al campo. El campo NO DEBE mostrar dos iconos de calendario y DEBE permitir escribir la fecha con el teclado. Cambiar la fecha DEBE conservar el comportamiento del requisito de cada pestaña. En "Mis reservas" solo cambia el campo; su filtro no cambia.

Motivo: el icono nativo se veía negro sobre el fondo oscuro y no se distinguía.

#### Escenario: Icono visible
- Dado el campo de fecha de la grilla sobre fondo oscuro
- Cuando se muestra
- Entonces el icono del calendario se ve y hay un solo icono

#### Escenario: Abrir el calendario
- Dado un navegador que permite abrir el selector desde un botón
- Cuando el dueño pulsa "Abrir calendario"
- Entonces se abre el calendario del navegador

#### Escenario: Navegador sin soporte
- Dado un navegador que no puede abrir el selector desde un botón
- Cuando el dueño pulsa "Abrir calendario"
- Entonces el foco pasa al campo y no se produce ningún error

#### Escenario: Escribir con el teclado
- Dado el campo de fecha de la grilla
- Cuando el dueño escribe una fecha con el teclado
- Entonces la grilla pide la agenda de esa fecha (ADM-012)

### ADM-035: Estadísticas del período elegido

El panel DEBE mostrar tarjetas de estadística de un único período, con el mismo formato y los mismos datos que las del resumen del mes (ADM-011: "Recaudación" con su desglose, "Reservas Confirmadas" y "Reservas Canceladas"), con un título que indica el período:

- En la pestaña "Grilla del Día", encima de la grilla, el período es la fecha elegida en el campo de fecha de la grilla (ADM-012, ADM-034): un solo día, con `startDate` igual a `endDate`, y el título "Resumen del día" seguido de esa fecha.
- En la pestaña "Todas las Reservas", debajo del filtro, el período sigue el filtro (ADM-013): en el modo "Día", esa fecha; en el modo "Mes", ese mes (del día 1 al último día); y en el modo "Todas" NO DEBE mostrar tarjetas.

Las tarjetas DEBEN pedir `GET /admin/metrics` y `GET /admin/recaudacion` (ADM-026) con el período mostrado y volver a pedirlos al cambiar la fecha, el modo o el mes. Mientras cargan un período nuevo DEBEN mostrar "..." solo en las tarjetas, sin ocultar la grilla ni el listado. Tras una acción del dueño (ADM-033) DEBEN volver a pedirse sin indicador de carga. Si falla alguno de los dos pedidos, DEBEN mostrar "No se pudo cargar el resumen." con un botón "Reintentar", registrar el error en la consola y conservar los valores mostrados antes; la grilla y el listado siguen disponibles. Los conteos son por fecha de creación de la reserva (ADM-004) y la recaudación por fecha de ingreso del dinero (ADM-026): ambos del período mostrado, no de la fecha del turno.

Motivo: el dueño veía el dinero solo por mes; necesita ver cuánto entró el día que mira en la grilla o el período que filtra en el historial.

#### Escenario: Día de la grilla
- Dado el dueño en la pestaña "Grilla del Día" con la fecha elegida 12 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces encima de la grilla aparecen las tres tarjetas con el título "Resumen del día" y esa fecha, pedidas con `startDate=2026-12-12` y `endDate=2026-12-12`

#### Escenario: Cambio de fecha de la grilla
- Dada la grilla con tarjetas del día 12
- Cuando el dueño elige el día 11 en el campo de fecha
- Entonces las tarjetas muestran "..." hasta recibir los valores del día 11, y la grilla se actualiza según ADM-012

#### Escenario: Filtro Día
- Dado el dueño en "Todas las Reservas" con el filtro "Día" y la fecha 15 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces debajo del filtro aparecen las tarjetas de ese día, pedidas con `startDate=2026-12-15` y `endDate=2026-12-15`, y al cambiar la fecha se vuelven a pedir

#### Escenario: Filtro Mes
- Dado el dueño en "Todas las Reservas" con el filtro "Mes" en diciembre de 2026
- Cuando se muestra la pestaña
- Entonces aparecen las tarjetas de ese mes, pedidas con `startDate=2026-12-01` y `endDate=2026-12-31`, y al avanzar a enero de 2027 se piden con `startDate=2027-01-01` y `endDate=2027-01-31`

#### Escenario: Filtro Todas sin tarjetas
- Dado el dueño en "Todas las Reservas" con el filtro "Todas"
- Cuando se muestra la pestaña
- Entonces no aparecen tarjetas de estadísticas ni se piden las estadísticas de un período (el resumen del mes sigue visible, ADM-011)

#### Escenario: Error con reintento
- Dado que `GET /admin/metrics` o `GET /admin/recaudacion` fallan para el período mostrado
- Cuando se muestran las tarjetas
- Entonces aparece "No se pudo cargar el resumen." con "Reintentar", el error se registra en la consola y la grilla o el listado siguen disponibles; al pulsar "Reintentar" y responder el servidor, las tarjetas muestran los valores y el aviso desaparece

#### Escenario: Actualización tras una acción
- Dada la grilla del día con tarjetas del día en pantalla
- Cuando el dueño registra el cobro en el lugar de una reserva y el servidor responde 200
- Entonces las tarjetas del día se vuelven a pedir sin "..." y reflejan el cobro

## MODIFICADO

### ADM-004: Período de las métricas

El sistema DEBE considerar las reservas cuyo `createdAt` (fecha de creación de la reserva, un instante real) cae, según la hora de `America/Argentina/Buenos_Aires`, entre las `00:00:00.000` de `startDate` y las `23:59:59.999` de `endDate`, ambos extremos incluidos. Con el desfase vigente de esa zona (UTC-3), el período de agosto de 2026 va de `2026-08-01T03:00:00.000Z` a `2026-09-01T02:59:59.999Z`. El resultado NO DEBE depender de la zona horaria del servidor. NO DEBE filtrar por la fecha del turno (`startTime`), por la cancha ni por el estado, con una única excepción: NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual. Las reservas vencidas se EXCLUYEN de las métricas: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador (en particular, NO cuentan en `cancelledCount`), de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`. Este período por `createdAt` rige para los conteos, el detalle y `totalRevenueARS` de `GET /admin/metrics`; la recaudación por fecha de ingreso del dinero se rige por ADM-026.

Motivo: con límites UTC, las reservas creadas entre las 21:00 y las 24:00 del último día local quedaban en el mes siguiente; y la recaudación del panel pasa a imputarse por la fecha de ingreso (ADM-026).
(Previously: los límites del período eran `startDate` a las `00:00:00.000Z` y `endDate` a las `23:59:59.999Z`, en UTC; no distinguía la recaudación por fecha de ingreso.)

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

#### Escenario: Conteos por creación y recaudación por ingreso
- Dada una reserva creada el 28 de noviembre con la seña pagada el 3 de diciembre
- Cuando se consultan las métricas de noviembre y la recaudación de diciembre
- Entonces la reserva se cuenta en noviembre en los conteos y su seña suma en diciembre en `GET /admin/recaudacion`

### ADM-005: Resumen de las métricas

El sistema DEBE responder `period` con `from` y `to` iguales a los parámetros recibidos, y `summary` con `totalBookings` (cantidad de reservas del período, de cualquier estado salvo las vencidas, ADM-004), `confirmedCount` (reservas `CONFIRMED`), `cancelledCount` (reservas `CANCELLED`) y `totalRevenueARS` (calculada según ADM-006). Las reservas `PENDING` y `COMPLETED` cuentan en `totalBookings` pero no en `confirmedCount` ni en `cancelledCount`. Las reservas `EXPIRED` y las `PENDING` vencidas no cuentan en ningún valor. `totalRevenueARS` se conserva en la respuesta por compatibilidad, con el criterio por creación de ADM-006; el panel NO DEBE mostrarlo (la recaudación del panel se rige por ADM-026).

Motivo: `EXPIRED` no es una cancelación y se excluye de las métricas (ADM-004); y la recaudación por fecha de ingreso tiene su propio endpoint.
(Previously: no indicaba que el panel dejara de mostrar `totalRevenueARS`.)

#### Escenario: Conteo por estado
- Dado un período con 2 reservas `CONFIRMED`, 1 `CANCELLED` y 1 `COMPLETED`
- Cuando se consultan las métricas
- Entonces `totalBookings` es 4, `confirmedCount` es 2 y `cancelledCount` es 1

#### Escenario: Reservas vencidas no cuentan
- Dado un período con 2 `CONFIRMED`, 1 `CANCELLED` y 3 `EXPIRED`
- Cuando se consultan las métricas
- Entonces `totalBookings` es 3, `confirmedCount` es 2 y `cancelledCount` es 1

#### Escenario: Período sin reservas
- Dado un período sin reservas creadas
- Cuando se consultan las métricas
- Entonces `summary` tiene los cuatro valores en 0 y `details` es una lista vacía

#### Escenario: Compatibilidad de la respuesta
- Dado un período cualquiera
- Cuando se consultan las métricas
- Entonces `summary` incluye `totalRevenueARS` con el criterio de ADM-006, sin cambios en la forma de la respuesta

### ADM-006: Recaudación de las métricas

El sistema DEBE calcular `totalRevenueARS` como la suma, como número, de lo efectivamente cobrado por las reservas del período (ADM-004, por fecha de creación de la reserva). Para las reservas creadas desde `politica-cobro`, incluidas las cargadas por el dueño (RES-016), y para las anteriores que tengan un cobro en el lugar registrado, DEBE sumar, si están `CONFIRMED` o `COMPLETED`, lo cobrado en línea (pagos aceptados sin reembolso, PAG-026) más el saldo cubierto por el cobro en el lugar (`totalPrice` menos lo cobrado en línea, PAG-030), si está registrado. Una reserva creada desde ese cambio sin pagos ni cobro registrado suma 0. Las reservas creadas antes de ese cambio y sin cobro registrado conservan el criterio anterior: solo si están `CONFIRMED`, suman lo cobrado en línea cuando tienen `depositAmount` y el `totalPrice` cuando no lo tienen. Los pagos con motivo `AMOUNT_MISMATCH` o `DUPLICATE_PAYMENT` no suman. NO DEBE incluir las reservas `CANCELLED`, `EXPIRED` ni `PENDING`. Es la recaudación de las reservas creadas en el período y NO la recaudación por fecha de ingreso del dinero (ADM-026): ambas pueden diferir para el mismo período.

Motivo: dejar claro que este valor se conserva por compatibilidad con su criterio por creación, distinto del de la recaudación por fecha de ingreso.
(Previously: no distinguía este valor de la recaudación por fecha de ingreso, que no existía.)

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

#### Escenario: Distinto de la recaudación por ingreso
- Dada una reserva creada el 28 de noviembre con la seña de 7500 pagada el 3 de diciembre
- Cuando se consultan las métricas de noviembre y la recaudación de noviembre (ADM-026)
- Entonces `totalRevenueARS` suma 7500 y la recaudación por fecha de ingreso de noviembre no suma esa seña

### ADM-008: Listado completo de reservas del dueño

El sistema DEBE devolver con `GET /api/v1/bookings/admin/all` (solo `DUENO`) las reservas del negocio del dueño, de cualquier estado (incluidas las `EXPIRED`, necesarias para gestionar su reembolso), de usuario o de invitado, ordenadas por `startTime` descendente (la más reciente primero), cada una con su cancha completa, su usuario limitado a `id`, `firstName`, `lastName`, `email` y `phone` (`phone` es `null` si la cuenta no tiene teléfono; el usuario es `null` si es una reserva de invitado) y, para las de invitado, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `depositAmount`, `depositStatus` y `refundDue` (PAG-023) y la lista de sus pagos registrados, cada uno con su `id`, `amount`, `isValid`, `refundReason` y `refundedAt` (PAG-026); las reservas con cuenta también incluyen `refundDue` y sus pagos. NO DEBE incluir reservas de otros negocios. NO DEBE exponer la contraseña del usuario, el hash del token de acceso ni el token. Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE listarse con estado `EXPIRED`. La ruta pertenece al módulo de reservas y el control de acceso se rige por `reservas` (RES-017).

El listado PUEDE filtrarse por la fecha del turno con uno de dos parámetros de consulta opcionales y excluyentes: `date` (`YYYY-MM-DD`, una fecha de calendario que exista) devuelve las reservas cuyo `startTime` cae en ese día, de las `00:00:00.000` a las `23:59:59.999` en UTC, y `month` (`YYYY-MM`, con mes de 01 a 12) devuelve las de ese mes, desde el día 1 a las `00:00:00.000` en UTC hasta antes del día 1 del mes siguiente. El filtro se aplica sobre `startTime` (hora de reloj del negocio con rótulo UTC) directamente, como la agenda diaria (RES-013), sin convertir zonas horarias, y conserva el aislamiento por negocio, el orden y todos los estados. Sin parámetros, el listado es el completo, igual que antes. DEBE responder 400, sin devolver reservas, si se envían `date` y `month` juntos, si alguno tiene un formato incorrecto o una fecha inexistente, o si un parámetro se repite. El listado no tiene paginación.

Motivo: el dueño no podía ver un día ni un mes del historial.
(Previously: la ruta no aceptaba parámetros y devolvía siempre todo el historial.)

#### Escenario: Listado ordenado
- Dado un `DUENO` autenticado
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 200 con una lista cuyos `startTime` están en orden descendente, cada reserva con `court.name` y, si tiene cuenta, `user.email`, y sin `user.password`

#### Escenario: Reserva con cuenta y teléfono
- Dado un `DUENO` y una reserva de su negocio de un jugador con teléfono "5491155551234"
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces `user` tiene solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` "5491155551234"

#### Escenario: Cuenta sin teléfono
- Dado un `DUENO` y una reserva de su negocio de una cuenta sin teléfono
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces `user.phone` es `null`

#### Escenario: Reserva de invitado en el listado
- Dado un `DUENO` y una reserva de invitado confirmada de su negocio
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces la reserva figura con `user` nulo, los datos del invitado y `depositStatus`, y sin `accessTokenHash`

#### Escenario: Reserva pendiente vencida
- Dado un `DUENO` y una reserva de invitado `PENDING` con `expiresAt` en el pasado que sigue `PENDING` en la base
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces la reserva figura con estado `EXPIRED`

#### Escenario: Reserva EXPIRED con pago
- Dado un `DUENO` y una reserva `EXPIRED` con un pago con motivo `SLOT_TAKEN` y sin `refundedAt`
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces la reserva figura con `refundDue` `REQUIRED` y ese pago en su lista de pagos con su `refundReason`

#### Escenario: Reservas de otro negocio
- Dados los negocios A y B con reservas cada uno
- Cuando el dueño de A llama a `GET /api/v1/bookings/admin/all`
- Entonces la lista contiene solo reservas de A y ninguna de B

#### Escenario: Usuario sin rol de dueño
- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 401

#### Escenario: Filtro por día
- Dadas reservas de su negocio a las 08:00, a las 23:00 del 15 de diciembre de 2026 y a las 00:00 del 16
- Cuando el dueño llama con `?date=2026-12-15`
- Entonces la lista contiene las dos del 15, incluida la de las 23:00, y no la del 16

#### Escenario: Filtro por mes
- Dadas reservas de su negocio el 1 y el 31 de diciembre de 2026 y el 1 de enero de 2027 a las 00:00
- Cuando el dueño llama con `?month=2026-12`
- Entonces la lista contiene las de diciembre y no la del 1 de enero

#### Escenario: Mes bisiesto
- Dadas reservas el 29 de febrero de 2028 a las 23:00 y el 1 de marzo a las 00:00
- Cuando el dueño llama con `?month=2028-02`
- Entonces la lista contiene la del 29 de febrero y no la del 1 de marzo

#### Escenario: Diciembre a enero
- Dada una reserva del 31 de diciembre de 2026 a las 23:00
- Cuando el dueño llama con `?month=2026-12`
- Entonces la lista la contiene, y con `?month=2027-01` no

#### Escenario: Día sin reservas
- Dado un día sin reservas del negocio
- Cuando el dueño llama con `?date=` de ese día
- Entonces responde 200 con una lista vacía

#### Escenario: Filtro con todos los estados
- Dadas reservas `CANCELLED` y `EXPIRED` del día filtrado
- Cuando el dueño llama con `?date=` de ese día
- Entonces figuran en la lista con su estado

#### Escenario: Día y mes juntos
- Dado un `DUENO` autenticado
- Cuando llama con `?date=2026-12-15&month=2026-12`
- Entonces responde 400 y no se devuelven reservas

#### Escenario: Filtro inválido
- Dado un `DUENO` autenticado
- Cuando llama con `?month=2026-13`, `?date=2026-02-31` o `?date=15/12/2026`
- Entonces responde 400

#### Escenario: Parámetro repetido
- Dado un `DUENO` autenticado
- Cuando llama con `?date=2026-12-15&date=2026-12-16`
- Entonces responde 400

#### Escenario: Filtro de otro negocio
- Dados los negocios A y B con reservas el mismo día
- Cuando el dueño de A llama con `?date=` de ese día
- Entonces la lista contiene solo las de A

#### Escenario: Sin parámetros
- Dado un negocio con reservas en distintos meses
- Cuando el dueño llama sin parámetros
- Entonces la lista contiene todas, igual que antes del cambio

### ADM-011: Tarjetas de métricas del mes

Al montarse, el panel DEBE mostrar el resumen del mes elegido con el selector de mes (ADM-031), inicialmente el mes actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. Para ese mes (del día 1 al último día), DEBE pedir juntos `GET /admin/metrics` y `GET /admin/recaudacion` (ADM-026) y mostrar tres tarjetas de estadística, al mismo nivel (misma altura, y el ícono, la etiqueta y el valor en la misma posición vertical en las tres; el desglose de "Recaudación" queda debajo de esa fila sin desalinear las otras dos): "Recaudación" (el `neto` del `total` de la recaudación por fecha de ingreso, formateado `es-AR` con prefijo `$`, con su desglose "En línea", "En el lugar" y "Devuelto"), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`), estas dos por fecha de creación (ADM-004) del mismo mes. El panel NO DEBE mostrar `totalRevenueARS`. Al cambiar de mes DEBE volver a pedir ambos con el período del mes nuevo. Mientras carga DEBE mostrar "..." y, si no hay valor, 0.

La carga del resumen y la de complejos con sus canchas (`GET /admin/complexes`) DEBEN ser independientes: un fallo de una NO DEBE impedir mostrar la otra. Si falla el resumen, DEBE mostrar el aviso "No se pudo cargar el resumen." con un botón "Reintentar", registrar el error en la consola y conservar los valores mostrados antes; las canchas y la grilla siguen disponibles.

Motivo: la tarjeta de recaudación pasa a la recaudación por fecha de ingreso (ADM-026) con un mes elegible, y un fallo de las métricas vaciaba la lista de canchas sin avisar.
(Previously: pedía solo el mes actual, mostraba `totalRevenueARS` como "Recaudación del Mes", pedía métricas y complejos juntos con `Promise.all`, y ante un fallo de cualquiera no informaba nada y mostraba `$0` y 0.)

#### Escenario: Tarjetas alineadas
- Dado el resumen cargado
- Cuando se ven las tres tarjetas en una pantalla ancha
- Entonces tienen la misma altura y el ícono, la etiqueta y el valor están a la misma altura en las tres, con el desglose de "Recaudación" debajo

#### Escenario: Carga correcta

- Dado un administrador y reservas creadas en el mes en curso, con ingresos en ese mes
- Cuando se monta el panel
- Entonces las tarjetas muestran el neto de la recaudación con su desglose, las confirmadas y las canceladas del `summary` recibido

#### Escenario: Cambio de mes

- Dado el panel con el mes en curso
- Cuando el dueño elige el mes anterior
- Entonces se piden las métricas y la recaudación con el primero y el último día de ese mes y las tres tarjetas se actualizan con "..." mientras cargan

#### Escenario: Falla la carga del resumen

- Dado que `GET /admin/metrics` o `GET /admin/recaudacion` fallan
- Cuando se monta el panel
- Entonces se muestra "No se pudo cargar el resumen." con "Reintentar", el error se registra en la consola y la grilla conserva sus canchas

#### Escenario: Falla la carga de canchas

- Dado que `GET /admin/complexes` falla y el resumen responde bien
- Cuando se monta el panel
- Entonces el resumen se muestra con sus valores

#### Escenario: Reintentar

- Dado el aviso "No se pudo cargar el resumen."
- Cuando el dueño pulsa "Reintentar" y el servidor responde
- Entonces las tarjetas muestran los valores recibidos y el aviso desaparece

#### Escenario: Última noche del mes

- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando se monta el panel
- Entonces pide las métricas y la recaudación con `startDate=2026-08-01` y `endDate=2026-08-31`

#### Escenario: Mes bisiesto

- Dado el mes elegido "febrero de 2028"
- Cuando el panel pide el resumen
- Entonces usa `startDate=2028-02-01` y `endDate=2028-02-29`

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una fila por cada hora de 08:00 a 22:00 y una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida en la fecha elegida (las que devuelve la agenda, RES-013). La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas. Cada celda DEBE mostrar la reserva cuya cancha coincide y cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con la fila, ignorando las reservas `CANCELLED`; si no hay ninguna, DEBE mostrar "Libre" en una cancha activa y "No disponible" en una inactiva. La reserva DEBE mostrar el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), los datos de cobro de ADM-025 y el precio formateado `es-AR`. NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha, y la columna del horario tiene un ancho fijo. Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; y con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba.
(Previously: la celda mostraba "Transferencia" si el medio de pago era `TRANSFER` y "Efectivo" en cualquier otro caso; la tabla tenía un ancho mínimo fijo y sus columnas se repartían según el contenido.)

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

#### Escenario: Muchas canchas

- Dado un negocio con 12 canchas (una inactiva con reservas ese día)
- Cuando se muestra la grilla
- Entonces las 12 columnas de canchas tienen el mismo ancho y la tabla se desplaza en horizontal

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

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el deporte, el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Completada" y `EXPIRED` "Vencida", con un color propio por estado (ámbar para `PENDING`, verde para `CONFIRMED`, rojo para `CANCELLED` y gris para `COMPLETED` y `EXPIRED`). Los rótulos de reembolso de la reserva se rigen por ADM-017. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

La pestaña DEBE ofrecer un filtro con tres modos: "Todas" (modo inicial, sin parámetros, con el listado completo), "Día" (con el campo de fecha de ADM-034, inicialmente el día actual del negocio) y "Mes" (con el selector de mes de ADM-031, inicialmente el mes actual del negocio, sin mes máximo). En los modos "Día" y "Mes" DEBE pedir el listado con `?date=` o `?month=` (ADM-008) y volver a pedirlo al cambiar la fecha o el mes; el filtro es por la fecha del turno y no por la de creación. Si no hay reservas DEBE mostrar un mensaje según el modo: "No hay reservas registradas en el sistema." en "Todas", "No hay reservas para este día." en "Día" y "No hay reservas para este mes." en "Mes".

Motivo: el historial mostraba estados en inglés, pintaba `PENDING` y `COMPLETED` como confirmadas y ofrecía cancelar reservas que el servidor rechaza con 409; y no permitía ver un día o un mes.
(Previously: listaba siempre todo el historial sin filtros y ofrecía "Cancelar" en toda reserva distinta de `CANCELLED`.)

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

#### Escenario: Apertura sin filtro

- Dado un administrador con reservas en varios meses
- Cuando abre la pestaña
- Entonces el modo es "Todas" y se pide el listado sin parámetros

#### Escenario: Filtro por día

- Dado el modo "Todas"
- Cuando el dueño elige "Día" y una fecha
- Entonces se pide `?date=<fecha>` y se listan solo los turnos de esa fecha

#### Escenario: Filtro por mes con meses futuros

- Dado el modo "Mes"
- Cuando el dueño avanza al mes siguiente al actual
- Entonces se pide `?month=` de ese mes y se listan los turnos futuros de ese mes

#### Escenario: Mensajes vacíos por modo

- Dado un día y un mes sin reservas
- Cuando el dueño los consulta en los modos "Día" y "Mes"
- Entonces se muestran "No hay reservas para este día." y "No hay reservas para este mes." respectivamente

#### Escenario: Volver a "Todas"

- Dado el modo "Día" con una fecha elegida
- Cuando el dueño vuelve a "Todas"
- Entonces se pide el listado sin parámetros

### ADM-014: Cancelación desde el historial

Al pulsar "Cancelar" en el historial, el panel DEBE pedir confirmación con "¿Seguro que deseás cancelar este turno como administrador?" y, si se acepta, enviar `PATCH /bookings/admin/:id/status` con `{ status: "CANCELLED" }`. Si el pedido tiene éxito DEBE actualizar la reserva en la lista con la reserva que devuelve el servidor, de modo que su estado, su seña, su reembolso pendiente y sus pagos se vean sin recargar, y volver a pedir el resumen del mes mostrado (ADM-033) en vez de ajustar las tarjetas localmente. Si falla DEBE mostrar el aviso "No se pudo cancelar el turno." sin modificar la lista ni las tarjetas.

Motivo: el ajuste local de las tarjetas fallaba cuando la reserva era de otro mes que el mostrado y no actualizaba la recaudación.
(Previously: ajustaba las tarjetas localmente, con canceladas más uno y, solo si la reserva estaba `CONFIRMED`, confirmadas menos uno.)

#### Escenario: Cancelación confirmada

- Dada una reserva `CONFIRMED` en el historial
- Cuando el administrador acepta la confirmación
- Entonces se envía `status: "CANCELLED"`, la reserva pasa a "Cancelada" en pantalla y las tarjetas se vuelven a pedir al servidor

#### Escenario: Cancelación de una reserva pendiente

- Dada una reserva `PENDING` en el historial
- Cuando el administrador acepta la confirmación
- Entonces las tarjetas se vuelven a pedir al servidor y reflejan sus valores, sin ajuste local

#### Escenario: Reserva de otro mes

- Dado el resumen de un mes distinto del de creación de la reserva
- Cuando el administrador la cancela
- Entonces el resumen mostrado se vuelve a pedir y sus valores son los que devuelve el servidor para ese mes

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

### ADM-024: Política de cobro en el panel

El panel DEBE mostrar la política vigente del negocio y permitir cambiarla entre las tres opciones, mediante ADM-023, solo en la pestaña "Canchas"; NO DEBE mostrarla en las pestañas "Grilla del Día", "Todas las Reservas" ni "Mercado Pago". Cuando la política es online (total online o seña) y el negocio no tiene una conexión de Mercado Pago vigente (NEG-018), DEBE mostrar un aviso visible de que las reservas públicas se rechazan hasta conectar Mercado Pago o elegir pago en el lugar; el aviso NO DEBE impedir el cambio y se muestra donde se muestra la política. Ante un error del servidor DEBE mostrar el `detail` o `message` y conservar la política anterior. Al volver a la pestaña "Canchas" tras conectar o desconectar Mercado Pago, el aviso DEBE reflejar la conexión vigente. El ajuste del porcentaje de seña sigue en ADM-018.

Motivo: la política es una configuración de las canchas; en las demás pestañas ocupaba el lugar de lo que el dueño viene a hacer.
(Previously: la política y su aviso se mostraban en todas las pestañas del panel, para que el aviso se viera al abrirlo.)

#### Escenario: Cambio desde el panel
- Dado un dueño con la política seña
- Cuando, en la pestaña "Canchas", elige pago en el lugar y guarda
- Entonces el panel muestra pago en el lugar

#### Escenario: Visible solo en Canchas
- Dado un dueño en el panel
- Cuando abre la pestaña "Canchas"
- Entonces ve la sección "Política de cobro"; en "Grilla del Día", "Todas las Reservas" y "Mercado Pago" no la ve

#### Escenario: Aviso sin Mercado Pago
- Dado un negocio con política seña y sin conexión vigente
- Cuando el dueño abre la pestaña "Canchas"
- Entonces ve el aviso de que las reservas públicas se rechazan

#### Escenario: Aviso tras conectar Mercado Pago
- Dado un negocio con política seña y sin conexión vigente, con el aviso visible en "Canchas"
- Cuando el dueño conecta Mercado Pago desde la pestaña "Mercado Pago" y vuelve a "Canchas"
- Entonces el aviso ya no aparece

#### Escenario: Sin aviso
- Dado un negocio conectado, o con política pago en el lugar
- Cuando el dueño abre la pestaña "Canchas"
- Entonces no ve el aviso

#### Escenario: Error al guardar
- Dado que el servidor responde un error
- Cuando el dueño cambia la política
- Entonces se muestra el mensaje y la política mostrada es la anterior

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Propósito: agregar la recaudación por fecha de ingreso (`GET /admin/recaudacion`) a lo que describe el dominio.
- ADM-001: la lista de rutas bajo `/api/v1/admin` incluye `GET /recaudacion` (solo `DUENO`, ADM-026); el resto del requisito no cambia.
- Observación 4: sigue vigente (el listado no tiene paginación); aclarar que ahora admite los filtros `date` y `month` (ADM-008).
- Observación 5: marcar como resuelta por `panel-dueno-recaudacion` para la recaudación del panel (ADM-026); los conteos siguen por `createdAt` (ADM-004).
- Observación 6: ya resuelta; no cambia.
- Observación 11: marcar como resuelta por `panel-dueno-recaudacion` (ADM-014 y ADM-033).
- Observación 12: marcar como resuelta por `panel-dueno-recaudacion` (ADM-011).
- Agregar las observaciones 17 a 19 (la 19 ya no remite a la aclaración de la lista "Por día", que se quitó):
  - 17. Cancelar una reserva con el cobro en el lugar registrado hace que ese monto deje de sumar en el día en que se cobró, porque lo cobrado en el lugar exige `CONFIRMED` o `COMPLETED` (ADM-028); el sistema no registra la devolución del efectivo. Un mes ya consultado puede bajar.
  - 18. La fecha de un pago en línea es el instante de su registro por el webhook (`BookingPayment.createdAt`), no la aprobación en Mercado Pago: un pago aprobado cerca de medianoche puede caer el día siguiente si el webhook demora.
  - 19. Una misma reserva puede sumar en dos días (la seña el día del pago y el saldo el día del cobro) y un día o mes puede tener neto negativo cuando se devuelven pagos de períodos anteriores (ADM-026 y ADM-035); el panel ya no lo aclara en una lista por día.
- Evidencia: agregar las referencias de ADM-026 a ADM-035 al implementar.
