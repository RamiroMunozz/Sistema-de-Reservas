# Delta spec: negocios (cambio `configuracion-y-empleados`)

Cada negocio puede tener empleados que su dueño crea, edita, desactiva, reactiva y elimina, con los accesos que elige. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

## Indicaciones para el archivo

- "Fuera de alcance": en el punto "Empleados u otros roles por negocio; cobro de la plataforma a los negocios.", reemplazar "Empleados u otros roles por negocio" por "Otros roles por negocio, permisos distintos de los de AUT-042, recuperar una cuenta eliminada e historial de quién hizo cada acción".

## AGREGADO

### NEG-035: Alta de un empleado

El sistema DEBE permitir al `DUENO` crear una cuenta `EMPLEADO` de su negocio con `POST /api/v1/admin/empleados` y cuerpo `{ firstName, lastName, email, phone, password, permisos }`, todos obligatorios; los datos de la cuenta siguen las reglas de validación del registro (AUT-002) y `permisos`, las de AUT-042 (la lista vacía es válida); el negocio sale siempre del token. La cuenta nace activa, con esos permisos. DEBE responder 201 con `{ id, firstName, lastName, email, phone, activo, permisos }`, sin contraseña ni hash; 400 con `errors` ante un dato inválido; y 409 "El correo electrónico ya se encuentra en uso" si el correo ya pertenece a cualquier cuenta (de cualquier rol o negocio, incluidas las de cliente), sin crear ni modificar nada. Los campos `role`, `negocioId` y `activo` enviados NO DEBEN tener efecto. NO hay tope de empleados. El empleado cambia la contraseña inicial desde "Mi Perfil" (AUT-034).

Motivo: el dueño da acceso a quien atiende sin compartir su cuenta.

#### Escenario: Alta válida
- Dado el dueño de A y un correo sin usar
- Cuando crea el empleado con datos válidos
- Entonces responde 201 con `activo` verdadero, la cuenta es `EMPLEADO` de A y puede ingresar con esa contraseña

#### Escenario: Permisos ausentes
- Dado el dueño de A
- Cuando crea un empleado con datos válidos y sin `permisos`
- Entonces responde 400 con `errors` que indica `permisos` y no crea la cuenta

#### Escenario: Sin ningún permiso
- Dado el dueño de A
- Cuando crea un empleado con `permisos` vacío
- Entonces responde 201 con `permisos` vacío y la cuenta puede ingresar

#### Escenario: Teléfono ausente o inválido
- Dado el dueño de A
- Cuando crea un empleado sin `phone` o con `phone` "abc"
- Entonces responde 400 con `errors` que indica `phone` y no crea la cuenta

#### Escenario: Correo ya registrado
- Dado un correo de un cliente, de un dueño o de un empleado de B
- Cuando el dueño de A crea un empleado con ese correo, también con otras mayúsculas
- Entonces responde 409 "El correo electrónico ya se encuentra en uso" y la cuenta existente no cambia de rol, de negocio, de contraseña ni de datos

#### Escenario: Campos ajenos ignorados
- Dado el dueño de A
- Cuando envía además `negocioId` de B y `role` `DUENO`
- Entonces responde 201 con un `EMPLEADO` de A

#### Escenario: Varios empleados
- Dado un negocio con un empleado
- Cuando el dueño crea otros dos
- Entonces los tres existen y pueden ingresar

### NEG-036: Listado de empleados

El sistema DEBE devolver con `GET /api/v1/admin/empleados` (solo `DUENO`) las cuentas `EMPLEADO` de su negocio, activas e inactivas, cada una con `{ id, firstName, lastName, email, phone, activo, permisos }`. NO DEBE incluir las cuentas eliminadas (NEG-040), al dueño, a clientes ni a empleados de otros negocios, ni contraseñas o sesiones. Sin empleados responde 200 con una lista vacía.

Motivo: el dueño necesita ver quién tiene acceso.

#### Escenario: Activos e inactivos
- Dado el negocio A con un empleado activo y uno desactivado, y B con otro
- Cuando el dueño de A consulta la lista
- Entonces recibe los dos de A, cada uno con su `activo` y sus `permisos`, y ninguno de B

#### Escenario: Eliminado fuera de la lista
- Dado un empleado de A que el dueño eliminó
- Cuando el dueño consulta la lista
- Entonces no figura

#### Escenario: Sin empleados
- Dado un negocio sin empleados
- Cuando su dueño consulta la lista
- Entonces recibe 200 con una lista vacía

### NEG-037: Desactivar y reactivar un empleado

El sistema DEBE permitir al `DUENO` desactivar y reactivar un empleado de su negocio con `PATCH /api/v1/admin/empleados/:id` y cuerpo `{ activo }` (booleano), respondiendo 200 con el empleado actualizado. Desactivar DEBE, en una sola operación atómica, marcar la cuenta inactiva y cerrar todas sus sesiones; el acceso se pierde en el momento (AUT-039). Repetir el estado actual responde 200 sin otro efecto. Desactivar NO DEBE cambiar sus datos ni sus permisos: al reactivarlo conserva los mismos accesos. Esta operación solo cambia el estado: cualquier otro campo del cuerpo NO DEBE tener efecto (los datos se editan con NEG-039). Un `id` que no es UUID o un `activo` ausente o no booleano responde 400 sin cambios. Una cuenta eliminada responde 404 (NEG-038).

Motivo: el dueño quita el acceso por un tiempo sin perder la cuenta ni el historial.

#### Escenario: Desactivar
- Dado un empleado activo de A con dos sesiones y reservas cargadas
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 200 con `activo` falso, sus dos sesiones quedan cerradas y sus reservas siguen existiendo

#### Escenario: Reactivar
- Dado un empleado desactivado
- Cuando el dueño envía `{ "activo": true }`
- Entonces responde 200 y el empleado puede ingresar de nuevo, con los mismos permisos

#### Escenario: Campos ajenos en el cambio de estado
- Dado un empleado activo
- Cuando el dueño envía `{ "activo": true, "email": "otro@x.com", "password": "nueva123" }`
- Entonces responde 200 y el correo y la contraseña no cambian

#### Escenario: Falla a mitad de la desactivación
- Dado un error al cerrar las sesiones
- Cuando el dueño desactiva al empleado
- Entonces responde 500 y la cuenta sigue activa con sus sesiones

### NEG-038: Aislamiento de la gestión de empleados

Para cambiar el estado, editar o eliminar, el sistema DEBE buscar al empleado por su id, el negocio del token y el rol `EMPLEADO` a la vez, entre las cuentas no eliminadas. Un id inexistente, de un empleado de otro negocio, del dueño (propio o ajeno), de un cliente o de una cuenta eliminada DEBE responder el mismo 404, sin modificar nada. Las rutas de empleados son solo del `DUENO` (AUT-040): ningún permiso de empleado las concede.

Motivo: un dueño no puede ver ni tocar cuentas ajenas, ni desactivarse a sí mismo.

#### Escenario: Empleado de otro negocio
- Dados los negocios A y B y un empleado de B
- Cuando el dueño de A le envía `{ "activo": false }`
- Entonces responde 404, igual que para un id inexistente, y el empleado de B sigue activo con sus sesiones

#### Escenario: Desactivar al dueño por esta ruta
- Dado el id del dueño de A
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 404 y la cuenta del dueño no cambia

#### Escenario: Id de un cliente
- Dado el id de un cliente con reservas en A
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 404 y el cliente no cambia

#### Escenario: Editar o eliminar cuentas ajenas
- Dados los ids de un empleado de B, del dueño de A y de un cliente con reservas en A
- Cuando el dueño de A les envía `PUT` con un cuerpo válido, o `DELETE`
- Entonces cada pedido responde 404, igual que para un id inexistente, y ninguna cuenta ni sesión cambia

#### Escenario: Empleado intenta gestionar empleados
- Dado un empleado activo de A con los seis permisos
- Cuando llama a `GET`, `POST`, `PATCH`, `PUT` o `DELETE` de empleados
- Entonces responde 403 y nada cambia

### NEG-039: Editar la cuenta de un empleado

El sistema DEBE permitir al `DUENO` editar un empleado de su negocio, activo o desactivado, con `PUT /api/v1/admin/empleados/:id` y cuerpo `{ firstName, lastName, email, phone, permisos, password }`. Todos son obligatorios salvo `password`. `firstName`, `lastName`, `email`, `phone` y `password`, cuando se envía, DEBEN cumplir las reglas del registro (AUT-002); `permisos`, las de AUT-042. Con `password` ausente o vacía la contraseña NO DEBE cambiar. La contraseña actual NUNCA DEBE poder consultarse.

La edición DEBE ser todo o nada: ante cualquier error no se guarda ningún campo ni se cierra ninguna sesión. Un correo que ya pertenece a otra cuenta, de cualquier rol o negocio, DEBE responder 409 "El correo electrónico ya se encuentra en uso"; conservar el correo propio es válido. Al responder 200, con `{ id, firstName, lastName, email, phone, activo, permisos }`:

- el empleado ingresa con el correo vigente y el anterior deja de servir;
- con una contraseña nueva, la anterior deja de servir y se cierran todas sus sesiones (un token de acceso ya emitido sigue la regla de AUT-035); sin ella, sus sesiones se conservan;
- los permisos rigen desde su siguiente pedido (AUT-042).

La edición NO DEBE activar ni desactivar la cuenta ni cambiar su rol o su negocio: `activo`, `role` y `negocioId` enviados NO DEBEN tener efecto. Un `id` que no es UUID o un dato inválido responde 400 con `errors`. Cada edición que cambia algo DEBE dejar en el log una línea `[EMPLEADOS]` que diga qué cambió, sin datos personales ni contraseña; una edición sin cambios responde 200 y no la deja. La respuesta NUNCA DEBE incluir la contraseña ni el hash.

Motivo: el dueño corrige los datos, repone la contraseña y ajusta los accesos.

#### Escenario: Edición de datos y accesos
- Dado un empleado activo de A con una sesión
- Cuando el dueño cambia su nombre, apellido, teléfono y permisos, sin `password`
- Entonces responde 200 con los valores nuevos, la sesión sigue renovando y la contraseña no cambia

#### Escenario: Conservar el mismo correo
- Dado un empleado activo
- Cuando el dueño envía su correo actual, también con otras mayúsculas, junto con otro nombre
- Entonces responde 200 y el nombre queda guardado

#### Escenario: Correo nuevo
- Dado un empleado activo
- Cuando el dueño cambia su correo por uno sin usar
- Entonces ingresa con el nuevo y con el anterior recibe 401 "Credenciales inválidas"

#### Escenario: Correo en uso
- Dado un correo de un cliente, de un dueño o de otro empleado
- Cuando el dueño lo envía junto con un nombre, accesos y contraseña nuevos
- Entonces responde 409 "El correo electrónico ya se encuentra en uso", no cambia ningún dato ni acceso ni contraseña, no se cierra ninguna sesión y la otra cuenta no cambia

#### Escenario: Dos ediciones toman el mismo correo a la vez
- Dadas dos ediciones simultáneas que asignan el mismo correo sin usar a dos empleados
- Cuando terminan
- Entonces una responde 200 y la otra 409 sin guardar ninguno de sus campos

#### Escenario: Contraseña nueva
- Dado un empleado con dos sesiones
- Cuando el dueño guarda una `password` nueva
- Entonces las dos sesiones quedan cerradas, el empleado ingresa con la nueva y la anterior responde 401 "Credenciales inválidas"

#### Escenario: Editar un desactivado
- Dado un empleado desactivado
- Cuando el dueño cambia sus datos y su contraseña
- Entonces responde 200 con `activo` falso y el empleado sigue sin poder ingresar

#### Escenario: Permisos ausentes o inválidos
- Dado un empleado activo
- Cuando el dueño envía el cuerpo sin `permisos`, o con `REEMBOLSAR` sin `VER_RESERVAS`
- Entonces responde 400 con `errors` que indica `permisos` y no cambia nada

#### Escenario: Campos ajenos ignorados
- Dado un empleado activo de A
- Cuando el dueño envía además `role` `DUENO`, `negocioId` de B y `activo` falso
- Entonces responde 200 y la cuenta sigue siendo un `EMPLEADO` activo de A

#### Escenario: Cuenta eliminada
- Dado un empleado eliminado
- Cuando el dueño envía un `PUT` válido con su id
- Entonces responde 404, igual que para un id inexistente

### NEG-040: Eliminar la cuenta de un empleado

El sistema DEBE permitir al `DUENO` eliminar un empleado de su negocio, activo o desactivado, con `DELETE /api/v1/admin/empleados/:id`, respondiendo 204 sin cuerpo. Eliminar DEBE, en una sola operación atómica: marcar la cuenta como eliminada y desactivada; quitarle sus permisos, su teléfono y su contraseña; reemplazar su correo por uno interno que ninguna persona pueda usar; y cerrar todas sus sesiones. DEBE conservar su nombre, apellido, rol y negocio, y la base de datos DEBE rechazar la marca de eliminada en una cuenta que no sea un `EMPLEADO` inactivo.

Las reservas y los bloqueos que cargó DEBEN conservarse sin cambios y seguir en la agenda, el historial y la recaudación, con su nombre. El correo anterior DEBE quedar libre para otra cuenta. La eliminación NO se puede deshacer: la cuenta no figura en el listado (NEG-036) y editarla, reactivarla o eliminarla otra vez responde 404 (NEG-038). El acceso se pierde en el momento (AUT-039) y el ingreso con el correo anterior responde "Credenciales inválidas". Un `id` que no es UUID responde 400. Cada eliminación DEBE dejar en el log una línea `[EMPLEADOS]`, sin datos personales ni contraseña.

Motivo: el dueño quita para siempre a quien ya no trabaja, sin perder el historial.

#### Escenario: Eliminar con reservas y bloqueos
- Dado un empleado de A que cargó reservas, cobros y bloqueos
- Cuando el dueño lo elimina
- Entonces responde 204, las reservas y los bloqueos siguen iguales con su nombre y la recaudación del negocio no cambia

#### Escenario: Eliminar un desactivado
- Dado un empleado desactivado
- Cuando el dueño lo elimina
- Entonces responde 204 y sale del listado

#### Escenario: Acceso después de eliminar
- Dado un empleado eliminado que tenía un token de acceso sin vencer
- Cuando llama a una ruta con sesión, renueva o ingresa con su correo y contraseña anteriores
- Entonces recibe 401, y el ingreso dice "Credenciales inválidas"

#### Escenario: Correo reutilizable
- Dado un empleado eliminado
- Cuando el dueño crea otro empleado con su correo anterior
- Entonces responde 201

#### Escenario: Operar sobre una cuenta eliminada
- Dado un empleado eliminado
- Cuando el dueño envía `PATCH` con `{ "activo": true }`, `PUT` o `DELETE` con su id
- Entonces cada uno responde 404, igual que para un id inexistente, y la cuenta sigue eliminada

#### Escenario: Falla a mitad de la eliminación
- Dado un error al cerrar las sesiones
- Cuando el dueño elimina al empleado
- Entonces responde 500 y la cuenta queda como estaba, con su correo, sus permisos y sus sesiones

#### Escenario: Eliminación de otra cuenta en la base
- Dado un intento directo en la base de marcar como eliminada una cuenta `DUENO`, `JUGADOR` o un `EMPLEADO` activo
- Cuando se ejecuta
- Entonces la base lo rechaza

## MODIFICADO

### NEG-009: Un solo dueño por negocio

El sistema DEBE garantizar, también en la base de datos, que cada negocio tenga a lo sumo una cuenta con rol `DUENO` y que PUEDA tener cualquier cantidad de cuentas `EMPLEADO`. Toda cuenta `EMPLEADO` DEBE pertenecer a un negocio. Solo una cuenta `EMPLEADO` PUEDE estar inactiva. Las cuentas `JUGADOR` y `SUPER_ADMIN` NO pertenecen a ningún negocio.

Motivo: aparecen los empleados y su desactivación.
(Previously: solo existían el dueño y las cuentas sin negocio.)

#### Escenario: Segundo dueño rechazado por la base
- Dado un negocio con su dueño
- Cuando se intenta insertar directamente en la base otra cuenta `DUENO` vinculada al mismo negocio
- Entonces la base lo rechaza

#### Escenario: Un dueño por cada negocio
- Dados dos negocios
- Cuando cada uno tiene su propia cuenta `DUENO`
- Entonces la base acepta ambas

#### Escenario: Jugador y SUPER_ADMIN sin negocio
- Dada una cuenta `JUGADOR` o `SUPER_ADMIN`
- Cuando se consulta su negocio
- Entonces no tiene ninguno

#### Escenario: Varios empleados aceptados
- Dado un negocio con su dueño
- Cuando se insertan tres cuentas `EMPLEADO` vinculadas a él
- Entonces la base las acepta

#### Escenario: Empleado sin negocio o inactividad ajena
- Dado un intento directo en la base de guardar un `EMPLEADO` sin negocio, o un `DUENO`, `JUGADOR` o `SUPER_ADMIN` inactivo
- Cuando se ejecuta
- Entonces la base lo rechaza

### NEG-029: Negocio que muestra la barra de navegación

La barra de navegación (`Navbar`) DEBE mostrar como nombre, en cada pantalla, el del negocio que corresponde según esta precedencia:

1. En la página de un negocio (`/:slug`), el nombre del negocio de la página, para cualquier rol (también el dueño, el empleado y el `SUPER_ADMIN`). Si el negocio de la página no existe o está inactivo, DEBE mostrar la marca.
2. En la reserva de invitado (`/reserva/:codigo`), el nombre del negocio de esa reserva.
3. En el panel (`/admin`), el nombre del negocio de quien lo usa (dueño o empleado).
4. En las demás pantallas (inicio de sesión, registro, "Mis reservas" y cualquier otra sin negocio propio): para un `DUENO` o un `EMPLEADO`, el nombre de su negocio; para un `SUPER_ADMIN`, la marca; para un visitante o un `JUGADOR`, el nombre del último negocio visitado (NEG-030) y, si no hay ninguno o ya no existe, la marca.

La página del negocio DEBE mostrar además ese nombre en su contenido. El nombre mostrado DEBE ser siempre el vigente: tras un cambio de nombre, ninguna pantalla muestra el anterior después de volver a cargarse el negocio.

Motivo: el empleado trabaja para un negocio y la barra debe decir cuál.
(Previously: solo el `DUENO` tenía negocio propio en la barra.)

#### Escenario: Página del negocio
- Dado un negocio de nombre "Cancha Norte" y slug `norte`
- Cuando cualquier visitante o usuario (de cualquier rol) abre `/norte`
- Entonces la barra y la página muestran "Cancha Norte"

#### Escenario: Dueño en la página de otro negocio
- Dado el dueño o un empleado del negocio A que abre la página del negocio B
- Cuando se muestra la barra
- Entonces muestra el nombre de B (manda el negocio de la página)

#### Escenario: Reserva de invitado
- Dada una reserva de invitado del negocio "Cancha Norte"
- Cuando se abre `/reserva/<codigo>`
- Entonces la barra muestra "Cancha Norte"

#### Escenario: Panel del dueño
- Dado un `DUENO` o un empleado del negocio "Cancha Sur"
- Cuando abre `/admin`
- Entonces la barra muestra "Cancha Sur"

#### Escenario: Sin negocio propio y con negocio recordado
- Dado un jugador que visitó antes `/norte`
- Cuando abre `/login`, `/registro` o `/mis-reservas`
- Entonces la barra muestra "Cancha Norte"

#### Escenario: Sin negocio recordado
- Dado un visitante que nunca abrió la página de un negocio
- Cuando abre `/login`
- Entonces la barra muestra "ReservaCanchas"

#### Escenario: SUPER_ADMIN fuera de la página de un negocio
- Dado un `SUPER_ADMIN`
- Cuando abre cualquier pantalla que no sea la de un negocio
- Entonces la barra muestra "ReservaCanchas", aunque haya un negocio recordado

#### Escenario: Dueño fuera de la página de un negocio
- Dado un `DUENO` o un empleado del negocio "Cancha Sur" que antes visitó `/norte`
- Cuando el dueño abre `/mis-reservas` o el empleado abre `/perfil`
- Entonces la barra muestra "Cancha Sur"

#### Escenario: Página de un negocio inexistente
- Dado un visitante que abre `/no-existe`
- Cuando se muestra "Negocio no encontrado"
- Entonces la barra muestra "ReservaCanchas"

### NEG-032: Destino de "Turnos Disponibles", del logo y de la raíz

"Turnos Disponibles" y el logo de la barra DEBEN llevar a la página del negocio que corresponde: para un `DUENO` o un `EMPLEADO`, su negocio; para los demás, el último negocio visitado (NEG-030); y solo si no hay ninguno, a `/principal`. La ruta `/` DEBE llevar al mismo destino con el mismo orden de precedencia y NO DEBE ir a `/principal` mientras haya un negocio recordado o una sesión de `DUENO` o `EMPLEADO`, con una única excepción: si la consulta del negocio propio falla (ADM-052), se DEBE aplicar el orden de los demás y, si no hay negocio recordado, ir a `/principal`. El destino NO DEBE ser fijo.

Motivo: el empleado llega a su negocio como el dueño.
(Previously: solo el `DUENO` tenía destino propio.)

#### Escenario: Jugador con negocio recordado
- Dado un jugador que visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o el logo desde `/mis-reservas`
- Entonces llega a `/norte`

#### Escenario: Dueño
- Dado un `DUENO` o un empleado del negocio con slug `sur` que antes visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o abre `/`
- Entonces llega a `/sur`

#### Escenario: Raíz con negocio recordado
- Dado un visitante sin sesión que visitó `/norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Último recurso
- Dado un visitante sin negocio recordado y sin sesión de dueño ni de empleado
- Cuando abre `/` o pulsa "Turnos Disponibles"
- Entonces llega a `/principal`

#### Escenario: Dueño cuya consulta del negocio falla, con negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador que recuerda `norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Dueño cuya consulta del negocio falla, sin negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador sin negocio recordado
- Cuando abre `/`
- Entonces llega a `/principal`

#### Escenario: Slug del negocio recordado cambiado
- Dado un navegador que recuerda `a` y un negocio cuyo slug pasó de `a` a `b`
- Cuando pulsa "Turnos Disponibles"
- Entonces termina en `/b`
