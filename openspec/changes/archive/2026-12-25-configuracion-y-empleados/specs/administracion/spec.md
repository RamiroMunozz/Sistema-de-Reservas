# Delta spec: administracion (cambio `configuracion-y-empleados`)

La configuración del negocio pasa a la pestaña "Configuración", solo del dueño, y el empleado usa el panel según sus accesos (AUT-042). Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

El frontend no tiene pruebas automáticas (`calidad-ci`): sus escenarios se verifican en el navegador (guiones). La API se cubre con TDD. En los escenarios, "un empleado" que ejecuta una operación con permiso, o ve algo que depende de un acceso, se entiende como un empleado que lo tiene.

En los requisitos que no se copian aquí y que nombran al "dueño" o al "canchero" en la grilla, "Todas las Reservas" y "Canchas" (entre ellos ADM-012, ADM-013, ADM-025, ADM-044 y ADM-046 a ADM-051), la regla rige igual para un empleado del mismo negocio (AUT-039) con los límites de ADM-067: cada pestaña, tarjeta o botón que depende de un acceso existe solo con ese acceso, y "Configuración" es solo del dueño. Lo mismo rige en los requisitos de estadísticas (ADM-011, ADM-031 a ADM-033, ADM-040 a ADM-043 y ADM-065) para quien tenga `VER_ESTADISTICAS`. El teléfono de una carga del personal no llega al panel (RES-049), de modo que rige como "sin teléfono".

## Indicaciones para el archivo

- "Fuera de alcance": en "Gestión de usuarios, de complejos, empleados y de negocios: no existen endpoints ni pantallas.", quitar "empleados"; reemplazar "(la sección vive en "Canchas")" por "(la sección vive en "Configuración")".

## AGREGADO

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

## MODIFICADO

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
