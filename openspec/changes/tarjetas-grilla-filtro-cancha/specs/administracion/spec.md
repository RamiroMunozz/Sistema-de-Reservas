# Delta spec: administracion (cambio `tarjetas-grilla-filtro-cancha`)

El dueño ve la "Grilla del Día" como una cuadrícula de filas iguales con una tarjeta compacta de tamaño fijo por reserva, que nunca se deforma por más canchas o reservas que haya; el detalle y el cobro de cada reserva se abren en una ventana accesible; y "Todas las Reservas" se filtra también por cancha, combinado con día o mes. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. El dominio `reservas` no cambia (ver "Indicaciones para el archivo") y `pagos` tampoco.

En esta delta:

- "Chip de estado de cobro" es el único rótulo de una línea con el que la tarjeta de la grilla resume el cobro de la reserva (ADM-025). Sus textos están fijados en ADM-025.
- "Tarjeta" es la representación de una reserva en una celda ocupada de la grilla (ADM-012); "detalle" es la ventana de ADM-045.
- "Fila de la grilla" es una fila horaria de la tabla de ADM-012 (de 08:00 a 22:00).
- "Selector de cancha" es el selector de selección única de "Todas las Reservas" (ADM-013).
- Los pedidos de estadísticas de ADM-035 (`GET /admin/metrics` y `GET /admin/recaudacion`) NO cambian: no reciben `courtId`.

| Requisito | Tramo |
|---|---|
| ADM-008 (`courtId`, 400 y 404) | T1 |
| ADM-013 (selector de cancha y aviso si falla la carga del historial), ADM-035 (título "(todas las canchas)") | T2 |
| ADM-045 (ventana de detalle), ADM-025 (el cobro se opera desde el detalle) y ADM-016 (teléfono en el detalle), en lo que depende de la ventana | T3a |
| ADM-012, ADM-044 (tarjeta compacta, grilla de filas iguales y scroll en dos ejes), ADM-025 (chip) y ADM-016 (qué queda en la tarjeta) | T3b |

Nota de tramos: T3a abre el detalle desde la tarjeta actual, que todavía conserva su contenido; por eso los escenarios de ADM-025 y ADM-016 que exigen que la tarjeta NO muestre el cobro completo ni el teléfono se cumplen recién en T3b. Los escenarios de ADM-045 se verifican en T3a con la tarjeta vigente.

## AGREGADO

### ADM-044: Grilla del día de filas iguales y desplazamiento en dos ejes

La "Grilla del Día" (ADM-012) DEBE mantener todas sus filas con el mismo alto (unos 112 px de alto de contenido más el borde; el criterio es la igualdad entre filas, con una tolerancia de 1 px, y no un valor exacto), y todas sus columnas de canchas con el mismo ancho, con un mínimo de 200 px por cancha. El alto de una fila NO DEBE depender de su contenido: una celda ocupada, una celda "Libre" y una celda "No disponible" miden lo mismo, y una tarjeta NO DEBE cambiar el alto de su fila ni el ancho de su columna, cualquiera sea la reserva (de invitado, con cuenta, carga manual del dueño, `PENDING` vigente, `CONFIRMED` o `COMPLETED`), la longitud del nombre del titular o de la cancha, el monto o la cantidad de acciones disponibles.

La tarjeta DEBE mostrar su contenido en bloques de una sola línea cada uno: el nombre del titular, el chip de estado de cobro (ADM-025), el precio y las acciones. Un texto más largo que su espacio NO DEBE partirse en una segunda línea ni hacer crecer la tarjeta: DEBE recortarse con puntos suspensivos y su texto completo DEBE estar disponible como `title` y en el detalle (ADM-045). Las acciones (ADM-012) DEBEN permanecer siempre visibles y no pueden quedar recortadas por un nombre o un chip largos. La reserva `COMPLETED` DEBE verse atenuada, sin cambiar sus dimensiones, y conserva el chip.

La grilla DEBE desplazarse en los dos ejes dentro de un único contenedor con alto máximo (nunca mayor que el alto de la ventana del navegador): cuando las filas o las columnas no caben, el contenedor se desplaza y la página no crece con él. Durante el desplazamiento, el encabezado de canchas DEBE quedar fijo arriba, la columna del horario DEBE quedar fija a la izquierda (ADM-012) y la esquina entre ambos DEBE quedar fija en los dos ejes. El encabezado, la columna del horario y la esquina DEBEN tener fondo opaco: las celdas que pasan por debajo no se ven a través de ellos. Ningún otro elemento dentro de la grilla DEBE tener su propio desplazamiento.

Motivo: la celda ocupada no tenía alto propio (de ~70 px a ~285 px según la reserva), por lo que las filas quedaban de alturas muy distintas y las tarjetas vecinas, dispares; y el encabezado de canchas se perdía al desplazarse en vertical.

#### Escenario: Todas las filas del mismo alto
- Dado un negocio con 12 canchas (una inactiva con reservas ese día) y reservas de todas las variantes: invitado con seña y cobro en el lugar, con cuenta con saldo, `COMPLETED` con cobro, `PENDING` vigente y carga manual del dueño, en horas distintas
- Cuando se muestra la grilla
- Entonces las 15 filas miden lo mismo, con una diferencia máxima de 1 px entre ellas

#### Escenario: Celdas libres y no disponibles
- Dada una fila con una celda ocupada, una "Libre" y una "No disponible" (cancha inactiva)
- Cuando se muestra la grilla
- Entonces las tres celdas tienen el mismo alto y la fila mide lo mismo que las demás (tolerancia de 1 px)

#### Escenario: La tarjeta no cambia el alto de la fila
- Dada una fila de la grilla sin reservas, con su alto medido
- Cuando se carga en ella una reserva de invitado `CONFIRMED` con seña pagada, teléfono y nombre largo
- Entonces la fila sigue midiendo lo mismo (tolerancia de 1 px) y las filas vecinas no cambian de alto

#### Escenario: Nombre del titular largo
- Dada una reserva cuyo titular tiene un nombre y un apellido más largos que la tarjeta
- Cuando se muestra la grilla
- Entonces el nombre se recorta en una línea con puntos suspensivos, su texto completo está en el `title` y las acciones de la tarjeta siguen visibles

#### Escenario: Chip largo
- Dada una reserva con seña y saldo de siete cifras ("Seña $1.500.000 · Saldo $3.500.000")
- Cuando se muestra la grilla
- Entonces el chip ocupa una sola línea, se recorta con puntos suspensivos si no entra, su texto completo está en el `title` y el alto de la tarjeta no cambia

#### Escenario: Nombre de cancha largo
- Dada una cancha con un nombre más largo que su columna
- Cuando se muestra la grilla
- Entonces el encabezado lo recorta, no ensancha la columna y su texto completo está disponible como título (ADM-012)

#### Escenario: Reserva jugada
- Dada una reserva `COMPLETED` con cobro
- Cuando se muestra la grilla
- Entonces la tarjeta se ve atenuada, conserva el chip, y mide lo mismo que las demás

#### Escenario: Encabezado fijo al desplazar en vertical
- Dada una grilla más alta que su contenedor
- Cuando el dueño se desplaza hacia abajo hasta la fila de las 22:00
- Entonces el encabezado de canchas sigue visible arriba, opaco, y las celdas pasan por debajo sin verse a través de él

#### Escenario: Esquina fija
- Dada una grilla con más columnas y filas de las que caben
- Cuando el dueño se desplaza hacia la derecha y hacia abajo
- Entonces la esquina entre el encabezado y la columna del horario permanece en su lugar, por encima de ambos, sin transparencia

#### Escenario: Un único contenedor de desplazamiento
- Dada una grilla con 12 canchas
- Cuando se desplaza en cualquiera de los dos ejes
- Entonces se mueve un único contenedor y ninguna tarjeta ni celda tiene su propio desplazamiento

#### Escenario: Alto máximo del contenedor
- Dada la grilla de 15 filas (unos 1.700 px) en una ventana de alto menor
- Cuando se muestra la pestaña
- Entonces el contenedor de la grilla no supera el alto de la ventana y la página no se alarga con las filas

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 375 píxeles
- Cuando se muestra la grilla y se desplaza
- Entonces las filas siguen midiendo lo mismo entre sí (tolerancia de 1 px), cada cancha conserva su ancho mínimo de 200 px y el encabezado y la columna del horario siguen fijos y opacos

#### Escenario: Pocas canchas
- Dado un negocio con 1 o 2 canchas
- Cuando se muestra la grilla en una pantalla ancha
- Entonces las filas miden lo mismo entre sí (tolerancia de 1 px) y las columnas de canchas se reparten el ancho disponible por igual (ADM-012)

### ADM-045: Ventana de detalle de la reserva de la grilla

El panel DEBE abrir una ventana de detalle de la reserva al tocar su tarjeta en la "Grilla del Día" (con el mouse, o con el teclado mediante `Enter` o `Espacio` estando la tarjeta enfocada, para lo cual la tarjeta DEBE poder recibir foco). Los botones de la tarjeta (contacto, "Marcar como jugado", "Desmarcar jugado" y "Cancelar turno") NO DEBEN abrir el detalle: actúan por sí solos.

La ventana DEBE ser un diálogo modal accesible:

- Tiene `role="dialog"` y `aria-modal="true"`, y un nombre accesible que identifica al titular y a la reserva (por ejemplo, "Detalle de la reserva de <titular>").
- Al abrirse, el foco pasa a un elemento de la ventana. Mientras está abierta, el foco queda atrapado en ella: con `Tab` desde el último elemento enfocable pasa al primero y con `Shift+Tab` desde el primero pasa al último; el contenido de detrás NO DEBE recibir foco ni clics.
- Se cierra con la tecla `Esc` y con un botón de cierre con nombre accesible ("Cerrar"). Al cerrarse, el foco DEBE volver a la tarjeta que la abrió.
- Cerrar la ventana sin haber ejecutado una acción NO DEBE enviar ningún pedido ni cambiar ningún dato.

La ventana DEBE mostrar, de la reserva: el nombre completo del titular (sin recortar) con la marca de invitado (ADM-016) si corresponde, la cancha, la fecha y la hora del turno en UTC, el estado, el precio, el teléfono del titular con el botón de contacto y el mismo enlace de ADM-016 (sin teléfono ni botón cuando la reserva no tiene teléfono o su titular es el propio dueño autenticado), y los datos de cobro de ADM-025: la seña o el monto cobrado en línea, el saldo pendiente y el medio de cobro final ("Efectivo", "Mercado Pago" o "Sin registrar"), con el texto "En línea / Saldo / medio", y, si hay un cobro en el lugar, "Cobrado en el lugar (<medio>) el dd/mm/aaaa hh:mm hs" con la fecha y la hora del negocio de su registro. DEBE ofrecer allí "Registrar cobro", el cambio de medio y "Borrar cobro", con las reglas, confirmaciones y mensajes de error de ADM-025. Tras una operación de cobro con respuesta correcta, la ventana DEBE permanecer abierta y mostrar los datos devueltos por el servidor, la tarjeta de la grilla DEBE reflejarlos sin recargar la página y las estadísticas se actualizan según ADM-033; ante un error, la ventana DEBE mostrar el `detail` o `message` y conservar lo anterior.

La ventana de detalle NO DEBE ofrecer "Marcar como jugado", "Desmarcar jugado" ni "Cancelar turno": esas acciones quedan en la tarjeta (RES-022).

Motivo: con la tarjeta de tamaño fijo (ADM-044) ya no entra el teléfono ni los datos de cobro con sus botones; el detalle los conserva a un toque y es accesible con teclado y lector de pantalla.

#### Escenario: Abrir con el mouse
- Dada una reserva en la grilla
- Cuando el dueño toca la tarjeta
- Entonces se abre la ventana de detalle con `role="dialog"`, `aria-modal="true"` y un nombre accesible que incluye el nombre del titular

#### Escenario: Abrir con el teclado
- Dada una tarjeta enfocada con el teclado
- Cuando el dueño presiona `Enter` (o `Espacio`)
- Entonces se abre la ventana de detalle

#### Escenario: Los botones de la tarjeta no abren el detalle
- Dada una reserva `CONFIRMED` en la grilla
- Cuando el dueño pulsa "Marcar como jugado", "Cancelar turno" o el botón de contacto de la tarjeta
- Entonces se ejecuta esa acción y la ventana de detalle no se abre

#### Escenario: Foco atrapado
- Dada la ventana de detalle abierta
- Cuando el dueño presiona `Tab` varias veces, y luego `Shift+Tab` desde el primer elemento
- Entonces el foco recorre solo los elementos de la ventana, vuelve del último al primero con `Tab` y del primero al último con `Shift+Tab`, y nunca llega al contenido de detrás

#### Escenario: Cierre con Esc y devolución del foco
- Dada la ventana abierta desde la tarjeta de una reserva
- Cuando el dueño presiona `Esc`
- Entonces la ventana se cierra, el foco queda en esa tarjeta y no se envió ningún pedido

#### Escenario: Cierre con el botón
- Dada la ventana abierta
- Cuando el dueño pulsa "Cerrar"
- Entonces la ventana se cierra, el foco vuelve a la tarjeta y nada cambia

#### Escenario: Cerrar sin acción
- Dada la ventana abierta con una reserva con saldo pendiente
- Cuando el dueño la cierra sin pulsar ningún botón de cobro
- Entonces la reserva conserva su saldo, su medio y su estado

#### Escenario: Contenido de una reserva de invitado
- Dada una reserva de invitado `CONFIRMED` de 1000 con seña pagada de 300, saldo 700 y teléfono "5491155551234"
- Cuando se abre el detalle
- Entonces muestra el nombre completo, la marca de invitado, el teléfono "5491155551234" con el botón de contacto (enlace que empieza con `https://wa.me/5491155551234?text=`), la seña de 300, el saldo de 700, "Sin registrar" y "Registrar cobro"

#### Escenario: Cobro en el lugar registrado
- Dada una reserva con cobro de 700 registrado en efectivo el 15 de diciembre de 2026 a las 18:30 (hora del negocio)
- Cuando se abre el detalle
- Entonces dice "Cobrado en el lugar (Efectivo) el 15/12/2026 18:30 hs", saldo 0 y ofrece cambiar el medio y "Borrar cobro"

#### Escenario: Registrar el cobro desde el detalle
- Dada la ventana de una reserva `CONFIRMED` con saldo de 700
- Cuando el dueño elige "Registrar cobro" y el medio efectivo, y el servidor responde 200
- Entonces la ventana sigue abierta y muestra saldo 0, medio "Efectivo" y la fecha y hora del cobro, y la tarjeta de la grilla muestra el chip "Pagada" sin recargar la página

#### Escenario: Error del servidor al cobrar
- Dada la ventana con una reserva con saldo pendiente
- Cuando el dueño registra el cobro y el servidor responde un error con un `detail`
- Entonces la ventana muestra ese `detail`, sigue abierta y conserva el saldo y el chip anteriores

#### Escenario: Borrar el cobro desde el detalle
- Dada la ventana de una reserva con cobro en el lugar registrado
- Cuando el dueño pulsa "Borrar cobro" y acepta la confirmación
- Entonces la ventana vuelve a mostrar el saldo pendiente, "Sin registrar" y "Registrar cobro", y la tarjeta muestra "Saldo $<saldo>"

#### Escenario: Reserva sin teléfono o del propio dueño
- Dada una reserva con cuenta cuyo `user.phone` es `null`, o una carga manual del dueño autenticado
- Cuando se abre el detalle
- Entonces no muestra teléfono ni botón de contacto

#### Escenario: Reserva pendiente
- Dada una reserva `PENDING` vigente
- Cuando se abre el detalle
- Entonces muestra la seña o el monto en línea como pendiente y no ofrece "Registrar cobro" (ADM-025)

#### Escenario: Texto completo de lo recortado
- Dada una reserva cuyo nombre de titular está recortado en la tarjeta
- Cuando se abre el detalle
- Entonces el nombre se muestra completo

## MODIFICADO

### ADM-008: Listado completo de reservas del dueño

El sistema DEBE devolver con `GET /api/v1/bookings/admin/all` (solo `DUENO`) las reservas del negocio del dueño, de cualquier estado (incluidas las `EXPIRED`, necesarias para gestionar su reembolso), de usuario o de invitado, ordenadas por `startTime` descendente (la más reciente primero), cada una con su cancha completa, su usuario limitado a `id`, `firstName`, `lastName`, `email` y `phone` (`phone` es `null` si la cuenta no tiene teléfono; el usuario es `null` si es una reserva de invitado) y, para las de invitado, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `depositAmount`, `depositStatus` y `refundDue` (PAG-023) y la lista de sus pagos registrados, cada uno con su `id`, `amount`, `isValid`, `refundReason` y `refundedAt` (PAG-026); las reservas con cuenta también incluyen `refundDue` y sus pagos. NO DEBE incluir reservas de otros negocios. NO DEBE exponer la contraseña del usuario, el hash del token de acceso ni el token. Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE listarse con estado `EXPIRED`. La ruta pertenece al módulo de reservas y el control de acceso se rige por `reservas` (RES-017).

El listado PUEDE filtrarse por la fecha del turno con uno de dos parámetros de consulta opcionales y excluyentes: `date` (`YYYY-MM-DD`, una fecha de calendario que exista) devuelve las reservas cuyo `startTime` cae en ese día, de las `00:00:00.000` a las `23:59:59.999` en UTC, y `month` (`YYYY-MM`, con mes de 01 a 12) devuelve las de ese mes, desde el día 1 a las `00:00:00.000` en UTC hasta antes del día 1 del mes siguiente. El filtro se aplica sobre `startTime` (hora de reloj del negocio con rótulo UTC) directamente, como la agenda diaria (RES-013), sin convertir zonas horarias, y conserva el aislamiento por negocio, el orden y todos los estados. Sin parámetros, el listado es el completo, igual que antes. DEBE responder 400, sin devolver reservas, si se envían `date` y `month` juntos, si alguno tiene un formato incorrecto o una fecha inexistente, o si un parámetro se repite. El listado no tiene paginación.

El listado PUEDE filtrarse además por cancha con el parámetro de consulta opcional `courtId` (un UUID), combinable con `date` o con `month` (la exclusión entre `date` y `month` se conserva). Con `courtId` el listado devuelve solo las reservas de esa cancha, de cualquier estado, con el mismo orden y el mismo contenido; con `courtId` solo, devuelve todo el historial de esa cancha. La cancha DEBE buscarse por su id y por el negocio del token a la vez (el negocio sale siempre del token, nunca del cliente): si la cancha pertenece a otro negocio o no existe, DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin devolver reservas. Una cancha del propio negocio es válida aunque esté inactiva. DEBE responder 400 con la lista `errors` que contiene el campo `courtId`, sin devolver reservas, si `courtId` no es un UUID válido o si el parámetro se repite. Las reservas de otras canchas del negocio NO DEBEN figurar.

Motivo: el dueño no podía ver un día ni un mes del historial, ni las reservas de una sola cancha.
(Previously: la ruta aceptaba solo `date` y `month` y no se podía filtrar por cancha; `courtId` no era un parámetro.)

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

#### Escenario: Día y mes juntos con cancha
- Dado un `DUENO` autenticado y una cancha de su negocio
- Cuando llama con `?courtId=<id de la cancha>&date=2026-12-15&month=2026-12`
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

#### Escenario: Solo la cancha
- Dado un negocio con las canchas 1 y 2, y reservas de ambas en distintos días y meses, de varios estados
- Cuando el dueño llama con `?courtId=<id de la cancha 1>`
- Entonces la lista contiene todas las reservas de la cancha 1, de cualquier estado y fecha, ordenadas por `startTime` descendente, y ninguna de la cancha 2

#### Escenario: Cancha y día
- Dadas reservas de las canchas 1 y 2 el 15 de diciembre de 2026 y otra de la cancha 1 el 16
- Cuando el dueño llama con `?courtId=<id de la cancha 1>&date=2026-12-15`
- Entonces la lista contiene solo la reserva de la cancha 1 del 15

#### Escenario: Cancha y mes
- Dadas reservas de las canchas 1 y 2 en diciembre de 2026 y otra de la cancha 1 el 1 de enero de 2027
- Cuando el dueño llama con `?courtId=<id de la cancha 1>&month=2026-12`
- Entonces la lista contiene solo las de la cancha 1 de diciembre

#### Escenario: Cancha inactiva propia
- Dada una cancha inactiva del negocio con reservas
- Cuando el dueño llama con `?courtId=<id de esa cancha>`
- Entonces responde 200 con sus reservas

#### Escenario: Cancha sin reservas
- Dada una cancha del negocio sin reservas en el período filtrado
- Cuando el dueño llama con su `courtId`
- Entonces responde 200 con una lista vacía

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B, y una cancha de B con reservas
- Cuando el dueño de A llama con `?courtId=<id de la cancha de B>`
- Entonces responde 404 con "Cancha no encontrada" y no devuelve reservas de B

#### Escenario: Cancha inexistente
- Dado un `DUENO` autenticado y un UUID que no corresponde a ninguna cancha
- Cuando llama con `?courtId=<ese UUID>`
- Entonces responde 404 con "Cancha no encontrada", la misma respuesta que para una cancha de otro negocio

#### Escenario: Identificador de cancha inválido
- Dado un `DUENO` autenticado
- Cuando llama con `?courtId=abc`
- Entonces responde 400 con `errors` que contiene el campo `courtId`

#### Escenario: Cancha repetida
- Dado un `DUENO` autenticado
- Cuando llama con `?courtId=<id 1>&courtId=<id 2>`
- Entonces responde 400 con `errors` que contiene el campo `courtId` y no devuelve reservas

#### Escenario: Cancha de otro negocio con filtro de fecha
- Dados los negocios A y B con reservas el mismo día
- Cuando el dueño de A llama con `?courtId=<id de la cancha de B>&date=` de ese día
- Entonces responde 404 y no devuelve reservas de B

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una fila por cada hora de 08:00 a 22:00 y una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida en la fecha elegida (las que devuelve la agenda, RES-013). La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas. Cada celda DEBE mostrar la reserva cuya cancha coincide y cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con la fila, ignorando las reservas `CANCELLED`; si no hay ninguna, DEBE mostrar "Libre" en una cancha activa y "No disponible" en una inactiva. La reserva DEBE mostrarse como una tarjeta compacta de tamaño fijo (ADM-044) con: el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la marca de invitado cuando corresponde (ADM-016), un único chip de estado de cobro (ADM-025), el precio formateado `es-AR` y, a un clic, las acciones de contacto (ADM-016), "Marcar como jugado" o "Desmarcar jugado" (el mismo botón, en el mismo lugar de la tarjeta, según el estado de la reserva) y "Cancelar turno" (RES-022). Tocar la tarjeta abre el detalle de la reserva (ADM-045). La tarjeta NO DEBE mostrar el teléfono, el medio de cobro, la fecha del cobro ni botones de cobro, que están en el detalle, y NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha de 200 px, y la columna del horario tiene un ancho fijo. Todas las filas tienen el mismo alto (ADM-044). Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento; el desplazamiento vertical y el encabezado fijo se rigen por ADM-044. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba; y la celda ocupada, sin alto propio, hacía que las filas y las tarjetas vecinas midieran distinto.
(Previously: la celda mostraba nombre, los datos de cobro completos de ADM-025 y el precio; el ancho mínimo por cancha era de 176 px y las filas tenían el alto de su contenido; la celda libre era más baja que la ocupada.)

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

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el deporte, el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Completada" y `EXPIRED` "Vencida", con un color propio por estado (ámbar para `PENDING`, verde para `CONFIRMED`, rojo para `CANCELLED` y gris para `COMPLETED` y `EXPIRED`). Los rótulos de reembolso de la reserva se rigen por ADM-017. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

La pestaña DEBE ofrecer un filtro con tres modos: "Todas" (modo inicial, sin parámetros, con el listado completo), "Día" (con el campo de fecha de ADM-034, inicialmente el día actual del negocio) y "Mes" (con el selector de mes de ADM-031, inicialmente el mes actual del negocio, sin mes máximo). En los modos "Día" y "Mes" DEBE pedir el listado con `?date=` o `?month=` (ADM-008) y volver a pedirlo al cambiar la fecha o el mes; el filtro es por la fecha del turno y no por la de creación.

La pestaña DEBE ofrecer además un selector de cancha, de selección única, junto al filtro. Su opción inicial y por defecto es "Todas las canchas", que no envía `courtId`. DEBE ofrecer todas las canchas del negocio, activas e inactivas (las inactivas con el rótulo "(inactiva)" junto al nombre), y, cuando el negocio tiene más de un complejo, el nombre del complejo en el rótulo de cada cancha. Al elegir una cancha DEBE volver a pedir el listado con `?courtId=` (ADM-008) y combinarlo con el modo vigente: con "Todas" pide solo `?courtId=`, con "Día" agrega `date=` y con "Mes" agrega `month=`. La cancha elegida se conserva al cambiar entre los modos "Todas", "Día" y "Mes" y al cambiar la fecha o el mes, y se vuelve a pedir el listado al cambiar la cancha. Si no se pudo cargar la lista de canchas, el selector DEBE informarlo con el aviso "No se pudieron cargar las canchas." en vez de quedar vacío sin explicación, conservando la opción "Todas las canchas", y el historial DEBE seguir funcionando sin el filtro por cancha. Las filas siguen siendo filas, con las mismas columnas.

Si no hay reservas DEBE mostrar un mensaje según el modo y la cancha. Con "Todas las canchas": "No hay reservas registradas en el sistema." en "Todas", "No hay reservas para este día." en "Día" y "No hay reservas para este mes." en "Mes". Con una cancha elegida, el mensaje DEBE nombrarla: "No hay reservas registradas para <cancha>." en "Todas", "No hay reservas de <cancha> para este día." en "Día" y "No hay reservas de <cancha> para este mes." en "Mes".

Si falla el pedido de `GET /bookings/admin/all` (error de servidor, o el 404 de una cancha que ya no existe), la lista DEBE mostrar el aviso "No se pudieron cargar las reservas." y NO DEBE seguir mostrando las reservas del filtro anterior, para que no parezcan las del filtro nuevo. El aviso se quita al iniciar un pedido nuevo, y al volver a cambiar el filtro (modo, fecha, mes o cancha) el listado se vuelve a pedir.

Motivo: el historial mostraba estados en inglés, pintaba `PENDING` y `COMPLETED` como confirmadas y ofrecía cancelar reservas que el servidor rechaza con 409; no permitía ver un día o un mes del historial; y con muchas canchas el dueño no podía ver el historial de una sola.
(Previously: el historial se filtraba solo por día o por mes, sin selector de cancha, y los mensajes de lista vacía no nombraban una cancha; si fallaba la carga, el error solo iba a la consola y quedaba en pantalla la lista anterior.)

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
- Entonces el modo es "Todas", el selector dice "Todas las canchas" y se pide el listado sin parámetros

#### Escenario: Filtro por día

- Dado el modo "Todas"
- Cuando el dueño elige "Día" y una fecha
- Entonces se pide `?date=<fecha>` y se listan solo los turnos de esa fecha

#### Escenario: Filtro por mes con meses futuros

- Dado el modo "Mes"
- Cuando el dueño avanza al mes siguiente al actual
- Entonces se pide `?month=` de ese mes y se listan los turnos futuros de ese mes

#### Escenario: Mensajes vacíos por modo

- Dado un día y un mes sin reservas, con "Todas las canchas"
- Cuando el dueño los consulta en los modos "Día" y "Mes"
- Entonces se muestran "No hay reservas para este día." y "No hay reservas para este mes." respectivamente

#### Escenario: Volver a "Todas"

- Dado el modo "Día" con una fecha elegida y "Todas las canchas"
- Cuando el dueño vuelve a "Todas"
- Entonces se pide el listado sin parámetros

#### Escenario: Opciones del selector de cancha

- Dado un negocio con un complejo, dos canchas activas y una inactiva
- Cuando el dueño abre el selector de cancha
- Entonces ofrece "Todas las canchas" (seleccionada), las dos activas y la inactiva con el rótulo "(inactiva)", sin repetir el nombre del complejo

#### Escenario: Selector con varios complejos

- Dado un negocio con dos complejos, cada uno con canchas
- Cuando el dueño abre el selector de cancha
- Entonces el rótulo de cada cancha incluye el nombre de su complejo

#### Escenario: Filtrar por cancha en el modo "Todas"

- Dado el modo "Todas" con reservas de las canchas 1 y 2
- Cuando el dueño elige la cancha 1
- Entonces se pide `?courtId=<id de la cancha 1>` y se listan solo las reservas de esa cancha

#### Escenario: Cancha combinada con día

- Dado el modo "Día" con una fecha elegida
- Cuando el dueño elige la cancha 1
- Entonces se pide `?date=<fecha>&courtId=<id de la cancha 1>` y se listan solo los turnos de esa cancha en esa fecha

#### Escenario: Cancha combinada con mes

- Dado el modo "Mes" con un mes elegido
- Cuando el dueño elige la cancha 1
- Entonces se pide `?month=<mes>&courtId=<id de la cancha 1>` y se listan solo los turnos de esa cancha en ese mes

#### Escenario: La cancha se conserva al cambiar de modo o de fecha

- Dada la cancha 1 elegida en el modo "Día"
- Cuando el dueño cambia al modo "Mes" y luego avanza al mes siguiente
- Entonces el selector sigue en la cancha 1 y los pedidos incluyen `courtId` de esa cancha

#### Escenario: Volver a "Todas las canchas"

- Dada la cancha 1 elegida
- Cuando el dueño elige "Todas las canchas"
- Entonces se pide el listado sin `courtId`

#### Escenario: Cancha inactiva

- Dada una cancha inactiva con reservas
- Cuando el dueño la elige en el selector
- Entonces se listan sus reservas

#### Escenario: Lista vacía con cancha elegida

- Dada la cancha "Cancha 3" sin reservas en el período filtrado
- Cuando el dueño la elige en los modos "Todas", "Día" y "Mes"
- Entonces se muestran "No hay reservas registradas para Cancha 3.", "No hay reservas de Cancha 3 para este día." y "No hay reservas de Cancha 3 para este mes." respectivamente

#### Escenario: Error al cargar las canchas

- Dado que `GET /admin/complexes` falla
- Cuando el dueño abre "Todas las Reservas"
- Entonces el selector muestra "No se pudieron cargar las canchas." con solo la opción "Todas las canchas" y el historial se muestra sin filtro por cancha

#### Escenario: Falla la carga del historial

- Dado que el pedido de `GET /bookings/admin/all` falla
- Cuando termina
- Entonces la lista muestra "No se pudieron cargar las reservas.", no muestra las reservas del filtro anterior, y al volver a cambiar el filtro se vuelve a pedir

### ADM-016: Reservas de invitado en el panel

El panel `AdminDashboard` DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", las reservas de invitado con una marca de invitado, el nombre y el apellido del invitado (en lugar del usuario), su teléfono y, cuando la reserva tiene monto en línea, el estado de ese pago (`depositStatus`: pendiente, pagado o reembolsado) y el monto. El estado y el monto en línea DEBEN mostrarse del mismo modo en las reservas con cuenta que lo tengan. Una reserva sin monto en línea NO DEBE mostrar un estado de seña. DEBE ofrecer un botón de contacto que abra un enlace `https://wa.me/<teléfono>?text=<mensaje>`, con el teléfono reducido a solo dígitos y un mensaje armado y codificado en URL que incluya al menos el nombre del titular, la cancha, y la fecha y la hora del turno en UTC. NO DEBE usar la API de WhatsApp Business (DP-13). Las reservas con cuenta se muestran según ADM-012 y ADM-013, sin marca de invitado y, cuando el usuario tiene teléfono, DEBEN mostrar además ese teléfono y el mismo botón de contacto; sin teléfono NO DEBEN mostrar teléfono ni botón. En una reserva cuyo titular es el propio dueño autenticado (RES-016), el panel NO DEBE mostrar teléfono ni botón de contacto. Una reserva `PENDING` vencida o `EXPIRED` NO DEBE aparecer en la grilla (RES-013). En "Todas las Reservas" una reserva `EXPIRED` DEBE mostrarse con el estado "Vencida" y sin el botón "Cancelar" (ADM-013).

En la "Grilla del Día", la tarjeta (ADM-012) conserva la marca de invitado, el nombre del titular y el botón de contacto, que DEBE tener un nombre accesible que identifique la acción y al titular (por ejemplo, "Contactar por WhatsApp a <titular>"); el estado y el monto de la seña se reflejan en el chip de estado de cobro (ADM-025), y el teléfono, el estado de la seña y su monto en línea completo se muestran en el detalle (ADM-045). La tarjeta NO DEBE mostrar el teléfono. "Todas las Reservas" no cambia: sigue mostrando el teléfono, el estado de la seña y el monto en cada fila.

Motivo: las reservas con cuenta también pueden tener seña o pago total, y las de pago en el lugar no tienen ninguno; y la tarjeta compacta de la grilla no tiene lugar para el teléfono.
(Previously: la celda de la grilla mostraba el teléfono, el estado y el monto de la seña junto a la marca de invitado y el nombre.)

#### Escenario: Reserva de invitado en la grilla
- Dada una reserva de invitado `CONFIRMED` con seña pagada de 300 sobre un total de 1000 a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la tarjeta muestra la marca de invitado, su nombre, el chip "Seña $300 · Saldo $700" y el botón de contacto, y no muestra su teléfono, que figura en el detalle

#### Escenario: Reserva con cuenta con seña
- Dada una reserva con cuenta `PENDING` vigente con `depositAmount` 300
- Cuando se muestra en la grilla
- Entonces la tarjeta muestra el chip "Pendiente de pago" y el detalle muestra el monto de 300 como pendiente

#### Escenario: Invitado con pago en el lugar
- Dada una reserva de invitado `CONFIRMED` sin monto en línea
- Cuando se muestra en el panel
- Entonces no figura ningún estado de seña: en la grilla el chip no dice "Seña" y en el historial no hay estado de seña

#### Escenario: Enlace de contacto
- Dado un invitado con `guestPhone` "5491155551234"
- Cuando el administrador pulsa el botón de contacto, en la tarjeta o en el detalle
- Entonces se abre un enlace que empieza con `https://wa.me/5491155551234?text=` y contiene el mensaje codificado

#### Escenario: Nombre accesible del contacto
- Dada una tarjeta con botón de contacto de la reserva de "María Gómez"
- Cuando se inspecciona el botón
- Entonces su nombre accesible identifica la acción de contactar por WhatsApp y a "María Gómez"

#### Escenario: Reserva con cuenta
- Dada una reserva de un jugador con teléfono "5491155551234"
- Cuando se muestra en la grilla y en el historial
- Entonces figura sin marca de invitado, con su nombre y un botón de contacto cuyo enlace empieza con `https://wa.me/5491155551234?text=`, y su teléfono figura en el historial y en el detalle de la grilla

#### Escenario: Teléfono guardado con símbolos
- Dada una reserva con cuenta cuyo usuario tiene un teléfono anterior guardado como "+54 9 11 5555-1234"
- Cuando el administrador pulsa el botón de contacto
- Entonces el enlace empieza con `https://wa.me/5491155551234?text=`

#### Escenario: Cuenta sin teléfono
- Dada una reserva con cuenta cuyo `user.phone` es `null`
- Cuando se muestra el panel
- Entonces se muestra como en ADM-012 y ADM-013, sin teléfono ni botón de contacto, tampoco en el detalle

#### Escenario: Carga manual del propio dueño
- Dada una reserva cuyo usuario es el dueño autenticado y ese dueño tiene teléfono
- Cuando se muestra en la grilla, en el detalle y en el historial
- Entonces no se muestran teléfono ni botón de contacto

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` vigente
- Cuando se muestra el panel
- Entonces en la grilla la tarjeta muestra el chip "Pendiente de pago" y el botón de contacto, y el detalle muestra la seña pendiente

#### Escenario: Reserva vencida en el historial
- Dada una reserva `EXPIRED` en "Todas las Reservas"
- Cuando se muestra el historial
- Entonces figura como "Vencida", sin botón "Cancelar" y no aparece en la grilla del día

### ADM-025: Cobro y medio final en el panel

El panel DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", para cada reserva `CONFIRMED` o `COMPLETED` (PAG-032): la seña o el monto cobrado en línea, si lo hay, el saldo pendiente y el medio de cobro final ("Efectivo", "Mercado Pago" o "Sin registrar"). En las reservas `CONFIRMED` o `COMPLETED` con saldo pendiente DEBE ofrecer "Registrar cobro", que pide elegir el medio (efectivo o Mercado Pago), sin campo de monto, e invoca PAG-030. En las que tienen un cobro en el lugar DEBE permitir cambiar el medio y borrar el cobro, esto último con confirmación (PAG-031). El registro del cobro NO DEBE marcar la reserva como jugada, ni marcarla DEBE registrar el cobro. Tras una respuesta correcta DEBE reflejar los datos devueltos por el servidor sin recargar la página; ante un error DEBE mostrar el `detail` o `message` y conservar lo anterior.

En "Todas las Reservas" esos datos y esas operaciones se muestran en la fila de la reserva, a la vista. En la "Grilla del Día" la tarjeta (ADM-012) NO DEBE mostrar esos datos completos ni los botones de cobro: DEBE mostrar un único chip de estado de cobro y los datos completos y las operaciones de cobro (registrar, cambiar el medio y borrar) DEBEN estar en el detalle de la reserva (ADM-045). El chip DEBE ocupar una sola línea, DEBE mostrarse en las reservas `PENDING` vigentes, `CONFIRMED` y `COMPLETED` de la grilla, y DEBE tener exactamente estos textos, con los montos formateados `es-AR` con prefijo `$`:

| Situación de la reserva | Texto del chip |
|---|---|
| `PENDING` vigente | "Pendiente de pago" |
| Seña pagada en línea de `X` y saldo `Y` mayor que 0 | "Seña $X · Saldo $Y" |
| Sin seña pagada en línea y saldo `Y` mayor que 0 | "Saldo $Y" |
| Saldo 0, ya sea cobrado en línea o en el lugar | "Pagada" |

El chip NO DEBE mostrar el medio de cobro ni la fecha del cobro: esos datos figuran solo en el detalle. Una reserva `COMPLETED` DEBE conservar el chip. El chip DEBE reflejar los datos que devuelve el servidor tras una operación de cobro, sin recargar la página. La tarjeta NO DEBE ofrecer un botón "Cobrar": cobrar, cambiar y borrar el cobro se hacen desde el detalle.

Motivo: el dueño marca el cobro en la cancha y necesita ver con qué medio se pagó cada reserva; y la tarjeta compacta de la grilla (ADM-044) resume el cobro y lo opera desde el detalle para no cambiar de tamaño.
(Previously: la grilla mostraba los datos de cobro completos y los botones de cobro dentro de cada celda; ahora la tarjeta muestra un chip resumido y el cobro se opera desde el detalle. "Todas las Reservas" no cambia.)

#### Escenario: Registrar el saldo
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300 en la grilla
- Cuando el dueño abre su detalle y registra el cobro en efectivo
- Entonces el detalle muestra saldo 0 y medio "Efectivo", la tarjeta pasa del chip "Seña $300 · Saldo $700" a "Pagada" y la reserva sigue sin estar marcada como jugada

#### Escenario: Registrar el saldo en el historial
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300 en "Todas las Reservas"
- Cuando el dueño registra el cobro en efectivo desde la fila
- Entonces la fila muestra saldo 0 y medio "Efectivo", y la reserva sigue sin estar marcada como jugada

#### Escenario: Sin saldo pendiente
- Dada una reserva con el total pagado en línea
- Cuando se muestra en el panel
- Entonces el historial y el detalle de la grilla indican "Mercado Pago" y no ofrecen "Registrar cobro", y la tarjeta muestra "Pagada"

#### Escenario: Corregir el medio
- Dada una reserva con cobro registrado en efectivo
- Cuando el dueño lo cambia a Mercado Pago, desde el detalle en la grilla o desde la fila en el historial
- Entonces la reserva muestra "Mercado Pago" en el detalle o en la fila, y la tarjeta conserva el chip "Pagada"

#### Escenario: Borrar el cobro
- Dada una reserva con cobro registrado, de 1000 sin seña
- Cuando el dueño lo borra y confirma, desde el detalle o desde la fila
- Entonces vuelve a mostrar saldo pendiente, "Sin registrar" y "Registrar cobro", y en la grilla la tarjeta muestra "Saldo $1.000"

#### Escenario: Reserva anterior al cambio
- Dada una reserva `COMPLETED` anterior al cambio, sin pagos ni cobro
- Cuando se muestra en el historial
- Entonces figura "Sin registrar" y ofrece "Registrar cobro"

#### Escenario: Estados sin cobro
- Dada una reserva `PENDING`, `CANCELLED` o `EXPIRED`
- Cuando se muestra en el panel
- Entonces no ofrece "Registrar cobro" ni correcciones, y si es una `PENDING` vigente de la grilla su tarjeta muestra el chip "Pendiente de pago"

#### Escenario: Chip con seña pagada y saldo
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300
- Cuando se muestra en la grilla
- Entonces el chip dice "Seña $300 · Saldo $700"

#### Escenario: Chip sin seña con saldo
- Dada una reserva `CONFIRMED` de 1000 sin seña pagada en línea, cobrable en el lugar
- Cuando se muestra en la grilla
- Entonces el chip dice "Saldo $1.000"

#### Escenario: Chip de reserva pagada
- Dada una reserva con el total pagado en línea, y otra con el saldo cobrado en el lugar
- Cuando se muestran en la grilla
- Entonces ambas muestran el chip "Pagada", sin el medio de cobro ni la fecha

#### Escenario: Chip de una reserva jugada
- Dada una reserva `COMPLETED` con saldo cobrado
- Cuando se muestra en la grilla
- Entonces la tarjeta se ve atenuada y el chip dice "Pagada"

#### Escenario: El chip no muestra el medio ni la fecha
- Dada una reserva con cobro en el lugar registrado en efectivo el 15/12/2026
- Cuando se muestra su tarjeta
- Entonces el chip no contiene "Efectivo", "Mercado Pago" ni la fecha, que figuran en el detalle

#### Escenario: Sin botón de cobro en la tarjeta
- Dada una reserva `CONFIRMED` con saldo pendiente en la grilla
- Cuando se muestra su tarjeta
- Entonces no hay botón "Cobrar" ni "Registrar cobro" en la tarjeta, y "Registrar cobro" está en el detalle

#### Escenario: Error al registrar el cobro desde el detalle
- Dado el detalle de una reserva con saldo pendiente
- Cuando el servidor responde un error con un `detail` al registrar el cobro
- Entonces el detalle muestra ese `detail` y la tarjeta conserva el chip anterior

### ADM-035: Estadísticas del período elegido

El panel DEBE mostrar tarjetas de estadística de un único período: "Recaudación" (el `neto` del `total` de `GET /admin/recaudacion`, formateado `es-AR` con prefijo `$`, con su desglose "En línea", "En el lugar" y "Devuelto" debajo), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`) de `GET /admin/metrics`, al mismo nivel (misma altura, y el ícono, la etiqueta y el valor en la misma posición vertical en las tres; el desglose queda debajo de esa fila sin desalinear las otras dos), con un título que indica el período. El panel NO DEBE mostrar `totalRevenueARS`. Mientras cargan DEBE mostrar "..." y, si no hay valor, 0. Las tarjetas son operativas y por eso se mantienen en "Grilla del Día" y en "Todas las Reservas"; no se muestran en "Estadísticas" (ADM-040):

- En la pestaña "Grilla del Día", encima de la grilla, el período es la fecha elegida en el campo de fecha de la grilla (ADM-012, ADM-034): un solo día, con `startDate` igual a `endDate`, y el título "Resumen del día" seguido de esa fecha.
- En la pestaña "Todas las Reservas", debajo del filtro, el período sigue el filtro (ADM-013): en el modo "Día", esa fecha; en el modo "Mes", ese mes (del día 1 al último día); y en el modo "Todas" NO DEBE mostrar tarjetas.

Las tarjetas DEBEN pedir `GET /admin/metrics` y `GET /admin/recaudacion` (ADM-026) con el período mostrado y volver a pedirlos al cambiar la fecha, el modo o el mes. Mientras cargan un período nuevo DEBEN mostrar "..." solo en las tarjetas, sin ocultar la grilla ni el listado. Tras una acción del dueño (ADM-033) DEBEN volver a pedirse sin indicador de carga. Si falla alguno de los dos pedidos, DEBEN mostrar "No se pudo cargar el resumen." con un botón "Reintentar", registrar el error en la consola y conservar los valores mostrados antes; la grilla y el listado siguen disponibles. Los conteos son por fecha de creación de la reserva (ADM-004) y la recaudación por fecha de ingreso del dinero (ADM-026): ambos del período mostrado, no de la fecha del turno.

Las tarjetas son siempre de todo el negocio: NO DEBEN filtrarse por la cancha elegida en el selector de "Todas las Reservas" (ADM-013), y sus pedidos NO DEBEN incluir `courtId`. Cuando hay una cancha elegida en ese selector, el título de las tarjetas DEBE agregar "(todas las canchas)" al título del período, para que el dueño no confunda su alcance; sin una cancha elegida ("Todas las canchas") y en la "Grilla del Día" el título no lo lleva.

Motivo: el dueño veía el dinero solo por mes; necesita ver cuánto entró el día que mira en la grilla o el período que filtra en el historial; y con una cancha elegida en el historial las tarjetas podían confundirse con estadísticas de esa cancha.
(Previously: las tarjetas no distinguían el alcance cuando el historial se filtraba por cancha, porque ese filtro no existía; el título solo indicaba el período.)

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
- Entonces no aparecen tarjetas de estadísticas ni se piden las estadísticas de un período (el dueño ve el mes en la pestaña "Estadísticas", ADM-039), también con una cancha elegida

#### Escenario: Error con reintento
- Dado que `GET /admin/metrics` o `GET /admin/recaudacion` fallan para el período mostrado
- Cuando se muestran las tarjetas
- Entonces aparece "No se pudo cargar el resumen." con "Reintentar", el error se registra en la consola y la grilla o el listado siguen disponibles; al pulsar "Reintentar" y responder el servidor, las tarjetas muestran los valores y el aviso desaparece

#### Escenario: Actualización tras una acción
- Dada la grilla del día con tarjetas del día en pantalla
- Cuando el dueño registra el cobro en el lugar de una reserva y el servidor responde 200
- Entonces las tarjetas del día se vuelven a pedir sin "..." y reflejan el cobro

#### Escenario: Cancha elegida en el modo "Día"
- Dado el dueño en "Todas las Reservas" con el filtro "Día" (15 de diciembre de 2026) y la cancha 1 elegida
- Cuando se muestra la pestaña
- Entonces las tarjetas son de todo el negocio, se piden con `startDate=2026-12-15` y `endDate=2026-12-15` y sin `courtId`, y su título agrega "(todas las canchas)"

#### Escenario: Cancha elegida en el modo "Mes"
- Dado el dueño en "Todas las Reservas" con el filtro "Mes" (diciembre de 2026) y la cancha 1 elegida
- Cuando se muestra la pestaña
- Entonces las tarjetas se piden con `startDate=2026-12-01` y `endDate=2026-12-31`, sin `courtId`, con el título "(todas las canchas)", mientras la lista muestra solo la cancha 1

#### Escenario: Sin cancha elegida
- Dado el dueño en "Todas las Reservas" con el filtro "Día" y "Todas las canchas"
- Cuando se muestran las tarjetas
- Entonces su título no incluye "(todas las canchas)"

#### Escenario: Cambiar la cancha no repite el pedido de estadísticas
- Dadas las tarjetas del día 15 en pantalla con "Todas las canchas"
- Cuando el dueño elige la cancha 1
- Entonces el listado se vuelve a pedir con `courtId`, las tarjetas conservan sus valores y su título pasa a incluir "(todas las canchas)"

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `edicion-canchas`, `politica-cobro` y `panel-dueno-recaudacion`.
- ADM-008, ADM-012, ADM-013, ADM-016, ADM-025 y ADM-035: en la spec vigente cada requisito se reemplaza completo por su bloque MODIFICADO de esta delta (texto, línea "Motivo", línea "(Previously: ...)" y todos los escenarios).
- ADM-044 y ADM-045: se agregan después de ADM-043, antes de "Fuera de alcance". Los números se confirmaron contra el último ID vigente (ADM-043).
- Propósito: agregar que la grilla del día tiene filas y tarjetas de tamaño fijo con detalle accesible, y que el historial se filtra por cancha.
- ADM-014: sin cambios (la cancelación desde el historial no depende de la cancha elegida; la lista se actualiza igual con el filtro de cancha vigente).
- ADM-001 y ADM-017: sin cambios.
- Dominio `reservas`: RES-022 NO se modifica en este cambio. Sus acciones ("Marcar como jugado", "Desmarcar jugado" y "Cancelar turno") siguen en la grilla, a un clic y con el mismo comportamiento (RES-014); que ahora vivan en la tarjeta y no en una celda con datos de cobro, y que no abran el detalle, lo cubren ADM-012 y ADM-045. Sus escenarios ("la celda ofrece ...") siguen siendo verdaderos con la tarjeta.
- Dominio `pagos`: sin cambios (PAG-030 a PAG-032).
- Observación 4: aclarar que el listado admite además el filtro `courtId` (ADM-008) y sigue sin paginación.
- Agregar las observaciones 23 a 25 (las últimas vigentes son 1 a 22):
  - 23. El chip de estado de cobro de la tarjeta (ADM-025) resume el cobro con cuatro textos fijos y no muestra el medio ni la fecha del cobro: "Pagada" no distingue si se cobró en línea o en el lugar; esa distinción está solo en el detalle (ADM-045). Cobrar desde la grilla cuesta ahora tres clics (tarjeta, "Registrar cobro" y medio) en lugar de dos; se decidió no agregar un botón "Cobrar" a la tarjeta.
  - 24. El modal de carga de un turno manual de la grilla no tiene `role="dialog"` ni `aria-modal`, ni trampa de foco; solo el detalle de ADM-045 cumple esos criterios. Pendiente para un cambio posterior.
  - 25. Con una cancha elegida en "Todas las Reservas", las tarjetas de estadísticas siguen siendo de todo el negocio (ADM-035) y solo el título lo aclara; las estadísticas por cancha (`/admin/metrics` y `/admin/recaudacion` con `courtId`) quedan para un cambio posterior. La "Grilla del Día" tampoco se filtra por cancha.
- Evidencia: agregar las referencias de ADM-044 y ADM-045 al implementar.
