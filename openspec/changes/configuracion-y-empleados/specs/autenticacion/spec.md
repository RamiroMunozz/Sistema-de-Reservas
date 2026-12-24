# Delta spec: autenticacion (cambio `configuracion-y-empleados`)

Aparece el rol `EMPLEADO`, con la operación diaria de su negocio, los accesos que el dueño le marca y pérdida inmediata del acceso al desactivarse o eliminarse. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`. Donde AUT-034 menciona "los tres roles", la regla rige también para un empleado.

## AGREGADO

### AUT-039: Personal del negocio y cuenta desactivada

"Personal del negocio" DEBE entenderse, en todas las specs, como la cuenta `DUENO` del negocio y las cuentas `EMPLEADO` **activas** del mismo negocio. Una cuenta eliminada (NEG-040) es una cuenta desactivada que no se puede reactivar. Toda operación del personal DEBE actuar sobre el negocio de la cuenta autenticada, sin aceptar un negocio enviado por el cliente. Cuando un requisito vigente concede al `DUENO` una operación que AUT-040 concede al personal, rige igual para el empleado que tenga el permiso que esa fila exija (AUT-042), o para todo empleado activo si no exige ninguno, con los mismos códigos y mensajes; sin ese permiso, el empleado recibe 403. Cuando AUT-040 la reserva al dueño, el empleado recibe 403. Lo que el panel muestra según los accesos se rige por ADM-067.

En toda ruta que exige sesión, incluidas las de cuenta propia, un pedido con un token de acceso de un `EMPLEADO` desactivado o eliminado, o de una cuenta `EMPLEADO` que ya no existe, DEBE responder 401, aunque el token no haya vencido, sin leer ni modificar ningún dato del negocio ni de la cuenta. El efecto DEBE regir desde el primer pedido posterior a la desactivación. Las demás cuentas NO DEBEN cambiar de comportamiento. Las rutas públicas no se ven afectadas. Al reactivarlo, el empleado PUEDE ingresar de nuevo; las sesiones cerradas NO DEBEN volver a servir.

Motivo: el dueño le quita el acceso al empleado en el momento, sin esperar el vencimiento del token.

#### Escenario: Token vigente en una ruta del panel
- Dado un empleado con un token de acceso sin vencer, al que el dueño desactiva
- Cuando llama a `GET /api/v1/bookings/admin/daily?date=...`
- Entonces responde 401 y no recibe datos

#### Escenario: Token vigente en rutas de cuenta propia
- Dado el mismo empleado desactivado
- Cuando llama a `GET /api/v1/perfil`, `PUT /api/v1/perfil/contrasena`, `POST /api/v1/bookings`, `GET /api/v1/bookings/my-bookings` o `PATCH /api/v1/bookings/:id/cancel`
- Entonces cada una responde 401 y no modifica nada

#### Escenario: Renovación rechazada
- Dado un empleado desactivado con el token de refresco de una sesión previa
- Cuando llama a `POST /api/v1/auth/refresh`
- Entonces responde 401 "La sesión no es válida. Iniciá sesión de nuevo." y no se emiten tokens

#### Escenario: Reactivación
- Dado un empleado desactivado que el dueño reactiva
- Cuando ingresa con su correo y contraseña
- Entonces responde 200 y opera el panel; el token de refresco anterior a la desactivación sigue respondiendo 401

#### Escenario: Ingreso simultáneo con la desactivación
- Dado un ingreso y una desactivación del mismo empleado procesados a la vez
- Cuando terminan los dos
- Entonces el empleado no conserva ninguna sesión que permita renovar

#### Escenario: Otros roles sin cambios
- Dado un jugador o un dueño con sesión
- Cuando se desactiva un empleado de cualquier negocio
- Entonces sus pedidos se comportan como antes

### AUT-040: Matriz de permisos por ruta

El sistema DEBE responder según esta matriz (prefijo `/api/v1`). "Sí" significa que la ruta procesa el pedido sobre el propio negocio (o la propia cuenta) y responde según su requisito. En la columna "Empleado", un permiso entre comillas invertidas significa que la ruta procesa el pedido solo si el empleado tiene ese permiso (AUT-042) y que, sin él, responde 403. Un empleado desactivado o eliminado recibe 401 en todas las filas (AUT-039). Toda ruta que exija sesión DEBE pertenecer a una fila de la matriz.

| Ruta | Dueño | Empleado | Jugador | `SUPER_ADMIN` | Sin sesión |
| --- | --- | --- | --- | --- | --- |
| `POST /admin/courts` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 |
| `PATCH /admin/courts/:id` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 |
| `PUT /admin/courts/:id/horarios` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 |
| `GET /admin/complexes` | Sí | Sí | 403 | 403 | 401 |
| `GET /admin/negocio` | Sí | Sí | 403 | 403 | 401 |
| `GET /bookings/admin/daily` | Sí | Sí | 403 | 403 | 401 |
| `GET /bookings/admin/all` | Sí | `VER_RESERVAS` | 403 | 403 | 401 |
| `POST /bookings/admin/create` | Sí | Sí | 403 | 403 | 401 |
| `PATCH /bookings/admin/:id/status` | Sí | Sí | 403 | 403 | 401 |
| `PUT /bookings/admin/:id/cobro` | Sí | `COBRAR` | 403 | 403 | 401 |
| `DELETE /bookings/admin/:id/cobro` | Sí | `COBRAR` | 403 | 403 | 401 |
| `POST /bookings/admin/bloqueos/vista-previa` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 |
| `POST /bookings/admin/bloqueos` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 |
| `DELETE /bookings/admin/bloqueos/:id` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 |
| `DELETE /bookings/admin/bloqueos/:id/serie` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 |
| `PATCH /admin/negocio` | Sí | 403 | 403 | 403 | 401 |
| `PATCH /admin/tema` | Sí | 403 | 403 | 403 | 401 |
| `GET /admin/politica-cobro` | Sí | 403 | 403 | 403 | 401 |
| `PATCH /admin/politica-cobro` | Sí | 403 | 403 | 403 | 401 |
| `GET /admin/complexes/:id/deposit-percent` | Sí | 403 | 403 | 403 | 401 |
| `PATCH /admin/complexes/:id/deposit-percent` | Sí | 403 | 403 | 403 | 401 |
| `GET /admin/metrics` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 |
| `GET /admin/recaudacion` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 |
| `GET /admin/ocupacion` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 |
| `POST /payments/admin/payments/:paymentId/refund` | Sí | `REEMBOLSAR` | 403 | 403 | 401 |
| `GET /negocio/mercadopago` | Sí | 403 | 403 | 403 | 401 |
| `POST /negocio/mercadopago/conectar` | Sí | 403 | 403 | 403 | 401 |
| `DELETE /negocio/mercadopago` | Sí | 403 | 403 | 403 | 401 |
| `GET /admin/empleados` | Sí | 403 | 403 | 403 | 401 |
| `POST /admin/empleados` | Sí | 403 | 403 | 403 | 401 |
| `PATCH /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 |
| `PUT /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 |
| `DELETE /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 |
| `GET` y `PATCH /perfil`, `PUT /perfil/contrasena` | Sí | Sí | Sí | Sí | 401 |
| `POST /bookings`, `GET /bookings/my-bookings`, `PATCH /bookings/:id/cancel`, `POST /payments/create-preference` | Sí | Sí | Sí | Sí | 401 |
| Rutas de `/plataforma` | 403 | 403 | 403 | Sí | 401 |

Las rutas de reserva y de pago de la tabla exigen sesión. Las vías de invitado son otras rutas (entre ellas `POST /negocios/:slug/bookings` y las de `/public/bookings/:token`), no exigen sesión y quedan fuera de la matriz, según `reservas` y `pagos`.

Motivo: la matriz fija el alcance de cada permiso y permite comprobar ruta por ruta que no quede ninguna sin control.

#### Escenario: Recorrido de la matriz
- Dados un dueño, un jugador, un `SUPER_ADMIN`, un pedido sin token y, para cada ruta que exige un permiso, un empleado sin permisos, uno con solo el permiso de la ruta y uno con todos los demás
- Cuando cada uno llama a cada ruta de la matriz con datos válidos
- Entonces el código es el de su columna: en una ruta con permiso, solo responde sin 403 el empleado que lo tiene (con `REEMBOLSAR`, que incluye `VER_RESERVAS` por AUT-042)

#### Escenario: Empleado en una operación solo del dueño
- Dado un empleado activo con los seis permisos
- Cuando llama a `PATCH /api/v1/admin/tema` o a `GET /api/v1/admin/empleados`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción", sin leer ni modificar datos

#### Escenario: Empleado sin el permiso
- Dado un empleado activo sin `VER_ESTADISTICAS` ni `REEMBOLSAR`
- Cuando llama a `GET /api/v1/admin/metrics` o a `POST /api/v1/payments/admin/payments/:paymentId/refund`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción", sin leer datos ni llamar a Mercado Pago

#### Escenario: Empleado con el permiso
- Dado un empleado activo con `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/metrics` con fechas válidas
- Entonces responde 200 solo con datos de su negocio

#### Escenario: Aislamiento del empleado
- Dado un empleado de A con todos los permisos y recursos de B
- Cuando llama a una ruta permitida con el id de un recurso de B, incluido el reembolso de un pago de B
- Entonces recibe la misma respuesta que para un recurso inexistente (NEG-010) y B no cambia

### AUT-041: Nombre del rol en "Mi Perfil"

"Mi Perfil" (AUT-037) DEBE mostrar el rol de la cuenta, sin permitir editarlo: "Súper admin" para `DUENO`, "Admin" para `EMPLEADO`, "Cliente" para `JUGADOR` y "Plataforma" para `SUPER_ADMIN`. El rótulo "Plataforma" es un supuesto técnico para no confundir esa cuenta con el dueño. El botón "Panel Canchero" NO cambia.

Motivo: en pantalla hay tres roles y la persona debe saber con cuál ingresó.

#### Escenario: Rótulo por rol
- Dadas cuentas `DUENO`, `EMPLEADO`, `JUGADOR` y `SUPER_ADMIN`
- Cuando cada una abre `/perfil`
- Entonces lee "Súper admin", "Admin", "Cliente" y "Plataforma" respectivamente, sin campo para cambiarlo

### AUT-042: Permisos del empleado

Cada cuenta `EMPLEADO` DEBE tener una lista de permisos, sin repetidos, formada solo por estos seis valores:

| Permiso | Etiqueta en pantalla | Qué habilita |
| --- | --- | --- |
| `COBRAR` | "Cobrar" | Registrar, cambiar y borrar cobros en el lugar |
| `BLOQUEAR_TURNOS` | "Bloquear turnos" | Bloquear y liberar turnos |
| `VER_RESERVAS` | "Ver todas las reservas" | El historial ("Todas las Reservas") |
| `ADMINISTRAR_CANCHAS` | "Administrar canchas y horarios" | Alta, edición, precios, horarios, activar y desactivar canchas |
| `VER_ESTADISTICAS` | "Ver estadísticas y recaudación" | Métricas, recaudación, ocupación y tarjetas de resumen |
| `REEMBOLSAR` | "Reembolsar pagos" | Devolver pagos en línea |

Sin ningún permiso, todo empleado activo DEBE poder ver la agenda del día, cargar, cancelar, marcar y desmarcar turnos como jugados, consultar las canchas y los datos de su negocio, y usar "Mi Perfil". La configuración del negocio (datos, política de cobro y seña, Mercado Pago, tema y empleados) DEBE ser siempre solo del `DUENO`: ningún permiso la concede. El dueño DEBE poder siempre todo, sin permisos guardados.

`REEMBOLSAR` DEBE exigir `VER_RESERVAS`. Una lista con un valor desconocido, un valor repetido o `REEMBOLSAR` sin `VER_RESERVAS` DEBE responder 400 con la lista `errors` que indica `permisos`, sin guardar nada. La lista vacía es válida. La base de datos DEBE rechazar una lista no vacía en una cuenta que no sea `EMPLEADO`. Las cuentas `EMPLEADO` que existan al aplicar el cambio DEBEN quedar con `COBRAR`, `BLOQUEAR_TURNOS`, `VER_RESERVAS` y `ADMINISTRAR_CANCHAS`.

Un cambio de permisos DEBE regir desde el siguiente pedido del empleado, también con un token de acceso emitido antes, y NO DEBE cerrar sus sesiones. Un pedido sin el permiso necesario DEBE responder 403 con "No tienes los permisos necesarios para realizar esta acción", sin leer ni modificar datos del negocio. La correspondencia entre rutas y permisos es la de AUT-040.

Motivo: el dueño elige a qué accede cada empleado.

#### Escenario: Empleado sin permisos
- Dado un empleado activo con la lista vacía
- Cuando consulta la agenda del día, carga un turno, lo cancela y abre su perfil
- Entonces cada pedido se procesa, y el historial, los cobros, los bloqueos, las canchas, las estadísticas y los reembolsos responden 403

#### Escenario: Quitar un permiso con un token vigente
- Dado un empleado con `COBRAR` y un token de acceso sin vencer
- Cuando el dueño le quita `COBRAR` y el empleado llama a `PUT /api/v1/bookings/admin/:id/cobro`
- Entonces responde 403, no se registra el cobro y su sesión sigue vigente

#### Escenario: Sumar un permiso con un token vigente
- Dado un empleado sin `VER_RESERVAS` y con un token de acceso sin vencer
- Cuando el dueño le concede `VER_RESERVAS` y el empleado llama a `GET /api/v1/bookings/admin/all`
- Entonces responde 200

#### Escenario: Reembolsar sin ver las reservas
- Dado el dueño de A
- Cuando envía `permisos` con `REEMBOLSAR` y sin `VER_RESERVAS`, en un alta o en una edición
- Entonces responde 400 con `errors` que indica `permisos` y no guarda nada

#### Escenario: Valor desconocido o repetido
- Dado el dueño de A
- Cuando envía `permisos` con `CONFIGURAR`, o con `COBRAR` dos veces
- Entonces responde 400 con `errors` que indica `permisos` y no guarda nada

#### Escenario: Permisos en otro rol
- Dado un intento directo en la base de guardar permisos en una cuenta `DUENO`, `JUGADOR` o `SUPER_ADMIN`
- Cuando se ejecuta
- Entonces la base lo rechaza

#### Escenario: Empleados anteriores
- Dado un empleado creado antes del cambio
- Cuando se aplica la migración
- Entonces queda con `COBRAR`, `BLOQUEAR_TURNOS`, `VER_RESERVAS` y `ADMINISTRAR_CANCHAS`, sin `VER_ESTADISTICAS` ni `REEMBOLSAR`

## MODIFICADO

### AUT-004: Inicio de sesión

El sistema DEBE permitir iniciar sesión con `POST /api/v1/auth/login` y cuerpo `{ email, password }`, y DEBE responder 200 con `{ user: { id, email, firstName, lastName, role }, accessToken, refreshToken }`. El `email` se normaliza igual que en el registro y `password` solo debe ser no vacía. Un `EMPLEADO` desactivado NO DEBE obtener sesión ni tokens (AUT-005, AUT-039); el estado de la cuenta se lee bajo el mismo bloqueo que la desactivación.

Motivo: el empleado desactivado no vuelve a ingresar.
(Previously: toda cuenta con credenciales correctas obtenía sesión.)

#### Escenario: Credenciales correctas

- Dado un usuario registrado
- Cuando envía su correo y su contraseña correcta
- Entonces responde 200 con el usuario, un `accessToken` y un `refreshToken`

#### Escenario: Cuerpo inválido

- Dado un cuerpo con correo mal formado o `password` vacía
- Cuando se envía el inicio de sesión
- Entonces responde 400 con la lista `errors`

#### Escenario: Empleado activo

- Dado un empleado activo
- Cuando ingresa con sus credenciales
- Entonces responde 200 con `user.role` `EMPLEADO`

### AUT-005: Mensaje uniforme ante credenciales inválidas

El sistema DEBE responder 401 con detalle "Credenciales inválidas" tanto si el correo no existe como si la contraseña es incorrecta, sin distinguir el motivo. Solo cuando la contraseña es correcta y la cuenta es de un `EMPLEADO` desactivado DEBE responder 401 con detalle "Tu cuenta está desactivada. Consulta con el dueño del negocio.".

Motivo: quien conoce su contraseña necesita saber por qué no entra; quien no la conoce no aprende nada de la cuenta.
(Previously: había un único mensaje para todo rechazo.)

#### Escenario: Correo inexistente

- Dado un correo que no está registrado
- Cuando se intenta iniciar sesión
- Entonces responde 401 "Credenciales inválidas"

#### Escenario: Contraseña incorrecta

- Dado un usuario registrado
- Cuando envía una contraseña incorrecta
- Entonces responde 401 "Credenciales inválidas"

#### Escenario: Desactivado con contraseña correcta

- Dado un empleado desactivado
- Cuando envía su correo y su contraseña correcta
- Entonces responde 401 "Tu cuenta está desactivada. Consulta con el dueño del negocio.", el formulario muestra ese texto y no se crea sesión

#### Escenario: Desactivado con contraseña incorrecta

- Dado un empleado desactivado
- Cuando envía una contraseña incorrecta
- Entonces responde 401 "Credenciales inválidas"

### AUT-006: Contenido y vigencia del token de acceso

El sistema DEBE emitir el `accessToken` como JWT firmado con HS256 con el secreto de `JWT_SECRET`, con una carga que contiene como mínimo `userId` y `role` (uno de `SUPER_ADMIN`, `DUENO`, `EMPLEADO` o `JUGADOR`) y vigencia de 15 minutos. El token de un `DUENO` y el de un `EMPLEADO` DEBEN identificar su negocio. Vencido el token de acceso, se obtiene uno nuevo mediante la renovación de la sesión (AUT-017).

Motivo: el empleado opera su negocio con el negocio que sale de su token.
(Previously: los roles eran `SUPER_ADMIN`, `DUENO` y `JUGADOR`.)

#### Escenario: Token emitido

- Dado un registro, inicio de sesión o renovación exitosos
- Cuando se decodifica el `accessToken`
- Entonces el encabezado indica `HS256`, la carga contiene `userId` y `role`, y vence a los 15 minutos

#### Escenario: Rol del token

- Dados un jugador, un dueño, un empleado y un `SUPER_ADMIN` que inician sesión
- Cuando se decodifican sus `accessToken`
- Entonces sus `role` son `JUGADOR`, `DUENO`, `EMPLEADO` y `SUPER_ADMIN` respectivamente

### AUT-008: Verificación del token en rutas protegidas

El sistema DEBE exigir el encabezado `Authorization: Bearer <token>` en las rutas protegidas y DEBE responder 401 si falta o no usa el esquema `Bearer` (mensaje "Token no proporcionado o inválido."), o si el token es inválido o está vencido (mensaje "Token inválido o expirado."). Cuando es válido, DEBE exponer `{ userId, role }` como `req.user`. Solo se acepta el algoritmo HS256. Además, el token de un `EMPLEADO` desactivado DEBE rechazarse con 401 aunque sea válido (AUT-039).

Motivo: un token válido ya no alcanza para un empleado desactivado.
(Previously: bastaba un token válido.)

#### Escenario: Token válido

- Dado un token emitido por la aplicación
- Cuando se llama a `GET /api/v1/bookings/my-bookings`
- Entonces responde 200

#### Escenario: Sin token

- Dado un pedido sin encabezado `Authorization`
- Cuando se llama a una ruta protegida
- Entonces responde 401

#### Escenario: Token con otro algoritmo o sin firma

- Dado un token firmado con HS512 o con algoritmo `none`
- Cuando se llama a una ruta protegida
- Entonces responde 401

### AUT-009: Control de acceso por rol

El sistema DEBE permitir el acceso a las rutas restringidas solo a los roles permitidos, y DEBE responder 403 con "No tienes los permisos necesarios para realizar esta acción" a un usuario autenticado con otro rol. Si no hay usuario en la petición, DEBE responder 401 con "Usuario no autenticado". Cada ruta bajo `/api/v1/admin` exige el rol `DUENO` o, cuando la matriz de AUT-040 la concede al personal, `DUENO` o `EMPLEADO` con el permiso que esa fila indique (AUT-042). Las operaciones de plataforma (alta de negocio, NEG-007) exigen el rol `SUPER_ADMIN`. Un token cuyo rol sea un valor anterior (`USER` o `ADMIN`) NO DEBE conceder acceso a ninguna ruta restringida por rol.

Motivo: el control deja de ser uno solo para todo `/api/v1/admin`. Además, el escenario del token con un rol anterior se corrige de 403 a 401, que es lo que ya hace el sistema: la verificación del token rechaza un rol desconocido antes de evaluar permisos (AUT-008).
(Previously: todas las rutas bajo `/api/v1/admin` exigían el rol `DUENO`, y el escenario del token con un rol anterior indicaba 403.)

#### Escenario: Usuario sin rol suficiente

- Dado un token con rol `JUGADOR`
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 403

#### Escenario: Dueño

- Dado un token con rol `DUENO`
- Cuando llama a `GET /api/v1/admin/metrics` con fechas válidas
- Entonces responde 200

#### Escenario: Empleado según la ruta

- Dado un token de un empleado activo sin `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/complexes` y a `GET /api/v1/admin/metrics`
- Entonces la primera responde 200 y la segunda 403

#### Escenario: SUPER_ADMIN en rutas de dueño

- Dado un token con rol `SUPER_ADMIN`
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 403

#### Escenario: Dueño en rutas de plataforma

- Dado un token con rol `DUENO` o `EMPLEADO`
- Cuando llama a la operación de alta de negocio
- Entonces responde 403

#### Escenario: Sin token en ruta de administración

- Dado un pedido sin token
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 401

#### Escenario: Token con rol anterior

- Dado un token válido con rol `ADMIN` emitido antes del cambio
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 401 "Token inválido o expirado." y el usuario debe iniciar sesión de nuevo para obtener un token con el rol `DUENO`

### AUT-012: Sesión en el cliente

El frontend DEBE guardar el `accessToken`, el `refreshToken` y el `user` en `localStorage` (`token`, `refreshToken` y `user`) al iniciar sesión o registrarse, restaurarlos al cargar la aplicación y borrarlos al cerrar sesión. Si la restauración falla, falta el `refreshToken`, o el rol guardado no es uno de los vigentes (`SUPER_ADMIN`, `DUENO`, `EMPLEADO` o `JUGADOR`), DEBE limpiar las tres claves y quedar sin sesión. El estado `isAuthenticated` depende de que haya una sesión guardada con `refreshToken` y un `user` válido, y NO DEBE depender solo del token de acceso: un token de acceso vencido no la termina.

Tras iniciar sesión o registrarse, DEBE volver a la ubicación de origen y, si no la hay, a `/`. Es ubicación de origen la ruta protegida desde la que fue redirigido a `/login`, o la página donde estaba al pulsar "Iniciar Sesión" o "Crear cuenta" en la barra de navegación (por ejemplo, `/<slug>`). Al pasar entre `/login` y `/registro`, por los enlaces cruzados o por los botones de la barra, DEBE conservarse la ubicación de origen recibida. `/login` y `/registro` NO DEBEN ser destino. Un cierre voluntario NO DEBE dejar la página donde se cerró como ubicación de origen en esa pestaña (AUT-026): el ingreso o registro hecho desde la pantalla a la que lleva el cierre DEBE navegar a `/`; una redirección o un clic en la barra posteriores, hechos desde otra página, fijan un origen nuevo.

Motivo: la sesión de un empleado debe conservarse al recargar.
(Previously: los roles vigentes eran `SUPER_ADMIN`, `DUENO` y `JUGADOR`.)

#### Escenario: Inicio de sesión

- Dado un usuario que abre `/login` directamente, con credenciales válidas
- Cuando envía el formulario
- Entonces se guardan los dos tokens y el usuario, y navega a `/`

#### Escenario: Vuelta a la página de origen

- Dado un visitante sin sesión que abrió `/mis-reservas` y fue redirigido a `/login`
- Cuando inicia sesión
- Entonces navega a `/mis-reservas`

#### Escenario: Ingreso desde la barra en la página de un negocio

- Dado un visitante sin sesión en `/<slug>`
- Cuando pulsa "Iniciar Sesión" en la barra e inicia sesión
- Entonces navega a `/<slug>`

#### Escenario: Registro desde la barra en la página de un negocio

- Dado un visitante sin sesión en `/<slug>`
- Cuando pulsa "Crear cuenta" en la barra y se registra
- Entonces navega a `/<slug>` con sesión

#### Escenario: Registro abierto directamente

- Dado un visitante que abre `/registro` directamente
- Cuando se registra
- Entonces navega a `/`

#### Escenario: El origen se conserva entre ingreso y registro

- Dado un visitante que llegó a `/login` con `/mis-reservas` o `/<slug>` como origen
- Cuando pasa a `/registro` (y, si quiere, vuelve a `/login`) por los enlaces o la barra, y se registra o inicia sesión
- Entonces navega a ese origen y no a `/login` ni a `/registro`

#### Escenario: Ingreso después de un cierre voluntario

- Dado un usuario que cerró sesión estando en `/mis-reservas` o en `/admin`
- Cuando ingresa o se registra en esa misma pestaña desde la pantalla a la que lo llevó el cierre, con el mismo usuario o con otro
- Entonces navega a `/`

#### Escenario: Nueva redirección después de un cierre voluntario

- Dado un visitante que cerró sesión y después abre `/mis-reservas` sin sesión, por lo que es redirigido a `/login`
- Cuando inicia sesión
- Entonces navega a `/mis-reservas`

#### Escenario: Credenciales inválidas

- Dado un usuario en `/login`
- Cuando el servidor responde con error
- Entonces el formulario muestra `detail` de la respuesta o, si falta, "Error al iniciar sesión. Verifique sus credenciales."

#### Escenario: Fallo de red

- Dado un error que no es de Axios
- Cuando falla el inicio de sesión
- Entonces muestra "Ocurrió un error inesperado al conectar con el servidor."

#### Escenario: Sesión guardada con un rol anterior

- Dado un `localStorage` con un `user` cuyo `role` es `ADMIN` o `USER`
- Cuando se carga la aplicación
- Entonces se limpian `token`, `refreshToken` y `user` y no hay sesión

#### Escenario: Sesión de un empleado

- Dado un `localStorage` con una sesión cuyo `user.role` es `EMPLEADO`
- Cuando se carga la aplicación
- Entonces la sesión se conserva

#### Escenario: Sesión anterior sin token de refresco

- Dado un `localStorage` con `token` y `user` válidos pero sin `refreshToken`
- Cuando se carga la aplicación
- Entonces se limpian los datos guardados y no hay sesión

#### Escenario: Token de acceso vencido al cargar

- Dada una sesión guardada con `refreshToken` y un token de acceso vencido
- Cuando se carga la aplicación
- Entonces el usuario sigue con sesión y la primera petición que responda 401 la renueva (AUT-013)

### AUT-014: Rutas protegidas en el frontend

El frontend DEBE redirigir a `/login` (conservando la ubicación de origen) a quien no tenga sesión en las rutas envueltas por `ProtectedRoute`, y DEBE redirigir a `/` a quien no tenga el rol requerido. `/perfil` exige sesión, de cualquier rol; `/mis-reservas` exige sesión de cualquier rol salvo `EMPLEADO`, a quien DEBE redirigir a `/`; y `/admin` exige el rol `DUENO` o `EMPLEADO`.

Motivo: el empleado usa el panel, y en "Mis reservas" vería los turnos que cargó para clientes con una cancelación inmediata. Se quita la frase sobre comparar el rol sin distinguir mayúsculas: el frontend compara de forma exacta y descarta una sesión guardada con otra escritura del rol (AUT-012), de modo que esa regla no se puede observar.
(Previously: `/admin` exigía el rol `DUENO` y `/mis-reservas` admitía cualquier rol.)

#### Escenario: Sin sesión

- Dado un visitante sin sesión
- Cuando abre `/mis-reservas`
- Entonces es redirigido a `/login`

#### Escenario: Rol insuficiente

- Dado un usuario con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando abre `/admin`
- Entonces es redirigido a `/`

#### Escenario: Dueño

- Dado un usuario con rol `DUENO`
- Cuando abre `/admin`
- Entonces ve el panel de su negocio

#### Escenario: Empleado

- Dado un usuario con rol `EMPLEADO`
- Cuando abre `/admin`
- Entonces ve el panel de su negocio con las pestañas de ADM-067

#### Escenario: Empleado en "Mis reservas"

- Dado un usuario con rol `EMPLEADO`
- Cuando escribe `/mis-reservas` en la barra de direcciones
- Entonces es redirigido a `/` sin que se pidan sus reservas

#### Escenario: Visitante en el perfil

- Dado un visitante sin sesión
- Cuando abre `/perfil`, es redirigido a `/login` e inicia sesión
- Entonces vuelve a `/perfil`

#### Escenario: Perfil para todos los roles

- Dados un jugador, un dueño, un empleado y un `SUPER_ADMIN` con sesión
- Cuando abren `/perfil`
- Entonces cada uno ve su propio perfil

### AUT-015: Roles del sistema y vínculo con el negocio

El sistema DEBE reconocer exactamente cuatro roles: `SUPER_ADMIN` (plataforma), `DUENO` (dueño de un negocio), `EMPLEADO` (empleado de un negocio) y `JUGADOR` (cuenta global de jugador). Los valores anteriores `USER` y `ADMIN` DEJAN de existir: `USER` pasa a `JUGADOR` y `ADMIN` pasa a `DUENO`, en la base, en los tokens emitidos, en las respuestas y en las rutas protegidas. Una cuenta `DUENO` o `EMPLEADO` DEBE estar vinculada a exactamente un negocio (NEG-009); `JUGADOR` y `SUPER_ADMIN` no tienen negocio. Toda operación del personal DEBE actuar sobre el negocio de su cuenta, sin aceptar un negocio enviado por el cliente. Las menciones de `USER` y `ADMIN` que permanezcan en las demás specs vigentes se leen como `JUGADOR` y `DUENO`.

Motivo: el negocio puede tener otras personas con acceso limitado.
(Previously: había exactamente tres roles y solo `DUENO` tenía negocio.)

#### Escenario: Roles disponibles
- Dado el sistema tras el cambio
- Cuando se consultan los roles de las cuentas existentes
- Entonces solo hay cuentas con rol `SUPER_ADMIN`, `DUENO`, `EMPLEADO` o `JUGADOR`

#### Escenario: Dueño con su negocio
- Dada una cuenta `DUENO` o `EMPLEADO`
- Cuando opera sobre el panel
- Entonces actúa solo sobre el negocio al que está vinculada, sin importar valores de negocio enviados en la petición

#### Escenario: Renombre de los roles previos
- Dadas cuentas con rol `USER` y `ADMIN` previas al cambio
- Cuando se aplica la migración
- Entonces las primeras quedan como `JUGADOR` y las segundas como `DUENO` (NEG-011)

### AUT-016: Sesión y token de refresco

El sistema DEBE crear una sesión nueva en cada registro o inicio de sesión exitoso y entregar un token de refresco opaco e impredecible asociado a ella. El sistema DEBE guardar del token de refresco únicamente su hash SHA-256: el valor en claro NO DEBE persistirse ni escribirse en los logs. Cada sesión es independiente de las demás sesiones del mismo usuario, con estas únicas excepciones: el máximo de sesiones activas (crear una sesión PUEDE cerrar la de última actividad más antigua, AUT-030); el cambio de la contraseña propia, que cierra las demás sesiones (AUT-035); y, para un empleado, la desactivación (NEG-037), la contraseña nueva puesta por el dueño (NEG-039) y la eliminación de la cuenta (NEG-040), que cierran todas las suyas. Al borrarse un usuario DEBEN borrarse sus sesiones y tokens de refresco.

Motivo: desactivar o eliminar un empleado, o ponerle otra contraseña, le quita todas las sesiones.
(Previously: las excepciones eran el máximo de sesiones activas y el cambio de contraseña.)

#### Escenario: Solo se guarda el hash
- Dado un inicio de sesión exitoso
- Cuando se consulta lo guardado en la base
- Entonces existe el hash del token de refresco y en ningún campo figura el valor en claro

#### Escenario: Sesiones independientes
- Dado un usuario que inició sesión en dos dispositivos
- Cuando cierra la sesión en uno de ellos
- Entonces el token de refresco del otro sigue permitiendo renovar

#### Escenario: Credenciales inválidas
- Dado un intento de inicio de sesión con contraseña incorrecta
- Cuando el sistema responde 401
- Entonces no se crea ninguna sesión ni se entrega un token de refresco

#### Escenario: Usuario borrado
- Dado un usuario con una sesión vigente
- Cuando se borra el usuario
- Entonces se borran sus sesiones y tokens de refresco, y renovar con su token responde 401

#### Escenario: El cambio de contraseña cierra las demás
- Dado un usuario que inició sesión en dos dispositivos
- Cuando cambia la contraseña en uno de ellos
- Entonces ese sigue renovando y el token de refresco del otro responde 401

#### Escenario: La desactivación cierra todas
- Dado un empleado que inició sesión en dos dispositivos
- Cuando el dueño lo desactiva
- Entonces los tokens de refresco de ambos responden 401

#### Escenario: La contraseña puesta por el dueño cierra todas
- Dado un empleado que inició sesión en dos dispositivos
- Cuando el dueño guarda una contraseña nueva para él
- Entonces los tokens de refresco de ambos responden 401

#### Escenario: La eliminación cierra todas
- Dado un empleado que inició sesión en dos dispositivos
- Cuando el dueño elimina su cuenta
- Entonces los tokens de refresco de ambos responden 401

### AUT-017: Renovación de la sesión

El sistema DEBE permitir renovar una sesión con `POST /api/v1/auth/refresh` y cuerpo `{ refreshToken }`, sin exigir el encabezado `Authorization`. Cuando el token de refresco es aceptado (AUT-018 a AUT-021), DEBE responder 200 con `{ user, accessToken, refreshToken }`: `user` con la misma forma que en el inicio de sesión (`{ id, email, firstName, lastName, role }`, sin `passwordHash`), un `accessToken` nuevo (AUT-006) y un `refreshToken` nuevo, distinto del recibido. El `user`, y el rol y el negocio del nuevo `accessToken`, DEBEN leerse de los datos actuales del usuario, no del token anterior. La renovación NO DEBE exigir que el negocio del dueño o del empleado esté activo: se comporta igual que el inicio de sesión. Todo rechazo de un token de refresco (desconocido, invalidado, reutilizado, de una sesión revocada o vencida, de un usuario borrado o de un empleado desactivado) DEBE responder 401 con detalle "La sesión no es válida. Iniciá sesión de nuevo.", sin distinguir el motivo. Un cuerpo sin `refreshToken`, o con un valor vacío o que no sea texto, DEBE responder 400 con la lista `errors`.

Motivo: un empleado desactivado no puede renovar.
(Previously: la renovación no consideraba el estado de la cuenta.)

#### Escenario: Renovación exitosa
- Dada una sesión vigente cuyo token de refresco no fue usado
- Cuando se envía la renovación sin encabezado `Authorization`
- Entonces responde 200 con el `user` (sin `passwordHash`), un `accessToken` nuevo y un `refreshToken` distinto del enviado

#### Escenario: Cambio de rol o de negocio
- Dado un usuario cuyo rol o negocio cambió en la base después de iniciar sesión
- Cuando renueva su sesión
- Entonces el `user.role` de la respuesta refleja el rol actual y el `accessToken` nuevo refleja el rol y el negocio actuales

#### Escenario: Dueño de un negocio inactivo
- Dado un dueño con una sesión vigente cuyo negocio está inactivo
- Cuando renueva su sesión
- Entonces responde 200, igual que respondería su inicio de sesión

#### Escenario: Token desconocido
- Dado un valor de token de refresco que el sistema nunca emitió
- Cuando se envía la renovación
- Entonces responde 401 "La sesión no es válida. Iniciá sesión de nuevo."

#### Escenario: Cuerpo inválido
- Dado un cuerpo sin `refreshToken`
- Cuando se envía la renovación
- Entonces responde 400 con la lista `errors`

### AUT-032: Consulta del perfil propio

El sistema DEBE permitir a un usuario autenticado, de cualquier rol (`JUGADOR`, `DUENO`, `EMPLEADO` o `SUPER_ADMIN`), consultar sus datos con `GET /api/v1/perfil`, y DEBE responder 200 con exactamente `{ id, email, firstName, lastName, phone, role, permisos }`. `phone` es el valor guardado, sin transformarlo, o `null` si la cuenta no tiene teléfono. `permisos` es la lista vigente de permisos de un `EMPLEADO` (AUT-042), leída en ese pedido; para `DUENO`, `JUGADOR` y `SUPER_ADMIN` es una lista vacía, sin que eso limite al dueño. La respuesta NO DEBE incluir `passwordHash` ni datos de otra cuenta. El usuario DEBE ser siempre el del token de acceso: ningún identificador enviado por el cliente DEBE tener efecto. Sin token, o con uno inválido o vencido, o de un empleado desactivado (AUT-039), DEBE responder 401 (AUT-008). Si el usuario del token ya no existe, `GET /api/v1/perfil`, `PATCH /api/v1/perfil` y `PUT /api/v1/perfil/contrasena` DEBEN responder 401 con detalle "La sesión no es válida. Iniciá sesión de nuevo." sin modificar nada. El teléfono y los permisos NO DEBEN agregarse al `user` del registro, del ingreso ni de la renovación.

Motivo: el empleado consulta su perfil y el panel conoce sus accesos.
(Previously: los roles eran `JUGADOR`, `DUENO` y `SUPER_ADMIN`, y la respuesta no tenía `permisos`.)

#### Escenario: Cada rol obtiene su perfil
- Dados un jugador, un dueño, un empleado y un `SUPER_ADMIN` con sesión
- Cuando cada uno llama a `GET /api/v1/perfil`
- Entonces cada uno responde 200 con sus propios `id`, `email`, `firstName`, `lastName`, `phone`, `role` y `permisos`, sin `passwordHash`

#### Escenario: Permisos en el perfil
- Dados un empleado con `COBRAR` y `VER_RESERVAS`, un empleado sin permisos y un dueño
- Cuando cada uno consulta su perfil
- Entonces reciben `permisos` con `COBRAR` y `VER_RESERVAS`, vacío y vacío respectivamente

#### Escenario: Cuenta sin teléfono
- Dada una cuenta sin teléfono guardado
- Cuando consulta su perfil
- Entonces responde 200 con `phone` `null`

#### Escenario: Teléfono antiguo sin normalizar
- Dada una cuenta con el teléfono guardado `+5492604998877`
- Cuando consulta su perfil
- Entonces responde 200 con `phone` `+5492604998877`

#### Escenario: Sin token
- Dado un pedido sin encabezado `Authorization`
- Cuando se llama a `GET /api/v1/perfil`
- Entonces responde 401

#### Escenario: Identificador de otro usuario
- Dados los usuarios A y B
- Cuando A llama a `GET /api/v1/perfil` agregando el identificador de B en la dirección
- Entonces responde con los datos de A o 404, y nunca con los de B

#### Escenario: Usuario borrado con el token todavía vigente
- Dado un token de acceso vigente de un usuario que se borró
- Cuando llama a `GET /api/v1/perfil`
- Entonces responde 401 con detalle "La sesión no es válida. Iniciá sesión de nuevo."

#### Escenario: La forma del usuario de la sesión no cambia
- Dado un usuario con teléfono
- Cuando inicia sesión o renueva su sesión
- Entonces el `user` de la respuesta tiene solo `id`, `email`, `firstName`, `lastName` y `role`

### AUT-033: Edición del nombre, el apellido y el teléfono

El sistema DEBE permitir a un usuario autenticado, de cualquier rol, editar sus datos con `PATCH /api/v1/perfil` y cuerpo `{ firstName, lastName, phone }`, los tres obligatorios, sin pedir la contraseña. `firstName`, `lastName` y `phone` DEBEN cumplir las reglas del registro (AUT-002): nombre y apellido se recortan y tienen de 2 a 100 caracteres; el teléfono se normaliza, tiene de 8 a 15 dígitos y se guarda normalizado. Con datos válidos DEBE responder 200 con el perfil actualizado, con la forma de AUT-032. Un valor ausente, nulo, vacío o inválido DEBE responder 400 con la lista `errors` (`field` y `message`, con `field` igual a `firstName`, `lastName` o `phone`) y NO DEBE modificar ningún dato. La regla del teléfono rige para todos los roles: no se puede vaciar ni guardar otro dato sin un teléfono válido. Cualquier otro campo del cuerpo (entre ellos `email`, `role`, `negocioId`, `id`, `userId`, `password` y `passwordHash`) NO DEBE tener efecto. La edición NO DEBE modificar otras cuentas, cerrar sesiones ni cambiar tokens. No se guarda una copia de los datos anteriores: las reservas con cuenta, también las pasadas, DEBEN mostrar los datos actuales; las reservas de invitado conservan los suyos.

Motivo: el empleado edita sus propios datos.
(Previously: la regla del teléfono se enunciaba para "los tres roles".)

#### Escenario: Edición válida
- Dado un jugador con sesión
- Cuando envía `firstName` "  Ana  ", `lastName` "Pérez" y `phone` "+54 9 11 5555-1234"
- Entonces responde 200 con `firstName` "Ana", `lastName` "Pérez" y `phone` "5491155551234", y eso queda guardado

#### Escenario: Teléfono obligatorio en todos los roles
- Dados un jugador, un dueño, un empleado y un `SUPER_ADMIN`
- Cuando cada uno envía nombre y apellido válidos sin `phone`, con `phone` `null`, con `phone` "" o con `phone` "abc"
- Entonces responde 400 con `errors` que indica `phone` y no cambia ningún dato

#### Escenario: Teléfono con pocos o demasiados dígitos
- Dado un usuario con sesión
- Cuando envía un `phone` de 5 dígitos o de 16 dígitos
- Entonces responde 400 con `errors` que indica `phone` ("phone debe tener entre 8 y 15 dígitos") y no cambia ningún dato

#### Escenario: Nombre o apellido inválido
- Dado un usuario con sesión
- Cuando envía un `firstName` o un `lastName` ausente, formado por espacios, de 1 carácter o de 101 caracteres
- Entonces responde 400 con `errors` que indica el campo y no cambia ningún dato, tampoco el teléfono enviado

#### Escenario: Campos ajenos ignorados
- Dados los usuarios A (jugador) y B
- Cuando A envía datos válidos junto con `email`, `role` `SUPER_ADMIN`, `negocioId` y el `id` de B
- Entonces responde 200, cambian solo el nombre, el apellido y el teléfono de A, y B no cambia

#### Escenario: Sin token
- Dado un pedido sin token de acceso
- Cuando llama a `PATCH /api/v1/perfil`
- Entonces responde 401 y no cambia nada

#### Escenario: Cuenta sin teléfono
- Dado un dueño sin teléfono guardado
- Cuando envía solo un cambio de nombre, sin `phone`
- Entonces responde 400 con `errors` que indica `phone`
- Y cuando lo envía con un teléfono válido responde 200 y queda guardado

#### Escenario: Una cuenta sin teléfono usa el resto del sistema
- Dada una cuenta sin teléfono
- Cuando inicia sesión, consulta su perfil y cambia su contraseña (AUT-034)
- Entonces las tres operaciones funcionan sin pedir el teléfono

#### Escenario: Teléfono antiguo válido
- Dada una cuenta con el teléfono guardado `+5492604998877`
- Cuando envía ese mismo valor en `phone` junto con un nombre nuevo
- Entonces responde 200 y el teléfono queda guardado como `5492604998877`

#### Escenario: Teléfono antiguo inválido
- Dada una cuenta cuyo teléfono guardado no cumple las reglas
- Cuando envía ese mismo valor en `phone`
- Entonces responde 400 con `errors` que indica `phone` y no cambia nada

#### Escenario: Las reservas anteriores muestran los datos actuales
- Dado un jugador con una reserva ya jugada en un negocio
- Cuando cambia su nombre y su teléfono
- Entonces el personal del negocio ve los datos nuevos en esa reserva, y las reservas de invitado del negocio no cambian
