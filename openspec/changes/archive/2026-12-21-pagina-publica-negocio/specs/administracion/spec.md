# Delta spec: administracion (cambio `pagina-publica-negocio`)

El dueño consulta y edita el nombre y la dirección de su negocio desde una sección nueva del panel, y la barra de navegación gana un menú desplegable por rol para pantallas angostas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. Los dominios `negocios` (alias del slug, resolución, nombre en la barra y destino de "Turnos Disponibles") y `reservas` (filtros de "Mis reservas") tienen sus propias deltas; `autenticacion`, `canchas` y `pagos` no cambian.

En esta delta:

- "Negocio del dueño" es el negocio del token (NEG-010); nunca se toma de un identificador del cuerpo, de la URL ni de la consulta.
- "Dirección" es el `slug` del negocio (NEG-002); "direcciones anteriores" son sus alias (NEG-025).
- Las rutas son `GET /api/v1/admin/negocio` y `PATCH /api/v1/admin/negocio`; el nombre de los campos del cuerpo y de la respuesta (`nombre`, `slug`, `direccionesAnteriores`) es el vigente para esta delta y el diseño puede ajustar un nombre sin cambiar el comportamiento descrito (en tal caso se corrige aquí antes de archivar).
- "Por debajo de `md`" es un ancho de ventana menor que 768 px; "por encima" es de 768 px o más (puntos de corte por defecto de Tailwind).
- Los escenarios de ADM-052 a ADM-054 se verifican con pruebas con base (backend); los de ADM-055 a ADM-058 y los de ADM-009 y ADM-010 se verifican solo en el navegador (guiones G1 a G3 y G5 en un teléfono real).

| Requisito | Tramo | Verificación |
|---|---|---|
| ADM-052 a ADM-054 | T1b (backend, edición del dueño) | Prueba con base |
| ADM-009 (nombre en la barra) | T2a (frontend, contexto y nombre) | Solo navegador (G1) |
| ADM-009 (enlace por rol), ADM-056 a ADM-058 | T2b (frontend, menú) | Solo navegador (G2, G4 y G5) |
| ADM-010, ADM-055 | T4 (frontend, sección "Datos del negocio") | Solo navegador (G3) |

## AGREGADO

### ADM-052: Consulta del negocio del dueño

El sistema DEBE permitir a un `DUENO` consultar los datos editables de su negocio con `GET /api/v1/admin/negocio`. DEBE responder 200 con el `nombre` vigente, el `slug` vigente y `direccionesAnteriores`: la lista de las direcciones anteriores vigentes del negocio (NEG-025), de la más antigua a la más reciente, vacía si no tiene. NO DEBE exponer el identificador interno del negocio, `activo`, los datos del dueño, la política de cobro, el estado de Mercado Pago ni datos de otros negocios.

Motivo: el `user` del inicio de sesión no trae el negocio (el frontend no puede conocer su nombre ni su slug) y la sección "Datos del negocio" necesita las direcciones anteriores para avisar cuál se descartaría por el tope de NEG-026.

#### Escenario: Consulta de un negocio sin cambios de slug
- Dado un dueño cuyo negocio se llama "Cancha Norte" con slug `norte` y nunca cambió de dirección
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces responde 200 con `nombre` "Cancha Norte", `slug` "norte" y `direccionesAnteriores` vacía

#### Escenario: Consulta con direcciones anteriores
- Dado un negocio cuyo slug cambió de `a` a `b` y luego a `c`
- Cuando su dueño consulta el negocio
- Entonces responde 200 con `slug` "c" y `direccionesAnteriores` ["a", "b"], en ese orden

#### Escenario: Sin datos internos
- Dado un dueño autenticado
- Cuando consulta el negocio
- Entonces la respuesta no incluye el identificador del negocio, `activo`, datos del dueño ni la política de cobro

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

`GET` y `PATCH /api/v1/admin/negocio` DEBEN exigir token válido y rol `DUENO`: 401 sin token o con token inválido o vencido, y 403 con "No tienes los permisos necesarios para realizar esta acción" a un `JUGADOR` y a un `SUPER_ADMIN`, sin leer ni modificar nada. Las dos rutas DEBEN actuar siempre sobre el negocio del token: un dueño NO DEBE poder consultar ni modificar otro negocio, aunque el pedido incluya el identificador o el slug de otro negocio; un identificador de otro negocio simplemente no tiene efecto.

Motivo: aislamiento entre negocios (NEG-010) y alcance de la plataforma (NEG-008).

#### Escenario: Sin token
- Dado un pedido sin `Authorization`
- Cuando llama a `GET` o `PATCH /api/v1/admin/negocio`
- Entonces responde 401 y no se modifica nada

#### Escenario: Jugador y SUPER_ADMIN
- Dado un token de `JUGADOR` o de `SUPER_ADMIN`
- Cuando llama a `GET` o `PATCH /api/v1/admin/negocio`
- Entonces responde 403 y no se modifica nada

#### Escenario: Solo el propio negocio
- Dados los negocios A y B con sus dueños
- Cuando el dueño de A cambia el nombre y el slug, incluso enviando el slug de B o su identificador en el cuerpo, en la URL o en la consulta
- Entonces solo cambia el negocio A y el negocio B queda igual; la consulta del dueño de B devuelve los datos de B

#### Escenario: Un negocio ajeno no se puede tocar
- Dado un dueño del negocio A
- Cuando intenta cambiar el nombre de B (enviando el identificador de B o `/admin/negocio/<id de B>`)
- Entonces el identificador no tiene efecto (o la ruta responde 404), el nombre de B no cambia y solo se modifica A si el cuerpo trae `nombre` o `slug` propios

### ADM-055: Sección "Datos del negocio" del panel

El panel DEBE mostrar, en la pestaña "Canchas" y encima de la sección "Política de cobro" (ADM-024), una sección "Datos del negocio" con los campos "Nombre" y "Dirección", precargados con los valores vigentes (`GET /admin/negocio`, ADM-052), una vista previa de la URL completa de la dirección editada (`<origen del sitio>/<dirección>`) y un botón "Guardar" deshabilitado mientras no haya cambios. NO DEBE mostrarla en las pestañas "Estadísticas", "Grilla del Día", "Todas las Reservas" ni "Mercado Pago".

Mientras la dirección escrita no esté vacía y sea distinta de la vigente, la sección DEBE avisar, antes de guardar, que "La dirección anterior /<dirección vigente> seguirá funcionando y llevará a la nueva." (o, si la dirección escrita es una de las direcciones anteriores del negocio, que la dirección actual pasará a ser una dirección anterior y que la que se escribe dejará de ser anterior). Si el negocio ya tiene 5 direcciones anteriores y el cambio agregaría una más (no una reactivación), DEBE avisar además cuál dejará de funcionar ("La dirección /<la más antigua> dejará de funcionar."). Si solo cambia el nombre, NO DEBE mostrar ningún aviso de dirección. Con el campo "Dirección" vacío tampoco DEBE mostrar ningún aviso de dirección: al guardar, el servidor responde 400 (ADM-053) y el error se muestra junto al campo.

Al guardar, DEBE enviar `PATCH /admin/negocio` solo con los campos modificados. Con 400 DEBE mostrar los mensajes de `errors` junto al campo que corresponde ("Nombre" o "Dirección"); con 409 DEBE mostrar "Esa dirección ya está en uso." junto al campo "Dirección"; ante otro error del servidor DEBE mostrar el `detail` o `message` recibido. En todos los errores DEBE conservar lo escrito y NO DEBE modificar lo mostrado en la barra de navegación. Con éxito DEBE mostrar una confirmación, reflejar los valores guardados (incluido el nombre recortado), actualizar la lista de direcciones anteriores y actualizar el nombre de la barra de navegación y el título del documento (NEG-029 y NEG-033) sin recargar la página.

Motivo: es el lugar donde el dueño ejerce la edición de ADM-053 y necesita saber, antes de confirmar, qué pasa con los enlaces ya compartidos.

#### Escenario: Visible solo en "Canchas"
- Dado un dueño en el panel
- Cuando abre la pestaña "Canchas"
- Entonces ve "Datos del negocio" encima de "Política de cobro", con su nombre y su dirección actuales; en las otras pestañas no la ve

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
- Entonces ve el mensaje recibido y lo escrito se conserva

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
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", su nombre y apellido (texto, no enlace) y "Cerrar sesión".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), su nombre y apellido (texto, no enlace) y "Cerrar sesión"; "Panel Canchero" va entre "Mis Reservas" y el nombre.
- `SUPER_ADMIN`: "Turnos Disponibles" y "Cerrar sesión", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

"Turnos Disponibles" lleva al destino de NEG-032. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: cada rol ve en el celular solo lo que puede usar; el `SUPER_ADMIN` no pertenece a ningún negocio ni reserva (NEG-009).

#### Escenario: Visitante
- Dado un visitante sin sesión por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión", y ninguna otra opción

#### Escenario: Jugador
- Dado un jugador por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Mis Reservas", su nombre y apellido y "Cerrar sesión", y no ve "Panel Canchero"

#### Escenario: Dueño
- Dado un dueño por debajo de `md`
- Cuando abre el panel
- Entonces ve, en este orden, "Turnos Disponibles", "Mis Reservas", "Panel Canchero", su nombre y apellido y "Cerrar sesión"

#### Escenario: SUPER_ADMIN
- Dado un `SUPER_ADMIN` por debajo de `md`
- Cuando abre el panel
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece "Turnos Disponibles" y "Cerrar sesión", sin "Mis Reservas" ni "Panel Canchero"

#### Escenario: Cerrar sesión desde el menú
- Dado un jugador con el panel abierto
- Cuando elige "Cerrar sesión"
- Entonces se cierra la sesión, el panel se cierra y la barra pasa a las opciones de un visitante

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

## MODIFICADO

### ADM-009: Acceso al panel en el frontend

El frontend DEBE exponer el panel en la ruta `/admin` envuelta en `ProtectedRoute` con `requiredRole="DUENO"`: mientras carga la sesión muestra un indicador de carga, sin sesión redirige a `/login` conservando la ubicación de origen, y con una sesión cuyo rol no es `DUENO` (comparado sin distinguir mayúsculas) redirige a `/`. La `Navbar` DEBE mostrar el enlace "Panel Canchero" a `/admin` solo si el rol del usuario es `DUENO`: en línea por encima de `md` y dentro del menú desplegable por debajo (ADM-056 y ADM-057). La `Navbar` DEBE mostrar el nombre del negocio que corresponde a la pantalla (NEG-029). Esta protección es de interfaz; la protección efectiva es la de ADM-001.

Motivo: el rol requerido pasa de `ADMIN` a `DUENO` (AUT-015); la barra gana el nombre del negocio y, por debajo de `md`, el menú desplegable.
(Previously: la `Navbar` mostraba la marca fija y el enlace "Panel Canchero" solo en línea.)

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

#### Escenario: Dueño por debajo de `md`
- Dado un usuario con rol `DUENO` y un ancho de 360 px
- Cuando abre el menú desplegable
- Entonces ve "Panel Canchero" dentro del menú y no en la barra

#### Escenario: Nombre del negocio en el panel
- Dado un dueño del negocio "Cancha Sur"
- Cuando abre `/admin`
- Entonces la `Navbar` muestra "Cancha Sur" (NEG-029)

### ADM-010: Estructura del panel de administración

La página `AdminDashboard` DEBE mostrar el encabezado "Panel Administrativo" y cinco pestañas, en este orden: "Estadísticas" (ADM-039), "Grilla del Día" (activa al abrir, salvo el caso de ADM-022), "Canchas", "Todas las Reservas" y "Mercado Pago". La página NO DEBE mostrar un resumen del mes sobre las pestañas (ADM-011). La pestaña "Canchas" se rige por `canchas` (CAN-014), por la sección "Datos del negocio" (ADM-055) y por la política de cobro (ADM-024); la pestaña "Mercado Pago", por ADM-020 a ADM-022.

Motivo: la estructura vigente tenía "cuatro pestañas" y tarjetas de métricas visibles en todas ellas, pero la pestaña "Estadísticas" ya existe y el resumen del mes ya no se muestra sobre las pestañas; además la pestaña "Canchas" gana la sección "Datos del negocio".
(Previously: el panel tenía cuatro pestañas, "Grilla del Día", "Canchas", "Todas las Reservas" y "Mercado Pago", con las tarjetas de métricas visibles en todas ellas.)

#### Escenario: Apertura
- Dado un administrador que abre `/admin` sin parámetros
- Cuando se monta la página
- Entonces la pestaña activa es "Grilla del Día" y las pestañas son, en este orden, "Estadísticas", "Grilla del Día", "Canchas", "Todas las Reservas" y "Mercado Pago"

#### Escenario: Cambio de pestaña
- Dado el panel abierto
- Cuando se pulsa "Todas las Reservas"
- Entonces se muestra el historial y no hay resumen del mes sobre las pestañas

#### Escenario: Pestaña "Canchas"
- Dado el panel abierto
- Cuando se pulsa "Canchas"
- Entonces se muestran, en este orden, la sección "Datos del negocio" (ADM-055) y la "Política de cobro" (ADM-024) junto con las canchas

#### Escenario: Pestaña "Mercado Pago"
- Dado el panel abierto
- Cuando se pulsa "Mercado Pago"
- Entonces se muestra la gestión de la conexión (ADM-020)

#### Escenario: Apertura al volver de Mercado Pago
- Dado un administrador que abre `/admin?mercadopago=conectado`
- Cuando se monta la página
- Entonces la pestaña activa es "Mercado Pago" (ADM-022)

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `bloqueo-de-turnos`, `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- Requisitos modificados en la spec vigente (se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta, con texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores): ADM-009 y ADM-010. En ADM-010 se retiran los escenarios de las tarjetas visibles porque contradecían ADM-011 (el resumen ya no está sobre las pestañas).
- Requisitos agregados: ADM-052 a ADM-058, después de ADM-051 y antes de "Fuera de alcance". Los números se confirmaron con `rg` contra el último ID vigente (ADM-051).
- Conteo esperado: 51 requisitos vigentes más 7 nuevos = 58 (ADM-001 a ADM-058, sin duplicados ni faltantes).
- Sin cambio de texto, a propósito: ADM-001 (enumera las rutas bajo `/admin` con "(`POST /courts`, ...)" como ejemplos y ADM-023 ya existe sin figurar en la lista; `GET` y `PATCH /admin/negocio` los cubre ADM-054, no se agrega a la lista), ADM-019 (el panel sigue limitado al negocio del dueño), ADM-024 (la política sigue solo en "Canchas"; la sección "Datos del negocio" va encima y lo fija ADM-055) y ADM-048 a ADM-050 (el `Esc` del modo no cambia; ADM-058 solo da prioridad al menú).
- Propósito: agregar que el dueño consulta y edita el nombre y la dirección de su negocio (ADM-052 a ADM-055) y que la barra de navegación tiene un menú desplegable por rol (ADM-056 a ADM-058).
- Fuera de alcance: agregar "Edición del negocio por el `SUPER_ADMIN`", "Logo, colores y otros datos de marca del negocio" y "Mover el nombre del negocio a otra pestaña (la sección vive en 'Canchas')".
- Agregar las observaciones nuevas (continuando la numeración vigente; hoy las últimas son la 26 y siguientes de `administracion`, confirmar con `rg` antes de numerar):
  - Si el dueño pierde el acceso a su cuenta, nadie puede corregir el nombre ni la dirección del negocio (NEG-008).
  - `GET /admin/negocio` devuelve las direcciones anteriores solo para que la sección avise cuál se descartaría por el tope de 5; no hay operación para liberarlas a mano.
  - El menú desplegable es un patrón de disclosure sin `role="menu"` y solo se verifica en el navegador (el frontend no tiene pruebas automáticas hasta `calidad-ci`).
