# Spec: administracion

## Propósito

Describe el comportamiento vigente del área de administración: la protección de las rutas `/api/v1/admin`, las métricas de reservas (`GET /admin/metrics`), el listado completo de reservas para el administrador (`GET /bookings/admin/all`) y el panel `AdminDashboard` del frontend. El alta y la modificación de canchas, la operación de reservas y la autenticación se documentan en `canchas`, `reservas` y `autenticacion`, y aquí solo se referencian. Estado actual: multi-tenant; cada dueño administra solo los datos de su negocio (ADM-019).

## Requisitos

### ADM-001: Protección del router de administración

El sistema DEBE exigir token válido y rol `DUENO` en todas las rutas bajo `/api/v1/admin` (`POST /courts`, `PATCH /courts/:id` y `GET /metrics`), respondiendo 401 sin token válido y 403 con "No tienes los permisos necesarios para realizar esta acción" a un usuario con otro rol (`JUGADOR` o `SUPER_ADMIN`). Todas las operaciones de estas rutas DEBEN actuar sobre el negocio del dueño (NEG-010). La verificación del token y del rol se rige por `autenticacion` (AUT-008 y AUT-009); las rutas de canchas, por `canchas` (CAN-009 a CAN-011).

Motivo: roles nuevos y aislamiento por negocio.
(Previously: exigía el rol `ADMIN` y las rutas actuaban sobre todo el sistema.)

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

#### Escenario: Sin token
- Dado un pedido sin encabezado `Authorization`
- Cuando llama a cualquier ruta bajo `/api/v1/admin`
- Entonces responde 401 antes de evaluar el rol

### ADM-002: Consulta de métricas

El sistema DEBE devolver con `GET /api/v1/admin/metrics` (solo `DUENO`) un resumen y un detalle de las reservas del período indicado por los parámetros de consulta `startDate` y `endDate`, ambos obligatorios, respondiendo 200. El resumen (`summary`), el detalle (`details`) y la recaudación DEBEN calcularse únicamente con las reservas del negocio del dueño; las reservas de otros negocios NO DEBEN contarse, figurar ni sumar.

Motivo: aislamiento por negocio (S5).
(Previously: las métricas abarcaban todas las reservas del sistema.)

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

### ADM-005: Resumen de las métricas

El sistema DEBE responder `period` con `from` y `to` iguales a los parámetros recibidos, y `summary` con `totalBookings` (cantidad de reservas del período, de cualquier estado salvo las vencidas, ADM-004), `confirmedCount` (reservas `CONFIRMED`), `cancelledCount` (reservas `CANCELLED`) y `totalRevenueARS` (calculada según ADM-006). Las reservas `PENDING` y `COMPLETED` cuentan en `totalBookings` pero no en `confirmedCount` ni en `cancelledCount`. Las reservas `EXPIRED` y las `PENDING` vencidas no cuentan en ningún valor.

Motivo: `EXPIRED` no es una cancelación y se excluye de las métricas (ADM-004).
(Previously: `totalBookings` contaba las reservas del período de cualquier estado y `totalRevenueARS` sumaba el `totalPrice` de toda reserva `CONFIRMED`; ahora la recaudación se define en ADM-006.)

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

El sistema DEBE devolver con `GET /api/v1/bookings/admin/all` (solo `DUENO`) todas las reservas del negocio del dueño, de cualquier estado (incluidas las `EXPIRED`, necesarias para gestionar su reembolso), de usuario o de invitado, ordenadas por `startTime` descendente (la más reciente primero), cada una con su cancha completa, su usuario limitado a `id`, `firstName`, `lastName`, `email` y `phone` (`phone` es `null` si la cuenta no tiene teléfono; el usuario es `null` si es una reserva de invitado) y, para las de invitado, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `depositAmount`, `depositStatus` y `refundDue` (PAG-023) y la lista de sus pagos registrados, cada uno con su `id`, `amount`, `isValid`, `refundReason` y `refundedAt` (PAG-026); las reservas con cuenta también incluyen `refundDue` y sus pagos. NO DEBE incluir reservas de otros negocios. NO DEBE exponer la contraseña del usuario, el hash del token de acceso ni el token. Una reserva `PENDING` vencida que el barrido aún no pasó a `EXPIRED` DEBE listarse con estado `EXPIRED`. La ruta pertenece al módulo de reservas y el control de acceso se rige por `reservas` (RES-017).

Motivo: el dueño no tenía cómo contactar a un jugador con cuenta.
(Previously: el usuario de cada reserva se limitaba a `id`, `firstName`, `lastName` y `email`.)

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

### ADM-009: Acceso al panel en el frontend

El frontend DEBE exponer el panel en la ruta `/admin` envuelta en `ProtectedRoute` con `requiredRole="DUENO"`: mientras carga la sesión muestra un indicador de carga, sin sesión redirige a `/login` conservando la ubicación de origen, y con una sesión cuyo rol no es `DUENO` (comparado sin distinguir mayúsculas) redirige a `/`. La `Navbar` DEBE mostrar el enlace "Panel Canchero" a `/admin` solo si el rol del usuario es `DUENO`. Esta protección es de interfaz; la protección efectiva es la de ADM-001.

Motivo: el rol requerido pasa de `ADMIN` a `DUENO` (AUT-015).
(Previously: el rol requerido era `ADMIN`.)

#### Escenario: Usuario sin rol de dueño
- Dado un usuario autenticado con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando navega a `/admin`
- Entonces se lo redirige a `/` y no ve el enlace "Panel Canchero"

#### Escenario: Sin sesión
- Dado un visitante sin sesión
- Cuando navega a `/admin`
- Entonces se lo redirige a `/login`

#### Escenario: Dueño
- Dado un usuario con rol `DUENO`
- Cuando navega a `/admin`
- Entonces ve el panel y el enlace "Panel Canchero" en la `Navbar`

### ADM-010: Estructura del panel de administración

La página `AdminDashboard` DEBE mostrar el encabezado "Panel Administrativo", las tarjetas de métricas (ADM-011) y cuatro pestañas: "Grilla del Día" (activa al abrir, salvo el caso de ADM-022), "Canchas", "Todas las Reservas" y "Mercado Pago". Las tarjetas DEBEN permanecer visibles en las cuatro pestañas. La pestaña "Canchas" se rige por `canchas` (CAN-014) y la pestaña "Mercado Pago" por ADM-020 a ADM-022.

Motivo: la gestión de la conexión de Mercado Pago del negocio (D1) se agrega como pestaña del panel.
(Previously: el panel tenía tres pestañas, "Grilla del Día", "Canchas" y "Todas las Reservas", y "Grilla del Día" siempre era la activa al abrir.)

#### Escenario: Apertura
- Dado un administrador que abre `/admin` sin parámetros
- Cuando se monta la página
- Entonces la pestaña activa es "Grilla del Día" y las pestañas son "Grilla del Día", "Canchas", "Todas las Reservas" y "Mercado Pago"

#### Escenario: Cambio de pestaña
- Dado el panel abierto
- Cuando se pulsa "Todas las Reservas"
- Entonces se muestra el historial y las tarjetas de métricas siguen visibles

#### Escenario: Pestaña "Mercado Pago"
- Dado el panel abierto
- Cuando se pulsa "Mercado Pago"
- Entonces se muestra la gestión de la conexión (ADM-020) y las tarjetas de métricas siguen visibles

#### Escenario: Apertura al volver de Mercado Pago
- Dado un administrador que abre `/admin?mercadopago=conectado`
- Cuando se monta la página
- Entonces la pestaña activa es "Mercado Pago" (ADM-022)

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

### ADM-018: Ajuste del porcentaje de seña en el panel

El panel DEBE mostrar el `depositPercent` vigente y permitir al administrador modificarlo mediante ADM-015, validando en pantalla que sea un entero de 1 a 100 antes de enviarlo. Ante un error del servidor DEBE mostrar el `detail` o `message` recibido y conservar el valor anterior.

#### Escenario: Cambio exitoso
- Dado un administrador con el panel abierto
- Cuando ingresa 40 y guarda
- Entonces se envía el nuevo valor y el panel muestra 40

#### Escenario: Valor inválido en pantalla
- Dado un administrador
- Cuando ingresa 0 o 150
- Entonces el panel no envía el pedido y muestra un aviso de rango válido

### ADM-019: Panel limitado al negocio del dueño

El panel `AdminDashboard` DEBE mostrar únicamente datos del negocio del dueño autenticado: las canchas de la pestaña "Canchas" y de la grilla, las reservas de la grilla y del historial y las tarjetas de métricas. NO DEBE ofrecer un selector de negocio ni mostrar datos de otros negocios. El alta de una cancha desde el panel DEBE usar un complejo del propio negocio.

#### Escenario: Dos negocios
- Dados los negocios A y B, cada uno con canchas y reservas
- Cuando el dueño de A abre el panel
- Entonces ve solo las canchas, reservas y métricas de A

#### Escenario: Alta de cancha desde el panel
- Dado el dueño de A en la pestaña "Canchas"
- Cuando da de alta una cancha
- Entonces la cancha queda en un complejo de A

### ADM-020: Pestaña "Mercado Pago" del panel

La pestaña "Mercado Pago" del panel `AdminDashboard` DEBE mostrar al `DUENO` el estado de la conexión de su negocio, obtenido de `GET /api/v1/negocio/mercadopago` (NEG-018), y ningún dato de otro negocio ni token. Con `estado` `CONECTADA` DEBE mostrar "Conectado", el `mpUserId`, la fecha de conexión (renderizada con métodos UTC), la acción "Desconectar" (ADM-021) y una acción para reconectar con otra cuenta o la misma ("Reconectar con Mercado Pago"; ADM-021). Con `DESCONECTADA` (incluido el negocio sin fila) DEBE mostrar "No conectado" y el botón "Conectar con Mercado Pago". Con `REVOCADA` DEBE indicar que la conexión dejó de ser válida y ofrecer "Conectar con Mercado Pago" para reconectar. DEBE tolerar el error de la consulta mostrando un mensaje, sin exponer detalle interno.

#### Escenario: Negocio conectado
- Dado un dueño cuyo negocio tiene la conexión `CONECTADA`
- Cuando abre la pestaña "Mercado Pago"
- Entonces ve "Conectado", el `mpUserId`, la fecha de conexión y las acciones "Desconectar" y "Reconectar con Mercado Pago"

#### Escenario: Negocio sin conexión
- Dado un dueño cuyo negocio nunca se conectó o se desconectó
- Cuando abre la pestaña
- Entonces ve "No conectado" y el botón "Conectar con Mercado Pago"

#### Escenario: Conexión revocada
- Dado un dueño cuyo negocio tiene la conexión `REVOCADA`
- Cuando abre la pestaña
- Entonces ve el aviso de conexión no válida y el botón "Conectar con Mercado Pago"

#### Escenario: Error al consultar el estado
- Dado un error de la API al consultar el estado
- Cuando se carga la pestaña
- Entonces muestra un mensaje de error y el resto del panel sigue funcionando

#### Escenario: Aislamiento
- Dados los negocios A y B, solo B conectado
- Cuando el dueño de A abre la pestaña
- Entonces ve "No conectado" y ningún dato de B

### ADM-021: Conectar, reconectar y desconectar desde el panel

El panel DEBE, al pulsar "Conectar con Mercado Pago" (negocio sin conexión vigente), pedir la URL de autorización con `POST /negocio/mercadopago/conectar` (NEG-015) y redirigir el navegador a `urlAutorizacion`; si la solicitud falla (incluidos el 403 por negocio inactivo y el 503 por aplicación sin configurar), DEBE mostrar el mensaje del servidor sin redirigir. Al pulsar "Reconectar con Mercado Pago" (negocio `CONECTADA`; D11), DEBE mostrar primero una advertencia con confirmación que indique que, si se conecta otra cuenta de Mercado Pago, los pagos de los links creados con la cuenta anterior se ignorarán con una advertencia de revisión manual y los reembolsos de esos pagos no se podrán hacer con la cuenta nueva; solo tras confirmar DEBE iniciar la conexión como en el caso anterior. Si el dueño cancela esa advertencia, NO DEBE llamar a la API. Al pulsar "Desconectar", DEBE mostrar primero una advertencia con confirmación que indique que, mientras el negocio no se reconecte, las reservas de invitado y los pagos online del negocio responderán con error y no se podrán reembolsar los pagos pendientes, y solo tras confirmar DEBE llamar a `DELETE /negocio/mercadopago` (NEG-019) y actualizar el estado con la respuesta. Si el dueño cancela la advertencia, NO DEBE llamar a la API. Las advertencias NO DEBEN bloquear la reconexión ni la desconexión por tener reservas `PENDING` o pagos por reembolsar (D4).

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
- Entonces ve la advertencia y, al confirmar, se desconecta y la pestaña pasa a "No conectado"

#### Escenario: Cancelar la advertencia de desconexión
- Dado un dueño que pulsó "Desconectar"
- Cuando cancela la advertencia
- Entonces no se llama a la API y el negocio sigue conectado

#### Escenario: Desconectar con reservas pendientes
- Dado un negocio conectado con reservas `PENDING` y pagos por reembolsar
- Cuando el dueño confirma la desconexión
- Entonces se desconecta sin bloqueo

### ADM-022: Resultado al volver de Mercado Pago

El panel DEBE, cuando se abre con el parámetro `?mercadopago=conectado` o `?mercadopago=error` (la redirección del callback, NEG-017), abrir la pestaña "Mercado Pago" en lugar de la pestaña inicial habitual y mostrar un aviso: de éxito (con el estado actualizado a "Conectado") para `conectado`, o de error para `error`. El aviso DEBE poder cerrarse; al cerrarlo se quita el parámetro de la dirección. Un valor ausente o desconocido NO DEBE mostrar ningún aviso ni cambiar la pestaña inicial. El aviso NO DEBE incluir tokens, `code` ni `state`.

#### Escenario: Conexión exitosa
- Dado un dueño que vuelve de Mercado Pago a `/admin?mercadopago=conectado`
- Cuando se carga el panel
- Entonces se abre la pestaña "Mercado Pago" con el aviso de éxito y el estado "Conectado"

#### Escenario: Conexión fallida
- Dado un dueño que vuelve a `/admin?mercadopago=error`
- Cuando se carga el panel
- Entonces se abre la pestaña "Mercado Pago" con el aviso de error y el estado sigue como estaba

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

## Fuera de alcance

- Alta y modificación de canchas (`POST` y `PATCH /admin/courts`) y su pestaña en el panel: dominio `canchas` (CAN-009 a CAN-011 y CAN-014).
- Agenda diaria, cambio de estado, transiciones, creación de reservas por el administrador y su operación en el panel: dominio `reservas` (RES-013 a RES-017 y RES-022).
- Autenticación, emisión y verificación de tokens y control de acceso por rol: dominio `autenticacion` (AUT-008, AUT-009, AUT-014).
- Gestión de usuarios, de complejos, empleados y de negocios: no existen endpoints ni pantallas.

## Observaciones

1. Cobertura de pruebas parcial. `integration.test.ts` cubre solo ADM-001 para `GET /admin/metrics` (403 a `USER` y 200 con `summary` a `ADMIN`) y requiere PostgreSQL con datos de seed y los usuarios de prueba (`admin@sportsbooking.com`, `jugador@example.com`); no se ejecutó para esta spec. `rutasAdminReservas.test.ts` cubre 401/403 y el listado de `GET /bookings/admin/all` (ADM-008) sin ser un archivo propio del dominio; el caso del listado necesita base de datos. Ninguna prueba cubre ADM-002 a ADM-007 (validación, período, conteos, recaudación, detalle), el 401 de `/admin/metrics` ni el frontend (sin pruebas). Los escenarios de esos requisitos se derivan del código.
2. El archivo `backend/tests/rutasAdminReservas.test.ts` no es UTF-8 válido: el nombre de la prueba de la línea 89 contiene bytes ilegibles ("m�s reciente a la m�s antigua"). No afecta la ejecución, pero impide editarlo con herramientas que exigen UTF-8.
3. La administración está dividida en dos prefijos: `/api/v1/admin` (canchas y métricas, módulo `admin`) y `/api/v1/bookings/admin/*` (agenda, listado, estado y alta de reservas, módulo `bookings`). No existe un módulo único de administración.
4. `GET /bookings/admin/all` no figura en ningún requisito de `reservas` (RES-013 a RES-017 cubren las otras tres rutas admin), por lo que se documenta aquí (ADM-008). Devuelve todas las reservas sin paginación ni límite.
5. Las métricas filtran por `createdAt` y no por la fecha del turno. La tarjeta "Recaudación del Mes" suma así lo reservado durante el mes (turnos que pueden ser de meses futuros) y no lo jugado en el mes. Ver ADM-004.
6. **Resuelta por `politica-cobro` para las reservas creadas desde el cambio (ADM-006)**; las anteriores sin cobro registrado conservan el criterio previo. La recaudación excluye las reservas `COMPLETED`: marcar un turno como jugado lo saca de `confirmedCount` y de `totalRevenueARS`. Como el panel permite pasar `CONFIRMED` a `COMPLETED`, la "Recaudación del Mes" disminuye al completar turnos. Ver ADM-006.
7. **Resuelta por `politica-cobro` para las reservas creadas desde el cambio (ADM-006)**; las anteriores sin cobro registrado conservan el criterio previo. Las métricas no distinguen si la reserva fue pagada: una reserva `CONFIRMED` con `MERCADOPAGO` sin acreditar se suma a la recaudación (las reservas nacen `CONFIRMED` antes del pago; ver `reservas`, observación 1).
8. **Resuelta por `deuda-auditoria` (2026-11-18): el tipo se infiere de la consulta de Prisma y la recaudación se suma con `Prisma.Decimal`.** `getMetrics` convierte la respuesta de Prisma con `as unknown as BookingMetricItem[]`, y el tipo declara `totalPrice: any` (`admin.service.ts:15`), lo que contradice la regla de "cero `any`" de `AGENTS.md`.
9. **Resuelta por `deuda-auditoria` (2026-11-18), ver ADM-003.** Una fecha con formato `YYYY-MM-DD` pero inexistente pasa la validación del esquema. Verificado con Node: un día que no existe en el mes y no supera 31 (por ejemplo `2026-02-31`) se desborda en silencio al mes siguiente (`2026-03-03T00:00:00.000Z`), así que las métricas usan otro rango sin avisar. Un mes mayor que 12 o un día mayor que 31 (por ejemplo `2026-13-01` o `2026-02-32`) producen `Invalid Date`. En ese caso es probable que Prisma rechace la consulta y la respuesta sea 500, pero no se ejecutó contra la base ni hay prueba que lo cubra.
10. El `details` de las métricas no define `orderBy`, por lo que el orden depende de la base y no está garantizado. No incluye usuario ni medio de pago; el panel solo usa `summary`.
11. El panel no consume `details` ni `period` de las métricas, y las tarjetas solo se piden al montar: cambiar el estado desde la "Grilla del Día" (marcar jugado o cancelar) no las actualiza. Solo la cancelación desde el historial ajusta los contadores y únicamente `confirmedCount` y `cancelledCount`, no la recaudación (ADM-014), y la reserva puede ser de otro mes.
12. Si `GET /admin/metrics` o `GET /admin/complexes` fallan, `Promise.all` descarta también la otra respuesta: la lista de canchas queda vacía y la grilla no tiene columnas, sin ningún aviso al administrador (ADM-011).
13. **Resuelta por `politica-cobro` (ADM-012 y ADM-025)**. En la grilla del día la etiqueta de pago muestra "Efectivo" para `MERCADOPAGO` y cualquier valor distinto de `TRANSFER`.
14. **Parcialmente resuelta por `edicion-canchas` (2026-12-07): las canchas inactivas con reservas ese día ya tienen columna (ADM-012).** Sigue vigente que la grilla usa una lista fija de horas (08:00 a 22:00) sin relación con `CourtSchedule`: una reserva fuera de esas horas no se ve en la grilla, aunque la agenda del backend la devuelva.
15. **Obsoleta**: el rol del panel es `DUENO` (ADM-001 y ADM-009), no `ADMIN`; lo siguiente describe el texto anterior. El rol se compara en el frontend sin distinguir mayúsculas (`toUpperCase()`), mientras el backend compara exactamente `"ADMIN"` (`role.middleware.ts:10`). La coherencia depende de que el rol del token sea siempre `ADMIN`; no hay prueba que lo cubra.
16. **Resuelta por `correccion-pertenencia-invitado`**: métricas, listado y agenda se limitan al negocio del dueño (ADM-002, ADM-008 y RES-013).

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
