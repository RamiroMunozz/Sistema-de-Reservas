# Spec: administracion

## Propósito

Describe el comportamiento vigente del área de administración (incluye la recaudación por fecha de ingreso del dinero, `GET /admin/recaudacion`, ADM-026, y las estadísticas de turnos y ocupación por fecha del turno, `GET /admin/ocupacion`, ADM-036; la grilla del día tiene filas y tarjetas de tamaño fijo con un detalle accesible en una ventana, ADM-044 y ADM-045, y el historial del dueño se filtra también por cancha, ADM-008 y ADM-013; el dueño edita el horario de cada cancha y la grilla del día muestra los turnos reales de cada cancha, ADM-012, ADM-046 y ADM-047): la protección de las rutas `/api/v1/admin`, las métricas de reservas (`GET /admin/metrics`), el listado completo de reservas para el administrador (`GET /bookings/admin/all`) y el panel `AdminDashboard` del frontend. El alta y la modificación de canchas, la operación de reservas y la autenticación se documentan en `canchas`, `reservas` y `autenticacion`, y aquí solo se referencian. El dueño bloquea y libera turnos desde la grilla del día, con un modo de selección y una barra flotante (ADM-012 y ADM-048 a ADM-051). Estado actual: multi-tenant; cada dueño administra solo los datos de su negocio (ADM-019). El dueño consulta y edita el nombre y la dirección de su negocio (ADM-052 a ADM-055) y la barra de navegación tiene un menú desplegable por rol (ADM-056 a ADM-058). La interfaz tiene cinco temas y un estilo sobrio común (ADM-059 y ADM-060): el dueño elige el de su negocio (ADM-061 y ADM-062) y lo ven todas las personas en las páginas de un negocio (la página pública de turnos, la reserva de invitado y el panel); las pantallas sin negocio (ingreso, registro, "Mis reservas", la raíz mientras redirige y las de la plataforma) usan siempre "Oscuro". La "caché del tema" es el último tema conocido que guarda el navegador para pintar sin esperar a la API, y nunca es una preferencia de la persona. El dueño y los empleados con acceso usan el panel según sus accesos (ADM-067); la pestaña "Configuración" y la sección "Empleados" son solo del dueño (ADM-066 y ADM-068).

## Requisitos

### ADM-001: Protección del router de administración

El sistema DEBE exigir token válido en todas las rutas bajo `/api/v1/admin` y el rol y el permiso que fije la matriz de AUT-040: `DUENO` o `EMPLEADO` para los complejos y la consulta del negocio; `DUENO` o `EMPLEADO` con `ADMINISTRAR_CANCHAS` para las canchas, y con `VER_ESTADISTICAS` para `GET /metrics`, `GET /recaudacion` y `GET /ocupacion`; y solo `DUENO` para las demás. DEBE responder 401 sin token válido y 403 con "No tienes los permisos necesarios para realizar esta acción" a un usuario con un rol no permitido o a un empleado sin el permiso. Todas las operaciones de estas rutas DEBEN actuar sobre el negocio de la cuenta (NEG-010). La verificación del token y del rol se rige por `autenticacion` (AUT-008 y AUT-009); las rutas de canchas, por `canchas` (CAN-009 a CAN-011).

Motivo: el control deja de ser uno solo para todo el router.
(Previously: todas las rutas exigían el rol `DUENO`.)

#### Escenario: Usuario sin rol de dueño
- Dado un token con rol `JUGADOR`
- Cuando llama a `GET /api/v1/admin/metrics`
- Entonces responde 403 con `detail` "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: SUPER_ADMIN
- Dado un token con rol `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/admin/metrics`
- Entonces responde 403 con el mismo `detail`

#### Escenario: Dueño
- Dado un token con rol `DUENO`
- Cuando llama a `GET /api/v1/admin/metrics` con fechas válidas
- Entonces responde 200 con un cuerpo que incluye `summary`

#### Escenario: Empleado sin el permiso
- Dado un token de un empleado activo sin `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/metrics`
- Entonces responde 403 con el mismo `detail`

#### Escenario: Empleado en una ruta solo del dueño
- Dado un token de un empleado activo con los seis permisos
- Cuando llama a `GET /api/v1/admin/politica-cobro`
- Entonces responde 403 con el mismo `detail`

#### Escenario: Sin token
- Dado un pedido sin encabezado `Authorization`
- Cuando llama a cualquier ruta bajo `/api/v1/admin`
- Entonces responde 401 antes de evaluar el rol

### ADM-002: Consulta de métricas

El sistema DEBE devolver con `GET /api/v1/admin/metrics` (`DUENO`, o `EMPLEADO` con `VER_ESTADISTICAS`, AUT-042) un resumen y un detalle de las reservas del período indicado por los parámetros de consulta `startDate` y `endDate`, ambos obligatorios, respondiendo 200. El resumen (`summary`), el detalle (`details`) y la recaudación DEBEN calcularse únicamente con las reservas del negocio de quien consulta; las reservas de otros negocios NO DEBEN contarse, figurar ni sumar.

Motivo: el dueño puede dar acceso a las estadísticas.
(Previously: la consulta era solo del `DUENO`.)

#### Escenario: Consulta con período válido
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-08-01&endDate=2026-08-31`
- Entonces responde 200 con `period`, `summary` y `details`

#### Escenario: Falta un parámetro
- Dado un `DUENO` autenticado
- Cuando envía solo `startDate`
- Entonces responde 400 con `errors` que indica el campo `endDate`

#### Escenario: Solo reservas del negocio propio
- Dados los negocios A y B, con 2 reservas `CONFIRMED` en A y 3 en B creadas en el período
- Cuando el dueño de A consulta las métricas del período
- Entonces `totalBookings` y `confirmedCount` son 2, `details` solo contiene reservas de A y `totalRevenueARS` suma solo lo cobrado en A

#### Escenario: Negocio sin reservas
- Dado un dueño cuyo negocio no tiene reservas en el período, mientras otro negocio sí las tiene
- Cuando consulta las métricas
- Entonces `summary` tiene los cuatro valores en 0 y `details` es una lista vacía

#### Escenario: Empleado con el permiso
- Dado un empleado de A con `VER_ESTADISTICAS`
- Cuando consulta un período válido
- Entonces responde 200 solo con datos de A

#### Escenario: Empleado sin el permiso
- Dado un empleado sin `VER_ESTADISTICAS`
- Cuando consulta las métricas
- Entonces responde 403 sin datos

### ADM-003: Validación de las fechas de métricas

El sistema DEBE aceptar `startDate` y `endDate` solo con el formato `YYYY-MM-DD` (cuatro dígitos, guion, dos dígitos, guion, dos dígitos) y con una fecha de calendario que exista (incluido el 29 de febrero solo en años bisiestos). DEBE responder 400 con el `detail` "Los datos enviados no cumplen con el formato requerido." y la lista `errors` con el campo inválido (`startDate` o `endDate`) si el valor no cumple el formato o corresponde a una fecha que no existe. Para el formato incorrecto el mensaje del campo es "Formato YYYY-MM-DD". NO DEBE desbordar una fecha inexistente al mes siguiente ni dejar que llegue a la consulta de la base de datos (no debe haber respuesta 500). La validación NO verifica que `startDate` sea anterior o igual a `endDate`.

Motivo: una fecha con formato válido pero inexistente (`2026-02-31`) se desbordaba en silencio al mes siguiente y las métricas usaban otro rango sin avisar, y una con mes o día fuera de rango (`2026-13-01`) producía `Invalid Date` (observación 9).

#### Escenario: Formato inválido
- Dado un `DUENO` autenticado
- Cuando envía `startDate=01/08/2026&endDate=2026-08-31`
- Entonces responde 400 con `errors` que contiene `field` `startDate` y `message` "Formato YYYY-MM-DD"

#### Escenario: Día inexistente del mes
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-02-31&endDate=2026-03-31`
- Entonces responde 400 con `errors` que contiene el campo `startDate`, y no se consulta la base de datos

#### Escenario: Mes inexistente
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-08-01&endDate=2026-13-01`
- Entonces responde 400 con `errors` que contiene el campo `endDate`, y no se consulta la base de datos

#### Escenario: Día mayor que 31
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-02-32&endDate=2026-03-31`
- Entonces responde 400 con `errors` que contiene el campo `startDate`

#### Escenario: 29 de febrero en año no bisiesto
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-02-29&endDate=2026-03-31`
- Entonces responde 400 con `errors` que contiene el campo `startDate`

#### Escenario: 29 de febrero en año bisiesto
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2028-02-29&endDate=2028-03-31`
- Entonces la validación lo acepta y responde 200 con `period.from` "2028-02-29"

#### Escenario: Período válido con fechas límite del mes
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-08-01&endDate=2026-08-31`
- Entonces responde 200 con `period`, `summary` y `details` (ADM-002)

#### Escenario: Rango invertido
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-08-31&endDate=2026-08-01`
- Entonces la validación lo acepta y el período, que no puede contener reservas, produce un resumen con todos los contadores en cero

### ADM-004: Período de las métricas

El sistema DEBE considerar las reservas cuyo `createdAt` (fecha de creación de la reserva, un instante real) cae, según la hora de `America/Argentina/Buenos_Aires`, entre las `00:00:00.000` de `startDate` y las `23:59:59.999` de `endDate`, ambos extremos incluidos. Con el desfase vigente de esa zona (UTC-3), el período de agosto de 2026 va de `2026-08-01T03:00:00.000Z` a `2026-09-01T02:59:59.999Z`. El resultado NO DEBE depender de la zona horaria del servidor. NO DEBE filtrar por la fecha del turno (`startTime`), por la cancha ni por el estado, con dos excepciones: NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual, ni los bloqueos de turnos (estado `BLOCKED`, RES-045), que no son reservas. Las reservas vencidas se EXCLUYEN de las métricas: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador (en particular, NO cuentan en `cancelledCount`), de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`. Los bloqueos se EXCLUYEN igual: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador, tengan la fecha de creación que tengan. Este período por `createdAt` rige para los conteos, el detalle y `totalRevenueARS` de `GET /admin/metrics`; la recaudación por fecha de ingreso del dinero se rige por ADM-026.

Motivo: con límites UTC, las reservas creadas entre las 21:00 y las 24:00 del último día local quedaban en el mes siguiente; la recaudación del panel pasa a imputarse por la fecha de ingreso (ADM-026); y el bloqueo de turnos no es una reserva y no debe contar en las estadísticas (decisión 2).
(Previously: los límites del período eran `startDate` a las `00:00:00.000Z` y `endDate` a las `23:59:59.999Z`, en UTC; no distinguía la recaudación por fecha de ingreso; la única excepción al filtro por estado eran las reservas vencidas.)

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

#### Escenario: Bloqueos creados dentro del período

- Dados 5 bloqueos creados dentro del período, de turnos de cualquier fecha
- Cuando se consultan las métricas
- Entonces no se cuentan en `totalBookings`, no figuran en `details` y no suman a `confirmedCount`, `cancelledCount` ni `totalRevenueARS`: el resultado es el mismo que sin ellos

#### Escenario: Bloqueos entre reservas

- Dado un período con 2 reservas `CONFIRMED`, 1 `CANCELLED` y 3 bloqueos
- Cuando se consultan las métricas
- Entonces `totalBookings` es 3, `confirmedCount` es 2 y `cancelledCount` es 1

### ADM-005: Resumen de las métricas

El sistema DEBE responder `period` con `from` y `to` iguales a los parámetros recibidos, y `summary` con `totalBookings` (cantidad de reservas del período, de cualquier estado salvo las vencidas y los bloqueos, ADM-004), `confirmedCount` (reservas `CONFIRMED`), `cancelledCount` (reservas `CANCELLED`) y `totalRevenueARS` (calculada según ADM-006). Las reservas `PENDING` y `COMPLETED` cuentan en `totalBookings` pero no en `confirmedCount` ni en `cancelledCount`. Las reservas `EXPIRED` y las `PENDING` vencidas no cuentan en ningún valor, y los bloqueos (estado `BLOCKED`) tampoco. `totalRevenueARS` se conserva en la respuesta por compatibilidad, con el criterio por creación de ADM-006; el panel NO DEBE mostrarlo (la recaudación del panel se rige por ADM-026).

Motivo: `EXPIRED` no es una cancelación y se excluye de las métricas (ADM-004); la recaudación por fecha de ingreso tiene su propio endpoint; y el bloqueo de turnos no es una reserva (decisión 2).
(Previously: no indicaba que el panel dejara de mostrar `totalRevenueARS`; no mencionaba los bloqueos.)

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

#### Escenario: Período con solo bloqueos
- Dado un período con solo bloqueos creados
- Cuando se consultan las métricas
- Entonces `summary` tiene los cuatro valores en 0 y `details` es una lista vacía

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

### ADM-007: Detalle de las métricas

El sistema DEBE devolver en `details` una entrada por cada reserva del período, con `id`, `court` (nombre de la cancha), `sport`, `status`, `price` (número) y `startTime`. NO DEBE incluir datos del usuario, `paymentMethod` ni un orden garantizado.

#### Escenario: Contenido de una entrada
- Dada una reserva del período
- Cuando se consultan las métricas
- Entonces su entrada en `details` contiene `id`, `court`, `sport`, `status`, `price` y `startTime`, y no contiene `user` ni `userId`

#### Escenario: Incluye todos los estados
- Dado un período con reservas `CANCELLED` y `CONFIRMED`
- Cuando se consultan las métricas
- Entonces `details` incluye ambas

### ADM-008: Listado completo de reservas del dueño

El sistema DEBE devolver con `GET /api/v1/bookings/admin/all` (`DUENO`, o `EMPLEADO` con `VER_RESERVAS`, AUT-042) las reservas del negocio de quien consulta, de cualquier estado (incluidas las `EXPIRED`, necesarias para gestionar su reembolso, salvo los bloqueos de turnos, estado `BLOCKED`, RES-045, que no son reservas y no figuran con ningún filtro), de usuario o de invitado, ordenadas por `startTime` descendente (la más reciente primero), cada una con su cancha completa, su usuario limitado a `id`, `firstName`, `lastName`, `email` y `phone` (`phone` es `null` si la cuenta no tiene teléfono o si la reserva la cargó el personal, y `email` es `null` si la cuenta fue eliminada, RES-049; el usuario es `null` si es una reserva de invitado) y, para las de invitado, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `depositAmount`, `depositStatus` y `refundDue` (PAG-023) y la lista de sus pagos registrados, cada uno con su `id`, `amount`, `isValid`, `refundReason` y `refundedAt` (PAG-026); las reservas con cuenta también incluyen `refundDue` y sus pagos. NO DEBE incluir reservas de otros negocios. NO DEBE exponer la contraseña del usuario, el hash del token de acceso ni el token. Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE listarse con estado `EXPIRED`. La ruta pertenece al módulo de reservas y el control de acceso se rige por `reservas` (RES-017).

El listado PUEDE filtrarse por la fecha del turno con uno de dos parámetros de consulta opcionales y excluyentes: `date` (`YYYY-MM-DD`, una fecha de calendario que exista) devuelve las reservas cuyo `startTime` cae en ese día, de las `00:00:00.000` a las `23:59:59.999` en UTC, y `month` (`YYYY-MM`, con mes de 01 a 12) devuelve las de ese mes, desde el día 1 a las `00:00:00.000` en UTC hasta antes del día 1 del mes siguiente. El filtro se aplica sobre `startTime` (hora de reloj del negocio con rótulo UTC) directamente, como la agenda diaria (RES-013), sin convertir zonas horarias, y conserva el aislamiento por negocio, el orden y todos los estados. Sin parámetros, el listado es el completo, igual que antes. DEBE responder 400, sin devolver reservas, si se envían `date` y `month` juntos, si alguno tiene un formato incorrecto o una fecha inexistente, o si un parámetro se repite. El listado no tiene paginación.

El listado PUEDE filtrarse además por cancha con el parámetro de consulta opcional `courtId` (un UUID), combinable con `date` o con `month` (la exclusión entre `date` y `month` se conserva). Con `courtId` el listado devuelve solo las reservas de esa cancha, de cualquier estado, con el mismo orden y el mismo contenido; con `courtId` solo, devuelve todo el historial de esa cancha. La cancha DEBE buscarse por su id y por el negocio del token a la vez (el negocio sale siempre del token, nunca del cliente): si la cancha pertenece a otro negocio o no existe, DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin devolver reservas. Una cancha del propio negocio es válida aunque esté inactiva. DEBE responder 400 con la lista `errors` que contiene el campo `courtId`, sin devolver reservas, si `courtId` no es un UUID válido o si el parámetro se repite. Las reservas de otras canchas del negocio NO DEBEN figurar.

Motivo: el empleado con ese acceso consulta el historial; y el teléfono del personal no es un contacto del cliente.
(Previously: solo lo consultaba el `DUENO` y `phone` era siempre el de la cuenta.)

#### Escenario: Listado ordenado
- Dado un `DUENO` autenticado
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 200 con una lista cuyos `startTime` están en orden descendente, cada reserva con `court.name` y, si tiene cuenta, `user.email`, y sin `user.password`

#### Escenario: Listado para un empleado
- Dado un empleado activo de A con `VER_RESERVAS`
- Cuando llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 200 con las reservas de A, sin ninguna de otro negocio

#### Escenario: Empleado sin el permiso
- Dado un empleado activo sin `VER_RESERVAS`
- Cuando llama a `GET /api/v1/bookings/admin/all`, con o sin filtros
- Entonces responde 403 y no recibe reservas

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
- Cuando el dueño o un empleado de A llama a `GET /api/v1/bookings/admin/all`
- Entonces la lista contiene solo reservas de A y ninguna de B

#### Escenario: Usuario sin rol del personal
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

#### Escenario: Bloqueos fuera del listado

- Dado un negocio con reservas y con bloqueos de turnos (estado `BLOCKED`)
- Cuando el dueño llama a `GET /api/v1/bookings/admin/all` sin parámetros, con `?date=`, con `?month=` o con `?courtId=` que los cubren
- Entonces la lista no contiene ningún bloqueo

### ADM-009: Acceso al panel en el frontend

El frontend DEBE exponer el panel en la ruta `/admin` envuelta en `ProtectedRoute` que admite los roles `DUENO` y `EMPLEADO`: mientras carga la sesión muestra un indicador de carga, sin sesión redirige a `/login` conservando la ubicación de origen, y con una sesión de otro rol redirige a `/`. La `Navbar` DEBE mostrar el enlace "Panel Canchero" a `/admin` solo si el rol del usuario es `DUENO` o `EMPLEADO`: en línea por encima de `md` y dentro del menú desplegable por debajo (ADM-056 y ADM-057). La `Navbar` DEBE mostrar el nombre del negocio que corresponde a la pantalla (NEG-029). Esta protección es de interfaz; la protección efectiva es la de ADM-001 y AUT-040.

Motivo: el empleado usa el mismo panel. Se quita la comparación del rol sin distinguir mayúsculas: el frontend compara de forma exacta y descarta una sesión guardada con otra escritura del rol (AUT-012), de modo que no se puede observar.
(Previously: la ruta y el enlace eran solo para el `DUENO`, y el rol se describía como comparado sin distinguir mayúsculas.)

#### Escenario: Usuario sin rol del personal
- Dado un usuario autenticado con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando navega a `/admin`
- Entonces se lo redirige a `/` y no ve el enlace "Panel Canchero"

#### Escenario: Sin sesión
- Dado un visitante sin sesión
- Cuando navega a `/admin`
- Entonces se lo redirige a `/login`

#### Escenario: Dueño
- Dado un usuario con rol `DUENO` o `EMPLEADO`
- Cuando navega a `/admin`
- Entonces ve el panel y el enlace "Panel Canchero" en la `Navbar`

#### Escenario: Dueño por debajo de `md`
- Dado un usuario con rol `DUENO` o `EMPLEADO` y un ancho de 360 px
- Cuando abre el menú desplegable
- Entonces ve "Panel Canchero" dentro del menú y no en la barra

#### Escenario: Nombre del negocio en el panel
- Dado un dueño o un empleado del negocio "Cancha Sur"
- Cuando abre `/admin`
- Entonces la `Navbar` muestra "Cancha Sur" (NEG-029)

### ADM-010: Estructura del panel de administración

La página `AdminDashboard` DEBE mostrar el encabezado "Panel Administrativo" y las pestañas que corresponden al rol y a los accesos (ADM-067): para el dueño, en este orden, "Estadísticas" (ADM-039), "Grilla del Día" (activa al abrir, salvo el caso de ADM-022), "Canchas", "Todas las Reservas" y "Configuración" (ADM-066). La página NO DEBE mostrar un resumen del mes sobre las pestañas (ADM-011). La pestaña "Canchas" se rige por `canchas` (CAN-014); la pestaña "Configuración", por ADM-066.

Motivo: la configuración se reúne en una pestaña.
(Previously: la quinta pestaña era "Mercado Pago" y "Canchas" tenía "Datos del negocio" y la política de cobro.)

#### Escenario: Apertura
- Dado un dueño que abre `/admin` sin parámetros
- Cuando se monta la página
- Entonces la pestaña activa es "Grilla del Día" y las pestañas son, en este orden, "Estadísticas", "Grilla del Día", "Canchas", "Todas las Reservas" y "Configuración"

#### Escenario: Cambio de pestaña
- Dado el panel abierto
- Cuando se pulsa "Todas las Reservas"
- Entonces se muestra el historial y no hay resumen del mes sobre las pestañas

#### Escenario: Pestaña "Canchas"
- Dado el panel abierto
- Cuando se pulsa "Canchas"
- Entonces se muestran las canchas, sin "Datos del negocio", "Política de cobro", "Tema" ni la seña

#### Escenario: Pestaña "Configuración"
- Dado el panel abierto por el dueño
- Cuando se pulsa "Configuración"
- Entonces se muestran sus secciones (ADM-066)

#### Escenario: Apertura al volver de Mercado Pago
- Dado un dueño que abre `/admin?mercadopago=conectado`
- Cuando se monta la página
- Entonces la pestaña activa es "Configuración", en la sección "Mercado Pago" (ADM-022)

### ADM-011: Resumen del mes en la pestaña "Estadísticas"

El panel NO DEBE mostrar un resumen del mes sobre las pestañas: el resumen del mes (las tarjetas "Recaudación", "Turnos", "Ocupación" y "Cancelaciones" con su comparación, ADM-040) vive solo en la pestaña "Estadísticas" (ADM-039) y se rige por ADM-039 a ADM-043, con el mes elegido por su filtro (inicialmente el mes del día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador). Los conteos de turnos del mes son por fecha del turno (ADM-037). El panel NO DEBE mostrar `totalRevenueARS` (ADM-005).

La carga del tablero y la de complejos con sus canchas (`GET /admin/complexes`) DEBEN ser independientes: un fallo de una NO DEBE impedir mostrar la otra. Al montarse el panel, DEBE pedir los complejos y NO DEBE pedir las estadísticas del mes mientras la pestaña "Estadísticas" no esté abierta.

Motivo: el usuario decidió el 2026-12-12 (P3) quitar el resumen de sobre las pestañas, porque la pestaña "Estadísticas" lo cubre con más información y evita dos selectores de mes y dos avisos de error simultáneos; un fallo de las métricas vaciaba la lista de canchas sin avisar.
(Previously: al montarse, el panel mostraba sobre las pestañas el resumen del mes elegido con su selector de mes, tres tarjetas "Recaudación", "Reservas Confirmadas" y "Reservas Canceladas" pedidas con `GET /admin/metrics` y `GET /admin/recaudacion`, el aviso "No se pudo cargar el resumen." con "Reintentar", y la carga independiente de los complejos. Además, al cambiar de mes las tarjetas mostraban el esqueleto mientras llegaban los datos.)

#### Escenario: Sin resumen sobre las pestañas
- Dado un dueño que abre el panel
- Cuando se muestra cualquier pestaña
- Entonces no hay tarjetas de resumen del mes ni selector de mes sobre la barra de pestañas

#### Escenario: Tarjetas alineadas
- Dado el bloque del mes cargado
- Cuando se ven las cuatro tarjetas en una pantalla ancha
- Entonces tienen la misma altura y el ícono, la etiqueta y el valor están a la misma altura en las cuatro, con el desglose de "Recaudación" y la comparación debajo

#### Escenario: Carga correcta

- Dado un administrador con reservas e ingresos en el mes en curso
- Cuando abre la pestaña "Estadísticas" en el modo "Mes"
- Entonces ve las tarjetas "Recaudación" (neto con su desglose), "Turnos", "Ocupación" y "Cancelaciones" de ese mes, sin `totalRevenueARS`

#### Escenario: Cambio de mes

- Dada la pestaña "Estadísticas" con el mes en curso
- Cuando el dueño elige el mes anterior
- Entonces se piden la recaudación y la ocupación con el primero y el último día de ese mes y mientras llegan, las tarjetas y los gráficos del mes anterior siguen en pantalla, atenuados y con su propio título (ADM-043)

#### Escenario: Falla la carga de las estadísticas

- Dado que `GET /admin/recaudacion` o `GET /admin/ocupacion` fallan
- Cuando el dueño abre "Estadísticas"
- Entonces se muestra "No se pudieron cargar las estadísticas." con "Reintentar" (ADM-043), el error se registra en la consola y las otras pestañas, con sus canchas, siguen disponibles

#### Escenario: Falla la carga de canchas

- Dado que `GET /admin/complexes` falla y las estadísticas responden bien
- Cuando el dueño abre "Estadísticas"
- Entonces el tablero se muestra con sus valores

#### Escenario: Sin pedido de estadísticas al abrir el panel

- Dado el panel recién abierto en la pestaña "Grilla del Día"
- Cuando se monta
- Entonces no se pide `GET /admin/ocupacion` ni la recaudación del mes; solo se piden las de las tarjetas del día de la grilla (ADM-035)

#### Escenario: Última noche del mes

- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando el dueño abre "Estadísticas"
- Entonces pide la recaudación y la ocupación con `startDate=2026-08-01` y `endDate=2026-08-31`

#### Escenario: Mes bisiesto

- Dado el mes elegido "febrero de 2028"
- Cuando la pestaña pide los datos
- Entonces usa `startDate=2028-02-01` y `endDate=2028-02-29`

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida, o algún bloqueo, en la fecha elegida (las que devuelve la agenda, RES-013), y con las filas que se definen más abajo. La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas ni bloqueos en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas.

Las filas de la tabla DEBEN ser la unión, sin repetir, de las horas de inicio de los turnos de las canchas con columna en el día calendario elegido (CAN-022: incluidos los turnos de madrugada que provienen del horario del día anterior, y las canchas sin horario cargado, que ofrecen 08:00 a 23:00 con turnos de 60 minutos) y de las horas de inicio de las reservas no canceladas y de los bloqueos del día que devuelve la agenda, ordenadas de forma ascendente por hora de inicio (00:00 primero), con la hora de cada fila como "HH:MM hs". La grilla del día cubre hasta las 24:00: los turnos de un horario que empiezan el día siguiente (por ejemplo, de 00:00 a 01:00 de un viernes que cierra a la 01:00) se muestran en la grilla de ese día siguiente. Una reserva o un bloqueo del día NUNCA DEBE quedar fuera de la grilla: si su hora de inicio no coincide con ningún turno de ninguna cancha (por ejemplo, porque se cambió el horario o la duración después de reservar o de bloquear), igual DEBE tener su fila. Una cancha sin ningún turno ni reserva ni bloqueo ese día y sin otras canchas con turnos produce una grilla sin filas, con un aviso "No hay turnos para este día.".

Cada celda de una cancha en una fila (hora de inicio `t`) DEBE mostrar, en este orden de precedencia: (1) la tarjeta de la reserva de esa cancha, no cancelada y que no sea un bloqueo, cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con `t`; (2) si no, y si hay un bloqueo (estado `BLOCKED`) de esa cancha cuya hora de inicio en UTC coincide con `t`, la celda "Bloqueado"; (3) si no, y si una reserva o un bloqueo de esa cancha, no cancelados, empezó antes de `t` y termina después de `t`, una celda atenuada "En curso" (sin tarjeta, sin acciones); (4) si no, y la cancha es inactiva, "No disponible"; (5) si no, y la cancha tiene un turno que empieza exactamente en `t`, "Libre"; (6) en cualquier otro caso, una celda atenuada "Fuera de horario". Las reservas `CANCELLED` no cuentan para (1) ni (3).

La reserva DEBE mostrarse como una tarjeta compacta de tamaño fijo (ADM-044) con: el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la marca de invitado cuando corresponde (ADM-016), el estado de la reserva (ADM-063), un único chip de estado de cobro (ADM-025), el precio formateado `es-AR` y, a un clic, las acciones de contacto (ADM-016), "Marcar como jugado" o "Desmarcar jugado" (el mismo botón, en el mismo lugar de la tarjeta, según el estado de la reserva) y "Cancelar turno" (RES-022). Tocar la tarjeta abre el detalle de la reserva (ADM-045). La tarjeta NO DEBE mostrar el teléfono, el medio de cobro, la fecha del cobro ni botones de cobro, que están en el detalle, y NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. Las celdas "En curso" y "Fuera de horario" NO DEBEN ofrecer ninguna acción ni abrir el detalle. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La celda "Bloqueado" DEBE mostrar el rótulo "Bloqueado", la nota del bloqueo recortada en una sola línea con puntos suspensivos si no entra (su texto completo disponible como `title` y en el detalle, ADM-051) y, si el bloqueo tiene `serieId`, un ícono de serie con nombre accesible "Parte de una serie". DEBE distinguirse de una tarjeta de reserva y de las demás celdas sin depender solo del color (por el rótulo, el ícono y un patrón o borde propio). NO DEBE mostrar nombre de usuario, teléfono, precio, chip de cobro ni botones de contacto, de "Marcar como jugado", "Desmarcar jugado", "Cancelar turno" ni de cobro: el bloqueo no es una reserva (RES-045). Fuera del modo "Bloquear turnos" (ADM-048), la celda DEBE poder recibir foco y, al tocarla o con `Enter` o `Espacio`, abrir el detalle del bloqueo (ADM-051). Su alto es el de las demás celdas (ADM-044). El bloqueo de una cancha inactiva se muestra en su columna "Inactiva" igual que una reserva.

La carga de un turno manual DEBE ofrecer en su selector de horario únicamente los turnos de la cancha elegida en la fecha elegida (CAN-022), con el rótulo de su hora de inicio ("HH:MM hs"); si la cancha no tiene turnos ese día, el selector DEBE quedar vacío con "La cancha no tiene turnos este día." y NO DEBE permitir confirmar. DEBE enviar `startTime` y `endTime` del turno elegido tal como los informa su horario (el fin real, no el inicio más una hora). El turno manual se valida igual que cualquier reserva (RES-004): el dueño NO puede cargar turnos fuera del horario de la cancha, ni sobre un turno bloqueado (RES-007).

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha de 200 px, y la columna del horario tiene un ancho fijo. Todas las filas tienen el mismo alto (ADM-044), también las de las celdas "En curso", "Fuera de horario" y "Bloqueado" y las de madrugada. Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento; el desplazamiento vertical y el encabezado fijo se rigen por ADM-044. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034. El modo de selección de turnos para bloquear (ADM-048 a ADM-050) se superpone a esta grilla sin cambiarla fuera de él.

Al cambiar de fecha, la grilla anterior DEBE quedar en pantalla, dibujada con la fecha de sus propios datos (columnas, turnos y celdas "En curso" o pasadas), atenuada como las estadísticas (ADM-043, tras unos 150 ms) hasta que llegue la nueva, que DEBE aparecer con un fundido breve (sin él con movimiento reducido). Mientras hay un pedido de la agenda en curso, la grilla NO DEBE aceptar acciones (`inert`) y DEBE marcarse como ocupada (`aria-busy`), de modo que una celda "Libre" de la fecha anterior no pueda reservar ni bloquear en la nueva. Volver a pedir la misma fecha NO DEBE atenuar ni fundir la grilla. El mensaje "Cargando grilla del día..." queda para la primera carga o cuando no hay una grilla anterior. Si falla el pedido de una fecha distinta de la que está en pantalla, DEBE mostrar "No se pudo cargar la grilla del día." y NO DEBE dejar la grilla anterior como si fuera la de la fecha elegida; si falla el pedido de la misma fecha, conserva la grilla. Cambiar de fecha con el modo "Bloquear turnos" activo sale del modo y limpia la selección.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba; la celda ocupada, sin alto propio, hacía que las filas y las tarjetas vecinas midieran distinto; la grilla era fija (08:00 a 22:00, una fila por hora) y buscaba la reserva por coincidencia exacta de la hora de inicio, por lo que no podía mostrar turnos de otra duración, con minutos o de madrugada, y una reserva fuera de esas horas desaparecía; el bloqueo de turnos no tenía celda propia: se habría mostrado como una reserva de precio 0; y el estado de la reserva no se distinguía en la tarjeta.
(Previously: la tarjeta no incluía el estado de la reserva entre sus datos, y al cambiar de fecha o volver a pedir la agenda la grilla se reemplazaba por "Cargando grilla del día...".)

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

- Dada una cancha inactiva sin reservas ni bloqueos en la fecha elegida, o solo con reservas `CANCELLED` o vencidas
- Cuando se muestra la grilla
- Entonces la cancha no tiene columna

#### Escenario: Cambio de fecha

- Dada una cancha inactiva con reservas un día y sin reservas al siguiente
- Cuando el dueño cambia la fecha de uno al otro
- Entonces la columna aparece solo en el día con reservas

#### Escenario: Grilla anterior mientras llega la nueva

- Dada la grilla del 12 en pantalla
- Cuando el dueño elige el 13 y la respuesta todavía no llegó
- Entonces sigue la grilla del 12, atenuada, sin aceptar clics ni teclado, y la página no cambia de altura; al llegar, aparece la del 13 con un fundido

#### Escenario: Respuestas fuera de orden

- Dado el dueño que elige el 13 y enseguida el 14
- Cuando la respuesta del 13 llega después de elegir el 14
- Entonces se ignora y la grilla termina mostrando el 14

#### Escenario: Refresco de la misma fecha

- Dada la grilla del 12 en pantalla
- Cuando el dueño pulsa "Refrescar" o marca una reserva como jugada
- Entonces la grilla no se reemplaza por el mensaje de carga ni se atenúa

#### Escenario: Falla la carga de otra fecha

- Dada la grilla del 12 en pantalla
- Cuando el dueño elige el 13 y el pedido falla
- Entonces se muestra "No se pudo cargar la grilla del día." y no la grilla del 12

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

#### Escenario: Celda bloqueada

- Dado un bloqueo de una cancha a las 20:00 UTC con la nota "Torneo"
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "20:00 hs" muestra "Bloqueado" y la nota "Torneo", sin nombre de usuario, precio, chip de cobro, teléfono ni botones de reserva

#### Escenario: Bloqueo de una serie

- Dado un bloqueo con `serieId`
- Cuando se muestra la grilla
- Entonces la celda "Bloqueado" muestra el ícono de serie con el nombre accesible "Parte de una serie"; sin `serieId` no lo muestra

#### Escenario: Bloqueo sin nota

- Dado un bloqueo con `nota` nula
- Cuando se muestra la grilla
- Entonces la celda dice "Bloqueado" y no muestra texto de nota

#### Escenario: Nota larga

- Dado un bloqueo con una nota de 200 caracteres
- Cuando se muestra la grilla
- Entonces la celda recorta la nota en una línea con puntos suspensivos, su texto completo está en el `title` y el alto de la fila no cambia

#### Escenario: Bloqueo distinguible sin color

- Dada la grilla en escala de grises con un bloqueo, una reserva y una celda "Libre"
- Cuando se muestra
- Entonces el bloqueo se distingue de ambas por su rótulo "Bloqueado" y su borde o patrón propio

#### Escenario: Bloqueo sin acciones de reserva

- Dado un bloqueo en la grilla
- Cuando el dueño inspecciona la celda
- Entonces no ofrece "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", contacto ni cobro; solo abre el detalle (ADM-051)

#### Escenario: Abrir el detalle del bloqueo

- Dado un bloqueo en la grilla fuera del modo "Bloquear turnos"
- Cuando el dueño toca la celda, o la enfoca y presiona `Enter` o `Espacio`
- Entonces se abre la ventana de detalle del bloqueo (ADM-051)

#### Escenario: Bloqueo que cubre varias filas

- Dado un bloqueo de las 10:00 a las 11:30 en una cancha con turnos de 60 minutos
- Cuando se muestra la grilla
- Entonces la celda "Bloqueado" está en la fila "10:00 hs" y la celda de las 11:00 de esa cancha dice "En curso", sin acciones, con las filas del mismo alto

#### Escenario: Bloqueo fuera del horario actual

- Dado un bloqueo de las 07:00 a las 08:00 en una cancha cuyo horario actual abre a las 10:00
- Cuando se muestra la grilla de ese día
- Entonces existe la fila "07:00 hs" con la celda "Bloqueado" en esa cancha, y se puede liberar

#### Escenario: Bloqueo en una cancha inactiva

- Dada una cancha inactiva con un bloqueo en la fecha elegida
- Cuando se muestra la grilla
- Entonces aparece su columna "Inactiva" con la celda "Bloqueado"; en la fecha sin reservas ni bloqueos no tiene columna

#### Escenario: Bloqueo liberado

- Dado un bloqueo que el dueño libera (RES-044)
- Cuando se recarga la grilla
- Entonces la celda muestra "Libre" (si hay un turno que empieza a esa hora)

#### Escenario: Mismo alto con bloqueos

- Dada la grilla con celdas "Bloqueado", tarjetas de reserva, "Libre" y "En curso"
- Cuando se muestra
- Entonces todas las filas miden lo mismo, con una diferencia máxima de 1 px (ADM-044)

#### Escenario: Turno manual sobre un turno bloqueado

- Dado un turno bloqueado
- Cuando el dueño intenta cargarlo como turno manual y el servidor responde 409
- Entonces el modal muestra el mensaje del servidor y no se crea la reserva

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el rótulo legible del deporte (CAN-023), el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Jugada" y `EXPIRED` "Vencida", con un color de estado propio del tema vigente (aviso para `PENDING`, éxito para `CONFIRMED`, error para `CANCELLED`, información para `COMPLETED` y neutro para `EXPIRED`), presentado según ADM-060. Cada reserva del historial DEBE mostrarse en una tarjeta con el fondo y el borde de su estado. Cada tema (ADM-059) DEBE definir ambos como valores opacos para los cinco estados: los de `PENDING`, `CONFIRMED` y `COMPLETED` son los de la tarjeta de la grilla (ADM-063), los de `CANCELLED` son del matiz de error y los de `EXPIRED`, del neutro. En los cinco temas, todos los textos de la tarjeta (datos, palabra de estado, insignias, precio y botones) DEBEN contrastar al menos 4,5:1 contra su fondo en reposo, salvo el texto de un botón con fondo propio, que contrasta contra ese fondo; el borde de la tarjeta, al menos 3:1 contra la superficie que la rodea, y los bordes de sus botones, al menos 3:1 contra el fondo de la tarjeta. La disposición y las acciones de la fila no cambian, y sus textos tampoco, salvo las etiquetas de pago.

Junto al estado, en la primera línea de la tarjeta, DEBE mostrarse una etiqueta rellena por cada situación de pago de la reserva:

| Etiqueta | Reservas que la muestran | Color |
|---|---|---|
| "Pagada" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` 0 | Turquesa |
| "Con saldo" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` mayor que 0 | Amarillo |
| "Devolución pendiente" | `refundDue` no nulo, en cualquier estado | Violeta |

Las etiquetas salen de la misma regla que el filtro por pago (ADM-064): una tarjeta figura con una opción de pago elegida si y solo si muestra la etiqueta de esa opción. Una reserva puede mostrar dos; una `PENDING`, `CANCELLED` o `EXPIRED` sin devolución no muestra ninguna. Solo la etiqueta lleva el color del pago: la tarjeta conserva el de su estado. Cada tema DEBE definir el fondo, el texto y el borde de cada una como valores opacos, de matices distintos de los de los estados; en los cinco temas, el texto DEBE contrastar al menos 4,5:1 contra el fondo de la etiqueta, y su borde, al menos 3:1 contra el fondo de la página y contra el de las cinco tarjetas de estado. Cuando no entran en una línea, la primera línea DEBE partirse sin desborde horizontal. "Devolución pendiente" reemplaza en la primera línea al rótulo de reembolso de la reserva (ADM-017). Las etiquetas de pago no se muestran en la "Grilla del Día", en la ventana de detalle, en "Mis reservas" ni en la página de la reserva de invitado.

Las mismas etiquetas de estado rigen en el estado de la ventana de detalle de la grilla (ADM-045), y los mismos colores en "Mis reservas" (RES-021) y en la página de la reserva de invitado. La interfaz NO DEBE mostrar "Completada". El historial no lista bloqueos de turnos (ADM-008); los estados mostrados siguen siendo los cinco anteriores. La devolución pendiente y sus motivos se rigen por ADM-017. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

La pestaña DEBE ofrecer un filtro con tres modos: "Todas" (modo inicial, sin parámetros, con el listado completo), "Día" (con el campo de fecha de ADM-034, inicialmente el día actual del negocio) y "Mes" (con el selector de mes de ADM-031, inicialmente el mes actual del negocio, sin mes máximo). En los modos "Día" y "Mes" DEBE pedir el listado con `?date=` o `?month=` (ADM-008) y volver a pedirlo al cambiar la fecha o el mes; el filtro es por la fecha del turno y no por la de creación.

La pestaña DEBE ofrecer además un selector de cancha, de selección única, junto al filtro. Su opción inicial y por defecto es "Todas las canchas", que no envía `courtId`. DEBE ofrecer todas las canchas del negocio, activas e inactivas (las inactivas con el rótulo "(inactiva)" junto al nombre), y, cuando el negocio tiene más de un complejo, el nombre del complejo en el rótulo de cada cancha. Al elegir una cancha DEBE volver a pedir el listado con `?courtId=` (ADM-008) y combinarlo con el modo vigente: con "Todas" pide solo `?courtId=`, con "Día" agrega `date=` y con "Mes" agrega `month=`. La cancha elegida se conserva al cambiar entre los modos "Todas", "Día" y "Mes" y al cambiar la fecha o el mes, y se vuelve a pedir el listado al cambiar la cancha. Si no se pudo cargar la lista de canchas, el selector DEBE informarlo con el aviso "No se pudieron cargar las canchas." en vez de quedar vacío sin explicación, conservando la opción "Todas las canchas", y el historial DEBE seguir funcionando sin el filtro por cancha. Las filas siguen siendo filas, con las mismas columnas. Los filtros por estado y por pago se rigen por ADM-064.

Si el servidor no devuelve reservas DEBE mostrar un mensaje según el modo y la cancha. Con "Todas las canchas": "No hay reservas registradas en el sistema." en "Todas", "No hay reservas para este día." en "Día" y "No hay reservas para este mes." en "Mes". Con una cancha elegida, el mensaje DEBE nombrarla: "No hay reservas registradas para <cancha>." en "Todas", "No hay reservas de <cancha> para este día." en "Día" y "No hay reservas de <cancha> para este mes." en "Mes".

Si falla el pedido de `GET /bookings/admin/all` (error de servidor, o el 404 de una cancha que ya no existe), la lista DEBE mostrar el aviso "No se pudieron cargar las reservas." y NO DEBE seguir mostrando las reservas del filtro anterior, para que no parezcan las del filtro nuevo. El aviso se quita al iniciar un pedido nuevo, y al volver a cambiar el filtro (modo, fecha, mes o cancha) el listado se vuelve a pedir.

Motivo: con el deporte como texto libre normalizado, el historial debe mostrar su rótulo y no el valor guardado.
(Previously: se mostraba "el deporte", sin precisar su forma, y se veía el valor interno.)

#### Escenario: Listado con reservas

- Dado un administrador con reservas en su negocio en distintos estados
- Cuando abre la pestaña "Todas las Reservas"
- Entonces se listan con su estado y solo las `PENDING` y `CONFIRMED` tienen el botón "Cancelar"

#### Escenario: Rótulo del deporte

- Dadas reservas de canchas con los deportes `pádel`, `fútbol 8` y `hockey`
- Cuando se muestra el historial
- Entonces figuran "Pádel", "Fútbol 8" y "Hockey"

#### Escenario: Estados en español

- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra el historial
- Entonces figuran como "Pendiente", "Confirmada", "Cancelada", "Jugada" y "Vencida", y ninguna muestra el valor en inglés ni "Completada"

#### Escenario: Color por estado

- Dadas una reserva `PENDING`, una `CONFIRMED`, una `CANCELLED`, una `COMPLETED` y una `EXPIRED`
- Cuando se muestra el historial
- Entonces usan respectivamente aviso, éxito, error, información y neutro, y cada tarjeta tiene el fondo y el borde de su estado (naranja, verde, rojo, azul y gris)

#### Escenario: Mismo color que en la grilla
- Dada una reserva `CONFIRMED` visible en la grilla y en el historial
- Cuando se comparan sus dos tarjetas en el mismo tema
- Entonces tienen el mismo fondo y el mismo borde

#### Escenario: Contraste en las tarjetas del historial
- Dado cada uno de los cinco temas y una reserva de cada estado, con insignias de seña y de reembolso, pagos y acciones
- Cuando se miden los textos y los bordes en reposo
- Entonces los textos dan al menos 4,5:1 y los bordes al menos 3:1

#### Escenario: Etiqueta de pago en la tarjeta
- Dadas una `CONFIRMED` con saldo 0, una `COMPLETED` con saldo $700 y una `PENDING` sin cobros
- Cuando se muestra el historial
- Entonces la primera muestra "Pagada" en turquesa, la segunda "Con saldo" en amarillo y la `PENDING` ninguna etiqueta de pago, y cada tarjeta conserva el color de su estado

#### Escenario: Dos etiquetas de pago
- Dada una `CONFIRMED` con saldo 0 y `refundDue` `REQUIRED`
- Cuando se muestra el historial
- Entonces su tarjeta muestra "Pagada" y "Devolución pendiente", y figura al elegir "Pagadas" y también al elegir "Devolución pendiente"

#### Escenario: Devolución en una cancelada
- Dadas una `CANCELLED` con `refundDue` `AT_DISCRETION` y otra `CANCELLED` sin nada por reembolsar
- Cuando se muestra el historial
- Entonces solo la primera muestra "Devolución pendiente", en violeta sobre su tarjeta roja

#### Escenario: Contraste de las etiquetas
- Dado cada uno de los cinco temas
- Cuando se miden el texto de cada etiqueta contra su fondo y su borde contra la página y las cinco tarjetas
- Entonces el texto da al menos 4,5:1 y el borde al menos 3:1

#### Escenario: Primera línea en pantalla angosta
- Dada una pantalla de 360 px y una reserva de invitado con seña y dos etiquetas de pago
- Cuando se muestra el historial
- Entonces la primera línea se parte en varias y la página no se desplaza en horizontal

#### Escenario: Jugada en las demás pantallas

- Dada una reserva `COMPLETED`
- Cuando se muestra en "Mis reservas", en la página de la reserva de invitado y en la ventana de detalle de la grilla
- Entonces dice "Jugada", y en "Mis reservas" y en la página del invitado su línea de estado es del color de información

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

### ADM-014: Cancelación desde el historial

Al pulsar "Cancelar" en el historial, el panel DEBE pedir confirmación con "¿Seguro que deseás cancelar este turno como administrador?" y, si se acepta, enviar `PATCH /bookings/admin/:id/status` con `{ status: "CANCELLED" }`. Si el pedido tiene éxito DEBE actualizar la reserva en la lista con la reserva que devuelve el servidor, de modo que su estado, su seña, su reembolso pendiente y sus pagos se vean sin recargar, y volver a pedir las estadísticas del período mostrado (las tarjetas del filtro de ADM-035, si están en pantalla; ADM-033) en vez de ajustar las tarjetas localmente. Si falla DEBE mostrar el aviso "No se pudo cancelar el turno." sin modificar la lista ni las tarjetas.

Motivo: el ajuste local de las tarjetas fallaba cuando la reserva era de otro mes que el mostrado y no actualizaba la recaudación.
(Previously: ajustaba las tarjetas localmente, con canceladas más uno y, solo si la reserva estaba `CONFIRMED`, confirmadas menos uno; en la fase 5d vuelve a pedir las del filtro del historial y no el resumen del mes, que se quitó de sobre las pestañas.)

#### Escenario: Cancelación confirmada

- Dada una reserva `CONFIRMED` en el historial
- Cuando el administrador acepta la confirmación
- Entonces se envía `status: "CANCELLED"`, la reserva pasa a "Cancelada" en pantalla y las tarjetas del filtro, si están en pantalla, se vuelven a pedir al servidor

#### Escenario: Cancelación de una reserva pendiente

- Dada una reserva `PENDING` en el historial
- Cuando el administrador acepta la confirmación
- Entonces las tarjetas se vuelven a pedir al servidor y reflejan sus valores, sin ajuste local

#### Escenario: Reserva de otro mes

- Dadas las tarjetas del filtro "Mes" de un mes distinto del de creación de la reserva
- Cuando el administrador la cancela
- Entonces las tarjetas mostradas se vuelven a pedir y sus valores son los que devuelve el servidor para ese mes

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

### ADM-015: Configuración del porcentaje de seña

El sistema DEBE permitir a un `DUENO` consultar y modificar el `depositPercent` de un complejo de su negocio (porcentaje del precio del turno que se cobra como seña, valor por defecto 30) mediante una operación autenticada de solo `DUENO` (401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN`). DEBE aceptar solo enteros de 1 a 100 y DEBE responder 400 con la lista `errors` ante cualquier otro valor (cero, negativo, mayor que 100, decimal, no numérico o ausente), sin modificar el complejo. Con 100 se cobra online el precio completo. El nuevo valor afecta solo a las reservas creadas después (PAG-022). DEBE responder 404 si el complejo no existe o pertenece a otro negocio, con la misma respuesta en ambos casos (NEG-010), sin consultar ni modificar el complejo ajeno.

Motivo: la operación por id de complejo no verificaba a quién pertenece (S5).
(Previously: operaba sobre cualquier complejo por id y exigía `ADMIN`.)

#### Escenario: Modificación válida
- Dado un `DUENO` autenticado y un complejo de su negocio con `depositPercent` 30
- Cuando lo cambia a 50
- Entonces responde 200 con `depositPercent` 50 y las nuevas reservas de invitado calculan la seña con 50

#### Escenario: Valor fuera de rango
- Dado un `DUENO` autenticado
- Cuando envía `depositPercent` 0, 101 o -5
- Entonces responde 400 con `errors` que indica `depositPercent` y el valor no cambia

#### Escenario: Valor no entero
- Dado un `DUENO` autenticado
- Cuando envía `depositPercent` 33.5 o "abc"
- Entonces responde 400 y el valor no cambia

#### Escenario: Límites inclusivos
- Dado un `DUENO` autenticado
- Cuando envía `depositPercent` 1 y luego 100
- Entonces ambos se aceptan

#### Escenario: Sin permisos
- Dado un token con rol `JUGADOR`
- Cuando intenta modificar el porcentaje
- Entonces responde 403 y el valor no cambia

#### Escenario: Complejo de otro negocio al modificar
- Dados los negocios A y B y un complejo de B con `depositPercent` 30
- Cuando el dueño de A intenta modificar el porcentaje de ese complejo
- Entonces responde 404, igual que para un complejo inexistente, y el valor de B no cambia

#### Escenario: Complejo de otro negocio al consultar
- Dado un complejo de B
- Cuando el dueño de A consulta su porcentaje
- Entonces responde 404, igual que para un complejo inexistente, y no se revela el valor

#### Escenario: Complejo inexistente
- Dado un id de complejo que no existe
- Cuando un `DUENO` consulta o modifica su porcentaje
- Entonces responde 404

### ADM-016: Reservas de invitado en el panel

El panel `AdminDashboard` DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", las reservas de invitado con una marca de invitado, el nombre y el apellido del invitado (en lugar del usuario), su teléfono y, cuando la reserva tiene monto en línea, el estado de ese pago (`depositStatus`: pendiente, pagado o reembolsado) y el monto. El estado y el monto en línea DEBEN mostrarse del mismo modo en las reservas con cuenta que lo tengan. Una reserva sin monto en línea NO DEBE mostrar un estado de seña. DEBE ofrecer un botón de contacto que abra un enlace `https://wa.me/<teléfono>?text=<mensaje>`, con el teléfono reducido a solo dígitos y un mensaje armado y codificado en URL que incluya al menos el nombre del titular, la cancha, y la fecha y la hora del turno en UTC. NO DEBE usar la API de WhatsApp Business (DP-13). Las reservas con cuenta se muestran según ADM-012 y ADM-013, sin marca de invitado y, cuando el usuario tiene teléfono, DEBEN mostrar además ese teléfono y el mismo botón de contacto; sin teléfono NO DEBEN mostrar teléfono ni botón. En una reserva cargada por el personal del negocio (RES-049), sea quien sea el miembro que la mira, el panel NO DEBE mostrar teléfono ni botón de contacto. Una reserva `PENDING` vencida o `EXPIRED` NO DEBE aparecer en la grilla (RES-013). En "Todas las Reservas" una reserva `EXPIRED` DEBE mostrarse con el estado "Vencida" y sin el botón "Cancelar" (ADM-013).

En la "Grilla del Día", la tarjeta (ADM-012) conserva la marca de invitado, el nombre del titular y el botón de contacto, que DEBE tener un nombre accesible que identifique la acción y al titular (por ejemplo, "Contactar por WhatsApp a <titular>"); el estado y el monto de la seña se reflejan en el chip de estado de cobro (ADM-025), y el teléfono, el estado de la seña y su monto en línea completo se muestran en el detalle (ADM-045). La tarjeta NO DEBE mostrar el teléfono. "Todas las Reservas" no cambia: sigue mostrando el teléfono, el estado de la seña y el monto en cada fila.

Motivo: el teléfono de quien carga el turno no es un contacto del cliente.
(Previously: solo se ocultaba el contacto en las cargas del propio dueño autenticado.)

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
- Cuando el personal pulsa el botón de contacto, en la tarjeta o en el detalle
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
- Cuando se pulsa el botón de contacto
- Entonces el enlace empieza con `https://wa.me/5491155551234?text=`

#### Escenario: Cuenta sin teléfono
- Dada una reserva con cuenta cuyo `user.phone` es `null`
- Cuando se muestra el panel
- Entonces se muestra como en ADM-012 y ADM-013, sin teléfono ni botón de contacto, tampoco en el detalle

#### Escenario: Carga manual del personal
- Dada una reserva cargada por el dueño o por un empleado con teléfono en su cuenta
- Cuando cualquier miembro del personal la ve en la grilla, en el detalle y en el historial
- Entonces no se muestran teléfono ni botón de contacto

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` vigente
- Cuando se muestra el panel
- Entonces en la grilla la tarjeta muestra el chip "Pendiente de pago" y el botón de contacto, y el detalle muestra la seña pendiente

#### Escenario: Reserva vencida en el historial
- Dada una reserva `EXPIRED` en "Todas las Reservas"
- Cuando se muestra el historial
- Entonces figura como "Vencida", sin botón "Cancelar" y no aparece en la grilla del día

### ADM-017: Reembolso pendiente y reembolso manual en el panel

El panel DEBE mostrar, en "Todas las Reservas", para cada reserva con pagos pendientes de reembolso, la lista de esos pagos (los que tienen motivo de reembolso y no tienen `refundedAt`, PAG-026) con su monto y la etiqueta de su motivo: `AMOUNT_MISMATCH` "monto no coincide", `SLOT_TAKEN` "pago sin turno", `PAID_AFTER_CANCEL` "pagó después de cancelar", `DUPLICATE_PAYMENT` "pago duplicado" y `OWNER_DISCRETION` "a criterio del canchero" (DP-11). Los motivos distintos de `OWNER_DISCRETION` se presentan como "Reembolso obligatorio" (`refundDue` `REQUIRED`, PAG-023) y `OWNER_DISCRETION` como "Seña sin reembolsar" (`AT_DISCRETION`). La reserva con `refundDue` no nulo DEBE mostrar en su primera línea la etiqueta "Devolución pendiente" (ADM-013), la misma con `REQUIRED` y con `AT_DISCRETION`, y ninguna si es nulo. La diferencia entre el reembolso obligatorio y el que queda a criterio del dueño DEBE leerse en la etiqueta de cada pago de la lista, en la misma tarjeta: "Reembolso obligatorio: <motivo>" o "Seña sin reembolsar: a criterio del canchero". Al `DUENO` y al `EMPLEADO` con `REEMBOLSAR` (AUT-042) DEBE ofrecerles un botón "Reembolsar" por cada pago de la lista; un empleado sin ese acceso ve la misma información sin botón. Al pulsarlo DEBE pedir confirmación y, si se acepta, invocar el reembolso de ese pago (PAG-024) y quitarlo de la lista de pendientes cuando el servidor responde con éxito, sin afectar a los demás pagos de la reserva. Si falla, DEBE mostrar el aviso de error y mantener el pago en la lista. NO DEBE ofrecer el botón en pagos sin motivo de reembolso ni en pagos ya reembolsados.

Motivo: devolver dinero lo decide el dueño, que puede delegarlo; todo empleado que ve el historial necesita saber que hay una devolución pendiente.
(Previously: el botón "Reembolsar" se ofrecía a quien viera el historial, que era solo el dueño.)

#### Escenario: Devolución obligatoria

- Dada una reserva con `refundDue` `REQUIRED`
- Cuando se muestra el historial
- Entonces la reserva muestra la etiqueta "Devolución pendiente" y su pago dice "Reembolso obligatorio" con su motivo

#### Escenario: Devolución a criterio del dueño

- Dada una reserva con `refundDue` `AT_DISCRETION`
- Cuando se muestra el historial
- Entonces la reserva muestra la etiqueta "Devolución pendiente" y su pago dice "Seña sin reembolsar: a criterio del canchero"

#### Escenario: Reembolso confirmado

- Dada una reserva `CANCELLED` con un pago `OWNER_DISCRETION` sin reembolsar
- Cuando el dueño pulsa "Reembolsar" en ese pago y acepta
- Entonces se invoca el reembolso de ese pago y deja de figurar entre los pendientes

#### Escenario: Empleado sin botón

- Dada una reserva con un pago pendiente de reembolso
- Cuando un empleado sin `REEMBOLSAR` abre el historial
- Entonces ve el pago con su etiqueta y ningún botón "Reembolsar"

#### Escenario: Empleado con el acceso

- Dada una reserva con un pago pendiente de reembolso
- Cuando un empleado con `REEMBOLSAR` abre el historial, pulsa "Reembolsar" y acepta
- Entonces se invoca el reembolso de ese pago y deja de figurar entre los pendientes

#### Escenario: Pago sin turno

- Dada una reserva `EXPIRED` con un pago `SLOT_TAKEN` sin reembolsar
- Cuando el dueño ve el historial
- Entonces figura el pago con la etiqueta "pago sin turno" como reembolso obligatorio y el botón "Reembolsar"

#### Escenario: Monto no coincide

- Dada una reserva `PENDING` o `CONFIRMED` con un pago `AMOUNT_MISMATCH` sin reembolsar
- Cuando el dueño ve el historial
- Entonces figura el pago con la etiqueta "monto no coincide", con el botón "Reembolsar" y sin cambiar el estado visible de la reserva

#### Escenario: Pagó después de cancelar

- Dada una reserva `CANCELLED` con un pago `PAID_AFTER_CANCEL` sin reembolsar
- Cuando el dueño ve el historial
- Entonces figura el pago con la etiqueta "pagó después de cancelar" y el botón "Reembolsar"

#### Escenario: Pago duplicado

- Dada una reserva con un pago `DUPLICATE_PAYMENT` sin reembolsar
- Cuando el dueño ve el historial
- Entonces figura el pago con la etiqueta "pago duplicado" y el botón "Reembolsar"

#### Escenario: A criterio del canchero

- Dada una reserva `CANCELLED` por el invitado que ya tenía la seña pagada al cancelarse
- Cuando el dueño ve el historial
- Entonces figura el pago con la etiqueta "a criterio del canchero" y el botón "Reembolsar"

#### Escenario: Varios pagos a reembolsar

- Dada una reserva con un pago `AMOUNT_MISMATCH` y otro `DUPLICATE_PAYMENT` sin reembolsar
- Cuando el dueño reembolsa solo el primero
- Entonces el segundo sigue en la lista con su botón

#### Escenario: Confirmación rechazada

- Dado un pago pendiente de reembolso
- Cuando el dueño rechaza la confirmación
- Entonces no se envía ningún pedido

#### Escenario: Falla del reembolso

- Dado que el servidor responde un error
- Cuando se acepta el reembolso
- Entonces se muestra el aviso de error y el pago sigue en la lista de pendientes

#### Escenario: Reserva sin pagos a reembolsar

- Dada una reserva sin pagos, o cuyos pagos no tienen motivo de reembolso o ya fueron reembolsados
- Cuando se muestra el panel
- Entonces no se ofrece ningún botón "Reembolsar"

### ADM-018: Ajuste del porcentaje de seña en el panel

El panel DEBE mostrar, al `DUENO`, en la sección "Política de cobro" de "Configuración" (ADM-066), el `depositPercent` vigente y permitirle modificarlo mediante ADM-015, validando en pantalla que sea un entero de 1 a 100 antes de enviarlo. Con más de un complejo DEBE permitir ver y cambiar el de cada uno. La pestaña "Canchas" NO DEBE ofrecerlo, y ningún texto DEBE remitir a "Canchas" para ajustarlo. Ante un error del servidor DEBE mostrar el `detail` o `message` recibido y conservar el valor anterior.

Motivo: la seña es parte de la política de cobro, que es del dueño.
(Previously: el porcentaje se ajustaba en la pestaña "Canchas".)

#### Escenario: Cambio exitoso
- Dado un dueño en "Configuración"
- Cuando ingresa 40 y guarda
- Entonces se envía el nuevo valor y el panel muestra 40

#### Escenario: Valor inválido en pantalla
- Dado un dueño
- Cuando ingresa 0 o 150
- Entonces el panel no envía el pedido y muestra un aviso de rango válido

#### Escenario: No está en "Canchas"
- Dado un dueño o un empleado en "Canchas"
- Cuando recorre la pestaña
- Entonces no ve el porcentaje de seña

### ADM-019: Panel limitado al negocio del dueño

El panel `AdminDashboard` DEBE mostrar únicamente datos del negocio de la cuenta autenticada (dueño o empleado): las canchas de la pestaña "Canchas" y de la grilla, las reservas de la grilla y del historial y, para el dueño y el empleado con `VER_ESTADISTICAS`, las tarjetas de métricas, siempre según los accesos de ADM-067. NO DEBE ofrecer un selector de negocio ni mostrar datos de otros negocios. El alta de una cancha desde el panel DEBE usar un complejo del propio negocio.

Motivo: el aislamiento rige igual para el empleado.
(Previously: el panel era solo del dueño.)

#### Escenario: Dos negocios
- Dados los negocios A y B, cada uno con canchas y reservas
- Cuando el dueño o un empleado de A abre el panel
- Entonces ve solo las canchas y reservas de A (y quien tiene acceso a las estadísticas, las métricas de A)

#### Escenario: Alta de cancha desde el panel
- Dado el dueño o un empleado de A con `ADMINISTRAR_CANCHAS` en la pestaña "Canchas"
- Cuando da de alta una cancha
- Entonces la cancha queda en un complejo de A

### ADM-020: Pestaña "Mercado Pago" del panel

La sección "Mercado Pago" de la pestaña "Configuración" (ADM-066) DEBE mostrar al `DUENO` el estado de la conexión de su negocio, obtenido de `GET /api/v1/negocio/mercadopago` (NEG-018), y ningún dato de otro negocio ni token. Con `estado` `CONECTADA` DEBE mostrar "Conectado", el `mpUserId`, la fecha de conexión (renderizada con métodos UTC), la acción "Desconectar" (ADM-021) y una acción para reconectar con otra cuenta o la misma ("Reconectar con Mercado Pago"; ADM-021). Con `DESCONECTADA` (incluido el negocio sin fila) DEBE mostrar "No conectado" y el botón "Conectar con Mercado Pago". Con `REVOCADA` DEBE indicar que la conexión dejó de ser válida y ofrecer "Conectar con Mercado Pago" para reconectar. DEBE tolerar el error de la consulta mostrando un mensaje, sin exponer detalle interno.

Motivo: la conexión pasa de su pestaña propia a "Configuración".
(Previously: era la pestaña "Mercado Pago".)

#### Escenario: Negocio conectado
- Dado un dueño cuyo negocio tiene la conexión `CONECTADA`
- Cuando abre "Configuración"
- Entonces ve en la sección "Mercado Pago" "Conectado", el `mpUserId`, la fecha de conexión y las acciones "Desconectar" y "Reconectar con Mercado Pago"

#### Escenario: Negocio sin conexión
- Dado un dueño cuyo negocio nunca se conectó o se desconectó
- Cuando abre "Configuración"
- Entonces ve "No conectado" y el botón "Conectar con Mercado Pago"

#### Escenario: Conexión revocada
- Dado un dueño cuyo negocio tiene la conexión `REVOCADA`
- Cuando abre "Configuración"
- Entonces ve el aviso de conexión no válida y el botón "Conectar con Mercado Pago"

#### Escenario: Error al consultar el estado
- Dado un error de la API al consultar el estado
- Cuando se carga la sección
- Entonces muestra un mensaje de error y el resto del panel sigue funcionando

#### Escenario: Aislamiento
- Dados los negocios A y B, solo B conectado
- Cuando el dueño de A abre "Configuración"
- Entonces ve "No conectado" y ningún dato de B

### ADM-021: Conectar, reconectar y desconectar desde el panel

El panel DEBE, al pulsar "Conectar con Mercado Pago" (negocio sin conexión vigente), pedir la URL de autorización con `POST /negocio/mercadopago/conectar` (NEG-015) y redirigir el navegador a `urlAutorizacion`; si la solicitud falla (incluidos el 403 por negocio inactivo y el 503 por aplicación sin configurar), DEBE mostrar el mensaje del servidor sin redirigir. Al pulsar "Reconectar con Mercado Pago" (negocio `CONECTADA`; D11), DEBE mostrar primero una advertencia con confirmación que indique que, si se conecta otra cuenta de Mercado Pago, los pagos de los links creados con la cuenta anterior se ignorarán con una advertencia de revisión manual y los reembolsos de esos pagos no se podrán hacer con la cuenta nueva; solo tras confirmar DEBE iniciar la conexión como en el caso anterior. Si el dueño cancela esa advertencia, NO DEBE llamar a la API. Al pulsar "Desconectar", DEBE mostrar primero una advertencia con confirmación que indique que, mientras el negocio no se reconecte, las reservas de invitado y los pagos online del negocio responderán con error y no se podrán reembolsar los pagos pendientes, y solo tras confirmar DEBE llamar a `DELETE /negocio/mercadopago` (NEG-019) y actualizar el estado con la respuesta. Si el dueño cancela la advertencia, NO DEBE llamar a la API. Las advertencias NO DEBEN bloquear la reconexión ni la desconexión por tener reservas `PENDING` o pagos por reembolsar (D4). Estas acciones viven en la sección "Mercado Pago" de "Configuración".

Motivo: la sección cambia de lugar; el comportamiento no cambia.
(Previously: las acciones estaban en la pestaña "Mercado Pago".)

#### Escenario: Conectar
- Dado un dueño con el negocio sin conexión
- Cuando pulsa "Conectar con Mercado Pago"
- Entonces el panel pide la URL de autorización y el navegador va a Mercado Pago

#### Escenario: Conectar con negocio inactivo
- Dado el dueño de un negocio inactivo
- Cuando pulsa "Conectar con Mercado Pago" y el servidor responde 403
- Entonces el panel muestra el mensaje del servidor y no redirige

#### Escenario: Reconectar con advertencia
- Dado un dueño con el negocio `CONECTADA`
- Cuando pulsa "Reconectar con Mercado Pago"
- Entonces ve la advertencia sobre los pagos y reembolsos de la cuenta anterior y, al confirmar, el navegador va a Mercado Pago

#### Escenario: Cancelar la advertencia de reconexión
- Dado un dueño que pulsó "Reconectar con Mercado Pago"
- Cuando cancela la advertencia
- Entonces no se llama a la API y el negocio sigue conectado

#### Escenario: Desconectar con advertencia
- Dado un dueño con el negocio conectado
- Cuando pulsa "Desconectar"
- Entonces ve la advertencia y, al confirmar, se desconecta y la sección pasa a "No conectado"

#### Escenario: Cancelar la advertencia de desconexión
- Dado un dueño que pulsó "Desconectar"
- Cuando cancela la advertencia
- Entonces no se llama a la API y el negocio sigue conectado

#### Escenario: Desconectar con reservas pendientes
- Dado un negocio conectado con reservas `PENDING` y pagos por reembolsar
- Cuando el dueño confirma la desconexión
- Entonces se desconecta sin bloqueo

### ADM-022: Resultado al volver de Mercado Pago

El panel DEBE, cuando el `DUENO` lo abre con el parámetro `?mercadopago=conectado` o `?mercadopago=error` (la redirección del callback, NEG-017), abrir la pestaña "Configuración" en lugar de la pestaña inicial habitual, con la sección "Mercado Pago" a la vista, y mostrar un aviso: de éxito (con el estado actualizado a "Conectado") para `conectado`, o de error para `error`. El aviso DEBE poder cerrarse; al cerrarlo se quita el parámetro de la dirección. Un valor ausente o desconocido NO DEBE mostrar ningún aviso ni cambiar la pestaña inicial. El aviso NO DEBE incluir tokens, `code` ni `state`. Para un empleado el parámetro no tiene efecto (ADM-067).

Motivo: la sección cambia de lugar y el dueño debe llegar a ella.
(Previously: abría la pestaña "Mercado Pago".)

#### Escenario: Conexión exitosa
- Dado un dueño que vuelve de Mercado Pago a `/admin?mercadopago=conectado`
- Cuando se carga el panel
- Entonces se abre "Configuración" en la sección "Mercado Pago", con el aviso de éxito y el estado "Conectado"

#### Escenario: Conexión fallida
- Dado un dueño que vuelve a `/admin?mercadopago=error`
- Cuando se carga el panel
- Entonces se abre "Configuración" en la sección "Mercado Pago", con el aviso de error y el estado sigue como estaba

#### Escenario: Cerrar el aviso
- Dado el aviso de resultado visible
- Cuando el dueño lo cierra
- Entonces el aviso desaparece y el parámetro `mercadopago` se quita de la dirección

#### Escenario: Resultado desconocido
- Dado un valor de `mercadopago` que el panel no reconoce
- Cuando se carga el panel
- Entonces no se muestra ningún aviso y la pestaña activa es "Grilla del Día"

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

El panel DEBE mostrar al `DUENO` la política vigente del negocio y permitirle cambiarla entre las tres opciones, mediante ADM-023, solo en la sección "Política de cobro" de "Configuración" (ADM-066), junto al porcentaje de seña (ADM-018); NO DEBE mostrarla en las pestañas "Grilla del Día", "Canchas", "Todas las Reservas" ni "Estadísticas". Cuando la política es online (total online o seña) y el negocio no tiene una conexión de Mercado Pago vigente (NEG-018), DEBE mostrar un aviso visible de que las reservas públicas se rechazan hasta conectar Mercado Pago o elegir pago en el lugar; el aviso NO DEBE impedir el cambio y se muestra donde se muestra la política. Ante un error del servidor DEBE mostrar el `detail` o `message` y conservar la política anterior. El aviso DEBE reflejar la conexión vigente tras conectar o desconectar Mercado Pago.

Motivo: la política es configuración del negocio y queda con el dueño.
(Previously: se mostraba en la pestaña "Canchas".)

#### Escenario: Cambio desde el panel
- Dado un dueño con la política seña
- Cuando, en "Configuración", elige pago en el lugar y guarda
- Entonces el panel muestra pago en el lugar

#### Escenario: Visible solo en "Configuración"
- Dado un dueño en el panel
- Cuando abre "Configuración"
- Entonces ve la sección "Política de cobro"; en las otras pestañas no la ve

#### Escenario: Aviso sin Mercado Pago
- Dado un negocio con política seña y sin conexión vigente
- Cuando el dueño abre "Configuración"
- Entonces ve el aviso de que las reservas públicas se rechazan

#### Escenario: Aviso tras conectar Mercado Pago
- Dado un negocio con política seña y sin conexión vigente, con el aviso visible
- Cuando el dueño conecta Mercado Pago y vuelve a "Configuración"
- Entonces el aviso ya no aparece

#### Escenario: Sin aviso
- Dado un negocio conectado, o con política pago en el lugar
- Cuando el dueño abre "Configuración"
- Entonces no ve el aviso

#### Escenario: Error al guardar
- Dado que el servidor responde un error
- Cuando el dueño guarda la política
- Entonces ve el mensaje y la política anterior se conserva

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
(Previously: el escenario de la reserva jugada exigía que la tarjeta se viera atenuada; las reglas de cobro no cambian.)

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
- Entonces la tarjeta muestra "Jugada" con los colores de jugada (ADM-063), sin atenuarse, y el chip dice "Pagada"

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

### ADM-026: Recaudación por fecha de ingreso

El sistema DEBE devolver con `GET /api/v1/admin/recaudacion` (`DUENO`, o `EMPLEADO` con `VER_ESTADISTICAS`, AUT-042) la recaudación del negocio de quien consulta por fecha de ingreso del dinero, para el período indicado por los parámetros de consulta `startDate` y `endDate`, ambos obligatorios, con el formato `YYYY-MM-DD` y una fecha de calendario que exista (ADM-003). El negocio DEBE tomarse siempre del token: la ruta no recibe identificadores del cliente, y los datos de otros negocios NO DEBEN contarse ni figurar.

DEBE responder 400 con la lista `errors`, sin consultar los datos, si falta un parámetro, si el formato es incorrecto, si la fecha no existe, si `startDate` es posterior a `endDate` (a diferencia de `GET /admin/metrics`, ADM-003) o si el período supera 31 días, ambos extremos incluidos. DEBE responder 401 sin token y 403 a `JUGADOR`, `SUPER_ADMIN` y un `EMPLEADO` sin `VER_ESTADISTICAS`.

La respuesta 200 DEBE tener la forma `{ periodo, total, porDia }`:

- `periodo`: `{ desde, hasta }`, iguales a los parámetros recibidos.
- `porDia`: un elemento por cada día del negocio entre `desde` y `hasta`, ambos incluidos, en orden ascendente, también los días sin movimientos (con todos los valores en 0). Cada elemento tiene `fecha` (`YYYY-MM-DD`), `enLinea`, `enLugar`, `devuelto` y `neto`.
- `total`: `{ enLinea, enLugar, devuelto, neto }`, igual a la suma de los elementos de `porDia`.

Los montos DEBEN ser números. `devuelto` es positivo y `neto` es `enLinea + enLugar - devuelto`, que PUEDE ser negativo. La imputación de cada monto a un día se rige por ADM-027 a ADM-030.

Motivo: la recaudación por fecha de creación de la reserva (ADM-004) no refleja cuándo entra el dinero: una seña pagada hoy por un turno futuro o un saldo cobrado semanas después de reservar caían en el mes de la creación. El dueño puede dar acceso a las estadísticas.
(Previously: la consulta era solo del `DUENO`.)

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
- Dado un pedido sin token, con un token de `JUGADOR` o `SUPER_ADMIN`, o de un empleado sin `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/recaudacion`
- Entonces responde 401 sin token y 403 con "No tienes los permisos necesarios para realizar esta acción" a los demás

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

#### Escenario: Cobro en el lugar sobre una reserva anterior que mueve montos entre meses
- Dada una reserva anterior `CONFIRMED` de 25000 creada el 28 de noviembre de 2026, con una seña de 7500 pagada el 2 de diciembre de 2026
- Cuando se consultan noviembre y diciembre antes del cobro, y luego después de que el dueño registra el cobro en el lugar del saldo de 17500 el 3 de diciembre
- Entonces antes del cobro, noviembre suma 7500 en `enLinea` el 28 (día de la creación de la reserva) y diciembre no suma nada; después del cobro, noviembre no suma nada y diciembre suma 7500 en `enLinea` el 2 y 17500 en `enLugar` el 3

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

El panel DEBE ofrecer un selector de mes con una flecha "Mes anterior", una etiqueta con el mes en español (por ejemplo "diciembre de 2026") y una flecha "Mes siguiente", con las flechas como botones que no envían formularios y con nombres accesibles. La etiqueta DEBE anunciarse a los lectores de pantalla al cambiar. El mes inicial DEBE ser el mes actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador. El selector vive en el filtro "Mes" de "Todas las Reservas" (ADM-013) y en el de la pestaña "Estadísticas" (ADM-039); en ninguno "Mes siguiente" tiene máximo, porque hay turnos futuros reservados. Al pasar de diciembre a enero DEBE cambiar el año.

Motivo: el campo nativo de mes varía entre navegadores; un componente propio se ve igual en todos y se reutiliza.
(Previously: el selector vivía también en el resumen del mes sobre las pestañas (ADM-011), donde "Mes siguiente" se deshabilitaba en el mes actual; ese resumen se quitó y ya no hay un selector con máximo.)

#### Escenario: Mes inicial de noche
- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando el dueño elige el modo "Mes" del filtro de "Todas las Reservas"
- Entonces el selector muestra "agosto de 2026"

#### Escenario: Cambio de mes
- Dado el selector en "diciembre de 2026"
- Cuando el dueño pulsa "Mes anterior"
- Entonces muestra "noviembre de 2026"

#### Escenario: Cambio de año
- Dado el selector en "diciembre de 2026" en "Todas las reservas"
- Cuando el dueño pulsa "Mes siguiente"
- Entonces muestra "enero de 2027"

#### Escenario: Sin máximo en el historial
- Dado el selector de "Todas las reservas" en el mes actual
- Cuando el dueño pulsa "Mes siguiente"
- Entonces avanza al mes siguiente

#### Escenario: Sin máximo en Estadísticas
- Dado el filtro "Mes" de la pestaña "Estadísticas" en el mes actual
- Cuando se muestra el selector
- Entonces "Mes siguiente" y "Mes anterior" están habilitados y al pulsar "Mes siguiente" avanza al mes siguiente

#### Escenario: Febrero bisiesto
- Dado el selector en "febrero de 2028" en el filtro "Mes" de "Estadísticas"
- Cuando se piden los datos del mes
- Entonces las fechas son `startDate=2028-02-01` y `endDate=2028-02-29`

### ADM-032: Recaudación por día en el panel

El panel NO DEBE mostrar una lista de tarjetas "Por día" con los días del mes ni la aclaración de la seña y el saldo en dos días. La recaudación de un día DEBE verse como las tarjetas de estadística de ese día (ADM-035 en la grilla y en el historial; ADM-040 en "Estadísticas"), con ícono, etiqueta y valor, y en la tarjeta "Recaudación" el desglose "En línea", "En el lugar" y "Devuelto" debajo, formateados `es-AR` con prefijo `$`. La recaudación de todos los días del mes se ve solo en el gráfico "Ingresos por día" de la pestaña "Estadísticas" y en su tabla alternativa (ADM-041). El neto del día PUEDE ser negativo (por devoluciones de períodos anteriores) y se muestra con su signo (`formatearNeto`).

Motivo: la lista "Por día" repetía en tarjetas todos los días del mes; el dueño necesita ver un día concreto, el que elige en la grilla, en el historial o en "Estadísticas", y el ritmo del mes en un gráfico.
(Previously: el resumen del mes mostraba debajo de las tarjetas la lista "Por día", con una tarjeta por cada día con movimientos, del más reciente al más antiguo, una aclaración sobre la seña y el saldo en dos días y "No hubo ingresos en este mes."; en la fase 5c se quitó esa lista y el resumen del mes quedó con tres tarjetas, y en la fase 5d ese resumen se quitó de sobre las pestañas.)

#### Escenario: Sin lista por día
- Dado un mes con ingresos en varios días
- Cuando el dueño ve la pestaña "Estadísticas" con el filtro "Mes"
- Entonces ve tarjetas y gráficos, sin una lista de tarjetas por día ni la aclaración de la seña y el saldo, y los días solo en el gráfico "Ingresos por día" y su tabla

#### Escenario: Formato de las tarjetas del día
- Dado un día con movimientos
- Cuando el dueño lo elige en la grilla del día
- Entonces la tarjeta "Recaudación" tiene ícono, etiqueta y valor, y debajo figuran "En línea", "En el lugar" y "Devuelto" de ese día

#### Escenario: Día con devolución
- Dado un día con una devolución y ningún ingreso
- Cuando el dueño lo elige en la grilla del día
- Entonces la tarjeta "Recaudación" muestra el neto negativo y el monto en "Devuelto"

#### Escenario: Día sin ingresos
- Dado un día sin movimientos
- Cuando el dueño lo elige en la grilla del día
- Entonces la tarjeta "Recaudación" muestra $0 con el desglose en $0

### ADM-033: Actualización de las estadísticas tras las acciones del dueño

El panel DEBE volver a pedir las estadísticas del período mostrado en la pestaña activa (las tarjetas de ADM-035 en "Grilla del Día" y "Todas las Reservas"; los datos del tablero de ADM-039 en "Estadísticas") cada vez que una acción del dueño termina con una respuesta correcta y cambia dinero o estados: registrar, cambiar o borrar el cobro en el lugar; marcar o desmarcar una reserva como jugada o cancelarla desde la "Grilla del Día"; cancelar desde "Todas las Reservas" (ADM-014); reembolsar un pago; y cargar un turno manual. La nueva consulta NO DEBE mostrar el indicador de carga ni borrar los valores mostrados; si falla, DEBE conservarlos y avisar según ADM-035 o ADM-043. El panel NO DEBE ajustar las tarjetas localmente.

La pestaña "Estadísticas" DEBE volver a pedir todos sus datos cada vez que se abre, también al volver a ella desde otra pestaña, de modo que refleje las acciones hechas mientras estaba cerrada; al abrirla NO DEBE mostrar los valores de una visita anterior bajo el período actual (ADM-043).

Motivo: las tarjetas solo se pedían al montar el panel, el ajuste local fallaba cuando la reserva era de otro mes y, al quitar el resumen del mes de sobre las pestañas, la pestaña "Estadísticas" es la que debe mostrar siempre el dinero y los turnos vigentes.
(Previously: volvía a pedir el resumen del mes mostrado sobre las pestañas (ADM-011) además de las estadísticas del período de la pestaña activa; no existía una pestaña que se vuelva a pedir al abrirse.)

#### Escenario: Registrar un cobro
- Dadas las tarjetas del día en pantalla en la "Grilla del Día"
- Cuando el dueño registra el cobro en el lugar de una reserva y el servidor responde 200
- Entonces las tarjetas del día se vuelven a pedir y reflejan el cobro, sin recargar la página

#### Escenario: Cancelar desde la grilla
- Dada una reserva `CONFIRMED` en la grilla
- Cuando el dueño la cancela con éxito
- Entonces las tarjetas del día de la grilla se vuelven a pedir

#### Escenario: Reembolso
- Dado un pago reembolsable de una reserva cancelada, en "Todas las Reservas" con el filtro "Mes" que incluye el día del reembolso
- Cuando el dueño lo reembolsa con éxito
- Entonces las tarjetas del filtro se vuelven a pedir y el monto aparece en "Devuelto" el día del reembolso

#### Escenario: Acción fallida
- Dada cualquiera de esas acciones
- Cuando el servidor responde un error
- Entonces las estadísticas no se vuelven a pedir y las tarjetas conservan sus valores

#### Escenario: Mes distinto del mostrado
- Dadas las tarjetas de noviembre en pantalla en "Todas las Reservas" con el filtro "Mes"
- Cuando el dueño cancela una reserva creada en diciembre
- Entonces se vuelve a pedir noviembre y sus valores quedan correctos

#### Escenario: Estadísticas al volver a la pestaña
- Dado el dueño que abrió "Estadísticas", cambió a la "Grilla del Día" y registró allí el cobro en el lugar de una reserva del día
- Cuando vuelve a "Estadísticas"
- Entonces la pestaña pide de nuevo la recaudación y la ocupación y la recaudación del día y del mes refleja el cobro

#### Escenario: Sin valores de la visita anterior
- Dado el dueño que sale de "Estadísticas" y vuelve a abrirla
- Cuando la pestaña se monta y todavía no llegaron los datos
- Entonces las tarjetas muestran el indicador de carga (ADM-043) y no los valores de la visita anterior

### ADM-034: Campo de fecha del panel

Los campos de fecha del panel (la fecha de la "Grilla del Día", la de "Todas las Reservas" y la de "Mis reservas" del jugador) DEBEN usar un campo de fecha con el aspecto del tema vigente (ADM-059), con el icono del calendario visible sobre el fondo del campo y un botón con el nombre accesible "Abrir calendario" que abre el selector de fechas del navegador. Si el navegador no puede abrirlo, el botón DEBE llevar el foco al campo. El campo NO DEBE mostrar dos iconos de calendario y DEBE permitir escribir la fecha con el teclado. Cambiar la fecha DEBE conservar el comportamiento del requisito de cada pestaña. En "Mis reservas" solo cambia el campo; su filtro no cambia.

Motivo: el requisito exigía un aspecto oscuro, que contradice los temas claros.
(Previously: el campo debía tener aspecto oscuro, con el icono visible sobre fondo oscuro.)

#### Escenario: Icono visible
- Dado el campo de fecha de la grilla en cada uno de los cinco temas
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

El panel DEBE mostrar, solo al `DUENO` y al `EMPLEADO` con `VER_ESTADISTICAS` (AUT-042), tarjetas de estadística de un único período: "Recaudación" (el `neto` del `total` de `GET /admin/recaudacion`, formateado `es-AR` con prefijo `$`, con su desglose "En línea", "En el lugar" y "Devuelto" debajo), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`) de `GET /admin/metrics`, al mismo nivel (misma altura, y el ícono, la etiqueta y el valor en la misma posición vertical en las tres; el desglose queda debajo de esa fila sin desalinear las otras dos), con un título que indica el período. El panel NO DEBE mostrar `totalRevenueARS`. Mientras cargan por primera vez DEBE mostrar "..." y, si no hay valor, 0. Las tarjetas son operativas y por eso se mantienen en "Grilla del Día" y en "Todas las Reservas"; no se muestran en "Estadísticas" (ADM-040):

- En la pestaña "Grilla del Día", encima de la grilla, el período es la fecha elegida en el campo de fecha de la grilla (ADM-012, ADM-034): un solo día, con `startDate` igual a `endDate`, y el título "Resumen del día" seguido de esa fecha.
- En la pestaña "Todas las Reservas", debajo del filtro, el período sigue el filtro (ADM-013): en el modo "Día", esa fecha; en el modo "Mes", ese mes (del día 1 al último día); y en el modo "Todas" NO DEBE mostrar tarjetas.

Las tarjetas DEBEN pedir `GET /admin/metrics` y `GET /admin/recaudacion` (ADM-026) con el período mostrado y volver a pedirlos al cambiar la fecha, el modo o el mes. Mientras cargan un período nuevo DEBEN conservar el título y los valores del período anterior, atenuados y con `aria-busy`, hasta que lleguen los nuevos, sin ocultar la grilla ni el listado; "..." queda para la primera carga o cuando no hay valores anteriores. La atenuación DEBE ser una transición de opacidad con un retraso corto (unos 150 ms), de modo que una respuesta rápida no parpadee, y estas tarjetas NO DEBEN contar hasta el valor. Tras una acción del dueño (ADM-033) DEBEN volver a pedirse sin indicador de carga. Si falla alguno de los dos pedidos, DEBEN mostrar "No se pudo cargar el resumen." con un botón "Reintentar", registrar el error en la consola y conservar los valores mostrados antes; la grilla y el listado siguen disponibles. Los conteos son por fecha de creación de la reserva (ADM-004) y la recaudación por fecha de ingreso del dinero (ADM-026): ambos del período mostrado, no de la fecha del turno.

Las tarjetas son siempre de todo el negocio: NO DEBEN filtrarse por la cancha elegida en el selector de "Todas las Reservas" (ADM-013), y sus pedidos NO DEBEN incluir `courtId`. Cuando hay una cancha elegida en ese selector, el título de las tarjetas DEBE agregar "(todas las canchas)" al título del período, para que el dueño no confunda su alcance; sin una cancha elegida ("Todas las canchas") y en la "Grilla del Día" el título no lo lleva.

Para un `EMPLEADO` sin `VER_ESTADISTICAS` el panel NO DEBE mostrar las tarjetas ni pedir sus datos en ninguna pestaña.

Motivo: las estadísticas del negocio las ve el dueño y quien él autorice.
(Previously: las tarjetas se mostraban a quien usara el panel, que era solo el dueño.)

#### Escenario: Día de la grilla
- Dado el dueño en la pestaña "Grilla del Día" con la fecha elegida 12 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces encima de la grilla aparecen las tres tarjetas con el título "Resumen del día" y esa fecha, pedidas con `startDate=2026-12-12` y `endDate=2026-12-12`

#### Escenario: Cambio de fecha de la grilla
- Dada la grilla con tarjetas del día 12
- Cuando el dueño elige el día 11 en el campo de fecha
- Entonces las tarjetas conservan el título y los valores del día 12, atenuados, hasta recibir los del día 11, sin pasar por "...", y la grilla se actualiza según ADM-012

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

#### Escenario: Primera carga de las tarjetas
- Dada la pestaña recién abierta, sin valores anteriores
- Cuando los pedidos del período todavía no respondieron
- Entonces las tarjetas muestran "..."

#### Escenario: Empleado sin tarjetas
- Dado un empleado sin `VER_ESTADISTICAS` en "Grilla del Día" y en "Todas las Reservas" con el filtro "Día"
- Cuando se muestran las pestañas
- Entonces no hay tarjetas ni pedidos a `GET /admin/metrics` o `GET /admin/recaudacion`

#### Escenario: Empleado con tarjetas
- Dado un empleado con `VER_ESTADISTICAS` en "Grilla del Día"
- Cuando se muestra la pestaña
- Entonces ve las tres tarjetas del día elegido

### ADM-036: Ocupación por período

El sistema DEBE devolver con `GET /api/v1/admin/ocupacion` (`DUENO`, o `EMPLEADO` con `VER_ESTADISTICAS`, AUT-042) los turnos del negocio de quien consulta y su ocupación por fecha del turno, para el período indicado por los parámetros de consulta `startDate` y `endDate`, ambos obligatorios, con el formato `YYYY-MM-DD` y una fecha de calendario que exista. El negocio DEBE tomarse siempre del token: la ruta no recibe identificadores del cliente, y los turnos y canchas de otros negocios NO DEBEN contarse ni figurar.

DEBE responder 400 con la lista `errors`, sin consultar los datos, si falta un parámetro, si el formato es incorrecto, si la fecha no existe, si `startDate` es posterior a `endDate` o si el período supera 31 días, ambos extremos incluidos (las mismas reglas que ADM-026). DEBE responder 401 sin token y 403 a `JUGADOR`, `SUPER_ADMIN` y un `EMPLEADO` sin `VER_ESTADISTICAS`.

La respuesta 200 DEBE tener la forma `{ periodo, total, porDia, porCancha, porHora, porDiaSemana }`:

- `periodo`: `{ desde, hasta }`, iguales a los parámetros recibidos.
- `porDia`: un elemento por cada día entre `desde` y `hasta`, ambos incluidos, en orden ascendente, también los días sin turnos (con todos los valores en 0). Cada elemento tiene `fecha` (`YYYY-MM-DD`), `turnos`, `minutosReservados`, `minutosEnHorario`, `minutosOfrecidos` y `estados` (`{ confirmados, jugados, pendientes, cancelados }`).
- `porCancha`: un elemento por cada cancha activa del negocio, aunque no tenga turnos, más cada cancha inactiva que tenga algún turno en el período, ordenados por nombre. Cada elemento tiene `idCancha`, `nombre`, `activa`, `turnos`, `minutosReservados`, `minutosEnHorario` y `minutosOfrecidos` (`null` en una cancha inactiva, ADM-038).
- `porHora`: 24 elementos `{ hora, turnos }`, de la hora 0 a la 23, también las horas sin turnos.
- `porDiaSemana`: 7 elementos `{ dia, turnos }`, de 0 (domingo) a 6 (sábado), también los días sin turnos.
- `total`: `{ turnos, minutosReservados, minutosEnHorario, minutosOfrecidos, estados }`, igual a la suma de los elementos de `porDia`. La suma de `turnos` de `porCancha`, de `porHora` y de `porDiaSemana` DEBE ser igual a `total.turnos`.

Todos los valores DEBEN ser números enteros no negativos. Qué turnos se cuentan y cómo se agrupan se rige por ADM-037; la capacidad y los minutos en horario, por ADM-038.

Motivo: `GET /admin/metrics` agrupa por fecha de creación (ADM-004) y no distingue canchas ni horas; la ocupación necesita la fecha del turno y se calcula en el servidor, donde ya están el aislamiento por negocio y la hora del negocio. El dueño puede dar acceso a las estadísticas.
(Previously: la consulta era solo del `DUENO`.)

#### Escenario: Mes completo
- Dado un `DUENO` con turnos en varios días, canchas y horas de diciembre de 2026
- Cuando consulta `startDate=2026-12-01&endDate=2026-12-31`
- Entonces responde 200 con `periodo` `{ desde: "2026-12-01", hasta: "2026-12-31" }`, 31 elementos en `porDia`, 24 en `porHora`, 7 en `porDiaSemana` y `total` igual a la suma de `porDia`

#### Escenario: Período sin turnos
- Dado un negocio con una cancha activa y sin turnos en el período
- Cuando consulta una semana
- Entonces `porDia` tiene 7 elementos con todos los valores en 0 salvo `minutosOfrecidos`, `porCancha` incluye la cancha con 0 turnos, y `total.turnos` es 0

#### Escenario: Mes bisiesto
- Dado un `DUENO` autenticado
- Cuando consulta `startDate=2028-02-01&endDate=2028-02-29`
- Entonces responde 200 con 29 elementos en `porDia`, el último con `fecha` "2028-02-29"

#### Escenario: Rango máximo
- Dado un `DUENO` autenticado
- Cuando consulta `startDate=2026-12-01&endDate=2026-12-31` (31 días) y luego `startDate=2026-12-01&endDate=2027-01-01` (32 días)
- Entonces la primera responde 200 y la segunda 400 con `errors` que contiene el campo `endDate`

#### Escenario: Rango invertido
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-12-31&endDate=2026-12-01`
- Entonces responde 400 con `errors` que contiene el campo `endDate`, sin devolver un período vacío

#### Escenario: Fecha inexistente o formato incorrecto
- Dado un `DUENO` autenticado
- Cuando envía `startDate=2026-02-31&endDate=2026-03-15`, `startDate=01/12/2026&endDate=2026-12-31`, o solo `startDate`
- Entonces responde 400 con `errors` que contiene el campo inválido o faltante, sin desbordar la fecha al mes siguiente

#### Escenario: Totales coherentes
- Dado un período con turnos en tres canchas
- Cuando se consulta
- Entonces `total.turnos` es igual a la suma de `turnos` de `porDia`, de `porCancha`, de `porHora` y de `porDiaSemana`

#### Escenario: Negocio ajeno
- Dados los negocios A y B, con canchas y turnos en B dentro del período
- Cuando el dueño de A consulta el mismo período, aun enviando un identificador de B en el pedido
- Entonces `porCancha` solo contiene canchas de A y ningún turno de B suma en ningún valor

#### Escenario: Sin permisos
- Dado un pedido sin token, con un token de `JUGADOR` o `SUPER_ADMIN`, o de un empleado sin `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/ocupacion`
- Entonces responde 401 sin token y 403 con "No tienes los permisos necesarios para realizar esta acción" a los demás

### ADM-037: Turnos que cuentan en la ocupación

La ocupación (ADM-036) DEBE considerar los turnos del período por la fecha del turno: reservas del negocio cuyo `startTime` cae entre las `00:00:00.000Z` de `startDate` y las `23:59:59.999Z` de `endDate`, comparando `startTime` directamente (hora de reloj del negocio con rótulo UTC), sin convertir zonas horarias ni depender de la zona horaria del servidor, igual que la agenda diaria (RES-013). NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual, de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`. NO DEBE considerar los bloqueos de turnos (estado `BLOCKED`, RES-045): un bloqueo no suma en `turnos`, `minutosReservados`, `minutosEnHorario`, `estados`, `porCancha`, `porHora` ni `porDiaSemana`, tampoco su madrugada ni su parte que cruza la medianoche (ADM-038), y su presencia NO DEBE reducir `minutosOfrecidos`: un turno bloqueado sigue contando como capacidad ofrecida (decisión 2: el bloqueo no cuenta como turno reservado ni resta capacidad).

Un turno cuenta como ocupado (en `turnos`, `minutosReservados`, `porCancha`, `porHora` y `porDiaSemana`) si está `CONFIRMED`, `COMPLETED` o `PENDING` vigente. Una reserva `CANCELLED` NO DEBE contar como ocupada: solo suma en `estados.cancelados`. `estados` DEBE contar `CONFIRMED` en `confirmados`, `COMPLETED` en `jugados`, `PENDING` vigente en `pendientes` y `CANCELLED` en `cancelados`; `turnos` es `confirmados + jugados + pendientes`.

Cada turno DEBE agruparse por el día de la fecha de `startTime`, por su hora de inicio en UTC (`getUTCHours()`; un turno que cruza de hora cuenta en la hora en que empieza), por el día de la semana de esa fecha (`getUTCDay()`, 0 es domingo) y por su cancha. Los minutos reservados de un turno son la diferencia entre `endTime` y `startTime` en minutos. Las canchas inactivas con turnos en el período DEBEN figurar en `porCancha`; las inactivas sin turnos no. Una cancha inactiva con solo bloqueos en el período NO figura (los bloqueos no son turnos).

Motivo: el tablero cuenta turnos por la fecha del turno y no por la de creación (decisión P1, 2026-12-12); un turno de enero reservado en diciembre es de enero; y el bloqueo de turnos no es una reserva ni reduce la capacidad (decisión 2, 2026-12-17).
(Previously: el texto no mencionaba los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Estados a sus contadores
- Dado un día con 2 reservas `CONFIRMED`, 1 `COMPLETED`, 1 `PENDING` vigente y 1 `CANCELLED`
- Cuando se consulta ese día
- Entonces `estados` es `{ confirmados: 2, jugados: 1, pendientes: 1, cancelados: 1 }` y `turnos` es 4

#### Escenario: Cancelada no ocupa
- Dada una reserva `CANCELLED` de 60 minutos a las 18:00
- Cuando se consulta su día
- Entonces suma 1 en `estados.cancelados` y nada en `turnos`, `minutosReservados`, `porHora`, `porDiaSemana` ni `porCancha`

#### Escenario: Vencidas no cuentan
- Dadas una reserva `EXPIRED` y una `PENDING` con `expiresAt` en el pasado que el barrido aún no pasó a `EXPIRED`, ambas con `startTime` en el período
- Cuando se consulta el período antes y después del barrido
- Entonces ninguna suma en ningún valor y ambos resultados son idénticos

#### Escenario: Fecha del turno y no de creación
- Dada una reserva creada el 28 de noviembre para un turno del 15 de diciembre
- Cuando se consultan noviembre y diciembre
- Entonces el turno cuenta en diciembre y no en noviembre

#### Escenario: Turno de las 23:00
- Dado un turno de 60 minutos con `startTime` `2026-12-31T23:00:00.000Z`
- Cuando se consulta diciembre y luego enero de 2027
- Entonces cuenta el 31 de diciembre, en la hora 23, y no en enero

#### Escenario: Límites del período
- Dados turnos con `startTime` `2026-12-01T00:00:00.000Z`, `2026-12-31T23:59:59.999Z` y `2027-01-01T00:00:00.000Z`
- Cuando se consulta `2026-12-01` a `2026-12-31`
- Entonces cuentan los dos primeros y no el tercero

#### Escenario: Día de la semana
- Dados un turno el domingo 13 de diciembre de 2026 y otro el lunes 14
- Cuando se consulta diciembre
- Entonces `porDiaSemana` suma 1 en `dia` 0 y 1 en `dia` 1

#### Escenario: Turno de 90 minutos
- Dado un turno de las 18:00 a las 19:30
- Cuando se consulta su día
- Entonces suma 90 en `minutosReservados` y 1 en `turnos`, y cuenta en la hora 18 de `porHora`

#### Escenario: Cancha inactiva con turnos
- Dada una cancha inactiva con un turno `CONFIRMED` en el período y otra inactiva sin turnos
- Cuando se consulta el período
- Entonces la primera figura en `porCancha` con `activa` falso y la segunda no figura

#### Escenario: Cancha activa sin turnos
- Dada una cancha activa sin turnos en el período
- Cuando se consulta el período
- Entonces figura en `porCancha` con `turnos` 0

#### Escenario: El bloqueo no cuenta como turno
- Dado un día con 2 reservas `CONFIRMED` y 3 bloqueos de 60 minutos en la misma cancha
- Cuando se consulta ese día
- Entonces `estados` es `{ confirmados: 2, jugados: 0, pendientes: 0, cancelados: 0 }`, `turnos` es 2, `minutosReservados` es 120 y los bloqueos no suman en `porHora`, `porDiaSemana` ni `porCancha`

#### Escenario: El bloqueo no resta capacidad
- Dada una cancha activa sin horario propio (900 minutos por día) con 4 bloqueos de 60 minutos el mismo día
- Cuando se consulta ese día
- Entonces `minutosOfrecidos` de la cancha es 900, `minutosEnHorario` es 0 y la ocupación es 0 %

#### Escenario: Cancha totalmente bloqueada
- Dada una cancha activa cuyos turnos del día están todos bloqueados
- Cuando se consulta ese día
- Entonces `turnos` es 0, `minutosEnHorario` es 0 y `minutosOfrecidos` es la capacidad completa del día

#### Escenario: Bloqueo de madrugada del día anterior
- Dada una cancha con el viernes de 18:00 a 01:00 y un bloqueo del viernes de 23:30 a 00:30 que cruza la medianoche
- Cuando se consulta el viernes y el sábado
- Entonces no suma en `minutosEnHorario` de ninguno de los dos días

#### Escenario: Cancha inactiva con solo bloqueos
- Dada una cancha inactiva con solo un bloqueo en el período
- Cuando se consulta el período
- Entonces la cancha no figura en `porCancha`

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

### ADM-039: Pestaña "Estadísticas" y filtro único

El panel DEBE ofrecer, solo al `DUENO` y al `EMPLEADO` con `VER_ESTADISTICAS` (AUT-042), una pestaña "Estadísticas", primera en la barra de pestañas (antes de "Grilla del Día"), con un ícono de gráfico de barras. La pestaña inicial del panel DEBE seguir siendo "Grilla del Día"; la vuelta de Mercado Pago abre "Configuración" (ADM-022). El panel NO DEBE mostrar un resumen del mes sobre las pestañas (ADM-011).

La pestaña DEBE ofrecer un único filtro de período con dos modos, "Día" (con el campo de fecha de ADM-034) y "Mes" (con el selector de mes de ADM-031, sin mes máximo), que gobierna todos los bloques de la pestaña. El filtro NO DEBE ofrecer el modo "Todas". El estado inicial DEBE ser el modo "Día" con el día actual del negocio (`America/Argentina/Buenos_Aires`), sin depender de la zona horaria del navegador, y DEBE conservarse al cambiar de pestaña y volver.

Con el modo "Día", la pestaña DEBE mostrar el bloque del día elegido y el bloque del mes al que pertenece ese día; cambiar el día a otro mes DEBE cambiar el mes del tablero. Con el modo "Mes", DEBE mostrar solo el bloque del mes elegido. La pestaña DEBE pedir los datos del mes completo (del día 1 al último día, como máximo 31 días): `GET /admin/recaudacion` (ADM-026) y `GET /admin/ocupacion` (ADM-036); las cifras de un día salen de `porDia` de esos pedidos, sin pedidos extra por el día. Cambiar el día dentro del mismo mes NO DEBE volver a pedir los datos del mes.

Motivo: las estadísticas las ve el dueño y quien él autorice, y Mercado Pago pasa a "Configuración".
(Previously: la pestaña era de quien usara el panel y la vuelta de Mercado Pago abría "Mercado Pago".)

#### Escenario: Primera pestaña, inicial en la grilla
- Dado el dueño que abre el panel
- Cuando se muestra la barra de pestañas
- Entonces "Estadísticas" es la primera pestaña, la pestaña activa es "Grilla del Día" y no hay resumen del mes sobre las pestañas

#### Escenario: Empleado según el acceso
- Dados un empleado con `VER_ESTADISTICAS` y otro sin él
- Cuando cada uno abre el panel
- Entonces solo el primero ve la pestaña "Estadísticas" y se piden sus datos

#### Escenario: Filtro inicial
- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando el dueño abre "Estadísticas"
- Entonces el filtro está en "Día" con el 31 de agosto de 2026 y los datos del mes se piden con `startDate=2026-08-01` y `endDate=2026-08-31`

#### Escenario: Modo Día
- Dado el filtro en "Día" con el 15 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces aparecen el bloque del día 15 y el bloque de diciembre de 2026, con los datos pedidos una sola vez con `startDate=2026-12-01` y `endDate=2026-12-31`

#### Escenario: Modo Mes
- Dado el filtro en "Mes" con diciembre de 2026
- Cuando se muestra la pestaña
- Entonces aparece solo el bloque del mes y no el del día

#### Escenario: Cambio de día dentro del mes
- Dado el modo "Día" con el 15 de diciembre de 2026 y los datos del mes en pantalla
- Cuando el dueño elige el 20 de diciembre
- Entonces el bloque del día muestra las cifras del 20 tomadas de los datos ya pedidos y no se hace ningún pedido nuevo

#### Escenario: Cambio de día a otro mes
- Dado el modo "Día" con el 31 de diciembre de 2026
- Cuando el dueño elige el 1 de enero de 2027
- Entonces el bloque del mes pasa a enero de 2027 y se piden los datos con `startDate=2027-01-01` y `endDate=2027-01-31`

#### Escenario: Sin modo Todas
- Dado el filtro de la pestaña
- Cuando el dueño lo ve
- Entonces ofrece solo "Día" y "Mes"

#### Escenario: Mes futuro
- Dado el filtro en "Mes"
- Cuando el dueño avanza al mes siguiente al actual
- Entonces se piden los datos de ese mes y se muestran sus turnos reservados y la recaudación en 0

#### Escenario: Filtro conservado
- Dado el filtro en "Mes" con noviembre de 2026
- Cuando el dueño cambia a "Grilla del Día" y vuelve a "Estadísticas"
- Entonces el filtro sigue en "Mes" con noviembre de 2026

### ADM-040: Tarjetas y comparación con el mes anterior

La pestaña "Estadísticas" (ADM-039) DEBE mostrar tarjetas de estadística, con ícono, etiqueta y valor, agrupadas por bloque y con el criterio de fecha rotulado en cada bloque: el dinero por fecha de ingreso (ADM-026) y los turnos por fecha del turno (ADM-037).

El bloque del día (solo con el modo "Día") DEBE mostrar cuatro tarjetas: "Recaudación del día" (el neto del día con su signo, `formatearNeto`, y debajo "En línea", "En el lugar" y "Devuelto" del día; y "N % del mes", entero redondeado, solo si el neto del mes es mayor que 0), "Turnos del día" (turnos ocupados y horas reservadas), "Ocupación del día" (porcentaje, ADM-038) y "Cancelaciones del día" (cantidad). El bloque del mes DEBE mostrar cuatro tarjetas: "Recaudación" (neto del mes y su desglose), "Turnos" (turnos ocupados y horas reservadas), "Ocupación" (porcentaje) y "Cancelaciones" (cantidad y tasa de cancelación, `cancelados / (turnos + cancelados)`, redondeada al entero; sin valor, "—", si el denominador es 0). Las horas se expresan en horas, con coma decimal si no son enteras (por ejemplo "7,5 h"). El porcentaje de ocupación es `minutosEnHorario / minutosOfrecidos` redondeado al entero, nunca mayor que 100 %, y "—" cuando `minutosOfrecidos` es 0. Junto a cada porcentaje de ocupación DEBE verse una nota visible que aclare que se calcula con el horario configurado de cada cancha o, si no tiene, de 08:00 a 23:00. Las tarjetas "Turnos" y "Cancelaciones" cuentan por fecha del turno (ADM-037), no por la de creación.

Las tarjetas del bloque del mes DEBEN mostrar una comparación con el mes anterior; las del día no. El período de comparación es:

- Si el mes mostrado es anterior al mes actual del negocio o posterior a él: el mes anterior completo, del día 1 al último día (por ejemplo, para enero de 2027, del 2026-12-01 al 2026-12-31), y el valor actual es el del mes completo.
- Si el mes mostrado es el mes en curso: los mismos días del mes anterior, del día 1 al día actual del negocio, recortado al último día de ese mes anterior cuando este tiene menos días (hoy 31 contra un mes de 30 días; hoy 29, 30 o 31 contra febrero de 28 días, o hoy 30 o 31 contra febrero bisiesto de 29), y el valor actual es la suma de `porDia` del día 1 al día actual (para que no se compare un mes a medias contra uno completo).
- El mes anterior de enero es diciembre del año anterior.

La comparación DEBE pedirse con `GET /admin/recaudacion` y `GET /admin/ocupacion` de ese período de comparación, y mostrar su rótulo (por ejemplo "vs. noviembre" o "vs. 1 al 12 de noviembre"). Para el dinero y los conteos DEBE mostrar la diferencia absoluta con signo (por ejemplo "+$12.000") y el porcentaje de variación solo si el valor anterior es mayor que 0; para la ocupación, la diferencia en puntos porcentuales. Si el valor anterior es 0, DEBE mostrar "Sin datos para comparar". El sentido NO DEBE indicarse solo con el color: DEBE incluir una flecha, el signo y, en el nombre accesible, "más que", "menos que" o "igual que". Si el pedido de la comparación falla, las tarjetas DEBEN mostrarse sin comparación y sin aviso.

Motivo: el dueño necesita saber si el mes va mejor o peor que el anterior sin comparar un mes a medias contra uno completo.

#### Escenario: Bloque del día
- Dado el modo "Día" con el 12 de diciembre de 2026, un neto del día de 7500 (5000 en línea y 2500 en el lugar), 3 turnos de 60 minutos, 4 cancelados y un neto del mes de 30000
- Cuando se muestra la pestaña
- Entonces "Recaudación del día" muestra $7.500 con "En línea" $5.000, "En el lugar" $2.500, "Devuelto" $0 y "25 % del mes", "Turnos del día" muestra 3 y "3 h", y "Cancelaciones del día" muestra 4

#### Escenario: Día con neto negativo
- Dado un día con una devolución de 7500 y sin otros movimientos, en un mes con neto positivo
- Cuando se muestra el bloque del día
- Entonces "Recaudación del día" muestra -$7.500 con "Devuelto" $7.500

#### Escenario: Sin porcentaje del mes
- Dado un mes con neto 0 o negativo
- Cuando se muestra el bloque del día
- Entonces "Recaudación del día" no muestra "% del mes"

#### Escenario: Bloque del mes
- Dado el modo "Mes" con diciembre de 2026 con 40 turnos ocupados de 60 minutos (40 horas reservadas, todas dentro del horario), 5 cancelados y 80 horas ofrecidas
- Cuando se muestra la pestaña
- Entonces las tarjetas muestran Recaudación con su desglose, "Turnos" 40 y "40 h", "Ocupación" 50 % con la nota del horario y "Cancelaciones" 5 con la tasa 11 %

#### Escenario: Ocupación no disponible
- Dado un mes en que ninguna cancha activa ofrece capacidad
- Cuando se muestra la tarjeta "Ocupación"
- Entonces muestra "—" y no un porcentaje

#### Escenario: Comparación de un mes pasado
- Dado el mes "noviembre de 2026" mostrado en diciembre de 2026
- Cuando se piden los datos
- Entonces la comparación se pide con `startDate=2026-10-01` y `endDate=2026-10-31` y se rotula "vs. octubre"

#### Escenario: Comparación de un mes futuro
- Dado el mes "enero de 2027" mostrado el 12 de diciembre de 2026
- Cuando se piden los datos
- Entonces la comparación se pide con `startDate=2026-12-01` y `endDate=2026-12-31` y el valor actual es el del mes completo

#### Escenario: Comparación del mes en curso
- Dado el mes en curso "diciembre de 2026" y hoy el 12 de diciembre de 2026 en el negocio
- Cuando se piden los datos
- Entonces la comparación se pide con `startDate=2026-11-01` y `endDate=2026-11-12`, se rotula "vs. 1 al 12 de noviembre" y el valor actual comparado es la suma de `porDia` del 1 al 12 de diciembre

#### Escenario: Recorte del día 31
- Dado el mes en curso "mayo de 2027" y hoy el 31 de mayo de 2027
- Cuando se piden los datos
- Entonces la comparación se pide con `startDate=2027-04-01` y `endDate=2027-04-30`

#### Escenario: Recorte contra febrero
- Dados el mes en curso "marzo de 2027" con hoy el 30 de marzo, y el mes en curso "marzo de 2028" con hoy el 30 de marzo
- Cuando se piden los datos
- Entonces las comparaciones se piden con `endDate=2027-02-28` y `endDate=2028-02-29` respectivamente, ambas con `startDate` el día 1 de febrero

#### Escenario: Enero en curso
- Dado el mes en curso "enero de 2027" y hoy el 10 de enero de 2027
- Cuando se piden los datos
- Entonces la comparación se pide con `startDate=2026-12-01` y `endDate=2026-12-10`

#### Escenario: Variación con dinero
- Dado un valor actual de $42.000 y un valor anterior de $30.000
- Cuando se muestra la comparación de "Recaudación"
- Entonces muestra una flecha hacia arriba, "+$12.000", "+40 %" y el nombre accesible incluye "más que"

#### Escenario: Valor anterior 0
- Dado un valor anterior de 0 (sin turnos o sin ingresos en el período de comparación)
- Cuando se muestra la comparación
- Entonces muestra "Sin datos para comparar" y no un porcentaje

#### Escenario: Variación de la ocupación
- Dada una ocupación actual de 55 % y una anterior de 50 %
- Cuando se muestra la comparación de "Ocupación"
- Entonces muestra "+5 puntos" con una flecha hacia arriba

#### Escenario: Falla la comparación
- Dado que el pedido del período de comparación falla y los del mes responden bien
- Cuando se muestra la pestaña
- Entonces las tarjetas del mes se muestran con sus valores, sin comparación y sin aviso de error

#### Escenario: Sin comparación en el día
- Dado el bloque del día
- Cuando se muestra
- Entonces ninguna de sus tarjetas muestra comparación

### ADM-041: Gráficos del tablero

La pestaña "Estadísticas" DEBE mostrar, del mes elegido, los siguientes gráficos, cada uno con su título y el criterio de fecha en su leyenda ("por fecha de ingreso" o "por fecha del turno"), dibujados sin dependencias de gráficos de terceros y con la leyenda en texto:

1. "Ingresos por día" (por fecha de ingreso, `porDia` de ADM-026): una columna por día del mes con "En línea" y "En el lugar" apilados y las devoluciones como columna negativa bajo el eje. Con el modo "Día", el día elegido DEBE resaltarse con un borde y una etiqueta.
2. "Composición de ingresos" (por fecha de ingreso, `total` de ADM-026): una barra al 100 % de "En línea" frente a "En el lugar", con "Devuelto" en texto.
3. "Turnos por estado" (por fecha del turno, `total.estados`): una barra de composición de jugados, confirmados, pendientes y cancelados, con la cantidad de cada uno. Cada parte DEBE usar el tono de su estado de reserva (ADM-013): jugados información, confirmados éxito, pendientes aviso y cancelados error, también en su leyenda.
4. "Ocupación por cancha" (por fecha del turno): una barra horizontal por cada cancha de `porCancha`, ordenadas de mayor a menor ocupación (empates por nombre), con las horas y el porcentaje; las canchas sin capacidad (inactivas o con `minutosOfrecidos` 0) van al final, rotuladas "Inactiva" o con porcentaje "—", mostrando solo sus horas. La nota del horario de ADM-040 DEBE verse en el gráfico.
5. "Horarios con más demanda" (por fecha del turno, `porHora`): una columna por hora desde la menor entre las 08:00 y la primera hora con turnos, hasta la mayor entre las 22:00 y la última hora con turnos.
6. "Turnos por día de la semana" (por fecha del turno, `porDiaSemana`): siete columnas ordenadas de lunes a domingo.

Cada gráfico DEBE mostrar el valor de cada barra o columna en un texto asociado (información emergente) y los montos con formato `es-AR` con prefijo `$`. Cada gráfico DEBE tener una tabla alternativa con los mismos datos (ADM-042). Con el eje de días en pantallas angostas, el gráfico 1 PUEDE rotular un día de cada cinco; los días de su tabla se rigen por ADM-042.

En "Ingresos por día", cada elemento de la leyenda ("En línea", "En el lugar" y "Devuelto") DEBE ser un botón con `aria-pressed` (verdadero con la serie visible) que oculta y vuelve a mostrar esa serie en el dibujo. Las tres series empiezan visibles y vuelven a estarlo al cambiar de mes o de pestaña. Ocultar una serie NO DEBE cambiar el color de las demás, los totales de la leyenda, el resumen textual, la tabla alternativa, las tarjetas ni los demás gráficos, ni enviar pedidos. Con las tres ocultas, el dibujo no muestra columnas y la leyenda permite volver a mostrarlas. Las leyendas de los demás gráficos NO cambian de comportamiento.

Motivo: dar al dueño una lectura visual del ritmo de caja, la calidad de la demanda y las horas y canchas más usadas, que insumen decisiones de precios y horarios; poder aislar una serie de ingresos; y que un color signifique siempre lo mismo para el estado de una reserva.
(Previously: las series de "Ingresos por día" no se podían ocultar, "Turnos por estado" no fijaba tonos y la tabla del gráfico 1 traía siempre todos los días.)

#### Escenario: Ingresos por día
- Dado diciembre de 2026 con ingresos en línea el día 2, en el lugar el día 5 y una devolución el día 7
- Cuando se muestra el gráfico "Ingresos por día"
- Entonces hay 31 columnas, la del 2 con la parte "En línea", la del 5 con la parte "En el lugar" y la del 7 como columna negativa bajo el eje

#### Escenario: Día resaltado
- Dado el modo "Día" con el 12 de diciembre
- Cuando se muestra "Ingresos por día"
- Entonces la columna del 12 tiene un borde y una etiqueta que la distinguen de las demás

#### Escenario: Criterio rotulado
- Dados los seis gráficos
- Cuando se muestran
- Entonces "Ingresos por día" y "Composición de ingresos" dicen "por fecha de ingreso" y los otros cuatro "por fecha del turno"

#### Escenario: Composición de ingresos
- Dado un mes con $30.000 en línea, $10.000 en el lugar y $4.000 devueltos
- Cuando se muestra "Composición de ingresos"
- Entonces la barra muestra 75 % en línea y 25 % en el lugar, con "Devuelto $4.000" en texto

#### Escenario: Ocupación por cancha ordenada
- Dadas tres canchas con ocupación de 20 %, 75 % y 50 % y una cancha inactiva con turnos
- Cuando se muestra "Ocupación por cancha"
- Entonces las barras van en el orden 75 %, 50 %, 20 % y al final la inactiva rotulada "Inactiva" con sus horas y sin porcentaje

#### Escenario: Muchas canchas
- Dado un negocio con 12 canchas
- Cuando se muestra "Ocupación por cancha"
- Entonces hay una fila por cancha, sin superponerse ni desbordar el contenedor

#### Escenario: Rango de horas
- Dado un mes con turnos solo entre las 10:00 y las 21:00
- Cuando se muestra "Horarios con más demanda"
- Entonces el eje va de 08:00 a 22:00

#### Escenario: Turnos fuera del rango habitual
- Dado un mes con un turno a las 06:00 y otro a las 23:00
- Cuando se muestra "Horarios con más demanda"
- Entonces el eje va de 06:00 a 23:00

#### Escenario: Día de la semana
- Dados turnos el domingo y el lunes
- Cuando se muestra "Turnos por día de la semana"
- Entonces el lunes es la primera columna y el domingo la última

#### Escenario: Turnos por estado
- Dado un mes con 10 jugados, 5 confirmados, 2 pendientes y 3 cancelados
- Cuando se muestra "Turnos por estado"
- Entonces la barra muestra las cuatro partes con sus cantidades en texto, con los tonos de información, éxito, aviso y error respectivamente, iguales en la leyenda

#### Escenario: Ocultar una serie
- Dado "Ingresos por día" con $30.000 en línea, $10.000 en el lugar y $4.000 devueltos
- Cuando el dueño pulsa "En línea" en la leyenda
- Entonces su botón queda con `aria-pressed` falso, el dibujo no muestra las partes "En línea", "En el lugar" y "Devuelto" conservan su color, la leyenda sigue diciendo $30.000, y la tabla y las tarjetas no cambian; al pulsarlo otra vez la serie vuelve

#### Escenario: Todas las series ocultas
- Dado "Ingresos por día" con movimientos
- Cuando el dueño oculta las tres series
- Entonces no hay columnas dibujadas, no aparece "Sin ingresos en <mes>.", los tres botones siguen disponibles con `aria-pressed` falso y la tabla conserva sus filas

#### Escenario: Cambio de mes
- Dada la serie "Devuelto" oculta en diciembre de 2026
- Cuando el dueño elige noviembre de 2026
- Entonces las tres series están visibles

#### Escenario: Series desde el teclado
- Dado el foco en el botón "En el lugar" de la leyenda
- Cuando el dueño presiona `Enter` o `Espacio`
- Entonces la serie se oculta, el foco sigue en el botón y su nombre accesible incluye "En el lugar"

#### Escenario: Otros gráficos de columnas
- Dados "Horarios con más demanda" y "Turnos por día de la semana"
- Cuando se muestran sus leyendas
- Entonces no ofrecen botones para ocultar series

### ADM-042: Accesibilidad de los gráficos

Cada gráfico de ADM-041 DEBE ser una figura con su título y su criterio de fecha como leyenda. El dibujo DEBE tener rol de imagen y un nombre accesible que apunte a un resumen textual generado con los datos (por ejemplo, "Ingreso neto máximo: $25.000 el lunes 7 de diciembre. Total del mes: $120.000."), y cada barra o columna DEBE tener un texto con su valor. Cada gráfico DEBE ofrecer, accesible por teclado, un control "Ver datos en tabla" que despliega una tabla real (con título y encabezados de columna y fila asociados) con los mismos datos que el dibujo.

La tabla de "Ingresos por día" DEBE mostrar por defecto solo los días con movimientos, es decir, con "En línea", "En el lugar" o "Devuelto" distinto de 0, aunque su neto sea 0. DEBE ofrecer un control accesible por teclado, "Ver todos los días", que expone si está activado, muestra todos los días del mes en orden y permite volver a solo los días con movimientos; vuelve a desactivado al cambiar de mes o de pestaña. En un mes sin movimientos, con el control desactivado, DEBE mostrar "Sin ingresos en <mes>." en lugar de una tabla sin filas. Las tablas de los demás gráficos muestran todos sus datos.

La información NO DEBE transmitirse solo con el color: DEBE haber una leyenda con texto y valores, un orden fijo de apilado, las devoluciones bajo el eje y con signo, y el día elegido resaltado con borde y etiqueta. Los colores de los elementos gráficos DEBEN tener un contraste de al menos 3:1 contra el fondo del panel en los cinco temas (ADM-059). Las animaciones se rigen por ADM-065 y DEBEN respetar `prefers-reduced-motion`. La disposición DEBE ser adaptable: las tarjetas en 1, 2 y 4 columnas según el ancho, los gráficos en 1 columna y en 2 desde el ancho grande, y sin desplazamiento horizontal de la página, salvo dentro de la tabla alternativa.

Motivo: un gráfico solo visual excluye a quienes usan lectores de pantalla o no distinguen colores; la tabla y el resumen garantizan que todos lean los mismos datos. El contraste pasa a ser obligatorio porque ahora se verifica con un script en cada tema. En "Ingresos por día", casi todas las filas valían $0.
(Previously: las tablas alternativas incluían siempre todos los días del mes.)

#### Escenario: Nombre accesible
- Dado un gráfico mostrado
- Cuando se inspecciona su árbol de accesibilidad
- Entonces el dibujo tiene rol de imagen y su nombre incluye el resumen textual con el valor máximo y el total

#### Escenario: Tabla alternativa
- Dado el gráfico "Ingresos por día" de diciembre de 2026 con movimientos solo los días 2, 5 y 7
- Cuando el dueño activa "Ver datos en tabla" con el teclado
- Entonces se despliega una tabla con una fila para cada uno de esos tres días y las columnas "En línea", "En el lugar", "Devuelto" y "Neto"

#### Escenario: Día con neto 0 y movimientos
- Dado un día con $5.000 en línea y $5.000 devueltos
- Cuando se muestra la tabla de "Ingresos por día"
- Entonces ese día figura, con "Neto" $0

#### Escenario: Ver todos los días
- Dada la tabla de diciembre de 2026 con tres días con movimientos
- Cuando el dueño activa "Ver todos los días" y luego lo desactiva
- Entonces primero muestra 31 filas y el control figura activado, y después vuelve a las tres filas, sin cambios en el dibujo

#### Escenario: Mes sin movimientos
- Dado diciembre de 2026 con turnos y sin movimientos de dinero
- Cuando el dueño despliega la tabla de "Ingresos por día"
- Entonces muestra "Sin ingresos en diciembre de 2026." en lugar de filas, y con "Ver todos los días" muestra los 31 días en $0

#### Escenario: Reinicio al cambiar de mes
- Dado "Ver todos los días" activado
- Cuando el dueño elige otro mes
- Entonces el control está desactivado

#### Escenario: Valor de cada barra
- Dada una columna del gráfico "Horarios con más demanda"
- Cuando el dueño la apunta o la recorre con el lector de pantalla
- Entonces se informa su hora y su cantidad de turnos

#### Escenario: No solo color
- Dado el gráfico "Turnos por estado"
- Cuando se ve en escala de grises
- Entonces cada parte se distingue por su leyenda con texto y su cantidad

#### Escenario: Contraste en cada tema
- Dado cada uno de los cinco temas
- Cuando se mide cada color de los elementos gráficos contra el fondo del panel
- Entonces todos dan al menos 3:1

#### Escenario: Movimiento reducido
- Dado un navegador con `prefers-reduced-motion` activado
- Cuando se muestran los gráficos y el esqueleto de carga
- Entonces no hay animación

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 500 píxeles
- Cuando se muestra la pestaña
- Entonces las tarjetas están en una columna, los gráficos en una columna y la página no se desplaza en horizontal

#### Escenario: Pantalla ancha
- Dado un ancho de pantalla de 1400 píxeles
- Cuando se muestra la pestaña
- Entonces las tarjetas están en cuatro columnas y los gráficos en dos

### ADM-043: Carga, error y vacío del tablero

La pestaña "Estadísticas" DEBE pedir en paralelo `GET /admin/recaudacion` y `GET /admin/ocupacion` del mes elegido (obligatorios) y los de la comparación (opcionales, ADM-040). Mientras llegan los datos de un mes nuevo, si hay un período en pantalla, DEBE conservarlo completo (sus títulos, tarjetas, comparación y gráficos, con su propio filtro, mes y período de comparación), atenuado y marcado como ocupado; el control de fecha DEBE mostrar enseguida lo elegido. La atenuación DEBE ser una transición de opacidad con un retraso corto (unos 150 ms), de modo que una respuesta rápida no parpadee. El esqueleto de carga queda para la primera carga o cuando no hay datos anteriores en pantalla (por ejemplo, tras un error), y solo se anima si el usuario no pidió movimiento reducido. NUNCA DEBE mostrar valores de un período bajo el título de otro, ni valores de una visita anterior. La región DEBE marcarse como ocupada mientras carga y, al terminar, DEBE anunciar con un texto de cortesía "Estadísticas de <mes> actualizadas" (por ejemplo, "Estadísticas de diciembre de 2026 actualizadas"). Un refresco tras una acción del dueño con el mismo mes (ADM-033) DEBE conservar los valores mostrados y NO DEBE mostrar el esqueleto.

Si falla alguno de los dos pedidos obligatorios, DEBE mostrar "No se pudieron cargar las estadísticas." con un botón "Reintentar", registrar el error en la consola y NO DEBE mostrar valores de otro período; las tarjetas muestran "—". Al pulsar "Reintentar" y responder el servidor, DEBE mostrar los datos y el aviso desaparece. Un fallo de los pedidos de comparación NO DEBE mostrar aviso (ADM-040).

Un mes sin turnos (ocupados ni cancelados) y sin movimientos de dinero DEBE mostrar las tarjetas en $0 y 0 y, en lugar de los gráficos, "No hubo turnos ni ingresos en <mes>." (por ejemplo, "No hubo turnos ni ingresos en diciembre de 2026."). Un mes con datos pero sin una serie propia DEBE mostrar en ese gráfico un mensaje en lugar de ejes vacíos: "Sin ingresos en <mes>." en "Ingresos por día" y "Composición de ingresos", y "Sin turnos en <mes>." en "Turnos por estado", "Ocupación por cancha", "Horarios con más demanda" y "Turnos por día de la semana".

Motivo: un tablero que mezcla valores de períodos distintos engaña (hallazgo 1 de G8), y un gráfico vacío sin explicación parece roto; reemplazar todo por esqueletos durante unos milisegundos hacía saltar la página al cambiar de fecha.
(Previously: todo cambio de mes reemplazaba tarjetas y gráficos por esqueletos.)

#### Escenario: Carga inicial
- Dado el dueño que abre "Estadísticas"
- Cuando los pedidos del mes todavía no respondieron
- Entonces las tarjetas y los gráficos muestran el esqueleto, la región está marcada como ocupada y no se muestran valores

#### Escenario: Cambio de mes
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y los datos aún no llegaron
- Entonces el control muestra diciembre, y las tarjetas y los gráficos de noviembre siguen en pantalla con sus títulos de noviembre, atenuados y con `aria-busy`, sin esqueletos; al llegar, se muestran los de diciembre y se anuncia "Estadísticas de diciembre de 2026 actualizadas"

#### Escenario: Respuesta rápida
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y la respuesta llega antes de que empiece la atenuación
- Entonces se pasa de noviembre a diciembre sin parpadeo ni cambio de altura por esqueletos

#### Escenario: Cambio de día dentro del mes
- Dado diciembre en pantalla en el modo "Día"
- Cuando el dueño elige otro día de diciembre
- Entonces no se envían pedidos y las tarjetas del día cambian sin esqueleto ni atenuado

#### Escenario: Error con reintento
- Dado que `GET /admin/recaudacion` o `GET /admin/ocupacion` fallan para el mes elegido
- Cuando se muestra la pestaña
- Entonces aparece "No se pudieron cargar las estadísticas." con "Reintentar", el error se registra en la consola y las tarjetas muestran "—"; al pulsar "Reintentar" y responder el servidor, las tarjetas muestran los valores y el aviso desaparece

#### Escenario: Error en un mes nuevo
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y los pedidos de diciembre fallan
- Entonces no se muestran los valores de noviembre bajo "diciembre de 2026" y las tarjetas muestran "—"

#### Escenario: Mes sin datos
- Dado un mes sin turnos ni movimientos de dinero
- Cuando se muestra la pestaña
- Entonces las tarjetas muestran $0 y 0 y, en lugar de los gráficos, "No hubo turnos ni ingresos en <mes>."

#### Escenario: Turnos sin ingresos
- Dado un mes con turnos y sin ingresos
- Cuando se muestran los gráficos
- Entonces "Ingresos por día" y "Composición de ingresos" muestran "Sin ingresos en <mes>." y los demás muestran sus datos

#### Escenario: Ingresos sin turnos
- Dado un mes con ingresos y sin turnos
- Cuando se muestran los gráficos
- Entonces los gráficos de turnos, cancha, hora y día de la semana muestran "Sin turnos en <mes>." y los de ingresos muestran sus datos

#### Escenario: Refresco sin esqueleto
- Dadas las tarjetas del mes en pantalla en "Estadísticas"
- Cuando una acción del dueño vuelve a pedir el mismo mes y el servidor responde
- Entonces los valores se actualizan sin mostrar el esqueleto

### ADM-044: Grilla del día de filas iguales y desplazamiento en dos ejes

La "Grilla del Día" (ADM-012) DEBE mantener todas sus filas con el mismo alto (unos 112 px de alto de contenido más el borde; el criterio es la igualdad entre filas, con una tolerancia de 1 px, y no un valor exacto), y todas sus columnas de canchas con el mismo ancho, con un mínimo de 200 px por cancha. El alto de una fila NO DEBE depender de su contenido: una celda ocupada, una celda "Libre" y una celda "No disponible" miden lo mismo, y una tarjeta NO DEBE cambiar el alto de su fila ni el ancho de su columna, cualquiera sea la reserva (de invitado, con cuenta, carga manual del dueño, `PENDING` vigente, `CONFIRMED` o `COMPLETED`), la longitud del nombre del titular o de la cancha, el monto o la cantidad de acciones disponibles.

La tarjeta DEBE medir 96 px de alto (tolerancia de 1 px) en cualquier estado y mostrar su contenido en bloques de una sola línea cada uno: el nombre del titular, la palabra de estado en las reservas `CONFIRMED` y `COMPLETED` (ADM-063), el chip de estado de cobro (ADM-025), el precio y las acciones. Ninguna línea ni acción DEBE quedar cortada. Un texto más largo que su espacio NO DEBE partirse en una segunda línea ni hacer crecer la tarjeta: DEBE recortarse con puntos suspensivos y su texto completo DEBE estar disponible como `title` y en el detalle (ADM-045). Las acciones (ADM-012) DEBEN permanecer siempre visibles y no pueden quedar recortadas por un nombre o un chip largos. La reserva `COMPLETED` NO DEBE verse atenuada: su estado se muestra según ADM-063, sin cambiar sus dimensiones, y conserva el chip.

La grilla DEBE desplazarse en los dos ejes dentro de un único contenedor con alto máximo (nunca mayor que el alto de la ventana del navegador): cuando las filas o las columnas no caben, el contenedor se desplaza y la página no crece con él. Durante el desplazamiento, el encabezado de canchas DEBE quedar fijo arriba, la columna del horario DEBE quedar fija a la izquierda (ADM-012) y la esquina entre ambos DEBE quedar fija en los dos ejes. El encabezado, la columna del horario y la esquina DEBEN tener fondo opaco: las celdas que pasan por debajo no se ven a través de ellos. Ningún otro elemento dentro de la grilla DEBE tener su propio desplazamiento.

Motivo: la celda ocupada no tenía alto propio (de ~70 px a ~285 px según la reserva), por lo que las filas quedaban de alturas muy distintas y las tarjetas vecinas, dispares; y el encabezado de canchas se perdía al desplazarse en vertical.
(Previously: la tarjeta no tenía línea de estado, no fijaba su alto en píxeles y la reserva `COMPLETED` se veía atenuada.)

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

#### Escenario: Tarjeta con todos sus bloques
- Dada una reserva de invitado `CONFIRMED` de nombre largo con seña pagada, saldo y teléfono
- Cuando se muestra su tarjeta
- Entonces mide 96 px y se ven completos en alto el nombre con "Invitado", "Confirmada", el chip, el precio y las acciones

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
- Entonces la tarjeta muestra "Jugada" sin verse atenuada, conserva el chip, y mide lo mismo que las demás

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

La ventana DEBE mostrar, de la reserva: el nombre completo del titular (sin recortar) con la marca de invitado (ADM-016) si corresponde, la cancha, la fecha y la hora del turno en UTC, el estado, el precio, el teléfono del titular con el botón de contacto y el mismo enlace de ADM-016 (sin teléfono ni botón cuando la reserva no tiene teléfono o la cargó el personal del negocio, RES-049), y los datos de cobro de ADM-025: la seña o el monto cobrado en línea, el saldo pendiente y el medio de cobro final ("Efectivo", "Mercado Pago" o "Sin registrar"), con el texto "En línea / Saldo / medio", y, si hay un cobro en el lugar, "Cobrado en el lugar (<medio>) el dd/mm/aaaa hh:mm hs" con la fecha y la hora del negocio de su registro. Al `DUENO` y al `EMPLEADO` con `COBRAR` (AUT-042) DEBE ofrecerles allí "Registrar cobro", el cambio de medio y "Borrar cobro" (a un empleado sin ese acceso solo le muestra los datos), con las reglas, confirmaciones y mensajes de error de ADM-025. Tras una operación de cobro con respuesta correcta, la ventana DEBE permanecer abierta y mostrar los datos devueltos por el servidor, la tarjeta de la grilla DEBE reflejarlos sin recargar la página y, para quien ve estadísticas, estas se actualizan según ADM-033; ante un error, la ventana DEBE mostrar el `detail` o `message` y conservar lo anterior.

La ventana de detalle NO DEBE ofrecer "Marcar como jugado", "Desmarcar jugado" ni "Cancelar turno": esas acciones quedan en la tarjeta (RES-022).

Motivo: el empleado usa la ventana y ninguna carga del personal ofrece contacto.
(Previously: solo se ocultaba el contacto de las cargas del propio dueño autenticado.)

#### Escenario: Abrir con el mouse
- Dada una reserva en la grilla
- Cuando el personal toca la tarjeta
- Entonces se abre la ventana de detalle con `role="dialog"`, `aria-modal="true"` y un nombre accesible que incluye el nombre del titular

#### Escenario: Abrir con el teclado
- Dada una tarjeta enfocada con el teclado
- Cuando se presiona `Enter` (o `Espacio`)
- Entonces se abre la ventana de detalle

#### Escenario: Los botones de la tarjeta no abren el detalle
- Dada una reserva `CONFIRMED` en la grilla
- Cuando se pulsa "Marcar como jugado", "Cancelar turno" o el botón de contacto de la tarjeta
- Entonces se ejecuta esa acción y la ventana de detalle no se abre

#### Escenario: Foco atrapado
- Dada la ventana de detalle abierta
- Cuando se presiona `Tab` varias veces, y luego `Shift+Tab` desde el primer elemento
- Entonces el foco recorre solo los elementos de la ventana, vuelve del último al primero con `Tab` y del primero al último con `Shift+Tab`, y nunca llega al contenido de detrás

#### Escenario: Cierre con Esc y devolución del foco
- Dada la ventana abierta desde la tarjeta de una reserva
- Cuando se presiona `Esc`
- Entonces la ventana se cierra, el foco queda en esa tarjeta y no se envió ningún pedido

#### Escenario: Cierre con el botón
- Dada la ventana abierta
- Cuando se pulsa "Cerrar"
- Entonces la ventana se cierra, el foco vuelve a la tarjeta y nada cambia

#### Escenario: Cerrar sin acción
- Dada la ventana abierta con una reserva con saldo pendiente
- Cuando se cierra sin pulsar ningún botón de cobro
- Entonces la reserva conserva su saldo, su medio y su estado

#### Escenario: Contenido de una reserva de invitado
- Dada una reserva de invitado `CONFIRMED` de 1000 con seña pagada de 300, saldo 700 y teléfono "5491155551234"
- Cuando se abre el detalle
- Entonces muestra el nombre completo, la marca de invitado, el teléfono "5491155551234" con el botón de contacto (enlace que empieza con `https://wa.me/5491155551234?text=`), la seña de 300, el saldo de 700, "Sin registrar" y "Registrar cobro"

#### Escenario: Cobro en el lugar registrado
- Dada una reserva con cobro de 700 registrado en efectivo el 15 de diciembre de 2026 a las 18:30 (hora del negocio)
- Cuando se abre el detalle
- Entonces dice "Cobrado en el lugar (Efectivo) el 15/12/2026 18:30 hs", saldo 0 y ofrece cambiar el medio y "Borrar cobro"

#### Escenario: Empleado sin el acceso de cobro
- Dado un empleado sin `COBRAR`
- Cuando abre el detalle de una reserva con saldo pendiente y el de otra ya cobrada en el lugar
- Entonces ve el saldo y el cobro, sin "Registrar cobro", cambio de medio ni "Borrar cobro"

#### Escenario: Registrar el cobro desde el detalle
- Dada la ventana de una reserva `CONFIRMED` con saldo de 700
- Cuando se elige "Registrar cobro" y el medio efectivo, y el servidor responde 200
- Entonces la ventana sigue abierta y muestra saldo 0, medio "Efectivo" y la fecha y hora del cobro, y la tarjeta de la grilla muestra el chip "Pagada" sin recargar la página

#### Escenario: Error del servidor al cobrar
- Dada la ventana con una reserva con saldo pendiente
- Cuando se registra el cobro y el servidor responde un error con un `detail`
- Entonces la ventana muestra ese `detail`, sigue abierta y conserva el saldo y el chip anteriores

#### Escenario: Borrar el cobro desde el detalle
- Dada la ventana de una reserva con cobro en el lugar registrado
- Cuando se pulsa "Borrar cobro" y se acepta la confirmación
- Entonces la ventana vuelve a mostrar el saldo pendiente, "Sin registrar" y "Registrar cobro", y la tarjeta muestra "Saldo $<saldo>"

#### Escenario: Reserva sin teléfono o del personal
- Dada una reserva con cuenta cuyo `user.phone` es `null`, o una carga manual del personal del negocio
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

En una pantalla ancha el editor DEBE abrirse en una ventana ancha y mostrar cada día en un renglón (día, "Cerrado", apertura, cierre y turno), con los rótulos de esas columnas una sola vez arriba. En una pantalla angosta cada día DEBE mostrarse en su propio bloque, uno debajo del otro, con el nombre del día, "Cerrado" y, debajo, apertura, cierre y turno con sus rótulos, sin desplazamiento horizontal. En ambas disposiciones cada control DEBE conservar su nombre accesible ("Cerrado", "Apertura", "Cierre" o "Turno") dentro de un grupo identificado con el nombre del día, y el orden de `Tab` DEBE seguir el de los días. Los avisos de error y la nota de cierre al día siguiente DEBEN mostrarse debajo del renglón de su día. Las demás ventanas de diálogo del panel NO DEBEN cambiar de ancho.

Con un cierre menor que la apertura el editor DEBE aceptarlo y mostrar la nota "cierra al día siguiente a las HH:MM" (con la hora de cierre elegida, también si es 00:00), para que no parezca un error. El editor DEBE impedir el guardado y mostrar un aviso junto al día, sin enviar el pedido, en los dos casos de la semana que el servidor rechaza (CAN-020), que el servidor valida igual: cuando el cierre de un día que cruza la medianoche pasa de la apertura del día siguiente, con "El cierre no puede pasar de la apertura del día siguiente.", y cuando la ventana de un día abierto es más corta que su duración de turno, con "La ventana de apertura es más corta que la duración del turno.".

Al guardar DEBE enviar `PUT /admin/courts/:id/horarios` con los 7 días (CAN-020), también si no se modificó ningún día. Tras una respuesta correcta DEBE reflejar los horarios devueltos por el servidor en la lista, en la grilla del día y en el turno manual, sin recargar la página, conservando el resto de los datos de la cancha (incluido `reservasFuturas`), y DEBE mostrar el aviso de CAN-021 con las cantidades devueltas. El aviso empieza siempre con "Horario guardado." y, a continuación, una frase por cada cantidad mayor que 0, en este orden: para las reservas (`reservasFueraDelHorario`), "1 reserva futura queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N reservas futuras quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1; y para los bloqueos (`bloqueosFueraDelHorario`, que se informan aparte), "1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1. Cuando `bloqueosFueraDelHorario` es mayor que 0, el aviso termina además con "Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él.". Con las dos cantidades en 0 el aviso es solo "Horario guardado.". Ante un error DEBE mostrar el `detail` o `message` del servidor seguido de los mensajes de `errors` cuando la respuesta los trae (un 400 de validación trae los mensajes de CAN-020 en `errors`), o un mensaje genérico si no hay ninguno, y conservar los horarios mostrados antes. Cerrar el editor sin guardar NO DEBE enviar ningún pedido ni cambiar ningún dato.

Motivo: el modelo de horarios existía, pero el dueño solo podía dejar a todas sus canchas con el mismo horario fijo; los bloqueos que quedan fuera del nuevo horario deben informarse aparte de las reservas (P3); y con siete recuadros apilados en una ventana angosta la semana no se veía de una vez.
(Previously: no se fijaba la disposición del editor y el texto del aviso omitía la frase sobre los bloqueos que no coinciden con los turnos, que la interfaz ya mostraba.)

#### Escenario: Abrir el editor
- Dada una cancha con horario de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos y sábado y domingo cerrados
- Cuando el dueño pulsa "Horarios"
- Entonces ve los 7 días de lunes a domingo con esos valores y el sábado y el domingo marcados cerrados

#### Escenario: Un renglón por día en pantalla ancha
- Dada una pantalla de 1280 px
- Cuando el dueño abre el editor
- Entonces ve siete renglones, cada uno con día, "Cerrado", apertura, cierre y turno en la misma línea, y los rótulos una sola vez arriba

#### Escenario: Apilado en pantalla angosta
- Dada una pantalla de 360 px
- Cuando el dueño abre el editor
- Entonces cada día se ve en su propio bloque, con sus rótulos y ni la ventana ni la página se desplazan en horizontal

#### Escenario: Nombres accesibles
- Dado el editor abierto en una pantalla ancha
- Cuando se inspecciona el selector de apertura del viernes
- Entonces su nombre accesible es "Apertura" y pertenece a un grupo llamado "Viernes"

#### Escenario: Avisos debajo del renglón
- Dado el editor en una pantalla ancha con el viernes de 18:00 a 01:00 y el martes de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño intenta guardar
- Entonces "cierra al día siguiente a las 01:00" figura debajo del renglón del viernes y el error de ventana corta debajo del renglón del martes

#### Escenario: Otras ventanas sin cambios
- Dada la ventana de detalle de una reserva en una pantalla de 1280 px
- Cuando se abre
- Entonces tiene el mismo ancho que antes

#### Escenario: Cancha sin horario cargado
- Dada una cancha sin filas de horario
- Cuando el dueño abre el editor
- Entonces los 7 días figuran abiertos de 08:00 a 23:00 con turnos de 60 minutos

#### Escenario: Guardar un horario
- Dado el editor con el sábado cambiado a 10:00 a 22:00 con turnos de 90 minutos y el domingo cerrado
- Cuando el dueño guarda y el servidor responde 200 con `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 0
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
- Cuando el dueño guarda y el servidor responde `reservasFueraDelHorario` 3 y `bloqueosFueraDelHorario` 0
- Entonces el editor muestra "Horario guardado. 3 reservas futuras quedan fuera del nuevo horario: se conservan sin cambios."

#### Escenario: Una sola reserva fuera
- Dado que el servidor responde `reservasFueraDelHorario` 1 y `bloqueosFueraDelHorario` 0
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios."

#### Escenario: Bloqueos fuera del nuevo horario
- Dado que el servidor responde `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 2
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 2 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

#### Escenario: Un solo bloqueo fuera
- Dado que el servidor responde `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 1
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

#### Escenario: Reservas y bloqueos fuera, informados aparte
- Dado que el servidor responde `reservasFueraDelHorario` 1 y `bloqueosFueraDelHorario` 3
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios. 3 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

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

### ADM-048: Modo "Bloquear turnos" de la grilla del día

La pestaña "Grilla del Día" DEBE ofrecer un botón "Bloquear turnos" junto a "Cargar Turno Manual" que activa y desactiva el modo "Bloquear turnos". El botón DEBE indicar su estado de forma accesible (`aria-pressed` verdadero con el modo activo) y, con el modo activo, DEBE verse distinto del inactivo sin depender solo del color. Con el modo activo DEBE mostrarse una indicación de uso: "Elige turnos libres: arrastra sobre la grilla o haz clic en el inicio y luego en el final.". El modo es un estado del panel y NO persiste: se desactiva al cambiar de pestaña, al cambiar la fecha de la grilla y al recargar la página. También se desactiva al pulsar de nuevo el botón y con la tecla `Esc` cuando no hay una selección en curso (con una selección en curso, `Esc` solo la cancela, ADM-049).

**Fuera del modo, la grilla DEBE comportarse exactamente como antes del cambio** (ADM-012, ADM-044, ADM-045): tarjetas, acciones, ventana de detalle de la reserva, desplazamiento en dos ejes y encabezados fijos NO DEBEN cambiar, no DEBE haber manejadores de selección activos y el desplazamiento táctil nativo de la grilla DEBE conservarse. La única diferencia fuera del modo es la celda "Bloqueado" (ADM-012) y su detalle (ADM-051).

**Dentro del modo**, la grilla sigue siendo la misma tabla con las mismas filas y celdas, y DEBE conservar sus encabezados fijos y su desplazamiento en dos ejes por rueda, barras y teclado. Las tarjetas de reserva y las celdas que no son "Libre" ("En curso", "Fuera de horario", "No disponible" y "Bloqueado") NO DEBEN abrir detalles ni ejecutar acciones mientras el modo está activo (la grilla es solo de selección); sus acciones vuelven al salir del modo. El arrastre que empieza sobre una celda "Libre" DEBE seleccionar y NO DEBE desplazar la grilla, también en una pantalla táctil; el que empieza en la columna del horario o en el encabezado desplaza (ADM-049). El botón "Cargar Turno Manual" conserva su comportamiento.

Tras confirmar con éxito un bloqueo (ADM-050) la grilla DEBE recargarse con los datos del día y la selección DEBE limpiarse; el modo permanece activo para poder seguir bloqueando.

Motivo: el dueño decidió crear los bloqueos desde la grilla del día, sobre lo que ve (decisión 3, 2026-12-17), sin sección aparte; el modo aísla la selección para que el uso diario de la grilla no cambie.

#### Escenario: Activar el modo
- Dado el dueño en la pestaña "Grilla del Día"
- Cuando pulsa "Bloquear turnos"
- Entonces el botón queda con `aria-pressed` verdadero, se muestra la indicación de uso y las celdas "Libre" pasan a ser seleccionables

#### Escenario: Desactivar con el botón
- Dado el modo activo sin selección
- Cuando el dueño vuelve a pulsar el botón
- Entonces el modo se desactiva y la grilla vuelve a su comportamiento normal

#### Escenario: Escape con selección y sin selección
- Dado el modo activo con una selección en curso
- Cuando el dueño presiona `Esc` una vez y luego otra
- Entonces la primera vez cancela la selección y deja el modo activo, y la segunda desactiva el modo

#### Escenario: Cambio de fecha o de pestaña
- Dado el modo activo con una selección
- Cuando el dueño cambia la fecha de la grilla o cambia de pestaña
- Entonces el modo y la selección se descartan y no se envía ningún pedido

#### Escenario: Fuera del modo nada cambia
- Dado el modo inactivo
- Cuando el dueño toca una celda "Libre", arrastra sobre la grilla o desplaza con el dedo en una pantalla táctil
- Entonces no se inicia ninguna selección, la grilla se desplaza como antes del cambio y las tarjetas y la ventana de detalle de ADM-045 funcionan igual

#### Escenario: Tarjetas inactivas dentro del modo
- Dado el modo activo y una reserva `CONFIRMED` en la grilla
- Cuando el dueño toca la tarjeta o sus botones
- Entonces no se abre el detalle ni se ejecuta ninguna acción, y al salir del modo vuelven a funcionar

#### Escenario: Encabezados fijos dentro del modo
- Dado el modo activo en una grilla con más filas y columnas de las que caben
- Cuando el dueño se desplaza con la rueda, las barras o el teclado
- Entonces el encabezado de canchas y la columna del horario siguen fijos y opacos (ADM-044)

#### Escenario: Selección confirmada
- Dado el modo activo y un bloqueo confirmado con éxito
- Cuando el servidor responde
- Entonces la grilla se recarga mostrando las celdas "Bloqueado", la selección se limpia y el modo sigue activo

### ADM-049: Selección de turnos libres en la grilla

Dentro del modo (ADM-048), el dueño DEBE poder seleccionar un rectángulo de celdas de un solo día: sus filas son las horas de inicio (contiguas, en el orden de la grilla) y sus columnas son canchas contiguas, entre una celda de inicio y una celda de final, inclusive. Solo cuentan las celdas "Libre", cada una con su turno real (CAN-022): las demás celdas incluidas en el rectángulo (con reserva, "En curso", "Fuera de horario", "No disponible", "Bloqueado") NO DEBEN seleccionarse y se omiten sin error. Una celda "Libre" cuyo turno ya empezó según el ahora del negocio NO DEBE ser seleccionable. Un turno pertenece a la selección si su hora de inicio cae en una de las filas del rectángulo. La selección DEBE ser de un solo día, el de la grilla; para otros días se usa la repetición (ADM-050).

La selección DEBE poder hacerse de dos formas, ambas obligatorias:

- **Arrastre.** Presionar sobre una celda "Libre" seleccionable, mover y soltar sobre otra define el rectángulo. El arrastre DEBE usar eventos de puntero con captura del puntero, de modo que siga mientras el puntero esté dentro o fuera de la grilla. Con el ratón, el arrastre sobre la grilla selecciona. En una pantalla táctil, el navegador decide al empezar el toque si desplaza: dentro del modo, un arrastre que empieza sobre una celda "Libre" seleccionable DEBE seleccionar y NO DEBE desplazar la grilla, y un arrastre que empieza en la columna del horario, en el encabezado de canchas o en una celda que no es "Libre" seleccionable DEBE desplazar la grilla como siempre (para desplazar sin salir del modo se arrastra desde esas zonas). Mientras el puntero se mantiene cerca de un borde de la grilla durante el arrastre, la grilla DEBE desplazarse sola en ese sentido, en los dos ejes, a una velocidad que aumenta con la cercanía al borde, y DEBE detenerse al soltar, al salir del borde o al cancelar; el desplazamiento automático NO DEBE activarse fuera de un arrastre. Al soltar, la selección queda completa y se abre la barra flotante (ADM-050).
- **Clic de inicio y clic de final (o Shift+clic), operable con teclado.** Un clic o toque sin arrastre sobre una celda "Libre" fija el inicio; el siguiente clic sobre otra celda "Libre" (o un Shift+clic) fija el final y completa la selección. Entre ambos, el rectángulo DEBE actualizarse al mover el puntero o el foco. Las celdas "Libre" seleccionables DEBEN poder recibir foco, con un nombre accesible que incluya la cancha y la hora (por ejemplo, "Libre, Cancha 1, 20:00 hs"), moverse entre ellas con el teclado y activarse con `Enter` o `Espacio`, con las mismas dos activaciones (inicio y final). Un clic o `Enter` sobre la misma celda de inicio como final selecciona esa sola celda.

Mientras hay una selección o un inicio fijado, las celdas "Libre" incluidas DEBEN resaltarse sin depender solo del color (por ejemplo, con borde y marca) y las celdas del rectángulo omitidas DEBEN verse atenuadas. DEBE anunciarse la cantidad de turnos seleccionados en una región con `aria-live` ("1 turno seleccionado", "N turnos seleccionados"). `Esc` DEBE cancelar la selección o el inicio fijado y el botón "Cancelar" de la barra también (ADM-050). Una nueva selección reemplaza a la anterior. Si el rectángulo no incluye ninguna celda "Libre" seleccionable, NO DEBE abrirse la barra flotante y DEBE mostrarse el aviso "No hay turnos libres en la selección.".

Motivo: el arrastre es el atajo natural con el mouse y el dedo, pero no es accesible; la alternativa por clics y teclado es obligatoria. Un rectángulo mezcla celdas libres y ocupadas, y no se pretende que el dueño las evite una por una.

#### Escenario: Arrastre sobre un rectángulo
- Dado el modo activo y una grilla con dos canchas y cuatro filas de 19:00 a 22:00, con una celda ocupada por una reserva
- Cuando el dueño arrastra desde la celda "Libre" de la cancha 1 a las 19:00 hasta la de la cancha 2 a las 21:00 y suelta
- Entonces quedan seleccionadas las celdas "Libre" del rectángulo (5 de 6), la celda con la reserva queda sin seleccionar y se abre la barra con "Bloquear 5 turnos"

#### Escenario: El arrastre no desplaza la grilla
- Dado el modo activo en una pantalla táctil
- Cuando el dueño empieza el arrastre del dedo sobre una celda "Libre" seleccionable
- Entonces la grilla no se desplaza con el dedo y el rectángulo se actualiza con el arrastre

#### Escenario: Desplazar con el dedo desde la columna de horas
- Dado el modo activo en una pantalla táctil y una grilla con más filas de las que caben
- Cuando el dueño empieza el arrastre del dedo en la columna del horario o en el encabezado de canchas
- Entonces la grilla se desplaza como siempre y no se inicia ninguna selección

#### Escenario: Desplazar con el dedo desde una celda no seleccionable
- Dado el modo activo en una pantalla táctil
- Cuando el dueño empieza el arrastre del dedo sobre una reserva, una celda "En curso" o una "Fuera de horario"
- Entonces la grilla se desplaza como siempre y no se inicia ninguna selección

#### Escenario: Arrastre con el ratón
- Dado el modo activo con el ratón
- Cuando el dueño presiona sobre una celda "Libre", mueve y suelta sobre otra
- Entonces se selecciona el rectángulo y la grilla no se desplaza por el arrastre

#### Escenario: Desplazamiento automático cerca del borde
- Dada una grilla con más filas de las que caben y un arrastre en curso
- Cuando el puntero se mantiene a unos pocos píxeles del borde inferior
- Entonces la grilla se desplaza hacia abajo sola y el rectángulo se extiende; al soltar, o al alejar el puntero del borde, el desplazamiento se detiene

#### Escenario: Desplazamiento automático en horizontal
- Dada una grilla con 12 canchas y un arrastre en curso
- Cuando el puntero se mantiene cerca del borde derecho
- Entonces la grilla se desplaza hacia la derecha mientras dura el arrastre

#### Escenario: Sin desplazamiento fuera de un arrastre
- Dado el modo activo sin arrastre
- Cuando el puntero está cerca de un borde de la grilla
- Entonces la grilla no se desplaza sola

#### Escenario: Clic de inicio y clic de final
- Dado el modo activo
- Cuando el dueño hace clic en una celda "Libre" y luego en otra
- Entonces el rectángulo entre ambas queda seleccionado y se abre la barra flotante

#### Escenario: Shift+clic
- Dado un inicio fijado con un clic
- Cuando el dueño hace Shift+clic en otra celda "Libre"
- Entonces completa la selección

#### Escenario: Solo con el teclado
- Dado el modo activo y el foco en una celda "Libre"
- Cuando el dueño mueve el foco con el teclado, presiona `Enter` en el inicio, mueve el foco al final y presiona `Enter`
- Entonces la selección queda completa, se anuncia la cantidad de turnos y se abre la barra flotante, sin haber usado el mouse

#### Escenario: Cancelar con Esc
- Dado un inicio fijado o una selección completa
- Cuando el dueño presiona `Esc`
- Entonces se descarta la selección y no se envía ningún pedido

#### Escenario: Una sola celda
- Dado el modo activo
- Cuando el dueño hace clic dos veces en la misma celda "Libre"
- Entonces queda seleccionado un solo turno y la barra dice "Bloquear 1 turno"

#### Escenario: Sin turnos libres en el rectángulo
- Dado un rectángulo cuyas celdas son todas reservas, "En curso" o "Fuera de horario"
- Cuando el dueño completa la selección
- Entonces no se abre la barra y se muestra "No hay turnos libres en la selección."

#### Escenario: Celdas que no se seleccionan
- Dado un rectángulo con una celda "Libre", una "Fuera de horario", una "No disponible" (cancha inactiva), una "En curso" y una "Bloqueado"
- Cuando el dueño completa la selección
- Entonces solo la celda "Libre" cuenta y las demás se omiten sin avisar de error

#### Escenario: Turno ya iniciado
- Dado el día de hoy y una celda "Libre" cuyo turno ya empezó según el ahora del negocio
- Cuando el dueño intenta seleccionarla
- Entonces no es seleccionable y no cuenta en la selección

#### Escenario: Selección por filas
- Dada una grilla con una cancha de turnos de 60 minutos y otra de 90 minutos con filas 10:00, 11:00, 11:30, 12:00 y 13:00
- Cuando el dueño selecciona de la fila 11:00 a la 12:00 en ambas canchas
- Entonces cuentan los turnos que empiezan en esas filas (los "Libre" de cada cancha) y se omiten las celdas "Fuera de horario"

#### Escenario: Nueva selección
- Dada una selección completa con la barra abierta
- Cuando el dueño arrastra sobre otro rectángulo
- Entonces la nueva selección reemplaza a la anterior y la barra se actualiza

### ADM-050: Barra flotante de bloqueo

Al completar una selección (ADM-049) con al menos un turno, el panel DEBE mostrar una barra flotante, visible sin desplazar la página y sin ocultar la selección más de lo necesario, también en una pantalla de 375 px de ancho (todas sus partes accesibles). La barra DEBE mostrar: el botón de confirmación con el texto "Bloquear N turnos" ("Bloquear 1 turno" si es uno), un campo "Nota (opcional)" de hasta 200 caracteres con un contador, un selector "Repetición" con las opciones "No repetir" (por defecto), "Cada semana" y "Todos los días", y un botón "Cancelar" que descarta la selección y cierra la barra sin enviar nada. Con "Cada semana" o "Todos los días" DEBE pedir el fin de la repetición, obligatorio: "Hasta una fecha" (con el campo de fecha de ADM-034) o "Cantidad de veces" (entero mayor o igual que 1, que cuenta también la fecha de la grilla). Con "No repetir" NO DEBE mostrar el fin. La barra DEBE tener nombre accesible y el foco DEBE poder llegar a todos sus controles con el teclado.

Con "No repetir", al confirmar DEBE enviar `POST /bookings/admin/bloqueos` (RES-043) con la fecha de la grilla, los turnos seleccionados (cancha y hora de inicio), la nota y sin repetición. Con repetición, antes de poder confirmar DEBE pedir `POST /bookings/admin/bloqueos/vista-previa` (RES-042) con los mismos datos, al completar el fin y al cambiar la selección, la repetición o el fin, y mostrar: "Se bloquearán X turnos." y, si hay omitidos, "No se bloquearán Y turnos porque ya están ocupados o fuera de horario:" seguido de la lista de omitidos con su fecha (dd/mm/aaaa), su hora (HH:MM hs), la cancha y el motivo ("Reserva existente", "Bloqueo existente", "Fuera de horario" o "Ya empezó"). Mientras la vista previa carga, el botón de confirmación DEBE estar deshabilitado; si falla, DEBE mostrar "No se pudo calcular la vista previa." con un botón "Reintentar" y no permitir confirmar. El botón de confirmación DEBE mostrar el X de la vista previa ("Bloquear X turnos") y estar deshabilitado si X es 0. La vista previa se envía sin `nota` (no la necesita) y el cambio de la nota no vuelve a pedirla.

Al confirmar DEBE deshabilitar el botón mientras se envía (sin doble envío) y, con la respuesta correcta, mostrar un resumen visible ("Se bloquearon X turnos." y, si hubo omitidos, "Se omitieron Y turnos ocupados o fuera de horario:" con la misma lista), recargar la grilla del día y limpiar la selección. Si el servidor responde 400 (por ejemplo, el tope de 200 turnos o de 12 meses, RES-041), DEBE mostrar sus mensajes (`detail` o `errors`) en la barra y conservar lo escrito. Ante otro error DEBE mostrar el `detail` o `message` y conservar lo escrito. Cerrar o cancelar la barra sin confirmar NO DEBE enviar el pedido de creación ni modificar ningún dato (la vista previa no escribe).

Motivo: el dueño decidió que la nota, la repetición y la confirmación se hagan en una barra flotante al soltar la selección, con una vista previa de lo ocupado cuando hay repetición, porque las fechas futuras no se ven en la grilla (decisión 3, 2026-12-17).

#### Escenario: Bloquear sin repetición
- Dada una selección de 4 turnos libres
- Cuando el dueño escribe la nota "Torneo", deja "No repetir" y pulsa "Bloquear 4 turnos"
- Entonces se envía `POST /bookings/admin/bloqueos` con la fecha de la grilla, los 4 turnos, la nota y sin repetición, se muestra "Se bloquearon 4 turnos.", la grilla se recarga con 4 celdas "Bloqueado" y la selección se limpia

#### Escenario: Un turno
- Dada una selección de un turno
- Cuando se abre la barra
- Entonces el botón dice "Bloquear 1 turno"

#### Escenario: Repetición semanal con vista previa
- Dada una selección de 2 turnos y el selector en "Cada semana" con "Cantidad de veces" 4
- Cuando el dueño completa el fin
- Entonces se pide la vista previa y la barra muestra "Se bloquearán 7 turnos." y la lista de 1 omitido con su fecha, hora, cancha y motivo "Reserva existente"; el botón dice "Bloquear 7 turnos"

#### Escenario: Repetición sin fin
- Dado el selector en "Cada semana" sin fin elegido
- Cuando se muestra la barra
- Entonces el botón de confirmación está deshabilitado y no se pide la vista previa

#### Escenario: Todos los días hasta una fecha
- Dado el selector en "Todos los días" con "Hasta una fecha" elegida
- Cuando el dueño confirma
- Entonces se envía la creación con `repeticion` de tipo diaria y esa fecha final

#### Escenario: Cambiar la repetición vuelve a pedir la vista previa
- Dada una barra con la vista previa mostrada
- Cuando el dueño cambia "Cantidad de veces" de 4 a 8
- Entonces se vuelve a pedir la vista previa y el botón se deshabilita hasta que responda

#### Escenario: Todo ocupado
- Dada una vista previa con `aBloquear` 0
- Cuando se muestra la barra
- Entonces el botón de confirmación está deshabilitado y se listan los omitidos

#### Escenario: Falla la vista previa
- Dado que `POST /bookings/admin/bloqueos/vista-previa` falla
- Cuando se muestra la barra
- Entonces dice "No se pudo calcular la vista previa." con "Reintentar" y no se puede confirmar

#### Escenario: Turno ocupado entre la vista previa y la confirmación
- Dada una vista previa con 4 turnos a bloquear y un turno ocupado antes de confirmar
- Cuando el dueño confirma y el servidor responde con 3 creados y 1 omitido
- Entonces el resumen dice "Se bloquearon 3 turnos." y lista el omitido

#### Escenario: Tope de turnos
- Dado un pedido que supera 200 turnos
- Cuando el dueño confirma y el servidor responde 400 con "El pedido no puede superar los 200 turnos."
- Entonces la barra muestra ese mensaje, no crea nada y conserva la selección, la nota y la repetición

#### Escenario: Tope de 12 meses
- Dada una repetición que pasa de 12 meses
- Cuando el servidor responde 400 con "El bloqueo no puede extenderse más de 12 meses."
- Entonces la barra muestra ese mensaje y conserva lo escrito

#### Escenario: Nota de 200 caracteres
- Dada la barra abierta
- Cuando el dueño escribe más de 200 caracteres
- Entonces el campo no admite más de 200 y el contador lo indica

#### Escenario: Cancelar la barra
- Dada una barra con nota y repetición escritas
- Cuando el dueño pulsa "Cancelar"
- Entonces se cierra, se descarta la selección y no se envía el pedido de creación

#### Escenario: Sin doble envío
- Dado el pedido de creación en curso
- Cuando el dueño pulsa de nuevo el botón
- Entonces no se envía un segundo pedido

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 375 píxeles y una selección completa
- Cuando se muestra la barra
- Entonces el botón de confirmación, la nota, la repetición y "Cancelar" son alcanzables

### ADM-051: Detalle del bloqueo y liberación

Fuera del modo (ADM-048), tocar una celda "Bloqueado" de la grilla (con el mouse, o con `Enter` o `Espacio` estando la celda enfocada, para lo cual la celda DEBE poder recibir foco) DEBE abrir la ventana de detalle del bloqueo. La ventana DEBE ser la misma ventana accesible de la reserva de ADM-045 (diálogo modal con `role="dialog"` y `aria-modal="true"`, foco atrapado, cierre con `Esc` y con un botón "Cerrar", foco devuelto a la celda que la abrió, y cerrar sin acción sin enviar ningún pedido), con el nombre accesible "Detalle del bloqueo de <cancha>". DEBE mostrar: la cancha, la fecha y la hora de inicio y de fin del turno en UTC, la nota completa sin recortar ("Sin nota" si no tiene), y, si el bloqueo es de una serie, la indicación "Parte de una serie". NO DEBE mostrar teléfono, precio, estado de cobro ni acciones de reserva ("Marcar como jugado", "Desmarcar jugado", "Cancelar turno", cobro).

Para un turno futuro DEBE ofrecer "Liberar turno" y, solo si el bloqueo tiene `serieId`, "Liberar esta y las siguientes de la serie", cada una con una confirmación explícita antes de enviar (la de la serie aclara que se liberan esta y las siguientes de la misma cancha y hora; no las anteriores). "Liberar turno" DEBE invocar `DELETE /bookings/admin/bloqueos/:id` y la de la serie `DELETE /bookings/admin/bloqueos/:id/serie` (RES-044). Para un turno que ya empezó, la ventana NO DEBE ofrecer ninguna de las dos acciones y DEBE decir "Este turno ya empezó y no se puede liberar.". Con la respuesta correcta DEBE cerrar la ventana, recargar la grilla y mostrar un aviso visible con la cantidad liberada ("Se liberó 1 turno." o "Se liberaron N turnos."); los turnos liberados vuelven a verse "Libre". Ante un error DEBE mostrar el `detail` o `message` del servidor, conservar la ventana abierta y no cambiar la grilla; si responde 404 (otra sesión ya lo liberó), DEBE cerrar la ventana, mostrar el mensaje del servidor en el aviso de la grilla (el mismo aviso de la liberación correcta) y recargar la grilla. Un bloqueo en una cancha inactiva se puede abrir y liberar igual.

Motivo: sin listado de bloqueos, la liberación se hace donde se ve el bloqueo; "esta y las siguientes" evita liberar una serie turno por turno, y los turnos pasados quedan como registro (P2).

#### Escenario: Abrir el detalle
- Dado un bloqueo futuro con la nota "Torneo" en la grilla
- Cuando el dueño toca la celda "Bloqueado"
- Entonces se abre la ventana con `role="dialog"`, `aria-modal="true"`, la cancha, la fecha, la hora y la nota "Torneo"

#### Escenario: Abrir con el teclado
- Dada una celda "Bloqueado" enfocada con el teclado
- Cuando el dueño presiona `Enter` (o `Espacio`)
- Entonces se abre la ventana de detalle

#### Escenario: Sin nota
- Dado un bloqueo sin nota
- Cuando se abre el detalle
- Entonces muestra "Sin nota"

#### Escenario: Liberar un turno
- Dado un bloqueo futuro y el detalle abierto
- Cuando el dueño pulsa "Liberar turno" y acepta la confirmación
- Entonces se envía `DELETE /bookings/admin/bloqueos/:id`, la ventana se cierra, la grilla se recarga con esa celda "Libre" y se muestra "Se liberó 1 turno."

#### Escenario: Liberar esta y las siguientes
- Dado un bloqueo de una serie semanal con 3 bloqueos futuros de la misma cancha y hora (incluido este)
- Cuando el dueño pulsa "Liberar esta y las siguientes de la serie" y acepta la confirmación
- Entonces se envía `DELETE /bookings/admin/bloqueos/:id/serie`, se muestra "Se liberaron 3 turnos." y los bloqueos anteriores de la serie se conservan

#### Escenario: Sin serie
- Dado un bloqueo creado sin repetición
- Cuando se abre el detalle
- Entonces ofrece "Liberar turno" y no "Liberar esta y las siguientes de la serie", y no muestra "Parte de una serie"

#### Escenario: Cancelar la confirmación
- Dada la confirmación de liberar abierta
- Cuando el dueño la rechaza
- Entonces no se envía ningún pedido y la ventana sigue abierta

#### Escenario: Turno ya iniciado
- Dado un bloqueo cuyo turno ya empezó
- Cuando se abre el detalle
- Entonces dice "Este turno ya empezó y no se puede liberar." y no ofrece ninguna acción de liberar

#### Escenario: Error del servidor
- Dado que el servidor responde un error con un `detail` al liberar
- Cuando el dueño confirma
- Entonces la ventana muestra ese `detail`, sigue abierta y la grilla no cambia

#### Escenario: Ya liberado desde otra sesión
- Dado un bloqueo que otra sesión ya liberó
- Cuando el dueño intenta liberarlo y el servidor responde 404 con "Bloqueo no encontrado."
- Entonces la ventana se cierra, el aviso de la grilla muestra "Bloqueo no encontrado." y la grilla se recarga sin ese bloqueo

#### Escenario: Cerrar sin acción
- Dada la ventana abierta
- Cuando el dueño presiona `Esc` o "Cerrar"
- Entonces no se envía ningún pedido, el foco vuelve a la celda y el bloqueo no cambia

#### Escenario: Bloqueo en cancha inactiva
- Dado un bloqueo futuro en una cancha inactiva con columna "Inactiva"
- Cuando el dueño lo abre y lo libera
- Entonces se libera igual

### ADM-052: Consulta del negocio del dueño

El sistema DEBE permitir al personal del negocio (`DUENO` o `EMPLEADO`) consultar los datos de su negocio con `GET /api/v1/admin/negocio`. DEBE responder 200 con el `nombre` vigente, el `slug` vigente, `direccionesAnteriores` (la lista de las direcciones anteriores vigentes del negocio (NEG-025), de la más antigua a la más reciente, vacía si no tiene) y el `tema` vigente del negocio (NEG-034). NO DEBE exponer el identificador interno del negocio, `activo`, los datos del dueño ni de otros empleados, la política de cobro, el estado de Mercado Pago ni datos de otros negocios.

Motivo: el panel y la barra del empleado necesitan el nombre, la dirección y el tema de su negocio.
(Previously: solo la consultaba el `DUENO`.)

#### Escenario: Consulta de un negocio sin cambios de slug
- Dado un dueño cuyo negocio se llama "Cancha Norte" con slug `norte` y nunca cambió de dirección
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces responde 200 con `nombre` "Cancha Norte", `slug` "norte", `direccionesAnteriores` vacía y `tema` "oscuro"

#### Escenario: Consulta con direcciones anteriores
- Dado un negocio cuyo slug cambió de `a` a `b` y luego a `c`
- Cuando su dueño consulta el negocio
- Entonces responde 200 con `slug` "c" y `direccionesAnteriores` ["a", "b"], en ese orden

#### Escenario: Tema elegido
- Dado un negocio cuyo dueño guardó el tema "lino"
- Cuando su dueño o un empleado consulta el negocio
- Entonces la respuesta trae `tema` "lino"

#### Escenario: Sin datos internos
- Dado un miembro del personal autenticado
- Cuando consulta el negocio
- Entonces la respuesta no incluye el identificador del negocio, `activo`, datos de cuentas ni la política de cobro

### ADM-053: Edición del nombre y de la dirección del negocio

El sistema DEBE permitir a un `DUENO` cambiar el nombre, la dirección (`slug`) o ambos de su negocio con `PATCH /api/v1/admin/negocio`. El cuerpo DEBE incluir al menos uno de `nombre` y `slug`; el que no se envía NO DEBE modificarse. El nombre DEBE tener de 2 a 150 caracteres tras recortar los espacios de los extremos y se guarda recortado. El slug DEBE cumplir NEG-002 y NEG-003 (no se normaliza: mayúsculas o caracteres no permitidos se rechazan). Un campo enviado que no sea `nombre` ni `slug` (por ejemplo `activo`, `politicaCobro` o un identificador de negocio) NO DEBE tener ningún efecto.

DEBE responder:

- 200 con el negocio actualizado, con la misma forma que ADM-052.
- 400 con la lista `errors` (campos `nombre` y `slug`) y sin modificar nada, ante un cuerpo sin ninguno de los dos campos, un nombre vacío, de menos de 2 o de más de 150 caracteres tras recortar, un slug con formato inválido (NEG-002) o reservado (NEG-003).
- 409 con el mensaje único "Esa dirección ya está en uso." y sin modificar nada (tampoco el nombre si se envió junto con el slug), cuando el slug pedido es el vigente de otro negocio o una dirección anterior de otro negocio (activo o inactivo), sin revelar cuál de los dos casos es (NEG-004, NEG-028).

El cambio de slug, la creación y reactivación de direcciones anteriores y el tope de 5 se rigen por NEG-026; la serialización frente a otros cambios y altas, por NEG-027. Enviar el slug vigente no es un cambio ni un conflicto.

Motivo: el dueño necesita corregir el nombre y cambiar la dirección de su negocio sin romper los enlaces ya compartidos; hoy no existe ninguna operación de edición.

#### Escenario: Cambio de nombre
- Dado un dueño con el negocio "Cancha Norte"
- Cuando envía `nombre` "  Norte Pádel  "
- Entonces responde 200 con `nombre` "Norte Pádel" y el slug no cambia

#### Escenario: Cambio de nombre y de slug
- Dado un dueño con slug `norte` y un slug libre `norte-padel`
- Cuando envía `nombre` "Norte Pádel" y `slug` "norte-padel"
- Entonces responde 200 con ambos valores nuevos y `direccionesAnteriores` ["norte"]

#### Escenario: Cuerpo sin campos editables
- Dado un dueño autenticado
- Cuando envía un cuerpo vacío o solo con `activo`
- Entonces responde 400 con `errors` y no modifica nada

#### Escenario: Nombre inválido
- Dado un dueño autenticado
- Cuando envía `nombre` de un solo carácter, solo de espacios o de 151 caracteres
- Entonces responde 400 con `errors` que incluye el campo `nombre` y no modifica nada

#### Escenario: Nombre en los límites
- Dado un dueño autenticado
- Cuando envía un `nombre` de exactamente 2 caracteres, o de 150 caracteres con espacios sobrantes en los extremos
- Entonces responde 200 y guarda el nombre recortado

#### Escenario: Slug inválido
- Dado un dueño autenticado
- Cuando envía `slug` "Cancha Norte", "ab", "-norte", "norte--2" o de 41 caracteres
- Entonces responde 400 con `errors` que incluye el campo `slug` y no modifica nada

#### Escenario: Slug reservado
- Dado un dueño autenticado
- Cuando envía `slug` "admin" o "mis-reservas"
- Entonces responde 400 con `errors` que incluye el campo `slug` y no modifica nada

#### Escenario: Slug vigente de otro negocio
- Dados los negocios A y B, con el slug `principal` en B
- Cuando el dueño de A envía `slug` "principal"
- Entonces responde 409 "Esa dirección ya está en uso." y no modifica nada

#### Escenario: Slug que es dirección anterior de otro negocio
- Dado un negocio B cuya dirección anterior es `vieja`
- Cuando el dueño de A envía `slug` "vieja"
- Entonces responde 409 con el mismo mensaje y el mismo cuerpo que el caso anterior

#### Escenario: Conflicto con nombre en el mismo pedido
- Dado un slug ocupado por otro negocio
- Cuando el dueño envía `nombre` nuevo y ese `slug`
- Entonces responde 409 y el nombre tampoco cambia

#### Escenario: Mismo slug vigente
- Dado un dueño con slug `norte`
- Cuando envía `slug` "norte" junto con un nombre nuevo
- Entonces responde 200, cambia el nombre y no se crea ninguna dirección anterior

#### Escenario: Campos ajenos ignorados
- Dado un dueño del negocio A
- Cuando envía `nombre` "Nuevo" junto con `activo` falso, `politicaCobro` y el identificador del negocio B
- Entonces solo cambia el nombre del negocio A; `activo`, la política y el negocio B no se modifican

#### Escenario: El enlace anterior sigue funcionando
- Dado un negocio cuyo dueño cambió el slug de `a` a `b`
- Cuando un visitante llama a `GET /api/v1/negocios/a`
- Entonces responde 200 con `slug` "b" (NEG-006)

### ADM-054: Edición del negocio: acceso y aislamiento

`GET /api/v1/admin/negocio` DEBE exigir token válido y rol `DUENO` o `EMPLEADO`, y `PATCH /api/v1/admin/negocio`, rol `DUENO`: 401 sin token o con token inválido o vencido, y 403 con "No tienes los permisos necesarios para realizar esta acción" a un `JUGADOR` y a un `SUPER_ADMIN` en ambas, y a un `EMPLEADO` en el `PATCH`, sin leer ni modificar nada. Las dos rutas DEBEN actuar siempre sobre el negocio del token: nadie DEBE poder consultar ni modificar otro negocio, aunque el pedido incluya el identificador o el slug de otro negocio; un identificador de otro negocio simplemente no tiene efecto.

Motivo: aislamiento entre negocios (NEG-010), alcance de la plataforma (NEG-008) y permisos del empleado (AUT-040).
(Previously: las dos rutas eran solo del `DUENO`.)

#### Escenario: Sin token
- Dado un pedido sin `Authorization`
- Cuando llama a `GET` o `PATCH /api/v1/admin/negocio`
- Entonces responde 401 y no se modifica nada

#### Escenario: Jugador y SUPER_ADMIN
- Dado un token de `JUGADOR` o de `SUPER_ADMIN`
- Cuando llama a `GET` o `PATCH /api/v1/admin/negocio`
- Entonces responde 403 y no se modifica nada

#### Escenario: Empleado
- Dado un empleado activo
- Cuando llama a `GET` y a `PATCH /api/v1/admin/negocio`
- Entonces la consulta responde 200 y la edición 403, sin modificar nada

#### Escenario: Solo el propio negocio
- Dados los negocios A y B con sus dueños
- Cuando el dueño de A cambia el nombre y el slug, incluso enviando el slug de B o su identificador en el cuerpo, en la URL o en la consulta
- Entonces solo cambia el negocio A y el negocio B queda igual; la consulta del dueño de B devuelve los datos de B

#### Escenario: Un negocio ajeno no se puede tocar
- Dado un dueño del negocio A
- Cuando intenta cambiar el nombre de B (enviando el identificador de B o `/admin/negocio/<id de B>`)
- Entonces el identificador no tiene efecto (o la ruta responde 404), el nombre de B no cambia y solo se modifica A si el cuerpo trae `nombre` o `slug` propios

### ADM-055: Sección "Datos del negocio" del panel

El panel DEBE mostrar al `DUENO`, en la pestaña "Configuración" (ADM-066), primera de sus secciones, una sección "Datos del negocio" con los campos "Nombre" y "Dirección", precargados con los valores vigentes (`GET /admin/negocio`, ADM-052), una vista previa de la URL completa de la dirección editada (`<origen del sitio>/<dirección>`) y un botón "Guardar" deshabilitado mientras no haya cambios. NO DEBE mostrarla en otras pestañas ni a otro rol.

Mientras la dirección escrita no esté vacía y sea distinta de la vigente, la sección DEBE avisar, antes de guardar, que "La dirección anterior /<dirección vigente> seguirá funcionando y llevará a la nueva." (o, si la dirección escrita es una de las direcciones anteriores del negocio, que la dirección actual pasará a ser una dirección anterior y que la que se escribe dejará de ser anterior). Si el negocio ya tiene 5 direcciones anteriores y el cambio agregaría una más (no una reactivación), DEBE avisar además cuál dejará de funcionar ("La dirección /<la más antigua> dejará de funcionar."). Si solo cambia el nombre, NO DEBE mostrar ningún aviso de dirección. Con el campo "Dirección" vacío tampoco DEBE mostrar ningún aviso de dirección: al guardar, el servidor responde 400 (ADM-053) y el error se muestra junto al campo.

Al guardar, DEBE enviar `PATCH /admin/negocio` solo con los campos modificados. Con 400 DEBE mostrar los mensajes de `errors` junto al campo que corresponde ("Nombre" o "Dirección"); con 409 DEBE mostrar "Esa dirección ya está en uso." junto al campo "Dirección"; ante otro error del servidor DEBE mostrar el `detail` o `message` recibido. En todos los errores DEBE conservar lo escrito y NO DEBE modificar lo mostrado en la barra de navegación. Con éxito DEBE mostrar una confirmación, reflejar los valores guardados (incluido el nombre recortado), actualizar la lista de direcciones anteriores y actualizar el nombre de la barra de navegación y el título del documento (NEG-029 y NEG-033) sin recargar la página.

Motivo: la sección pasa a "Configuración".
(Previously: estaba en la pestaña "Canchas", encima de "Política de cobro".)

#### Escenario: Visible solo en "Configuración"
- Dado un dueño en el panel
- Cuando abre "Configuración"
- Entonces ve "Datos del negocio", la primera sección, con su nombre y su dirección actuales; en las otras pestañas no la ve

#### Escenario: Sin cambios
- Dada la sección recién cargada
- Cuando el dueño no modifica ningún campo
- Entonces "Guardar" está deshabilitado y no hay avisos

#### Escenario: Cambio de nombre
- Dado un dueño con la barra mostrando "Cancha Norte"
- Cuando escribe "Norte Pádel" y guarda
- Entonces ve la confirmación, la barra y el título del documento muestran "Norte Pádel" sin recargar y no hubo aviso de dirección

#### Escenario: Aviso del alias
- Dado un dueño con la dirección `norte`
- Cuando escribe `norte-padel` en "Dirección"
- Entonces ve la vista previa con `norte-padel` y el aviso "La dirección anterior /norte seguirá funcionando y llevará a la nueva."

#### Escenario: Dirección vacía
- Dado un dueño con la dirección `norte`
- Cuando borra el contenido del campo "Dirección"
- Entonces no ve ningún aviso de dirección y, si guarda, ve el error del servidor (400) junto a "Dirección"

#### Escenario: Aviso del tope
- Dado un negocio con 5 direcciones anteriores, la más antigua `d1`
- Cuando escribe una dirección nueva
- Entonces ve, además del aviso del alias, "La dirección /d1 dejará de funcionar."

#### Escenario: Volver a una dirección anterior propia con el tope lleno
- Dado un negocio con 5 direcciones anteriores
- Cuando escribe una de ellas en "Dirección"
- Entonces no ve el aviso de que otra dejará de funcionar

#### Escenario: Error 400
- Dado un dueño que escribe "Cancha Norte" en "Dirección"
- Cuando guarda
- Entonces ve el mensaje del servidor junto a "Dirección", los campos conservan lo escrito y la barra no cambia

#### Escenario: Error 409
- Dado un dueño que escribe en "Dirección" un slug de otro negocio, o una dirección anterior de otro negocio
- Cuando guarda
- Entonces ve "Esa dirección ya está en uso." junto a "Dirección" en los dos casos, y el nombre no se guarda aunque se haya editado

#### Escenario: Error del servidor
- Dado que el servidor responde un error 500
- Cuando el dueño guarda
- Entonces ve el `detail` o `message` recibido, lo escrito se conserva y la barra no cambia

### ADM-056: Menú desplegable de la barra de navegación

Por debajo de `md`, la `Navbar` DEBE mostrar en una sola línea solo el nombre (NEG-029) y un botón de menú, y las opciones de ADM-057 DEBEN estar dentro de un panel desplegable; por encima de `md`, DEBE mostrar los enlaces en línea (sin botón de menú) como hasta ahora. El botón DEBE tener nombre accesible, `aria-expanded` que refleje si el panel está abierto y `aria-controls` que apunte al panel; el panel NO DEBE usar `role="menu"` (es un patrón de disclosure: una lista de enlaces y botones). Comportamiento:

- Al abrir, el foco DEBE pasar al primer elemento del panel.
- `Esc` con el panel abierto DEBE cerrarlo y devolver el foco al botón.
- Un `pointerdown` fuera del panel y del botón DEBE cerrarlo, sin mover el foco al botón.
- Elegir una opción (enlace o botón del panel) DEBE cerrarlo; un cambio de ruta por cualquier causa también DEBE cerrarlo.
- `Tab` y `Shift+Tab` DEBEN recorrer las opciones en el orden de ADM-057; el panel NO DEBE atrapar el foco.
- Los elementos del botón y de cada opción DEBEN tener un área táctil de al menos 44 px de alto.
- Cualquier animación del panel DEBE aplicarse solo con la preferencia de movimiento normal (`motion-safe`); con movimiento reducido DEBE abrirse y cerrarse sin animación.
- La barra NO DEBE tener desborde horizontal a 320, 360 y 412 px de ancho, ni con nombres de negocio largos (el nombre se recorta o se acorta sin empujar el botón fuera de la pantalla).
- Cambiar el tamaño de la ventana entre por debajo y por encima de `md` NO DEBE dejar el panel abierto ni el estado inconsistente.
- La apertura y el cierre del panel NO DEBEN hacerse con `setState` síncrono en el cuerpo de un efecto (regla de hooks del proyecto).

Motivo: en el celular la barra envolvía sus enlaces en varias líneas, no era un menú, y el nombre del negocio debe ser lo que se ve.

#### Escenario: Barra por debajo de `md`
- Dado un ancho de 360 px
- Cuando se muestra cualquier pantalla
- Entonces la barra tiene una sola línea con el nombre del negocio y el botón de menú, y los enlaces no están visibles

#### Escenario: Barra por encima de `md`
- Dado un ancho de 1024 px
- Cuando se muestra cualquier pantalla
- Entonces los enlaces están en línea y no hay botón de menú

#### Escenario: Abrir con el teclado
- Dado el botón de menú con el foco
- Cuando se pulsa `Enter` o `Espacio`
- Entonces el panel se abre, `aria-expanded` es verdadero y el foco está en la primera opción

#### Escenario: `Esc` devuelve el foco
- Dado el panel abierto con el foco en una opción
- Cuando se pulsa `Esc`
- Entonces el panel se cierra, `aria-expanded` es falso y el foco vuelve al botón

#### Escenario: Tocar afuera
- Dado el panel abierto
- Cuando se toca o se hace clic fuera del panel y del botón
- Entonces el panel se cierra

#### Escenario: Elegir una opción
- Dado el panel abierto
- Cuando se elige "Mis Reservas"
- Entonces se navega a `/mis-reservas`, el panel se cierra y la página nueva no queda con el panel abierto

#### Escenario: Cambio de ruta por otra causa
- Dado el panel abierto
- Cuando la ruta cambia (por ejemplo con el botón "Atrás" del navegador)
- Entonces el panel se cierra

#### Escenario: Sin desborde
- Dados los anchos 320, 360 y 412 px y un negocio de nombre largo
- Cuando se muestra la barra
- Entonces no hay desplazamiento horizontal de la página y el botón de menú está visible

#### Escenario: Áreas táctiles
- Dado el panel abierto en un teléfono
- Cuando se miden el botón y cada opción
- Entonces cada uno mide al menos 44 px de alto

#### Escenario: Movimiento reducido
- Dada la preferencia de movimiento reducido
- Cuando se abre y se cierra el panel
- Entonces no hay animación

#### Escenario: Cambio de tamaño con el panel abierto
- Dado el panel abierto a 400 px
- Cuando la ventana pasa a 900 px y vuelve a 400 px
- Entonces a 900 px se ven los enlaces en línea y al volver a 400 px el panel está cerrado

### ADM-057: Opciones del menú por rol

El panel del menú (ADM-056) DEBE ofrecer, en este orden, las opciones que corresponden al rol del usuario, y solo esas. Por encima de `md`, la barra en línea DEBE ofrecer las mismas opciones.

- Sin sesión: "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión".
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión"; "Panel Canchero" va entre "Mis Reservas" y "Mi Perfil".
- `EMPLEADO`: "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y "Cerrar sesión"; NO DEBE ofrecer "Mis Reservas".
- `SUPER_ADMIN`: "Turnos Disponibles", "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

"Turnos Disponibles" lleva al destino de NEG-032. "Mi Perfil" DEBE ser un texto fijo, igual para todos los roles, y la barra NO DEBE mostrar el nombre ni el apellido del usuario. El enlace DEBE alcanzarse con el teclado; dentro del menú DEBE cerrar el panel al elegirlo y medir al menos 44 px de alto (ADM-056), y en línea NO DEBE provocar desplazamiento horizontal a 768 px. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: cada rol ve solo lo que usa; el empleado atiende, no reserva para sí.
(Previously: no existía el rol `EMPLEADO`.)

#### Escenario: Visitante
- Dado un visitante sin sesión por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión", y ninguna otra opción

#### Escenario: Jugador
- Dado un jugador por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Mis Reservas", "Mi Perfil" y "Cerrar sesión", y no ve "Panel Canchero"

#### Escenario: Dueño
- Dado un dueño por debajo de `md`
- Cuando abre el panel
- Entonces ve, en este orden, "Turnos Disponibles", "Mis Reservas", "Panel Canchero", "Mi Perfil" y "Cerrar sesión"

#### Escenario: Empleado
- Dado un empleado, por debajo de `md` y en la barra en línea
- Cuando mira las opciones
- Entonces ve, en este orden, "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y "Cerrar sesión", sin "Mis Reservas"

#### Escenario: SUPER_ADMIN
- Dado un `SUPER_ADMIN` por debajo de `md`
- Cuando abre el panel
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece, en este orden, "Turnos Disponibles", "Mi Perfil" y "Cerrar sesión", sin "Mis Reservas" ni "Panel Canchero"

#### Escenario: Cerrar sesión desde el menú
- Dado un jugador con el panel abierto
- Cuando elige "Cerrar sesión"
- Entonces se cierra la sesión, el panel se cierra y la barra pasa a las opciones de un visitante

#### Escenario: Ir al perfil desde el menú
- Dado un usuario de cualquier rol con el panel abierto
- Cuando elige "Mi Perfil"
- Entonces se navega a `/perfil` y el panel se cierra

#### Escenario: Ir al perfil desde la barra en línea
- Dado un usuario de cualquier rol a 768 px o a 1280 px
- Cuando activa "Mi Perfil" con el teclado o con el puntero
- Entonces se navega a `/perfil`

#### Escenario: Nombre largo
- Dado un dueño con nombre y apellido largos, a 768 px y por debajo de `md`
- Cuando se muestra la barra
- Entonces ve "Mi Perfil" completo, sin su nombre ni su apellido, y no hay desplazamiento horizontal de la página

### ADM-058: `Esc` del menú y modo "Bloquear turnos"

Con el panel del menú abierto (ADM-056) dentro de `/admin`, `Esc` DEBE cerrar solo el menú: NO DEBE cancelar la selección de turnos ni salir del modo "Bloquear turnos" (ADM-048 a ADM-050). Un `Esc` posterior, con el menú ya cerrado, sigue las reglas de ADM-048 a ADM-050. El comportamiento del modo y de la grilla sin el menú abierto NO DEBE cambiar.

Motivo: ya existe un `Esc` global del modo "Bloquear turnos" y las dos acciones no deben cancelarse a la vez.

#### Escenario: Menú abierto con el modo activo
- Dado el modo "Bloquear turnos" activo con turnos seleccionados y el panel del menú abierto, por debajo de `md`
- Cuando se pulsa `Esc`
- Entonces el menú se cierra, el foco vuelve al botón y el modo y la selección siguen intactos

#### Escenario: Segundo `Esc`
- Dado el estado del escenario anterior con el menú ya cerrado
- Cuando se pulsa `Esc` de nuevo
- Entonces se aplica la regla vigente del modo (ADM-049): se cancela la selección

#### Escenario: Sin el menú abierto
- Dado el modo "Bloquear turnos" activo y el menú cerrado
- Cuando se pulsa `Esc`
- Entonces el modo se comporta como antes del cambio

### ADM-059: Tema visual por negocio

La aplicación DEBE ofrecer exactamente cinco temas, "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao", y el tema vigente de cada pantalla DEBE aplicarse a todos sus elementos (barra, página, diálogos, menús, gráficos y controles nativos), sin restos de otro tema. Reglas:

- En las páginas de un negocio, el tema vigente DEBE ser el tema de ese negocio (NEG-034), para cualquier persona: visitante, jugador, invitado, dueño, empleado o `SUPER_ADMIN`. El tema sigue a la página y no a la persona: un dueño o empleado que abre la página pública de otro negocio ve el tema de ese negocio. Una dirección anterior (NEG-005) muestra el tema del negocio vigente. En el panel `/admin`, el tema vigente DEBE ser el del negocio de quien lo usa.
- En las pantallas sin negocio propio (inicio de sesión, registro, "Mis reservas", la raíz mientras redirige y cualquier otra) el tema vigente DEBE seguir al negocio que muestra la barra (NEG-029):
  - para un visitante o un `JUGADOR`, el tema del último negocio visitado (NEG-030) y, sin ninguno o si ya no existe (404), "Oscuro";
  - para un `DUENO` o un `EMPLEADO`, el tema de su negocio, con la misma regla que en el panel;
  - para un `SUPER_ADMIN`, "Oscuro".
- En las pantallas sin negocio propio, al volver a consultar el último negocio visitado (NEG-030), la caché de su tema DEBE actualizarse con la respuesta (con la dirección vigente, si se recordaba una anterior) y, con un 404, DEBE quitarse. Con un error de red o del servidor DEBE conservarse el tema en caché, sin pasar a "Oscuro".
- "Oscuro" DEBE ser además el tema de respaldo: se aplica mientras no responde la API y no hay caché del tema, ante un negocio inexistente o inactivo (404), ante un error de red o del servidor (salvo el caso del último negocio visitado con caché, descrito antes), con un valor de tema fuera de los cinco identificadores (en la respuesta o en la caché) y cuando el almacenamiento del navegador no se puede leer. Ninguno de esos casos DEBE mostrar un error.
- Ninguna persona que no sea el dueño del negocio DEBE poder cambiar el tema ni ver un control para hacerlo (ADM-061). La barra y el menú no ofrecen selector de tema.
- Cuando el dueño guarda un tema nuevo (ADM-061), las páginas de su negocio DEBEN mostrarlo a todos desde su siguiente carga; las páginas ya abiertas NO necesitan actualizarse en vivo.
- La aplicación NO DEBE elegir ni cambiar el tema según `prefers-color-scheme`.
- El navegador DEBE guardar la caché del tema de los negocios visitados recientemente, con un tope, indexada por la dirección vigente de cada negocio (y la del negocio del panel) únicamente para pintar antes de que responda la API: con caché, el tema conocido DEBE estar aplicado antes del primer pintado, sin mostrar ni un instante otro tema; al responder la API, el tema real DEBE reemplazar al de la caché y actualizarla. Una caché ausente, desconocida o ilegible NO DEBE mostrar un error y equivale a no tener caché.
- Sin caché, la primera visita a un negocio cuyo tema no es "Oscuro" PUEDE mostrar "Oscuro" hasta que responde la API (destello aceptado). La página de la reserva de invitado PUEDE mostrar "Oscuro" hasta que responde la API aunque el navegador tenga en caché el tema de su negocio, porque su código no se usa como clave de caché. Una dirección anterior de un negocio PUEDE mostrar "Oscuro" hasta que redirige a la vigente. Tras un cambio del dueño, una persona con caché PUEDE ver el tema anterior hasta que responde la API.
- Cada tema DEBE declarar su esquema de color (claro u oscuro) para que los controles nativos (campo de fecha, `select` y barras de desplazamiento) coincidan.
- En los cinco temas, el texto normal DEBE tener un contraste de al menos 4,5:1 contra su fondo; el texto grande (24 px o más, o 18,66 px o más en negrita), los bordes que delimitan controles y los elementos gráficos (incluidos los de ADM-042 y las líneas de estado de ADM-060), al menos 3:1. Los controles deshabilitados quedan exceptuados.

Motivo: el empleado trabaja en el panel y en las pantallas sin negocio con el tema de su negocio.
(Previously: solo el `DUENO` tenía un negocio propio para el tema.)

#### Escenario: Negocio sin tema elegido
- Dado un negocio cuyo dueño nunca eligió un tema
- Cuando un visitante abre su página de turnos
- Entonces se muestra el tema "Oscuro"

#### Escenario: Página de turnos con el tema del negocio
- Dado un negocio con el tema "Lino"
- Cuando un visitante sin sesión abre `/<slug>`
- Entonces toda la página se muestra en "Lino"

#### Escenario: Reserva de invitado con el tema del negocio
- Dada una reserva de invitado de un negocio con el tema "Cacao"
- Cuando se abre `/reserva/<código>`
- Entonces la página se muestra en "Cacao"

#### Escenario: Panel del dueño
- Dado un dueño o un empleado cuyo negocio tiene el tema "Bosque suave"
- Cuando abre `/admin`
- Entonces el panel se muestra en "Bosque suave"

#### Escenario: El cambio del dueño llega a todos
- Dado un negocio en "Oscuro" y un dueño que guarda "Claro" (ADM-061)
- Cuando un visitante, un jugador y un invitado recargan la página de turnos y la reserva de invitado de ese negocio, y el dueño y un empleado recargan su panel
- Entonces todas esas páginas se muestran en "Claro"

#### Escenario: Dirección anterior
- Dado un negocio con el tema "Lino" cuyo slug cambió de `a` a `b`
- Cuando se abre `/a`
- Entonces la página se muestra en "Lino"

#### Escenario: El tema sigue a la página y no al usuario
- Dados un dueño del negocio A con el tema "Cacao" y un negocio B con el tema "Claro"
- Cuando el dueño de A abre la página de turnos de B
- Entonces la página se muestra en "Claro"

#### Escenario: Pantallas sin negocio
- Dado un visitante que visitó antes un negocio con el tema "Cacao"
- Cuando abre el ingreso, el registro o la raíz mientras redirige
- Entonces se muestran en "Cacao", el mismo negocio cuyo nombre muestra la barra

#### Escenario: Jugador en "Mis reservas"
- Dado un jugador que visitó antes un negocio con el tema "Claro"
- Cuando abre `/mis-reservas` desde la página de ese negocio
- Entonces se muestra "Claro", sin ningún cambio a "Oscuro" al navegar entre la página del negocio, el ingreso y "Mis reservas"

#### Escenario: Dueño fuera de las páginas de un negocio
- Dado un dueño o un empleado cuyo negocio tiene el tema "Lino" y que visitó después un negocio con el tema "Cacao"
- Cuando el dueño abre `/mis-reservas` o el empleado abre `/perfil`
- Entonces se muestra "Lino"

#### Escenario: SUPER_ADMIN fuera de las páginas de un negocio
- Dado un `SUPER_ADMIN` en un navegador que recuerda un negocio con el tema "Claro"
- Cuando abre `/mis-reservas` o el ingreso
- Entonces se muestra "Oscuro"

#### Escenario: Sin negocio visitado
- Dado un visitante que nunca abrió la página de un negocio
- Cuando abre el ingreso
- Entonces se muestra "Oscuro"

#### Escenario: El negocio visitado ya no existe
- Dado un navegador que recuerda un negocio con caché "Claro" cuyo `GET /negocios/:slug` responde 404
- Cuando se abre el ingreso
- Entonces puede verse "Claro" hasta la respuesta; luego pasa a "Oscuro", se quita ese negocio de la caché y no aparece ningún error

#### Escenario: El tema del negocio visitado cambió
- Dada la caché "Claro" del último negocio visitado, que su dueño cambió a "Lino"
- Cuando se abre el ingreso
- Entonces puede verse "Claro" hasta la respuesta; luego pasa a "Lino" y la caché queda en "Lino"

#### Escenario: Sin red en una pantalla sin negocio
- Dada la caché "Claro" del último negocio visitado y una API que no responde
- Cuando un visitante abre el ingreso
- Entonces se mantiene "Claro" y no aparece ningún error de tema

#### Escenario: Recarga sin destello en una pantalla sin negocio
- Dado un jugador con la caché "Claro" del último negocio visitado
- Cuando fuerza la recarga de `/mis-reservas`
- Entonces desde el primer pintado la página usa "Claro"

#### Escenario: Cliente sin selector
- Dados un visitante, un jugador, un invitado, un empleado y un `SUPER_ADMIN`
- Cuando recorren la barra, el menú y las páginas de un negocio
- Entonces ninguno ve un selector ni una sección de tema

#### Escenario: Negocio inexistente o con error
- Dado un slug que responde 404 o una API que no responde
- Cuando se abre la página
- Entonces se muestra "Oscuro" y no aparece ningún error de tema

#### Escenario: Primera visita a un negocio con otro tema
- Dado un navegador sin caché de un negocio con el tema "Lino"
- Cuando se abre su página de turnos
- Entonces se muestra "Oscuro" hasta que responde la API y luego "Lino", y se guarda la caché

#### Escenario: Sin parpadeo con caché
- Dada la caché "Claro" del negocio de la página abierta, y la API con el tema "Claro"
- Cuando se fuerza una recarga
- Entonces desde el primer pintado la página usa "Claro", sin ningún fotograma con el fondo de otro tema

#### Escenario: Caché desactualizada tras un cambio del dueño
- Dada la caché "Claro" y un negocio que el dueño cambió a "Lino"
- Cuando se abre la página
- Entonces puede verse "Claro" hasta que responde la API; luego pasa a "Lino" y la caché queda en "Lino"

#### Escenario: Caché desconocida
- Dado un almacenamiento del navegador con un valor de tema que no es ninguno de los cinco identificadores
- Cuando se abre la página de un negocio
- Entonces se muestra "Oscuro" hasta que responde la API, luego el tema del negocio, y no aparece ningún error

#### Escenario: Almacenamiento inaccesible
- Dado un navegador que impide leer y escribir el almacenamiento local, y un negocio con el tema "Claro"
- Cuando se abre su página de turnos
- Entonces primero se muestra "Oscuro", luego "Claro", la aplicación funciona y no aparece ningún error

#### Escenario: Sistema operativo en modo claro
- Dado un negocio con el tema "Oscuro" y un navegador con `prefers-color-scheme: light`
- Cuando se abre su página de turnos
- Entonces se muestra el tema "Oscuro"

#### Escenario: Controles nativos
- Dado cada uno de los cinco temas
- Cuando se abren el calendario de un campo de fecha y la lista de un `select`
- Entonces su esquema es claro en "Claro" y "Lino" y oscuro en "Oscuro", "Bosque suave" y "Cacao"

#### Escenario: Contraste en los cinco temas
- Dada la lista declarada de pares de color de cada tema
- Cuando se calcula la relación de contraste WCAG
- Entonces todos los pares de texto normal dan al menos 4,5:1 y los de texto grande, bordes de controles y elementos gráficos al menos 3:1, en los cinco temas

### ADM-060: Estilo visual común

La interfaz DEBE presentar los elementos existentes con un estilo sobrio, igual en los cinco temas:

- El estado de la reserva en "Todas las Reservas" (ADM-013), en "Mis reservas" (RES-021) y en la página de la reserva de invitado, y el chip de cobro de la tarjeta de la grilla (ADM-025), DEBEN mostrarse como la palabra o el texto vigente con una línea fina del color de estado que corresponda, sin fondo lleno propio; en la grilla, en "Todas las Reservas" y en "Mis reservas" se apoyan sobre el fondo de la tarjeta de su estado (ADM-013 y ADM-063). El chip de cobro DEBE usar aviso para "Pendiente de pago", información para "Saldo" y "Seña y saldo", y éxito para "Pagada". "Chip" sigue designando el bloque de una línea con el texto del cobro (ADM-025 y ADM-044), no una píldora con fondo.
- Las etiquetas de pago del historial ("Pagada", "Con saldo" y "Devolución pendiente", ADM-013) son la excepción: van rellenas, con el fondo, el texto y el borde de su pago, y radio de 6 px.
- Las demás insignias con fondo de color DEBEN pasar a la misma presentación de palabra con línea fina, sin fondo lleno y con el mismo texto: el estado de la seña del historial (aviso para "Seña pendiente", éxito para "Seña pagada" y "Cobrado en el lugar", devuelto para "Seña reembolsada"), el resumen de cobro de la ventana de detalle (ADM-045, con los mismos colores que el chip) y la insignia "Invitado" (neutro). El deporte de la cancha en la página de turnos no es un estado: se muestra como texto simple y tenue, sin fondo ni línea.
- La línea de estado DEBE ser una marca vertical de 2 px junto a la palabra. Los demás bordes (tarjetas, tablas, separadores y controles) DEBEN ser de 1 px, salvo el borde propio del bloqueo y el anillo interior de la opción de estado o de pago elegida (ADM-064 y RES-046). NO DEBE haber sombras marcadas ni degradados decorativos; el rayado de la celda "Fuera de horario" es un patrón y se conserva.
- Los bordes que delimitan controles (campos, selectores y botones secundarios y destructivos) DEBEN usar el borde fuerte del tema, con el contraste de ADM-059; los bordes de tarjetas, tablas y separadores son decorativos y PUEDEN usar el borde suave. Las excepciones son las tarjetas de estado, que llevan el borde de su estado; sus botones secundarios, que usan el neutro del tema porque el borde fuerte no llega a 3:1 sobre esos fondos (también cuando el mismo botón aparece en el detalle de la reserva), los botones de filtro de un estado o de un pago, que usan el borde de su color, y las etiquetas de pago, que usan el suyo.
- Botones, campos y chips DEBEN tener un radio de 6 px; tarjetas, paneles y ventanas, un radio de 8 px como máximo.
- El botón primario DEBE tener fondo de acento plano; el secundario, superficie y borde; el destructivo, texto y borde de error (un fondo lleno PUEDE usarse solo en la confirmación de una acción destructiva). Una pestaña, un filtro o un modo seleccionado PUEDE usar fondo lleno como marca de selección; un filtro de estado elegido usa el fondo de la tarjeta de su estado, y un filtro de pago elegido, el fondo y el borde de su etiqueta.
- El bloqueo de turnos DEBE conservar un patrón o borde propio, distinto de la línea de estado, de modo que se distinga de una reserva y de una celda "Libre" sin depender del color (ADM-012).
- El estilo cambia solo color, borde, radio, sombra y peso tipográfico. NO DEBE cambiar la disposición, el orden, la cantidad ni la ubicación de elementos, las dimensiones fijadas por otros requisitos (ADM-044 y ADM-056), los textos, los iconos, los flujos, el foco ni el teclado. Las excepciones por estado de la reserva son las tarjetas de la grilla (ADM-063), de "Todas las Reservas" (ADM-013) y de "Mis reservas" (RES-021), que llevan el fondo y el borde del estado, los botones de filtro de un estado o de un pago (ADM-064 y RES-046) y las etiquetas de pago del historial, que reemplazan al rótulo de reembolso (ADM-017). La página de la reserva de invitado y las tarjetas de estadísticas no cambian.

Motivo: las cajas de color llenas y el redondeo marcado daban un aspecto genérico; una palabra con línea fina informa el estado con menos ruido. El dueño y el jugador necesitan reconocer el estado de un vistazo, con el mismo color en la grilla, las listas y los filtros.
(Previously: ninguna tarjeta ni filtro podía tomar un color por el estado de la reserva.)

#### Escenario: Estado en el historial
- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra "Todas las Reservas"
- Entonces cada estado es su etiqueta de ADM-013 con una línea fina de su color, sin fondo lleno propio, sobre la tarjeta del color de su estado

#### Escenario: Estado en la página del invitado
- Dada una reserva de invitado `PENDING`
- Cuando se muestra su página
- Entonces el estado es la misma palabra de antes, con una línea fina del color de aviso y sin fondo lleno

#### Escenario: Chip de cobro
- Dadas tarjetas con "Pendiente de pago", "Seña $300 · Saldo $700" y "Pagada"
- Cuando se muestra la grilla
- Entonces cada chip conserva su texto en una sola línea, con una línea fina de aviso, información y éxito respectivamente, y sin fondo lleno

#### Escenario: Insignias del detalle y del historial
- Dada una reserva de invitado con la seña pagada y un saldo pendiente
- Cuando se muestran su fila en "Todas las Reservas" y su ventana de detalle
- Entonces "Invitado", "Seña pagada" y el resumen de cobro conservan su texto, cada uno con una línea fina de su color (neutro, éxito e información) y sin fondo lleno

#### Escenario: Etiquetas de pago rellenas
- Dada una tarjeta del historial con "Pagada" y "Devolución pendiente"
- Cuando se muestra
- Entonces ambas van rellenas con el color de su pago, y el estado sigue siendo una palabra con línea fina

#### Escenario: Controles sobrios
- Dado un formulario con un botón primario, uno secundario, uno destructivo y un campo
- Cuando se inspeccionan
- Entonces los cuatro tienen radio de 6 px y borde de a lo sumo 1 px, sin sombra marcada ni degradado, y solo el primario tiene el fondo lleno de acento

#### Escenario: Borde de un campo
- Dado un campo de texto sobre una tarjeta, en cada uno de los cinco temas
- Cuando se mide el contraste de su borde contra el fondo del campo y contra el de la tarjeta
- Entonces ambos dan al menos 3:1

#### Escenario: Bloqueo distinguible en escala de grises
- Dada la grilla en escala de grises con un bloqueo, una reserva y una celda "Libre", en cada uno de los cinco temas
- Cuando se muestra
- Entonces el bloqueo se distingue de ambas por su rótulo "Bloqueado" y su patrón o borde propio

#### Escenario: Sin cambios de disposición
- Dada la grilla con reservas de todas las variantes y la barra a 320, 360 y 412 px
- Cuando se comparan con la versión anterior
- Entonces las filas siguen iguales entre sí (tolerancia de 1 px), las columnas miden al menos 200 px, la barra no desborda y las áreas táctiles no se reducen

### ADM-061: Edición del tema del negocio por el dueño

El sistema DEBE permitir a un `DUENO` cambiar el tema de su negocio (NEG-034) con `PATCH /api/v1/admin/tema`. El cuerpo DEBE incluir `tema` con uno de los cinco identificadores (`oscuro`, `claro`, `lino`, `bosque-suave`, `cacao`); NO DEBE aceptar ningún otro valor, ni mayúsculas, espacios u otro tipo. DEBE responder 200 con el tema guardado, y la lectura del tema propio DEBE estar disponible con `GET /api/v1/admin/negocio` (ADM-052). Cualquier otro campo del cuerpo (por ejemplo `nombre`, `slug`, `activo`, `politicaCobro` o un identificador de negocio) NO DEBE tener ningún efecto.

DEBE responder 400 con la lista `errors` (campo `tema`) y sin modificar nada ante un cuerpo sin `tema`, un valor fuera de la lista, vacío o que no sea texto. DEBE exigir token válido y rol `DUENO`: 401 sin token o con token inválido o vencido, y 403 con "No tienes los permisos necesarios para realizar esta acción" a un `JUGADOR` y a un `SUPER_ADMIN`, sin leer ni modificar nada. DEBE actuar siempre sobre el negocio del token: un dueño NO DEBE poder cambiar el tema de otro negocio, aunque el pedido incluya el identificador o el slug de otro negocio; ese dato simplemente no tiene efecto. Guardar el tema NO DEBE modificar el nombre, la dirección ni ninguna otra propiedad del negocio, y enviar el tema vigente no es un conflicto.

Motivo: el tema es un dato del negocio (NEG-034); solo su dueño decide cómo lo ven sus clientes. Va en una ruta propia, como la política de cobro (ADM-023), para no mezclarlo con la edición del nombre y la dirección (ADM-053), que tiene su propia regla de campos.

#### Escenario: Cambio válido
- Dado un dueño con el negocio en "Oscuro"
- Cuando envía `tema` "cacao"
- Entonces responde 200 con "cacao" y la página pública del negocio informa "cacao" (NEG-006)

#### Escenario: Los cinco identificadores
- Dado un dueño autenticado
- Cuando envía, en pedidos distintos, `oscuro`, `claro`, `lino`, `bosque-suave` y `cacao`
- Entonces cada uno responde 200 y queda guardado

#### Escenario: Mismo tema
- Dado un negocio en "claro"
- Cuando su dueño envía `tema` "claro"
- Entonces responde 200 y no hay conflicto

#### Escenario: Valor fuera de la lista
- Dado un dueño autenticado
- Cuando envía `tema` "azul", "Oscuro", "bosque suave", "" o un número
- Entonces responde 400 con `errors` que incluye el campo `tema` y el tema no cambia

#### Escenario: Cuerpo sin tema
- Dado un dueño autenticado
- Cuando envía un cuerpo vacío o solo con `nombre`
- Entonces responde 400 con `errors` y no modifica nada

#### Escenario: Campos ajenos ignorados
- Dado un dueño del negocio A
- Cuando envía `tema` "lino" junto con `nombre`, `slug`, `activo` falso y el identificador del negocio B
- Entonces solo cambia el tema del negocio A; su nombre, su dirección, `activo` y el negocio B no se modifican

#### Escenario: `PATCH /admin/negocio` ignora el tema
- Dado un dueño autenticado
- Cuando envía a `PATCH /api/v1/admin/negocio` `nombre` nuevo y `tema` "claro"
- Entonces cambia solo el nombre y el tema no se modifica (ADM-053)

#### Escenario: Sin token
- Dado un pedido sin `Authorization` o con un token inválido
- Cuando llama a `PATCH /api/v1/admin/tema`
- Entonces responde 401 y no se modifica nada

#### Escenario: Jugador y SUPER_ADMIN
- Dado un token de `JUGADOR` o de `SUPER_ADMIN`
- Cuando llama a `PATCH /api/v1/admin/tema`
- Entonces responde 403 y no se modifica nada

#### Escenario: Solo el propio negocio
- Dados los negocios A y B con sus dueños
- Cuando el dueño de A cambia el tema, incluso enviando el identificador o el slug de B en el cuerpo o en la consulta (la ruta no tiene parámetros)
- Entonces solo cambia el tema de A y el de B queda igual

#### Escenario: Lectura del tema propio
- Dado un dueño cuyo negocio tiene el tema "lino"
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces la respuesta incluye `tema` "lino" (ADM-052)

### ADM-062: Sección "Tema" del panel

El panel DEBE mostrar al `DUENO`, en la pestaña "Configuración" (ADM-066), una sección "Tema" con los cinco temas por nombre en este orden: "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao" (sin descripciones ni traducciones), con el tema vigente del negocio (`GET /admin/negocio`, ADM-052) seleccionado, y un botón "Guardar tema" deshabilitado mientras la selección sea igual al tema guardado. NO DEBE mostrarla en otras pestañas, ni a ningún otro rol, ni en ninguna página pública. Cada opción DEBE mostrar una muestra de los colores reales de su tema, y la del tema guardado, además, "Vigente". Junto a las opciones DEBE haber una vista previa, con contenido de ejemplo y no interactiva, pintada con el tema elegido y rotulada con su nombre. Elegir una opción DEBE cambiar solo la vista previa: NO DEBE cambiar el tema del resto del panel ni el del negocio; solo "Guardar tema" lo hace.

Al guardar, DEBE enviar `PATCH /admin/tema` (ADM-061) solo con `tema`. Con éxito DEBE mostrar una confirmación, el panel DEBE cambiar de inmediato al tema guardado sin recargar la página y la caché del tema del panel DEBE actualizarse. Ante un error del servidor DEBE mostrar el `detail` o `message` recibido, conservar la selección escrita y mantener el tema anterior del panel. La sección NO DEBE modificar la barra, el menú ni el modo "Bloquear turnos" (ADM-048 a ADM-051, que viven en otra pestaña).

Motivo: la sección pasa a "Configuración" y el dueño ve cómo queda un tema antes de guardarlo.
(Previously: estaba en la pestaña "Canchas" y las opciones eran solo nombres.)

#### Escenario: Visible solo en "Configuración"
- Dado un dueño en el panel
- Cuando abre "Configuración"
- Entonces ve la sección "Tema" con las cinco opciones y el tema actual de su negocio seleccionado; en las otras pestañas no la ve

#### Escenario: Sin cambios
- Dada la sección recién cargada
- Cuando el dueño no cambia la selección
- Entonces "Guardar tema" está deshabilitado

#### Escenario: Elegir no publica
- Dado un negocio en "Oscuro"
- Cuando el dueño elige "Lino" sin guardar
- Entonces la vista previa pasa a "Lino", el resto del panel y la página pública siguen en "Oscuro", "Vigente" sigue en "Oscuro" y "Guardar tema" está habilitado

#### Escenario: Descartar la elección
- Dado un negocio en "Oscuro" con "Lino" elegido sin guardar
- Cuando el dueño pulsa "Descartar"
- Entonces la selección y la vista previa vuelven a "Oscuro"

#### Escenario: Guardar
- Dado un dueño con "Lino" elegido
- Cuando pulsa "Guardar tema"
- Entonces ve la confirmación, el panel pasa a "Lino" sin recargar, y al recargar la página de turnos del negocio un visitante la ve en "Lino"

#### Escenario: Error del servidor
- Dado que `PATCH /admin/tema` falla
- Cuando el dueño pulsa "Guardar tema"
- Entonces ve el mensaje recibido, la selección se conserva y el panel mantiene su tema anterior

#### Escenario: Otros roles
- Dado un empleado, un jugador o un `SUPER_ADMIN`
- Cuando recorre la aplicación
- Entonces no ve la sección "Tema" en ningún lugar

### ADM-063: Estado de la reserva en la tarjeta de la grilla

La tarjeta de reserva de la "Grilla del Día" (ADM-012) DEBE mostrar el estado de la reserva con un fondo y un borde propios de ese estado, del matiz de su tono (ADM-013): éxito para `CONFIRMED`, aviso para `PENDING` e información para `COMPLETED`. Cada tema (ADM-059) DEBE definir ambos colores como valores opacos para los tres estados: suaves y agradables a la vista, pero distinguibles entre sí de un vistazo. Una reserva `COMPLETED` NO DEBE verse atenuada. Las tarjetas `CONFIRMED` y `COMPLETED` DEBEN mostrar además, en una línea propia, la palabra "Confirmada" o "Jugada"; la tarjeta `PENDING` NO DEBE sumar esa línea, porque su chip ya dice "Pendiente de pago" (ADM-025). El nombre accesible del botón que abre el detalle (ADM-045) DEBE incluir el estado: "Confirmada", "Jugada" o, en una pendiente, "Pendiente de pago".

El estado NO DEBE depender solo del color: DEBE poder leerse en la palabra o en el chip. En los cinco temas (ADM-059), todos los textos de la tarjeta (titular, "Invitado", palabra de estado, chip y precio) DEBEN tener un contraste de al menos 4,5:1 contra el fondo de la tarjeta; sus iconos, al menos 3:1 contra ese fondo, y el borde, al menos 3:1 contra la superficie que rodea a la tarjeta.

El fondo, el borde y la palabra de estado son propios de la tarjeta de reserva: las celdas "Libre", "No disponible", "En curso", "Fuera de horario" y "Bloqueado" NO cambian. Una reserva `CANCELLED` o `EXPIRED` no tiene tarjeta en la grilla (ADM-012); sus colores de tarjeta rigen en las listas (ADM-013). La altura de la tarjeta y la visibilidad de sus acciones se rigen por ADM-044.

Motivo: el dueño no distinguía el estado de las reservas de un vistazo; una jugada se diferenciaba de una confirmada solo por un atenuado y un icono.

#### Escenario: Confirmada en verde
- Dada una reserva `CONFIRMED` de "Ana Pérez" a las 18:00 con el total pagado
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de confirmada (verdes), la palabra "Confirmada", el chip "Pagada", y el nombre accesible de su botón incluye "Ana Pérez", "18:00 hs" y "Confirmada"

#### Escenario: Jugada en azul y sin atenuar
- Dada una reserva `COMPLETED` con el total cobrado
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de jugada (azules), la palabra "Jugada", sus textos no se ven atenuados y el nombre accesible incluye "Jugada"

#### Escenario: Pendiente en naranja sin línea de estado
- Dada una reserva `PENDING` vigente
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de pendiente (naranjas), el chip "Pendiente de pago" y ninguna otra línea con la palabra "Pendiente", y el nombre accesible incluye "Pendiente de pago"

#### Escenario: Cambio de estado desde la tarjeta
- Dada una tarjeta `CONFIRMED`
- Cuando el dueño pulsa "Marcar como jugado" y el servidor responde con éxito
- Entonces la tarjeta pasa, sin recargar la página, de los colores de confirmada y "Confirmada" a los de jugada y "Jugada", y con "Desmarcar jugado" vuelve a "Confirmada"

#### Escenario: Celdas sin color de estado
- Dada una grilla con una reserva `CANCELLED` en un turno de una cancha activa y un bloqueo en otro
- Cuando se muestra
- Entonces la celda de la cancelada dice "Libre" sin color de estado y la celda "Bloqueado" conserva su patrón o borde propio y no muestra "Confirmada" ni "Jugada"

#### Escenario: Escala de grises
- Dada la grilla en escala de grises con una reserva `CONFIRMED`, una `PENDING` vigente y una `COMPLETED`
- Cuando se muestra
- Entonces las tres se distinguen por "Confirmada", "Pendiente de pago" y "Jugada"

#### Escenario: Contraste de la tarjeta
- Dado cada uno de los cinco temas
- Cuando se miden los textos y los iconos de las tarjetas `CONFIRMED`, `PENDING` y `COMPLETED` contra su fondo, y cada borde contra la superficie que rodea a la tarjeta
- Entonces los textos dan al menos 4,5:1, y los iconos y los bordes al menos 3:1

### ADM-064: Filtros del historial por estado y por pago

La pestaña "Todas las Reservas" DEBE ofrecer, además del modo de período y del selector de cancha (ADM-013), dos controles de selección única con botones que exponen su selección con `aria-pressed`, cada grupo con un nombre accesible propio ("Estado" y "Pago"):

| Control | Opción | Reservas que muestra |
|---|---|---|
| Estado | "Todas" (inicial) | Todas |
| Estado | "Pendientes" | `PENDING` |
| Estado | "Confirmadas" | `CONFIRMED` (sin las jugadas) |
| Estado | "Jugadas" | `COMPLETED` |
| Estado | "Canceladas" | `CANCELLED` |
| Estado | "Vencidas" | `EXPIRED` |
| Pago | "Todos" (inicial) | Todas |
| Pago | "Pagadas" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` 0 |
| Pago | "Con saldo" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` mayor que 0 |
| Pago | "Devolución pendiente" | `refundDue` no nulo, en cualquier estado |

El estado es el que informa el servidor (ADM-008): una `PENDING` vencida llega como `EXPIRED` y figura en "Vencidas". Los dos filtros DEBEN combinarse entre sí y con el día, el mes y la cancha elegidos (deben cumplirse todos a la vez). Elegir una opción de estado o de pago NO DEBE enviar ningún pedido. Las opciones elegidas DEBEN conservarse al cambiar el modo, la fecha, el mes, la cancha y la pestaña, y vuelven a "Todas" y "Todos" al recargar la página. Las tarjetas de estadísticas (ADM-035) NO DEBEN cambiar de valores ni de título por estos filtros.

Tras cancelar, registrar, cambiar o borrar un cobro, o reembolsar, los filtros DEBEN reaplicarse sobre la reserva que devuelve el servidor, de modo que la que deja de cumplirlos sale de la lista sin recargar la página. El aviso del resultado de un reembolso DEBE seguir visible aunque la lista filtrada quede vacía.

Cada opción del grupo "Estado" que corresponde a un estado (todas menos "Todas") DEBE llevar el color de su estado (ADM-013). Sin elegir, el botón conserva el fondo de la página, con el borde del color del estado y un punto del mismo color antes del texto. Elegido, DEBE mostrar el fondo y el borde de la tarjeta de ese estado, el texto en el color de texto fuerte, una tilde en lugar del punto y un anillo interior del color del borde, de modo que la elección no dependa solo del color. El punto y la tilde son decorativos, ocupan el mismo espacio y el botón NO DEBE cambiar de ancho al elegirse. "Todas" y "Todos" no nombran un estado ni un pago y conservan el acento como marca de selección.

"Pagadas", "Con saldo" y "Devolución pendiente" DEBEN llevar el color de su etiqueta de pago (ADM-013) con el mismo patrón. Sin elegir, el fondo de la página, con el borde del color y un punto del mismo color antes del texto. Elegido, el fondo y el borde de la etiqueta, el texto fuerte del tema, una tilde en lugar del punto y un anillo interior del color del borde, sin cambiar de ancho. En cada tema, las opciones de estado y de pago DEBEN compartir la misma tonalidad: fondo suave, borde de color y el mismo color de texto.

Cada botón DEBE medir al menos 44 px de alto. El texto de cada botón DEBE contrastar al menos 4,5:1 contra su fondo, y el borde, el punto y la tilde al menos 3:1 contra la superficie sobre la que se apoyan.

Cuando el servidor devuelve al menos una reserva y ninguna cumple los filtros, la lista DEBE mostrar "No hay reservas que coincidan con los filtros.". Cuando el servidor devuelve una lista vacía DEBE mostrar el mensaje de ADM-013 que corresponde al modo y a la cancha, también con filtros elegidos, y ante un pedido fallido, el aviso de ADM-013.

Motivo: el historial solo se filtraba por período y cancha; el dueño necesita ver las reservas de un estado y las que tienen dinero pendiente de cobrar o de devolver.

#### Escenario: Controles iniciales
- Dado el dueño que abre "Todas las Reservas" tras cargar la página
- Cuando se muestran los filtros
- Entonces el grupo "Estado" ofrece "Todas", "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas" con solo "Todas" con `aria-pressed` verdadero, y el grupo "Pago" ofrece "Todos", "Pagadas", "Con saldo" y "Devolución pendiente" con solo "Todos" marcado

#### Escenario: Color de las opciones de estado
- Dado el grupo "Estado" con "Todas" elegida
- Cuando se muestran los filtros
- Entonces "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas" tienen el borde y un punto de color naranja, verde, azul, rojo y gris respectivamente, y "Todas" y "Todos" no tienen color ni punto

#### Escenario: Opción de estado elegida
- Dado el botón "Canceladas" sin elegir
- Cuando el dueño lo elige
- Entonces muestra el fondo y el borde de cancelada, una tilde en lugar del punto y un anillo interior, `aria-pressed` pasa a verdadero y su ancho no cambia

#### Escenario: Color de las opciones de pago
- Dado el grupo "Pago" con "Todos" elegida
- Cuando se muestran los filtros
- Entonces "Pagadas", "Con saldo" y "Devolución pendiente" tienen el borde y un punto de color turquesa, amarillo y violeta respectivamente

#### Escenario: Opción de pago elegida
- Dado el botón "Con saldo" sin elegir
- Cuando el dueño lo elige
- Entonces muestra el fondo amarillo suave y el borde de la etiqueta, el mismo color de texto que un filtro de estado elegido, una tilde en lugar del punto y un anillo interior, `aria-pressed` pasa a verdadero y su ancho no cambia

#### Escenario: Etiqueta y filtro coinciden
- Dadas reservas de los cinco estados, con y sin saldo y con y sin `refundDue`
- Cuando el dueño elige "Pagadas", "Con saldo" y "Devolución pendiente"
- Entonces cada opción muestra exactamente las reservas cuya tarjeta lleva "Pagada", "Con saldo" y "Devolución pendiente" respectivamente

#### Escenario: Elección en escala de grises
- Dada la pestaña en escala de grises con "Confirmadas" elegida
- Cuando se muestran los filtros
- Entonces la opción elegida se distingue de las demás por su tilde

#### Escenario: Cada estado por separado
- Dada una lista con una reserva de cada estado `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` y `EXPIRED`
- Cuando el dueño elige una a una "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas"
- Entonces cada opción muestra solo la reserva de su estado y "Confirmadas" no incluye la jugada

#### Escenario: Pendiente vencida
- Dada una reserva `PENDING` cuyo plazo de pago venció, informada por el servidor como `EXPIRED`
- Cuando el dueño elige "Pendientes" y después "Vencidas"
- Entonces no figura en "Pendientes" y sí en "Vencidas"

#### Escenario: Pagadas y con saldo
- Dadas una `CONFIRMED` con saldo 0, una `COMPLETED` con saldo $700, una `PENDING` y una `CANCELLED` sin ningún cobro
- Cuando el dueño elige "Pagadas" y después "Con saldo"
- Entonces "Pagadas" muestra solo la `CONFIRMED` y "Con saldo" solo la `COMPLETED`; la `PENDING` y la `CANCELLED` no figuran en ninguna de las dos

#### Escenario: Cancelada con devolución pendiente
- Dadas una reserva `CANCELLED` con `refundDue` `AT_DISCRETION`, una `EXPIRED` con `REQUIRED`, una `CONFIRMED` con `REQUIRED` y una `CANCELLED` con su pago ya reembolsado (`refundDue` nulo)
- Cuando el dueño elige "Devolución pendiente"
- Entonces figuran las tres primeras y no la reembolsada

#### Escenario: Combinación de estado y pago
- Dadas una `CONFIRMED` con saldo, una `COMPLETED` con saldo y una `CONFIRMED` pagada
- Cuando el dueño elige "Confirmadas" y "Con saldo"
- Entonces solo figura la `CONFIRMED` con saldo

#### Escenario: Combinación con período y cancha
- Dado el modo "Mes" con diciembre de 2026 y la cancha 1 elegida
- Cuando el dueño elige "Canceladas" y "Devolución pendiente"
- Entonces la lista muestra solo las canceladas con devolución pendiente de la cancha 1 en ese mes, sin ningún pedido nuevo

#### Escenario: Filtros conservados
- Dados "Jugadas" y "Pagadas" elegidas
- Cuando el dueño cambia de "Todas" a "Día", cambia la fecha y la cancha, va a "Grilla del Día" y vuelve
- Entonces siguen elegidas; y al recargar la página vuelven a "Todas" y "Todos"

#### Escenario: Filtro sin resultados
- Dada una lista con solo reservas `CONFIRMED`
- Cuando el dueño elige "Canceladas"
- Entonces se muestra "No hay reservas que coincidan con los filtros." y no "No hay reservas registradas en el sistema."

#### Escenario: Lista vacía del servidor con filtros
- Dado "Canceladas" elegida en el modo "Día" con "Todas las canchas"
- Cuando el dueño elige una fecha para la que el servidor devuelve una lista vacía
- Entonces se muestra "No hay reservas para este día." y no el mensaje de los filtros

#### Escenario: Cancelar con un filtro activo
- Dado "Confirmadas" elegida y una sola reserva `CONFIRMED` en la lista junto a otras de otros estados
- Cuando el dueño la cancela y el servidor responde con éxito
- Entonces sale de la lista, que muestra "No hay reservas que coincidan con los filtros.", y figura al elegir "Canceladas"

#### Escenario: Registrar un cobro con un filtro activo
- Dado "Con saldo" elegida y una reserva `CONFIRMED` con saldo
- Cuando el dueño registra el cobro en el lugar y el servidor responde con éxito
- Entonces la reserva sale de la lista sin recargar y figura al elegir "Pagadas"

#### Escenario: Aviso de reembolso con la lista vacía
- Dado "Devolución pendiente" elegida y una sola reserva con un pago por reembolsar
- Cuando el dueño lo reembolsa con éxito
- Entonces la lista muestra "No hay reservas que coincidan con los filtros." y el aviso del reembolso sigue visible

#### Escenario: Las tarjetas no siguen los filtros
- Dadas las tarjetas del mes en pantalla en "Todas las Reservas"
- Cuando el dueño elige "Canceladas" y "Devolución pendiente"
- Entonces las tarjetas conservan sus valores y su título, y no se vuelven a pedir

#### Escenario: Teclado
- Dado el foco en el botón "Jugadas"
- Cuando el dueño presiona `Enter` o `Espacio`
- Entonces "Jugadas" queda con `aria-pressed` verdadero, los demás botones del grupo con falso, y la lista se filtra

### ADM-065: Animaciones de la pestaña "Estadísticas"

En la pestaña "Estadísticas" (ADM-039), las tarjetas, los contadores y los gráficos DEBEN animarse con suavidad cuando entran en pantalla en cada entrada a la pestaña: salir y volver, o recargar la página, DEBE animarlos de nuevo. Los elementos que aparecen durante la visita (las tarjetas del día al pasar de "Mes" a "Día") también se animan al entrar en pantalla. Al llegar otro mes, las barras y columnas DEBEN volver a crecer desde la línea del cero, también las de devoluciones, que están bajo el eje; cambiar de día dentro del mes o refrescar los datos NO DEBE repetir la animación de tarjetas ni de gráficos.

Cuando cambia el valor de una tarjeta ya en pantalla (otro día, otro mes o un refresco), su contador DEBE contar desde el número visible hasta el nuevo (unos 400 ms); si llega otro valor a mitad del conteo, sigue desde el número visible. Al entrar cuenta desde 0 (unos 700 ms).

El día elegido de "Ingresos por día" DEBE marcarse con un único marco por gráfico que se desliza hasta el nuevo día (unos 300 ms), junto con su rótulo, que DEBE quedar legible dentro del dibujo también en el primer y el último día, y sin tapar los textos emergentes de las columnas.

Las tablas alternativas (ADM-042) NO DEBEN animarse. Fuera de "Estadísticas", solo se suman el fundido de la grilla al llegar otra fecha (ADM-012) y la atenuación mientras se carga (ADM-012 y ADM-035).

El contenido NO DEBE depender de la animación: con movimiento reducido, o si el navegador no puede observar la entrada en pantalla, se muestra directamente el estado final, sin estado oculto inicial ni conteo. El valor final de cada tarjeta y de cada gráfico DEBE estar disponible para los lectores de pantalla desde que hay datos, sin que se anuncien valores intermedios, y los nombres accesibles (ADM-042) NO DEBEN cambiar por la animación.

Motivo: el dueño pidió que las estadísticas aparezcan con animaciones suaves cada vez que entra a la sección, y que el cambio de fecha no salte de golpe, sin perder accesibilidad.

#### Escenario: Al entrar en pantalla
- Dada la pestaña recién abierta tras cargar la página, con datos y con un gráfico debajo del borde visible
- Cuando el dueño se desplaza hasta ese gráfico
- Entonces el gráfico se anima en ese momento y termina mostrando sus valores finales

#### Escenario: En cada entrada a la pestaña
- Dados tarjetas, contadores y gráficos que ya se animaron
- Cuando el dueño va a "Grilla del Día" y vuelve a "Estadísticas"
- Entonces todos vuelven a animarse al entrar en pantalla

#### Escenario: Otro mes en la misma visita
- Dados los gráficos de diciembre ya animados
- Cuando el dueño elige noviembre y llegan sus datos
- Entonces las barras vuelven a crecer desde el cero y las tarjetas cuentan desde los valores de diciembre hasta los de noviembre, sin volver a aparecer

#### Escenario: Otro día del mismo mes
- Dado diciembre en el modo "Día"
- Cuando el dueño elige otro día de diciembre
- Entonces las barras no se animan, los contadores del día van del valor visible al nuevo y el marco "Día elegido" se desliza hasta el nuevo día

#### Escenario: Refresco sin repetición
- Dado un gráfico que ya se animó
- Cuando los datos del mismo mes se vuelven a pedir sin salir de la pestaña
- Entonces muestra los datos nuevos sin repetir la animación

#### Escenario: Valor nuevo a mitad del conteo
- Dado un contador que va de 10 hacia 40 y muestra 25
- Cuando llega el valor 5
- Entonces cuenta desde 25 hasta 5

#### Escenario: Paso de "Mes" a "Día"
- Dada la pestaña en el modo "Mes"
- Cuando el dueño pasa a "Día"
- Entonces las tarjetas del día se animan al aparecer y las del mes no se repiten

#### Escenario: Marco en los extremos
- Dado diciembre en el modo "Día"
- Cuando el dueño elige el día 1 y después el 31
- Entonces el rótulo "Día elegido" se ve completo dentro del dibujo en ambos, y los textos emergentes de las columnas siguen disponibles

#### Escenario: Barras desde el cero
- Dado un mes con ingresos y una devolución
- Cuando "Ingresos por día" se anima
- Entonces las columnas de ingresos crecen hacia arriba desde la línea del cero y la de "Devuelto" hacia abajo desde la misma línea

#### Escenario: Movimiento reducido
- Dado un navegador con movimiento reducido
- Cuando se abre "Estadísticas"
- Entonces tarjetas, contadores y gráficos aparecen en su estado final, sin crecimiento, desvanecimiento, desplazamiento ni conteo, y al cambiar de fecha los valores, el marco y la grilla cambian directamente

#### Escenario: Sin observación de la entrada en pantalla
- Dado un navegador que no puede detectar cuándo un elemento entra en pantalla
- Cuando se abre "Estadísticas"
- Entonces todas las tarjetas y los gráficos se ven completos con sus valores finales y sin error

#### Escenario: Valor final accesible
- Dada la tarjeta "Turnos" del mes con 40 turnos durante su conteo
- Cuando se inspecciona su árbol de accesibilidad
- Entonces expone 40 y ningún valor intermedio

#### Escenario: Tabla sin animación
- Dado un gráfico
- Cuando el dueño activa "Ver datos en tabla"
- Entonces la tabla aparece completa sin animación

### ADM-066: Pestaña "Configuración"

El panel DEBE ofrecer al `DUENO` una pestaña "Configuración", la última de la barra, con estas cinco secciones en este orden: "Datos del negocio" (ADM-055), "Política de cobro" (ADM-024) con el porcentaje de seña (ADM-018), "Mercado Pago" (ADM-020 a ADM-022), "Tema" (ADM-062) y "Empleados" (ADM-068). Reemplaza a la pestaña "Mercado Pago". Esas secciones NO DEBEN mostrarse en ninguna otra pestaña.

La pestaña DEBE mostrar una sección por vez, con su título y una descripción breve. Al abrirla, la sección visible es "Datos del negocio", salvo al volver de Mercado Pago (ADM-022). Desde 1024 px de ancho, un menú lateral lista las cinco secciones y marca la visible (`aria-current`); por debajo, lo reemplaza un selector con el rótulo "Sección". Cambiar de sección NO DEBE perder lo escrito sin guardar en las demás mientras la pestaña siga abierta.

Donde otro requisito dice que el dueño abre "Configuración" y ve una sección, se entiende que la elige en ese menú o selector.

Los formularios de "Datos del negocio", "Política de cobro", porcentaje de seña y "Tema" DEBEN terminar con un pie igual en todos: el estado ("Sin cambios", "Cambios sin guardar" o "Cambios guardados"), "Descartar", que vuelve a los valores vigentes sin llamar a la API, y el botón de guardar. Sin cambios, los dos botones DEBEN estar deshabilitados. "Cambios guardados" es la confirmación de esas secciones y DEBE anunciarse a los lectores de pantalla.

Al abrir el panel o cambiar de pestaña, la barra de pestañas DEBE dejar a la vista la pestaña activa, sin desplazar la página. La barra de pestañas y las secciones DEBEN usarse sin desplazamiento horizontal de la página a 320, 360, 768 y 1400 px y en los cinco temas. Con la pestaña abierta, el fallo de una sección NO DEBE impedir usar las demás, con una salvedad: "Datos del negocio" y "Tema" comparten la consulta del negocio (ADM-052), de modo que, si esa consulta falla, las dos muestran su error con "Reintentar" a la vez.

Motivo: la configuración estaba repartida entre "Canchas" y "Mercado Pago". El usuario aprobó este diseño sobre una muestra el 2026-12-23.

#### Escenario: Secciones reunidas
- Dado un dueño en el panel
- Cuando abre "Configuración"
- Entonces el menú ofrece las cinco secciones en el orden indicado, con "Datos del negocio" visible, y en "Canchas" solo está la gestión de canchas

#### Escenario: Cambio de sección
- Dado un dueño en "Datos del negocio" con un nombre escrito sin guardar
- Cuando elige "Tema" y vuelve a "Datos del negocio"
- Entonces cada vez ve solo la sección elegida, marcada en el menú, y el nombre escrito sigue ahí con "Cambios sin guardar"

#### Escenario: Descartar
- Dado un formulario con cambios sin guardar
- Cuando el dueño pulsa "Descartar"
- Entonces vuelven los valores vigentes, el pie dice "Sin cambios" y no se envía ningún pedido

#### Escenario: Pestaña activa a la vista
- Dado un dueño a 360 px
- Cuando abre "Configuración"
- Entonces la barra de pestañas muestra "Configuración" sin que el dueño la desplace

#### Escenario: Error en una sección
- Dado que la consulta de Mercado Pago falla
- Cuando el dueño recorre las secciones de "Configuración"
- Entonces "Mercado Pago" muestra su error y las otras cuatro funcionan

#### Escenario: Error en la consulta del negocio
- Dado que la consulta del negocio (`GET /api/v1/admin/negocio`) falla
- Cuando el dueño abre "Configuración"
- Entonces "Datos del negocio" y "Tema" muestran cada una su error con "Reintentar", las otras tres funcionan y, al reintentar con éxito desde una, se recuperan las dos

#### Escenario: Ancho del celular
- Dado un dueño a 320 px
- Cuando recorre las pestañas y, con el selector "Sección", las cinco secciones
- Entonces no hay desplazamiento horizontal de la página

### ADM-067: Panel según el rol y los accesos

El panel DEBE mostrar al `DUENO` las pestañas "Estadísticas", "Grilla del Día", "Canchas", "Todas las Reservas" y "Configuración", en ese orden, y todos sus botones y tarjetas. Al `EMPLEADO` DEBE mostrarle siempre "Grilla del Día", con las acciones de cargar, cancelar y marcar o desmarcar jugado, y además, en el mismo orden relativo y según sus accesos (AUT-042):

| Acceso | Qué muestra el panel con él |
| --- | --- |
| `VER_ESTADISTICAS` | Pestaña "Estadísticas" y tarjetas de resumen (ADM-035) |
| `ADMINISTRAR_CANCHAS` | Pestaña "Canchas" |
| `VER_RESERVAS` | Pestaña "Todas las Reservas" |
| `COBRAR` | "Registrar cobro", el cambio de medio y "Borrar cobro" (ADM-025, ADM-045) |
| `BLOQUEAR_TURNOS` | El modo "Bloquear turnos" y la liberación desde el detalle (ADM-048 a ADM-051) |
| `REEMBOLSAR` | El botón "Reembolsar" (ADM-017) |

"Configuración" NO DEBE mostrarse nunca a un empleado. La pestaña inicial de ambos es "Grilla del Día". Sin `COBRAR` o sin `BLOQUEAR_TURNOS`, el empleado SÍ DEBE ver los importes, los cobros registrados y los bloqueos, sin esos botones; sin `REEMBOLSAR`, SÍ DEBE ver "Devolución pendiente".

El panel DEBE pedir los accesos vigentes (`GET /perfil`, AUT-032) al abrirse y NO DEBE guardarlos en el navegador. Lo que el empleado no puede usar NO DEBE montarse ni pedirse a la API, tampoco mientras los accesos todavía no llegaron. Si un pedido responde 403 porque el dueño cambió los accesos, el panel DEBE mostrar el mensaje del servidor, volver a consultar los accesos y ajustar las pestañas y los botones, sin cerrar la sesión; si la pestaña abierta dejó de estar permitida, DEBE pasar a "Grilla del Día". Un empleado que abre `/admin?mercadopago=...` DEBE ver la grilla, sin aviso. Si un pedido del empleado responde 401 porque fue desactivado o eliminado, la sesión DEBE terminar como con cualquier sesión inválida (AUT-013).

Motivo: cada empleado llega solo a lo que el dueño le marcó. Ocultar las estadísticas no hace confidencial la recaudación: el empleado ve el importe de cada reserva porque lo necesita para cobrar.

#### Escenario: Empleado sin accesos
- Dado un empleado activo sin permisos
- Cuando abre `/admin`
- Entonces ve solo "Grilla del Día", donde puede cargar, cancelar y marcar como jugado, sin tarjetas, sin botones de cobro y sin modo "Bloquear turnos"

#### Escenario: Empleado con los accesos iniciales
- Dado un empleado con `COBRAR`, `BLOQUEAR_TURNOS`, `VER_RESERVAS` y `ADMINISTRAR_CANCHAS`
- Cuando abre `/admin`
- Entonces ve "Grilla del Día" (activa), "Canchas" y "Todas las Reservas", con cobro y bloqueos, sin tarjetas de resumen ni "Reembolsar"

#### Escenario: Empleado con todos los accesos
- Dado un empleado con los seis permisos
- Cuando abre `/admin`
- Entonces ve las pestañas del dueño salvo "Configuración", con las tarjetas y "Reembolsar"

#### Escenario: Sin pedidos a rutas no permitidas
- Dado un empleado con la consola de red abierta, sin accesos y con cada uno por separado
- Cuando usa todo lo que el panel le ofrece
- Entonces ningún pedido va a una ruta que la matriz le niegue y ninguno responde 403

#### Escenario: Datos sin botones
- Dado un empleado sin `COBRAR` ni `BLOQUEAR_TURNOS`
- Cuando abre en la grilla el detalle de una reserva con seña y saldo, y el de un turno bloqueado
- Entonces ve los importes, el cobro y el bloqueo con su nota, sin botones para cobrar, borrar el cobro ni liberar

#### Escenario: Accesos cambiados con el panel abierto
- Dado un empleado con "Todas las Reservas" abierta, al que el dueño le quita `VER_RESERVAS`
- Cuando vuelve a pedirse el historial y responde 403
- Entonces ve "No tienes los permisos necesarios para realizar esta acción", la pestaña desaparece, pasa a "Grilla del Día" y sigue con sesión

#### Escenario: Devolución pendiente sin botón
- Dada una reserva con `refundDue` no nulo
- Cuando un empleado con `VER_RESERVAS` y sin `REEMBOLSAR` abre "Todas las Reservas"
- Entonces ve "Devolución pendiente" y la etiqueta de cada pago, sin botón "Reembolsar"

#### Escenario: Importes visibles
- Dada una reserva con seña y saldo
- Cuando el empleado la ve en la grilla y en el historial
- Entonces ve sus importes

#### Escenario: Retorno de Mercado Pago
- Dado un empleado
- Cuando abre `/admin?mercadopago=conectado`
- Entonces ve la grilla, sin aviso ni pedido a Mercado Pago

#### Escenario: Desactivado con el panel abierto
- Dado un empleado con el panel abierto que el dueño desactiva
- Cuando hace su siguiente acción
- Entonces no se ejecuta y queda sin sesión

### ADM-068: Sección "Empleados"

La sección "Empleados" de "Configuración" DEBE listar los empleados del negocio (NEG-036) con nombre, apellido, correo, teléfono, el rótulo "Admin", sus accesos y si están activos o desactivados; donde mencione al dueño, lo nombra "Súper admin". DEBE ofrecer el botón "Agregar empleado" y, por cada empleado, las acciones "Editar" (activo o desactivado), "Desactivar" (con confirmación que indique que pierde el acceso en el momento) o "Reactivar" (NEG-037), y "Eliminar", con el color de peligro y separada de las otras. "Eliminar" DEBE pedir la confirmación "¿Eliminar a <nombre>? No se puede deshacer. Sus reservas se conservan." y solo al aceptarla eliminar la cuenta (NEG-040).

El alta y la edición DEBEN usar un mismo formulario en una ventana de diálogo, con nombre, apellido, correo, teléfono obligatorio, contraseña, los accesos y un solo botón "Guardar". En el alta, el campo es la contraseña inicial (NEG-035). Al editar (NEG-039), el formulario viene precargado y el campo se llama "Nueva contraseña", vacío, con la nota de que cierra las sesiones del empleado; vacío, la contraseña no cambia. La contraseña actual NUNCA DEBE mostrarse.

Los accesos DEBEN ser seis casillas, agrupadas y con una frase de ayuda cada una: "Cobrar", "Bloquear turnos", "Ver todas las reservas", "Administrar canchas y horarios", "Ver estadísticas y recaudación" y "Reembolsar pagos". En el alta, las cuatro primeras vienen marcadas y las dos últimas no. Marcar "Reembolsar pagos" DEBE marcar "Ver todas las reservas", y desmarcar "Ver todas las reservas" DEBE desmarcar "Reembolsar pagos".

Ante un error DEBE mostrar el `errors` junto al campo, o el `detail` o `message`, y conservar lo escrito; el 409 del correo se muestra junto al campo "Correo". Tras una operación correcta, la lista DEBE reflejarla sin recargar la página, y el alta o la edición DEBEN cerrar la ventana. Cancelar o cerrar la ventana o una confirmación NO DEBE enviar ningún pedido. Desde 768 px la lista es una tabla con empleado, teléfono, rol, accesos, estado y acciones; por debajo, los mismos datos se apilan por empleado. Sin empleados DEBE decirlo.

Motivo: el dueño gestiona quién tiene acceso y a qué.

#### Escenario: Alta
- Dado el dueño en "Empleados"
- Cuando pulsa "Agregar empleado", completa el formulario sin tocar las casillas y lo envía
- Entonces la ventana se cierra y el nuevo empleado aparece como "Admin" activo, con los cuatro accesos iniciales

#### Escenario: Editar
- Dado un empleado de la lista, activo o desactivado
- Cuando el dueño pulsa "Editar", cambia el nombre y los accesos y guarda con "Nueva contraseña" vacía
- Entonces el formulario venía precargado, la ventana se cierra, la fila muestra los valores nuevos y la contraseña no cambia

#### Escenario: Casillas dependientes
- Dado el formulario con "Ver todas las reservas" desmarcada
- Cuando el dueño marca "Reembolsar pagos" y después desmarca "Ver todas las reservas"
- Entonces primero quedan marcadas las dos y después ninguna de las dos

#### Escenario: Eliminar
- Dado un empleado de la lista
- Cuando el dueño pulsa "Eliminar" y acepta la confirmación
- Entonces la fila desaparece sin recargar la página

#### Escenario: Cancelar la eliminación
- Dado un empleado de la lista
- Cuando el dueño pulsa "Eliminar" y cancela
- Entonces no se envía ningún pedido y la fila sigue

#### Escenario: Correo en uso
- Dado un correo ya registrado
- Cuando el dueño envía el alta
- Entonces ve "El correo electrónico ya se encuentra en uso" junto a "Correo", en la ventana que sigue abierta con lo escrito, y la lista no cambia; al editar ocurre igual y no se guarda ningún campo

#### Escenario: Desactivar y reactivar
- Dado un empleado activo
- Cuando el dueño pulsa "Desactivar" y confirma, y luego "Reactivar"
- Entonces la fila pasa a desactivado y vuelve a activo

#### Escenario: Cancelar la confirmación
- Dado un empleado activo
- Cuando el dueño cancela la confirmación
- Entonces no se envía ningún pedido

#### Escenario: Sin empleados
- Dado un negocio sin empleados
- Cuando el dueño abre la sección
- Entonces ve que no hay empleados y el botón "Agregar empleado"

### ADM-069: Aviso de servidor iniciando

En todas las pantallas, para visitantes y cuentas de cualquier rol, cuando un pedido a la API lleva 5 segundos sin respuesta, el frontend DEBE mostrar el aviso "El servidor está iniciando. Puede demorar hasta un minuto.". DEBE haber un solo aviso aunque haya varios pedidos demorados, y DEBE quitarse cuando ya no queda ninguno: cada uno respondió, con éxito o con error, o se interrumpió.

El aviso DEBE anunciarse a los lectores de pantalla sin mover el foco, NO DEBE impedir usar la pantalla ni tapar de forma permanente un control, y DEBE usar los colores del tema vigente. No cambia los pedidos: NO DEBE repetirlos, cancelarlos ni modificar sus tiempos máximos, y los errores se siguen informando como antes.

Motivo: el servidor publicado se duerme sin tráfico y tarda cerca de un minuto en despertar; sin aviso, la pantalla parece colgada.

#### Escenario: Servidor dormido
- Dado un servidor que tarda 40 segundos en responder
- Cuando se abre una pantalla que consulta la API
- Entonces a los 5 segundos aparece el aviso y, al llegar la respuesta, desaparece y la pantalla muestra sus datos

#### Escenario: Respuesta rápida
- Dado un pedido que responde en menos de 5 segundos
- Cuando se completa
- Entonces el aviso no aparece

#### Escenario: Varios pedidos demorados
- Dados tres pedidos sin respuesta durante más de 5 segundos
- Cuando responden uno por uno
- Entonces hay un solo aviso, que se quita recién con el último

#### Escenario: El pedido falla
- Dado el aviso a la vista
- Cuando el pedido falla
- Entonces el aviso desaparece, la pantalla muestra su error habitual y el pedido no se repite solo

#### Escenario: Accesibilidad y uso
- Dado el foco en un campo cuando aparece el aviso, con cada uno de los cinco temas, a 360 px
- Cuando el usuario sigue escribiendo o navega
- Entonces el foco no se mueve, el lector de pantalla anuncia el aviso, la pantalla sigue respondiendo y el aviso se lee sin desplazamiento horizontal

## Fuera de alcance

- Alta y modificación de canchas (`POST` y `PATCH /admin/courts`) y su pestaña en el panel: dominio `canchas` (CAN-009 a CAN-011 y CAN-014).
- Agenda diaria, cambio de estado, transiciones, creación de reservas por el administrador y su operación en el panel: dominio `reservas` (RES-013 a RES-017 y RES-022).
- Autenticación, emisión y verificación de tokens y control de acceso por rol: dominio `autenticacion` (AUT-008, AUT-009, AUT-014).
- Gestión de usuarios, de complejos y de negocios: no existen endpoints ni pantallas.
- Sección aparte o listado de bloqueos (se ven y se liberan solo desde la grilla del día, ADM-012 y ADM-051).
- Mover o redimensionar un bloqueo ya creado y editar su nota o su serie.
- Selección de turnos que abarque más de un día en la grilla.
- Edición del negocio por el `SUPER_ADMIN`.
- Logo y otros datos de marca del negocio; colores propios fuera de los cinco temas (ADM-059).
- Selector de tema para clientes, preferencia de tema por persona y elección según `prefers-color-scheme`.
- Mover el nombre del negocio a otra pestaña (la sección vive en "Configuración").

## Observaciones

1. Cobertura de pruebas parcial. `integration.test.ts` cubre solo ADM-001 para `GET /admin/metrics` (403 a `USER` y 200 con `summary` a `ADMIN`) y requiere PostgreSQL con datos de seed y los usuarios de prueba (`admin@sportsbooking.com`, `jugador@example.com`); no se ejecutó para esta spec. `rutasAdminReservas.test.ts` cubre 401/403 y el listado de `GET /bookings/admin/all` (ADM-008) sin ser un archivo propio del dominio; el caso del listado necesita base de datos. Ninguna prueba cubre ADM-002 a ADM-007 (validación, período, conteos, recaudación, detalle), el 401 de `/admin/metrics` ni el frontend (sin pruebas). Los escenarios de esos requisitos se derivan del código.
2. El archivo `backend/tests/rutasAdminReservas.test.ts` no es UTF-8 válido: el nombre de la prueba de la línea 89 contiene bytes ilegibles ("m�s reciente a la m�s antigua"). No afecta la ejecución, pero impide editarlo con herramientas que exigen UTF-8.
3. La administración está dividida en dos prefijos: `/api/v1/admin` (canchas y métricas, módulo `admin`) y `/api/v1/bookings/admin/*` (agenda, listado, estado y alta de reservas, módulo `bookings`). No existe un módulo único de administración.
4. `GET /bookings/admin/all` no figura en ningún requisito de `reservas` (RES-013 a RES-017 cubren las otras tres rutas admin), por lo que se documenta aquí (ADM-008). Devuelve todas las reservas sin paginación ni límite. Desde `panel-dueno-recaudacion` admite los filtros `date` y `month` (ADM-008); desde `tarjetas-grilla-filtro-cancha` admite además el filtro `courtId` (ADM-008), combinable con `date` o `month`; sin filtros devuelve el historial completo y sigue sin paginación.
5. **Resuelta por `panel-dueno-recaudacion` para la recaudación del panel (ADM-026); los conteos siguen por `createdAt` (ADM-004).** Las métricas filtran por `createdAt` y no por la fecha del turno. La tarjeta "Recaudación del Mes" suma así lo reservado durante el mes (turnos que pueden ser de meses futuros) y no lo jugado en el mes. Ver ADM-004.
6. **Resuelta por `politica-cobro` para las reservas creadas desde el cambio (ADM-006)**; las anteriores sin cobro registrado conservan el criterio previo. La recaudación excluye las reservas `COMPLETED`: marcar un turno como jugado lo saca de `confirmedCount` y de `totalRevenueARS`. Como el panel permite pasar `CONFIRMED` a `COMPLETED`, la "Recaudación del Mes" disminuye al completar turnos. Ver ADM-006.
7. **Resuelta por `politica-cobro` para las reservas creadas desde el cambio (ADM-006)**; las anteriores sin cobro registrado conservan el criterio previo. Las métricas no distinguen si la reserva fue pagada: una reserva `CONFIRMED` con `MERCADOPAGO` sin acreditar se suma a la recaudación (las reservas nacen `CONFIRMED` antes del pago; ver `reservas`, observación 1).
8. **Resuelta por `deuda-auditoria` (2026-11-18): el tipo se infiere de la consulta de Prisma y la recaudación se suma con `Prisma.Decimal`.** `getMetrics` convierte la respuesta de Prisma con `as unknown as BookingMetricItem[]`, y el tipo declara `totalPrice: any` (`admin.service.ts:15`), lo que contradice la regla de "cero `any`" de `AGENTS.md`.
9. **Resuelta por `deuda-auditoria` (2026-11-18), ver ADM-003.** Una fecha con formato `YYYY-MM-DD` pero inexistente pasa la validación del esquema. Verificado con Node: un día que no existe en el mes y no supera 31 (por ejemplo `2026-02-31`) se desborda en silencio al mes siguiente (`2026-03-03T00:00:00.000Z`), así que las métricas usan otro rango sin avisar. Un mes mayor que 12 o un día mayor que 31 (por ejemplo `2026-13-01` o `2026-02-32`) producen `Invalid Date`. En ese caso es probable que Prisma rechace la consulta y la respuesta sea 500, pero no se ejecutó contra la base ni hay prueba que lo cubra.
10. El `details` de las métricas no define `orderBy`, por lo que el orden depende de la base y no está garantizado. No incluye usuario ni medio de pago; el panel solo usa `summary`.
11. **Resuelta por `panel-dueno-recaudacion` (ADM-014 y ADM-033).** El panel no consume `details` ni `period` de las métricas, y las tarjetas solo se piden al montar: cambiar el estado desde la "Grilla del Día" (marcar jugado o cancelar) no las actualiza. Solo la cancelación desde el historial ajusta los contadores y únicamente `confirmedCount` y `cancelledCount`, no la recaudación (ADM-014), y la reserva puede ser de otro mes.
12. **Resuelta por `panel-dueno-recaudacion` (ADM-011).** Si `GET /admin/metrics` o `GET /admin/complexes` fallan, `Promise.all` descarta también la otra respuesta: la lista de canchas queda vacía y la grilla no tiene columnas, sin ningún aviso al administrador (ADM-011).
13. **Resuelta por `politica-cobro` (ADM-012 y ADM-025)**. En la grilla del día la etiqueta de pago muestra "Efectivo" para `MERCADOPAGO` y cualquier valor distinto de `TRANSFER`.
14. **Resuelta por `horarios-por-cancha`**, ver ADM-012: la grilla ya no usa una lista fija de horas; sus filas son la unión de los turnos de las canchas y de las reservas del día, y una reserva fuera del horario actual sigue visible. (Antes, parcialmente resuelta por `edicion-canchas` (2026-12-07): las canchas inactivas con reservas ese día ya tenían columna.)
15. **Obsoleta**: el rol del panel es `DUENO` (ADM-001 y ADM-009), no `ADMIN`; lo siguiente describe el texto anterior. El rol se compara en el frontend sin distinguir mayúsculas (`toUpperCase()`), mientras el backend compara exactamente `"ADMIN"` (`role.middleware.ts:10`). La coherencia depende de que el rol del token sea siempre `ADMIN`; no hay prueba que lo cubra.
16. **Resuelta por `correccion-pertenencia-invitado`**: métricas, listado y agenda se limitan al negocio del dueño (ADM-002, ADM-008 y RES-013).
17. Cancelar una reserva con el cobro en el lugar registrado hace que ese monto deje de sumar en el día en que se cobró, porque lo cobrado en el lugar exige `CONFIRMED` o `COMPLETED` (ADM-028); el sistema no registra la devolución del efectivo. Un mes ya consultado puede bajar.
18. La fecha de un pago en línea es el instante de su registro por el webhook (`BookingPayment.createdAt`), no la aprobación en Mercado Pago: un pago aprobado cerca de medianoche puede caer el día siguiente si el webhook demora.
19. Una misma reserva puede sumar en dos días (la seña el día del pago y el saldo el día del cobro) y un día o mes puede tener neto negativo cuando se devuelven pagos de períodos anteriores (ADM-026 y ADM-035); el panel ya no lo aclara en una lista por día.
20. La capacidad ofrecida (denominador de la ocupación) usa el horario de la cancha por día de la semana, en minutos y con el cierre pasada la medianoche, desde el mismo módulo que la disponibilidad y la validación de reservas (ADM-038, CAN-022), o 08:00 a 23:00 si la cancha no tiene fila para ese día. Una cancha inactiva hoy no suma capacidad (no hay historial de activación) y una creada a mitad del período ofrece desde su creación.
21. El tablero mezcla dos criterios de fecha rotulados en cada bloque: el dinero por fecha de ingreso (ADM-026) y los turnos por fecha del turno (ADM-037); las tarjetas de "Grilla del Día" y "Todas las Reservas" (ADM-035) conservan los conteos por fecha de creación (ADM-004). Los turnos cargados fuera del horario de la cancha cuentan en `turnos` pero no en la ocupación: eso vale para reservas anteriores al cambio o hechas antes de editar el horario; desde `horarios-por-cancha` el dueño ya no puede cargar un turno fuera del horario (RES-004).
22. Al registrar un cobro en el lugar sobre una reserva anterior (sin política ni medio de cobro en el lugar registrados), sus pagos pasan del día de `createdAt` de la reserva al día de `createdAt` del pago, y vuelven al borrar el cobro; el cambio puede mover dinero entre días y meses ya consultados. Limitación aceptada por `panel-dueno-recaudacion` (escenario de cobro sobre una reserva anterior de ADM-029).
23. El chip de estado de cobro de la tarjeta (ADM-025) resume el cobro con cuatro textos fijos y no muestra el medio ni la fecha del cobro: "Pagada" no distingue si se cobró en línea o en el lugar; esa distinción está solo en el detalle (ADM-045). Cobrar desde la grilla cuesta ahora tres clics (tarjeta, "Registrar cobro" y medio) en lugar de dos; se decidió no agregar un botón "Cobrar" a la tarjeta.
24. El modal de carga de un turno manual de la grilla no tiene `role="dialog"` ni `aria-modal`, ni trampa de foco; solo el detalle de ADM-045 cumple esos criterios. Pendiente para un cambio posterior.
25. Con una cancha elegida en "Todas las Reservas", las tarjetas de estadísticas siguen siendo de todo el negocio (ADM-035) y solo el título lo aclara; las estadísticas por cancha (`/admin/metrics` y `/admin/recaudacion` con `courtId`) quedan para un cambio posterior. La "Grilla del Día" tampoco se filtra por cancha.
26. La "Grilla del Día" no muestra una reserva que empezó el día anterior y termina el siguiente (por ejemplo, 23:30 a 00:30): la agenda trae solo las reservas que empiezan en el día elegido, así que en la fila de las 00:00 del día siguiente no figura como "En curso" y la celda puede verse "Libre" o "Fuera de horario". Con horarios consistentes (PUT de CAN-020) un turno nuevo no se superpone con ese, pero puede ocurrir con reservas anteriores a un cambio de horario.
27. Con canchas de distinta duración la grilla tiene más filas que antes (inicios de 15 en 15 minutos como máximo) y el desplazamiento vertical es más largo (ADM-044).
28. `minutosEnHorario` se reparte por día calendario para los turnos que cruzan la medianoche, mientras `turnos` y `minutosReservados` siguen asignándose al día en que empieza el turno: la suma de `minutosEnHorario` de un período puede diferir en esos casos de la de `minutosReservados` sin que haya turnos fuera del horario.
29. El editor de horarios no reordena ni mueve las reservas conservadas fuera del nuevo horario (CAN-021); el dueño las ve en la grilla ("Fuera de horario" en las demás canchas, tarjeta en la propia) y en "Todas las Reservas" hasta que se cancelen o se jueguen.
30. Sin listado de bloqueos (decisión del usuario del 2026-12-17), el dueño los ve y los libera solo en la "Grilla del Día", un día por vez: la vista general de una serie se reduce al ícono de serie de la celda y a la cantidad liberada que se informa al liberar. "Todas las Reservas" y su historial no los muestran (ADM-008, ADM-013).
31. Un bloqueo que empieza un día y termina el siguiente (por ejemplo, 23:30 a 00:30) no se ve "En curso" en la grilla del día siguiente: igual limitación que la observación 26, porque la agenda trae solo las filas que empiezan en el día elegido.
32. El bloqueo no cuenta como turno ni resta capacidad (ADM-037): una cancha totalmente bloqueada figura con ocupación 0 % y capacidad completa. Es la decisión 2 del cambio, no una omisión.
33. Dentro del modo "Bloquear turnos" la grilla es solo de selección (ADM-048): las tarjetas y las demás celdas no abren detalles ni ejecutan acciones hasta salir del modo.
34. El aviso del editor de horarios (ADM-047) agrega, después de las frases literales de reservas y bloqueos, la frase "Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él." cuando hay bloqueos fuera: un bloqueo de 90 minutos sobre una grilla de 60 cuenta como fuera aunque la ventana lo cubra (motivo `DESALINEADO` de `horarios.ts`). Se agregó en los arreglos finales de `bloqueo-de-turnos`; ADM-047 la incluye en sus escenarios del aviso desde `panel-estados-filtros-animaciones`.
35. Si el dueño pierde el acceso a su cuenta, nadie puede corregir el nombre ni la dirección del negocio (NEG-008).
36. `GET /admin/negocio` devuelve las direcciones anteriores solo para que la sección avise cuál se descartaría por el tope de 5; no hay operación para liberarlas a mano.
37. El menú desplegable es un patrón de disclosure sin `role="menu"` y solo se verifica en el navegador (el frontend no tiene pruebas automáticas hasta `calidad-ci`).
38. La caché del tema (ADM-059) se guarda completa desde el estado de cada pestaña del navegador: con dos pestañas abiertas, la última que escribe pisa las entradas de la otra, y la visita siguiente puede mostrar un instante "Oscuro".
39. Si el dueño guarda el nombre o la dirección mientras el cambio de tema está en curso (ADM-062), la barra y la sección "Datos del negocio" muestran los datos anteriores hasta recargar; el servidor conserva los correctos.
40. La verificación automática de contraste (`verificar:contraste`) mide, en los cinco temas, los fondos y bordes opacos de las tarjetas de reserva (la grilla y las listas, ADM-013 y ADM-063) y de las etiquetas de pago (ADM-013); los fondos de color con opacidad siguen sin medirse y esos casos se midieron en el navegador (ADM-059).
41. La primera vez que un dueño ingresa en un navegador sin la caché de su negocio puede verse "Oscuro" un instante, hasta que responde `GET /admin/negocio` (ADM-059).
42. En los requisitos que nombran al "dueño" o al "canchero" en la grilla, "Todas las Reservas" y "Canchas" (entre ellos ADM-012, ADM-013, ADM-025, ADM-044 y ADM-046 a ADM-051), la regla rige igual para un empleado del mismo negocio (AUT-039) con los límites de ADM-067: cada pestaña, tarjeta o botón que depende de un acceso existe solo con ese acceso, y "Configuración" es solo del dueño. Lo mismo rige en los requisitos de estadísticas (ADM-011, ADM-031 a ADM-033, ADM-040 a ADM-043 y ADM-065) para quien tenga `VER_ESTADISTICAS`. El teléfono de una carga del personal no llega al panel (RES-049), de modo que rige como "sin teléfono".

## Evidencia

- ADM-001: `backend/src/modules/admin/admin.routes.ts:9-15`; `backend/src/core/middlewares/role.middleware.ts:4-20`; `backend/src/app.ts:33`; `backend/tests/integration.test.ts:49-67`.
- ADM-002: `admin.routes.ts:15`; `backend/src/modules/admin/admin.controller.ts:41-53`; `backend/src/modules/admin/admin.dto.ts:15-18`; `backend/tests/integration.test.ts:60-67`.
- ADM-003: `admin.dto.ts:15-18`; `admin.controller.ts:47`; `backend/src/core/middlewares/errorHandler.ts:12-25`.
- ADM-004: `backend/src/modules/admin/admin.service.ts:64-77`.
- ADM-005: `admin.service.ts:81-87`, `:94-104`.
- ADM-006: `admin.service.ts:82-92`, `:100-103`.
- ADM-007: `admin.service.ts:105-112`; `:68-77` (`include` solo de `name` y `sport` de la cancha).
- ADM-008: `backend/src/modules/bookings/booking.routes.ts:8`, `:15`; `backend/src/modules/bookings/booking.controller.ts:89-98`; `backend/src/modules/bookings/booking.service.ts:159-176`; `backend/tests/rutasAdminReservas.test.ts:49-56` (403), `:83-87` (401), `:89-112` (listado, orden y sin `password`).
- ADM-009: `frontend/src/App.tsx:29-36`; `frontend/src/components/ProtectedRoute.tsx:14-31`; `frontend/src/components/Navbar.tsx:15`, `:48-56`.
- ADM-010: `frontend/src/pages/AdminDashboard.tsx:57-59`, `:390-439`, `:442-487`.
- ADM-011: `AdminDashboard.tsx:62-63`, `:121-167`, `:442-487`.
- ADM-012: `AdminDashboard.tsx:75-80`, `:103-119`, `:169-196`, `:363-385`, `:507-671`.
- ADM-013: `AdminDashboard.tsx:198-225`, `:802-895`.
- ADM-014: `AdminDashboard.tsx:332-361`.
- Observación 1: `backend/tests/integration.test.ts:11-26`; `backend/tests/rutasAdminReservas.test.ts:17-182`.
- Observación 3: `backend/src/app.ts:32-33`; `booking.routes.ts:13-17`.
- Observación 8: `admin.service.ts:9-24`, `:79`.
- Observaciones 11 y 12: `AdminDashboard.tsx:135-162`, `:228-240`, `:343-356`.
- Observación 13: `AdminDashboard.tsx:605-615`, `:641-652`.
- Observación 15: `Navbar.tsx:15`; `ProtectedRoute.tsx:29`; `role.middleware.ts:10`.
- ADM-026 a ADM-043: la delta de `panel-dueno-recaudacion` no trae referencias de evidencia; quedan pendientes de cargar desde el código del cambio (ver `openspec/changes/archive/2026-12-14-panel-dueno-recaudacion/`).
- ADM-044: `frontend/src/components/TarjetaReservaGrilla.tsx`; `frontend/src/utils/canchasPanel.ts:24-28` (`ANCHO_MINIMO_CANCHA`, `ALTO_TARJETA_GRILLA`, `RELLENO_CELDA_GRILLA`); grilla de `frontend/src/pages/AdminDashboard.tsx` (contenedor único con `overflow-auto`, encabezado, esquina y horas con `sticky`); sin pruebas automáticas (el frontend no las tiene): guion G2 del 2026-12-15 (13 columnas y 15 filas de 113 px a 1400, 800 y 375 px) y G5 en un teléfono real el 2026-12-15.
- ADM-045: `frontend/src/components/VentanaDialogo.tsx` (`<dialog>` nativo con `showModal()`), `frontend/src/components/DetalleReserva.tsx`; `resumenDeCobro` en `frontend/src/utils/cobroPanel.ts`; cableado en `AdminDashboard.tsx` (`idReservaDetalle`, `aplicarCambioDeCobro`); guiones G3 y G4 en Chromium (dev y preview); Firefox y lector de pantalla real sin verificar.
- ADM-012 (grilla por unión de turnos, desde `horarios-por-cancha`): `frontend/src/utils/grillaDelDia.ts` (`filasDeLaGrilla`, `celdaDeLaGrilla`), `frontend/src/utils/horarios.ts` (`turnosDelDia`) y la grilla y el turno manual de `frontend/src/pages/AdminDashboard.tsx`; sin pruebas automáticas (el frontend no las tiene): guion G1 del 2026-12-17 (36 filas el sábado, todas de 113 px) y G4 (madrugada de punta a punta).
- ADM-038 (capacidad en minutos, desde `horarios-por-cancha`): `backend/src/modules/admin/ocupacion.ts` (`minutosOfrecidosDelDia`, `repartirEnHorario`), `backend/src/modules/courts/horarios.ts` (`ventanasDelDia`), `admin.service.ts` (`obtenerOcupacion`); `backend/tests/ocupacion.test.ts` y `backend/tests/ocupacionRutas.test.ts`.
- ADM-046: `backend/src/modules/admin/admin.service.ts` (`listarComplejos` con `schedules` ordenados por `dayOfWeek` y convertidos con `vistaDeFila`); `backend/tests/horariosCanchaRutas.test.ts` y `backend/tests/complejosAdmin.test.ts`.
- ADM-047: `frontend/src/components/EditorHorarios.tsx` sobre `VentanaDialogo`; `validarSemana` en `frontend/src/utils/horarios.ts`; `reemplazarHorarios` en `frontend/src/utils/canchasPanel.ts`; botón "Horarios" en `AdminDashboard.tsx`; sin pruebas automáticas: guion G3 del 2026-12-17 en Chromium (Firefox sin verificar).
- ADM-008 (`courtId`): `backend/src/modules/bookings/booking.dto.ts` y `booking.service.ts` (`getAllBookingsForAdmin` con `buscarCanchaPropia`); `backend/tests/listadoAdmin.test.ts` (28 casos) y `backend/tests/listadoAdminFiltros.test.ts` (31 casos, con base).
- ADM-013 y ADM-035 (selector de cancha, título "(todas las canchas)" y avisos): `frontend/src/components/SelectorCancha.tsx`, `frontend/src/utils/filtroReservas.ts` y `canchasPanel.ts` (`opcionesDeCancha`); guion G1 del 2026-12-14 con los 10 puntos correctos.
- ADM-004, ADM-005 y ADM-037 (los bloqueos no cuentan): `backend/src/modules/admin/admin.service.ts` (`getMetrics`, `obtenerOcupacion`), `backend/src/modules/bookings/filtrosReserva.ts` (`filtroReservaReal`) y `backend/src/modules/admin/ocupacion.ts`; `backend/tests/bloqueoConsumidores.test.ts`.
- ADM-008 y ADM-013 (los bloqueos no figuran en el listado): `backend/src/modules/bookings/booking.service.ts` (`getAllBookingsForAdmin`); `backend/tests/bloqueoConsumidores.test.ts`.
- ADM-012 (celda "Bloqueado"): `frontend/src/utils/grillaDelDia.ts`, `frontend/src/components/CeldaBloqueoGrilla.tsx` y `frontend/src/pages/AdminDashboard.tsx`; sin pruebas automáticas (`calidad-ci`, N.º 24): guiones G1 a G4 en Chromium y G5 en un teléfono real (2026-12-18).
- ADM-047 (aviso con bloqueos): `frontend/src/components/EditorHorarios.tsx` (`textoDelAviso`); `bloqueosFueraDelHorario` en `backend/src/modules/admin/admin.service.ts`.
- ADM-048 a ADM-051: `frontend/src/utils/seleccionGrilla.ts` (reglas puras de selección y textos), `frontend/src/hooks/useArrastreSeleccion.ts` (arrastre y desplazamiento automático), `frontend/src/components/CeldaLibreSeleccionable.tsx`, `BarraBloqueo.tsx`, `CeldaBloqueoGrilla.tsx` y `DetalleBloqueo.tsx`, y `frontend/src/pages/AdminDashboard.tsx`; sin pruebas automáticas: lint, build y guiones G1 a G5 (Chromium escritorio y táctil emulado; G5 en un teléfono real). Firefox y lector de pantalla real sin verificar.
- Observaciones 30 a 34: los mismos archivos del frontend.
- ADM-009 y ADM-056 a ADM-058: `frontend/src/components/Navbar.tsx` y `frontend/src/utils/opcionesNavegacion.ts`; sin pruebas automáticas (`calidad-ci`, N.º 24): guiones G1, G2 y G5.
- ADM-010 y ADM-055: `frontend/src/components/SeccionDatosNegocio.tsx`, `frontend/src/utils/datosNegocio.ts` y el montaje en `frontend/src/pages/AdminDashboard.tsx`; guion G3.
- ADM-052 a ADM-054: `backend/src/modules/admin/admin.routes.ts` y `backend/src/modules/negocios/` (`negocio.controller.ts`, `negocio.service.ts`, `negocio.dto.ts`); `backend/tests/edicionNegocio.test.ts` y `backend/tests/slugNegocio.test.ts`.
- ADM-059: `frontend/src/index.css`, `frontend/index.html` (script del `<head>`), `frontend/src/utils/tema.ts` y `frontend/src/context/NegocioContext.tsx`; scripts `verificar:paleta`, `verificar:contraste` y `verificar:temas`; guiones G1 a G3, G5 y G7 en Chromium.
- ADM-060: `frontend/src/utils/estilosEstado.ts` y los componentes que lo usan; guiones G4 y G6.
- ADM-061 y ADM-052 (`tema`): `backend/src/modules/admin/` (`admin.routes.ts`, `admin.controller.ts`, `admin.service.ts`, `admin.dto.ts`) y `backend/src/modules/negocios/tema.ts`; `backend/tests/temaNegocioDueno.test.ts` y `backend/tests/temaNegocio.test.ts`.
- ADM-062: `frontend/src/components/SeccionTema.tsx` y su montaje en `frontend/src/pages/AdminDashboard.tsx`; sin pruebas automáticas (`calidad-ci`, N.º 24): guion G5.
- ADM-001 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:3`, `backend/tests/matrizDePermisos.test.ts`.
- ADM-002 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:18`, `backend/tests/empleadoOperacion.test.ts`.
- ADM-008 (`configuracion-y-empleados`): `backend/src/modules/bookings/booking.routes.ts:5`, `backend/src/modules/bookings/vistaAdmin.ts:28`, `backend/tests/telefonoDelPersonal.test.ts`.
- ADM-009 (`configuracion-y-empleados`): `frontend/src/components/ProtectedRoute.tsx:9`, `frontend/src/components/Navbar.tsx`. Guiones G3 y G4 (`tasks.md`, orquestador).
- ADM-010 (`configuracion-y-empleados`): `frontend/src/utils/pestanasPanel.ts:22`, `frontend/src/components/BarraPestanas.tsx`. Guiones G1 y G3 (`tasks.md`, orquestador).
- ADM-016 (`configuracion-y-empleados`): `frontend/src/pages/AdminDashboard.tsx:213`. Guiones G3 (`tasks.md`, orquestador).
- ADM-017 (`configuracion-y-empleados`): `backend/src/modules/payments/payments.routes.ts:3`, `frontend/src/pages/AdminDashboard.tsx:335`. Guiones G3 (`tasks.md`, orquestador).
- ADM-018 (`configuracion-y-empleados`): `frontend/src/components/PorcentajeSena.tsx`. Guiones G0, G7 (`tasks.md`, orquestador).
- ADM-019 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:23`, `backend/tests/empleadoOperacion.test.ts`. Guiones G3 (`tasks.md`, orquestador).
- ADM-020 (`configuracion-y-empleados`): `frontend/src/components/SeccionMercadoPago.tsx`. Guiones G1 y G7 (`tasks.md`, orquestador).
- ADM-021 (`configuracion-y-empleados`): `frontend/src/components/SeccionMercadoPago.tsx`. Guiones G2 y G7 (`tasks.md`, orquestador).
- ADM-022 (`configuracion-y-empleados`): `frontend/src/utils/pestanasPanel.ts:32`. Guiones G2 (`tasks.md`, orquestador).
- ADM-024 (`configuracion-y-empleados`): `frontend/src/components/SeccionPoliticaCobro.tsx`. Guiones G0 y G7 (`tasks.md`, orquestador).
- ADM-026 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:19`, `backend/tests/empleadoOperacion.test.ts`.
- ADM-035 (`configuracion-y-empleados`): `frontend/src/pages/AdminDashboard.tsx:84`. Guiones G3 (`tasks.md`, orquestador).
- ADM-036 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:20`, `backend/tests/empleadoOperacion.test.ts`.
- ADM-039 (`configuracion-y-empleados`): `frontend/src/utils/pestanasPanel.ts:9`. Guiones G1 y G3 (`tasks.md`, orquestador).
- ADM-045 (`configuracion-y-empleados`): `frontend/src/components/CobroReserva.tsx`, `frontend/src/pages/AdminDashboard.tsx:26`. Guiones G3 (`tasks.md`, orquestador).
- ADM-052 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:3`, `backend/tests/empleadoOperacion.test.ts`.
- ADM-054 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:3`, `backend/tests/empleadoOperacion.test.ts`.
- ADM-055 (`configuracion-y-empleados`): `frontend/src/components/SeccionDatosNegocio.tsx`. Guiones G1 y G7 (`tasks.md`, orquestador).
- ADM-057 (`configuracion-y-empleados`): `frontend/src/utils/opcionesNavegacion.ts:22`, `frontend/src/components/Navbar.tsx`. Guiones G4 (`tasks.md`, orquestador).
- ADM-059 (`configuracion-y-empleados`): `frontend/scripts/coherencia-temas.mjs`, `frontend/index.html:35`. Guiones G4 (`tasks.md`, orquestador).
- ADM-062 (`configuracion-y-empleados`): `frontend/src/components/SeccionTema.tsx`, `frontend/src/components/VistaPreviaTema.tsx`. Guiones G8 (`tasks.md`, orquestador).
- ADM-066 (`configuracion-y-empleados`): `frontend/src/components/SeccionConfiguracion.tsx`, `frontend/src/utils/seccionesConfiguracion.ts`. Guiones G1 y G7 (`tasks.md`, orquestador).
- ADM-067 (`configuracion-y-empleados`): `frontend/src/pages/AdminDashboard.tsx:438`, `frontend/src/components/PanelDelEmpleado.tsx`, `frontend/src/hooks/useAccesos.ts`, `frontend/src/api/faltaDePermiso.ts`. Guiones G3, G6 y G9 (`tasks.md`, orquestador).
- ADM-068 (`configuracion-y-empleados`): `frontend/src/components/SeccionEmpleados.tsx`, `frontend/src/components/FormularioEmpleado.tsx`, `frontend/src/components/CasillasDeAccesos.tsx`, `frontend/src/api/empleados.ts`. Guiones G5, G6 y G10 (`tasks.md`, orquestador).
- ADM-069 (`despliegue`): `frontend/src/api/esperaServidor.ts`, `frontend/src/components/AvisoServidorIniciando.tsx`. Guion G1 (`tasks.md`, orquestador) y prueba del usuario en su teléfono con la web publicada.
