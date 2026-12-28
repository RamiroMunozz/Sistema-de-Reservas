# Delta spec: administracion (cambio `panel-super-admin`)

La plataforma tiene su pantalla y el panel de un negocio suspendido avisa y oculta lo que no se puede hacer. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/administracion/spec.md`, además de la fusión de los requisitos:

- "Propósito": agregar la pantalla de la plataforma y los límites del panel de un negocio suspendido.
- "Fuera de alcance": reemplazar "Gestión de usuarios, de complejos y de negocios: no existen endpoints ni pantallas." por "Gestión de complejos: no existen endpoints ni pantallas. La gestión de negocios desde la plataforma se rige por `negocios` (NEG-042 a NEG-048) y ADM-070 a ADM-072.".
- "Fuera de alcance": quitar "Edición del negocio por el `SUPER_ADMIN`." y agregar "Entrar al panel de un negocio desde la plataforma, historial de acciones en pantalla y segundo factor para la plataforma.".
- Observación 35: marcar como resuelta por `panel-super-admin` (NEG-045 a NEG-047).

## AGREGADO

### ADM-070: Pantalla de la plataforma y lista de negocios

El frontend DEBE exponer la ruta `/plataforma`, solo para `SUPER_ADMIN`: sin sesión redirige a `/login` conservando la ubicación de origen, y con otro rol redirige a `/`. La pantalla se titula "Configuración" y contiene la sección "Negocios"; es distinta de la pestaña "Configuración" del dueño (ADM-066), que no cambia. Un `SUPER_ADMIN` que ingresa sin ubicación de origen (AUT-012) DEBE terminar en `/plataforma` (NEG-032).

La sección "Negocios" DEBE listar los negocios de NEG-042 ordenados por nombre, mostrando de cada uno: nombre, dirección, estado ("Activo" o "Suspendido", con la palabra y no solo con color), fecha de alta, contacto del dueño (nombre, correo y teléfono), cantidad de canchas activas, cantidad de próximas reservas y si tiene Mercado Pago conectado. NO DEBE mostrar datos de clientes ni importes. DEBE ofrecer un buscador que filtre por nombre, dirección, nombre del dueño o su correo, sin distinguir mayúsculas ni tildes, sin pedidos nuevos.

DEBE indicar la carga, mostrar un error con "Reintentar" si la consulta falla, decir que no hay negocios si la lista está vacía y que no hay resultados si la búsqueda no coincide. DEBE usarse sin desplazamiento horizontal de la página a 360 px, con teclado y en el tema de ADM-059 para el `SUPER_ADMIN`.

Motivo: la cuenta de plataforma no tenía ninguna pantalla propia.

#### Escenario: Ingreso de la plataforma
- Dado un `SUPER_ADMIN` que abre `/login` directamente
- Cuando ingresa
- Entonces llega a `/plataforma`, con el título "Configuración", y ve la lista en la sección "Negocios"

#### Escenario: Otro rol
- Dados un jugador, un dueño, un empleado y un visitante sin sesión
- Cuando abren `/plataforma`
- Entonces las cuentas son redirigidas a `/` y el visitante a `/login`, sin ver la lista

#### Escenario: Datos de un negocio
- Dado un negocio suspendido sin Mercado Pago y con dos canchas activas
- Cuando se muestra la lista
- Entonces su entrada dice "Suspendido", sin conexión, 2 canchas y el contacto del dueño, sin importes ni clientes

#### Escenario: Buscar
- Dados los negocios "Cancha Norte" y "Pádel Sur"
- Cuando el `SUPER_ADMIN` escribe "padel"
- Entonces solo se ve "Pádel Sur" y no se envía ningún pedido

#### Escenario: Sin resultados, vacío y error
- Dada una búsqueda sin coincidencias, una plataforma sin negocios y una consulta que falla
- Cuando se muestra la pantalla en cada caso
- Entonces dice que no hay resultados, que no hay negocios y muestra el error con "Reintentar", respectivamente

#### Escenario: Ancho del celular
- Dado un `SUPER_ADMIN` a 360 px
- Cuando recorre la lista
- Entonces lee todos los datos y alcanza todas las acciones sin desplazamiento horizontal de la página

### ADM-071: Formulario de alta de un negocio

La pantalla de la plataforma DEBE ofrecer "Agregar negocio", que abre en una ventana de diálogo un formulario con: nombre y dirección del negocio; nombre, apellido, correo, teléfono (obligatorio) y contraseña del dueño; y nombre, dirección y teléfono (opcional) del complejo. Al guardar DEBE usar el alta de NEG-007.

Ante un error DEBE mostrar cada elemento de `errors` junto a su campo, o el `detail` o `message`, y conservar lo escrito; el 409 del correo se muestra junto a "Correo" y el de la dirección junto a la dirección del negocio. Tras un alta correcta DEBE cerrar la ventana y mostrar el negocio en la lista sin recargar la página. Cancelar o cerrar la ventana NO DEBE enviar ningún pedido ni conservar la contraseña escrita. Mientras se envía, NO DEBE permitir un segundo envío.

Motivo: dar de alta un negocio dejaba de requerir tocar la base.

#### Escenario: Alta desde la pantalla
- Dado el `SUPER_ADMIN` con datos válidos en el formulario
- Cuando guarda
- Entonces la ventana se cierra, el negocio aparece en la lista como "Activo" y su dueño puede ingresar y cargar una cancha

#### Escenario: Falta el teléfono del dueño o el complejo
- Dado un formulario sin teléfono del dueño o sin dirección del complejo
- Cuando se guarda
- Entonces se muestra el error junto al campo, la ventana sigue abierta con lo escrito y no se crea nada

#### Escenario: Correo o dirección en uso
- Dado un correo ya registrado, o una dirección ocupada
- Cuando se guarda
- Entonces se muestra el mensaje junto al campo y la lista no cambia

#### Escenario: Cancelar
- Dado un formulario completo
- Cuando el `SUPER_ADMIN` cierra la ventana
- Entonces no se envía ningún pedido y al abrirla de nuevo los campos están vacíos

### ADM-072: Acciones sobre un negocio y sus confirmaciones

La pantalla de la plataforma DEBE ofrecer en cada negocio: "Suspender" (si está activo) o "Reactivar" (si está suspendido), "Editar", "Restablecer contraseña", "Cambiar dueño" y, solo si está suspendido, "Eliminar", separada de las demás y con el color de peligro. Cada acción DEBE abrir una ventana de diálogo, NO DEBE enviar nada hasta que se confirme, cancelarla NO DEBE enviar ningún pedido, DEBE mostrar el `errors`, `detail` o `message` del servidor sin cerrar la ventana y, tras el éxito, reflejar el cambio en la lista sin recargar la página.

- **Suspender**: DEBE explicar que su página deja de verse, que no entran reservas nuevas, que las existentes se respetan y que el dueño solo podrá atenderlas.
- **Reactivar**: DEBE pedir confirmación.
- **Editar**: nombre y dirección precargados; DEBE explicar que la dirección anterior sigue funcionando y avisar cuál se descarta si ya hay 5 (NEG-026), cuando ese dato esté disponible.
- **Restablecer contraseña**: DEBE indicar que la contraseña es provisoria, que se cierran las sesiones del dueño y que hay que entregársela por fuera del sistema.
- **Cambiar dueño**: DEBE permitir elegir entre una cuenta nueva (con los campos del dueño de ADM-071) y un empleado activo del negocio (si no hay ninguno, lo dice). Antes de confirmar DEBE avisar que no se deshace, que la cuenta anterior se da de baja y pierde también su acceso como cliente, que sus turnos propios siguen reservados sin teléfono de contacto, que los demás empleados siguen y que Mercado Pago sigue cobrando en la cuenta anterior hasta reconectar.
- **Eliminar**: DEBE avisar que no se deshace; que el dueño y los empleados pierden sus cuentas; que se borra la conexión de Mercado Pago; que las reservas y los pagos se conservan; que la dirección queda libre y los enlaces viejos pueden llevar a otro negocio; y, si hay devoluciones a criterio del canchero, cuántas son y que ya no se podrán hacer desde el sistema. DEBE pedir escribir el nombre del negocio y habilitar la confirmación solo cuando coincida. Si los datos de la lista muestran turnos por jugar o devoluciones obligatorias, la ventana DEBE explicar el motivo y la cantidad y no ofrecer la confirmación; el servidor decide siempre (NEG-048).

En "Suspender" y "Eliminar" del negocio con la dirección `principal`, DEBE avisar además que la raíz del sitio puede mostrar "Negocio no encontrado" a quienes lleguen por primera vez.

Motivo: varias acciones no se deshacen y la plataforma debe conocer sus consecuencias antes de confirmar.

#### Escenario: Suspender y reactivar desde la lista
- Dado un negocio activo
- Cuando el `SUPER_ADMIN` confirma "Suspender" y después "Reactivar"
- Entonces la entrada pasa a "Suspendido" y vuelve a "Activo" sin recargar la página

#### Escenario: Cancelar una confirmación
- Dada cualquier ventana de acción abierta
- Cuando el `SUPER_ADMIN` la cancela
- Entonces no se envía ningún pedido

#### Escenario: Eliminar solo suspendido
- Dado un negocio activo
- Cuando el `SUPER_ADMIN` mira sus acciones
- Entonces no se le ofrece "Eliminar"

#### Escenario: Nombre escrito
- Dada la ventana "Eliminar" de "Cancha Norte"
- Cuando el `SUPER_ADMIN` escribe "Cancha" y después el nombre completo
- Entonces la confirmación está deshabilitada y luego se habilita

#### Escenario: Eliminación rechazada
- Dado un negocio suspendido que recibe el pago de una reserva vigente después de cargada la lista
- Cuando se confirma la eliminación y el servidor la rechaza
- Entonces la ventana muestra el motivo y la cantidad y el negocio sigue en la lista

#### Escenario: Impedimento ya conocido
- Dado un negocio suspendido cuya entrada muestra turnos por jugar
- Cuando se abre "Eliminar"
- Entonces la ventana explica el motivo y la cantidad y no ofrece confirmar

#### Escenario: Devoluciones a criterio
- Dado un negocio suspendido con 3 devoluciones a criterio del canchero
- Cuando se abre "Eliminar"
- Entonces avisa que son 3 y que ya no se podrán hacer desde el sistema

#### Escenario: Avisos al cambiar el dueño
- Dado un negocio conectado a Mercado Pago
- Cuando el `SUPER_ADMIN` abre "Cambiar dueño"
- Entonces ve los avisos sobre la cuenta anterior y sobre Mercado Pago antes de confirmar

#### Escenario: Aviso del negocio principal
- Dado el negocio `principal`
- Cuando se abre "Suspender"
- Entonces avisa que la raíz del sitio puede mostrar "Negocio no encontrado" a visitantes nuevos

### ADM-073: Aviso y límites en el panel del negocio suspendido

Con el negocio suspendido, el panel `/admin` DEBE mostrar al dueño y a los empleados, en todas las pestañas, el aviso fijo "El negocio está suspendido. Solo puedes atender las reservas existentes.", anunciado a los lectores de pantalla, sin botón para cerrarlo, con los colores del tema y sin desplazamiento horizontal a 360 px.

El panel NO DEBE ofrecer las acciones que NEG-044 bloquea: cargar un turno, el modo "Bloquear turnos", crear, editar, desactivar o reactivar canchas y editar horarios, guardar datos del negocio, política, seña o tema, conectar, reconectar o desconectar Mercado Pago y "Agregar empleado". Los valores vigentes DEBEN seguir viéndose. SÍ DEBE ofrecer las acciones permitidas, según el rol y los accesos (ADM-067). Si el negocio no tiene Mercado Pago conectado, la sección "Mercado Pago" DEBE explicar que para conectarlo y devolver pagos la plataforma tiene que reactivar el negocio.

Si un pedido responde 403 por suspensión porque el negocio se suspendió con el panel abierto, DEBE mostrar el mensaje del servidor, volver a consultar el negocio (ADM-052) y ajustar el aviso y las acciones, sin cerrar la sesión. Tras la reactivación, al volver a cargarse el negocio, el aviso desaparece y vuelven las acciones.

Motivo: el personal debe saber por qué no puede hacer algo y ver solo lo que funciona.

#### Escenario: Panel de un negocio suspendido
- Dado el dueño de un negocio suspendido
- Cuando recorre las pestañas
- Entonces ve el aviso en todas, sin ninguna de las acciones bloqueadas

#### Escenario: Atender desde el panel
- Dado el mismo dueño
- Cuando abre el detalle de una reserva y el de un bloqueo
- Entonces puede cobrar, marcar como jugado, cancelar, reembolsar y liberar el bloqueo

#### Escenario: Empleado
- Dado un empleado con `COBRAR` y `ADMINISTRAR_CANCHAS` de un negocio suspendido
- Cuando abre el panel
- Entonces ve el aviso, puede cobrar y ve las canchas sin poder crearlas ni editarlas

#### Escenario: Suspensión con el panel abierto
- Dado un dueño con el formulario de turno manual abierto cuando la plataforma suspende el negocio
- Cuando lo envía
- Entonces ve el mensaje de suspensión, aparece el aviso, las acciones bloqueadas desaparecen y sigue con sesión

#### Escenario: Sin Mercado Pago
- Dado un negocio suspendido sin conexión y con un pago por devolver
- Cuando el dueño abre "Mercado Pago"
- Entonces ve la explicación, sin botón de conectar

#### Escenario: Reactivación
- Dado un negocio reactivado
- Cuando el dueño recarga el panel
- Entonces no ve el aviso y tiene todas sus acciones

## MODIFICADO

### ADM-009: Acceso al panel en el frontend

El frontend DEBE exponer el panel en la ruta `/admin` envuelta en `ProtectedRoute` que admite los roles `DUENO` y `EMPLEADO`: mientras carga la sesión muestra un indicador de carga, sin sesión redirige a `/login` conservando la ubicación de origen, y con una sesión de otro rol redirige a `/` (que lleva a un `SUPER_ADMIN` a `/plataforma`, NEG-032). La `Navbar` DEBE mostrar el enlace "Panel Canchero" a `/admin` solo si el rol del usuario es `DUENO` o `EMPLEADO`, y el enlace "Configuración" a `/plataforma` solo si es `SUPER_ADMIN`: en línea por encima de `md` y dentro del menú desplegable por debajo (ADM-056 y ADM-057). La `Navbar` DEBE mostrar el nombre del negocio que corresponde a la pantalla (NEG-029). Esta protección es de interfaz; la protección efectiva es la de ADM-001 y AUT-040.

Motivo: la plataforma tiene su propia pantalla.
(Previously: el `SUPER_ADMIN` no tenía pantalla ni enlace propios.)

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

#### Escenario: Plataforma
- Dado un `SUPER_ADMIN` que navega a `/admin`
- Cuando termina la redirección
- Entonces está en `/plataforma` y la `Navbar` ofrece "Configuración"

### ADM-052: Consulta del negocio del dueño

El sistema DEBE permitir al personal del negocio (`DUENO` o `EMPLEADO`) consultar los datos de su negocio con `GET /api/v1/admin/negocio`, también con el negocio suspendido. DEBE responder 200 con el `nombre` vigente, el `slug` vigente, `direccionesAnteriores` (la lista de las direcciones anteriores vigentes del negocio (NEG-025), de la más antigua a la más reciente, vacía si no tiene), el `tema` vigente del negocio (NEG-034) y `suspendido` (verdadero si el negocio está suspendido, NEG-043). NO DEBE exponer el identificador interno del negocio, `activo`, los datos del dueño ni de otros empleados, la política de cobro, el estado de Mercado Pago ni datos de otros negocios.

Motivo: el panel necesita saber si debe mostrar el aviso de suspensión.
(Previously: la respuesta no informaba si el negocio estaba suspendido.)

#### Escenario: Consulta de un negocio sin cambios de slug
- Dado un dueño cuyo negocio se llama "Cancha Norte" con slug `norte` y nunca cambió de dirección
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces responde 200 con `nombre` "Cancha Norte", `slug` "norte", `direccionesAnteriores` vacía, `tema` "oscuro" y `suspendido` falso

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

#### Escenario: Negocio suspendido
- Dado un negocio suspendido
- Cuando su dueño o un empleado consulta el negocio
- Entonces responde 200 con `suspendido` verdadero

### ADM-057: Opciones del menú por rol

El panel del menú (ADM-056) DEBE ofrecer, en este orden, las opciones que corresponden al rol del usuario, y solo esas. Por encima de `md`, la barra en línea DEBE ofrecer las mismas opciones.

- Sin sesión: "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión".
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión"; "Panel Canchero" va entre "Mis Reservas" y "Mi Perfil".
- `EMPLEADO`: "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y "Cerrar sesión"; NO DEBE ofrecer "Mis Reservas".
- `SUPER_ADMIN`: "Turnos Disponibles", "Configuración" (enlace a `/plataforma`, ADM-070), "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

"Turnos Disponibles" lleva al destino de NEG-032. "Mi Perfil" DEBE ser un texto fijo, igual para todos los roles, y la barra NO DEBE mostrar el nombre ni el apellido del usuario. El enlace DEBE alcanzarse con el teclado; dentro del menú DEBE cerrar el panel al elegirlo y medir al menos 44 px de alto (ADM-056), y en línea NO DEBE provocar desplazamiento horizontal a 768 px. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: cada rol ve solo lo que usa; la plataforma necesita volver a su pantalla.
(Previously: el `SUPER_ADMIN` no tenía la opción "Configuración".)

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
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece, en este orden, "Turnos Disponibles", "Configuración", "Mi Perfil" y "Cerrar sesión", sin "Mis Reservas" ni "Panel Canchero"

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

### ADM-066: Pestaña "Configuración"

El panel DEBE ofrecer al `DUENO` una pestaña "Configuración", la última de la barra, con estas cinco secciones en este orden: "Datos del negocio" (ADM-055), "Política de cobro" (ADM-024) con el porcentaje de seña (ADM-018), "Mercado Pago" (ADM-020 a ADM-022), "Tema" (ADM-062) y "Empleados" (ADM-068). Reemplaza a la pestaña "Mercado Pago". Esas secciones NO DEBEN mostrarse en ninguna otra pestaña.

La pestaña DEBE mostrar una sección por vez, con su título y una descripción breve. Al abrirla, la sección visible es "Datos del negocio", salvo al volver de Mercado Pago (ADM-022). Desde 1024 px de ancho, un menú lateral lista las cinco secciones y marca la visible (`aria-current`); por debajo, lo reemplaza un selector con el rótulo "Sección". Cambiar de sección NO DEBE perder lo escrito sin guardar en las demás mientras la pestaña siga abierta.

Donde otro requisito dice que el dueño abre "Configuración" y ve una sección, se entiende que la elige en ese menú o selector.

Los formularios de "Datos del negocio", "Política de cobro", porcentaje de seña y "Tema" DEBEN terminar con un pie igual en todos: el estado ("Sin cambios", "Cambios sin guardar" o "Cambios guardados"), "Descartar", que vuelve a los valores vigentes sin llamar a la API, y el botón de guardar. Sin cambios, los dos botones DEBEN estar deshabilitados. "Cambios guardados" es la confirmación de esas secciones y DEBE anunciarse a los lectores de pantalla.

Con el negocio suspendido (ADM-073), las cinco secciones DEBEN seguir disponibles y mostrar los valores vigentes sin permitir editarlos ni guardarlos, sin el pie de los formularios; "Mercado Pago" muestra su estado sin botones y "Empleados" se rige por ADM-068.

Al abrir el panel o cambiar de pestaña, la barra de pestañas DEBE dejar a la vista la pestaña activa, sin desplazar la página. La barra de pestañas y las secciones DEBEN usarse sin desplazamiento horizontal de la página a 320, 360, 768 y 1400 px y en los cinco temas. Con la pestaña abierta, el fallo de una sección NO DEBE impedir usar las demás, con una salvedad: "Datos del negocio" y "Tema" comparten la consulta del negocio (ADM-052), de modo que, si esa consulta falla, las dos muestran su error con "Reintentar" a la vez.

Motivo: un negocio suspendido ve su configuración, pero no la cambia.
(Previously: las secciones siempre permitían editar.)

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

#### Escenario: Configuración de un negocio suspendido
- Dado el dueño de un negocio suspendido
- Cuando recorre las secciones
- Entonces ve los valores vigentes y el aviso, sin poder editarlos ni guardar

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

"Configuración" NO DEBE mostrarse nunca a un empleado. La pestaña inicial de ambos es "Grilla del Día". Sin `COBRAR` o sin `BLOQUEAR_TURNOS`, el empleado SÍ DEBE ver los importes, los cobros registrados y los bloqueos, sin esos botones; sin `REEMBOLSAR`, SÍ DEBE ver "Devolución pendiente". Con el negocio suspendido, el panel DEBE quitar además, al dueño y al empleado, las acciones bloqueadas (ADM-073), sin cambiar las pestañas que corresponden al rol y a los accesos.

El panel DEBE pedir los accesos vigentes (`GET /perfil`, AUT-032) al abrirse y NO DEBE guardarlos en el navegador. Lo que el empleado no puede usar NO DEBE montarse ni pedirse a la API, tampoco mientras los accesos todavía no llegaron. Si un pedido responde 403 porque el dueño cambió los accesos, el panel DEBE mostrar el mensaje del servidor, volver a consultar los accesos y ajustar las pestañas y los botones, sin cerrar la sesión; si la pestaña abierta dejó de estar permitida, DEBE pasar a "Grilla del Día". Un empleado que abre `/admin?mercadopago=...` DEBE ver la grilla, sin aviso. Si un pedido del personal responde 401 porque la cuenta fue desactivada o dada de baja, la sesión DEBE terminar como con cualquier sesión inválida (AUT-013).

Motivo: cada empleado llega solo a lo que el dueño le marcó, y la suspensión recorta además las acciones de todos.
(Previously: el dueño veía siempre todos los botones y solo un empleado podía perder la sesión por desactivación.)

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

#### Escenario: Dueño de un negocio suspendido
- Dado el dueño de un negocio suspendido
- Cuando abre `/admin`
- Entonces ve las cinco pestañas, sin las acciones bloqueadas

#### Escenario: Dueño reemplazado con el panel abierto
- Dado un dueño con el panel abierto que la plataforma reemplaza
- Cuando hace su siguiente acción
- Entonces no se ejecuta y queda sin sesión

### ADM-068: Sección "Empleados"

La sección "Empleados" de "Configuración" DEBE listar los empleados del negocio (NEG-036) con nombre, apellido, correo, teléfono, el rótulo "Admin", sus accesos y si están activos o desactivados; donde mencione al dueño, lo nombra "Súper admin". DEBE ofrecer el botón "Agregar empleado", salvo con el negocio suspendido (ADM-073), y, por cada empleado, las acciones "Editar" (activo o desactivado), "Desactivar" (con confirmación que indique que pierde el acceso en el momento) o "Reactivar" (NEG-037), y "Eliminar", con el color de peligro y separada de las otras. "Eliminar" DEBE pedir la confirmación "¿Eliminar a <nombre>? No se puede deshacer. Sus reservas se conservan." y solo al aceptarla eliminar la cuenta (NEG-040).

El alta y la edición DEBEN usar un mismo formulario en una ventana de diálogo, con nombre, apellido, correo, teléfono obligatorio, contraseña, los accesos y un solo botón "Guardar". En el alta, el campo es la contraseña inicial (NEG-035). Al editar (NEG-039), el formulario viene precargado y el campo se llama "Nueva contraseña", vacío, con la nota de que cierra las sesiones del empleado; vacío, la contraseña no cambia. La contraseña actual NUNCA DEBE mostrarse.

Los accesos DEBEN ser seis casillas, agrupadas y con una frase de ayuda cada una: "Cobrar", "Bloquear turnos", "Ver todas las reservas", "Administrar canchas y horarios", "Ver estadísticas y recaudación" y "Reembolsar pagos". En el alta, las cuatro primeras vienen marcadas y las dos últimas no. Marcar "Reembolsar pagos" DEBE marcar "Ver todas las reservas", y desmarcar "Ver todas las reservas" DEBE desmarcar "Reembolsar pagos".

Ante un error DEBE mostrar el `errors` junto al campo, o el `detail` o `message`, y conservar lo escrito; el 409 del correo se muestra junto al campo "Correo". Tras una operación correcta, la lista DEBE reflejarla sin recargar la página, y el alta o la edición DEBEN cerrar la ventana. Cancelar o cerrar la ventana o una confirmación NO DEBE enviar ningún pedido. Desde 768 px la lista es una tabla con empleado, teléfono, rol, accesos, estado y acciones; por debajo, los mismos datos se apilan por empleado. Sin empleados DEBE decirlo.

Motivo: un negocio suspendido gestiona a quienes ya tiene, pero no suma empleados.
(Previously: "Agregar empleado" se ofrecía siempre.)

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

#### Escenario: Negocio suspendido
- Dado el dueño de un negocio suspendido con un empleado
- Cuando abre "Empleados"
- Entonces puede editarlo, desactivarlo, reactivarlo y eliminarlo, y no ve "Agregar empleado"
