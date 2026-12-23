# Delta spec: negocios (cambio `configuracion-y-empleados`)

Cada negocio puede tener empleados que su dueño crea, desactiva y reactiva. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

## Indicaciones para el archivo

- "Fuera de alcance": en el punto "Empleados u otros roles por negocio; cobro de la plataforma a los negocios.", quitar "Empleados u" y dejar fuera los permisos personalizados, el borrado de empleados y la corrección de sus datos o contraseña por el dueño.

## AGREGADO

### NEG-035: Alta de un empleado

El sistema DEBE permitir al `DUENO` crear una cuenta `EMPLEADO` de su negocio con `POST /api/v1/admin/empleados` y cuerpo `{ firstName, lastName, email, phone, password }`, todos obligatorios, con las reglas de validación del registro (AUT-002); el negocio sale siempre del token. La cuenta nace activa. DEBE responder 201 con `{ id, firstName, lastName, email, phone, activo }`, sin contraseña ni hash; 400 con `errors` ante un dato inválido; y 409 "El correo electrónico ya se encuentra en uso" si el correo ya pertenece a cualquier cuenta (de cualquier rol o negocio, incluidas las de cliente), sin crear ni modificar nada. Los campos `role`, `negocioId` y `activo` enviados NO DEBEN tener efecto. NO hay tope de empleados. El empleado cambia la contraseña inicial desde "Mi Perfil" (AUT-034).

Motivo: el dueño da acceso a quien atiende sin compartir su cuenta.

#### Escenario: Alta válida
- Dado el dueño de A y un correo sin usar
- Cuando crea el empleado con datos válidos
- Entonces responde 201 con `activo` verdadero, la cuenta es `EMPLEADO` de A y puede ingresar con esa contraseña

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

El sistema DEBE devolver con `GET /api/v1/admin/empleados` (solo `DUENO`) las cuentas `EMPLEADO` de su negocio, activas e inactivas, cada una con `{ id, firstName, lastName, email, phone, activo }`. NO DEBE incluir al dueño, a clientes ni a empleados de otros negocios, ni contraseñas o sesiones. Sin empleados responde 200 con una lista vacía.

Motivo: el dueño necesita ver quién tiene acceso.

#### Escenario: Activos e inactivos
- Dado el negocio A con un empleado activo y uno desactivado, y B con otro
- Cuando el dueño de A consulta la lista
- Entonces recibe los dos de A, cada uno con su `activo`, y ninguno de B

#### Escenario: Sin empleados
- Dado un negocio sin empleados
- Cuando su dueño consulta la lista
- Entonces recibe 200 con una lista vacía

### NEG-037: Desactivar y reactivar un empleado

El sistema DEBE permitir al `DUENO` desactivar y reactivar un empleado de su negocio con `PATCH /api/v1/admin/empleados/:id` y cuerpo `{ activo }` (booleano), respondiendo 200 con el empleado actualizado. Desactivar DEBE, en una sola operación atómica, marcar la cuenta inactiva y cerrar todas sus sesiones; el acceso se pierde en el momento (AUT-039). Repetir el estado actual responde 200 sin otro efecto. Una cuenta de empleado NUNCA DEBE borrarse: sus reservas y bloqueos la referencian y se conservan. Este cambio NO permite al dueño modificar los datos ni la contraseña del empleado: cualquier otro campo del cuerpo NO DEBE tener efecto. Un `id` que no es UUID o un `activo` ausente o no booleano responde 400 sin cambios.

Motivo: el dueño quita el acceso sin perder el historial.

#### Escenario: Desactivar
- Dado un empleado activo de A con dos sesiones y reservas cargadas
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 200 con `activo` falso, sus dos sesiones quedan cerradas y sus reservas siguen existiendo

#### Escenario: Reactivar
- Dado un empleado desactivado
- Cuando el dueño envía `{ "activo": true }`
- Entonces responde 200 y el empleado puede ingresar de nuevo

#### Escenario: Intento de editar datos
- Dado un empleado activo
- Cuando el dueño envía `{ "activo": true, "email": "otro@x.com", "password": "nueva123" }`
- Entonces responde 200 y el correo y la contraseña no cambian

#### Escenario: Falla a mitad de la desactivación
- Dado un error al cerrar las sesiones
- Cuando el dueño desactiva al empleado
- Entonces responde 500 y la cuenta sigue activa con sus sesiones

### NEG-038: Aislamiento de la gestión de empleados

El sistema DEBE buscar al empleado por su id, el negocio del token y el rol `EMPLEADO` a la vez. Un id inexistente, de un empleado de otro negocio, del dueño (propio o ajeno) o de un cliente DEBE responder el mismo 404, sin modificar nada. Las rutas de empleados son solo del `DUENO` (AUT-040).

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

#### Escenario: Empleado intenta gestionar empleados
- Dado un empleado activo de A
- Cuando llama a `GET`, `POST` o `PATCH` de empleados
- Entonces responde 403 y nada cambia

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
