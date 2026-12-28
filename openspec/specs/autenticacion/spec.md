# Spec: autenticacion

## Propósito

Describe el comportamiento vigente (multi-tenant) de la identidad de los usuarios: registro, inicio de sesión con token JWT, verificación del token en rutas protegidas, control de acceso por rol (`JUGADOR`, `DUENO`, `EMPLEADO` y `SUPER_ADMIN`), límite de intentos y manejo de la sesión en el frontend. Las reglas de cada recurso protegido se documentan en la spec de su dominio. El `EMPLEADO` opera su negocio con los accesos que el dueño le marca (AUT-042) y pierde el acceso en el momento al desactivarse o eliminarse (AUT-039).

## Requisitos

### AUT-001: Registro de usuario

El sistema DEBE permitir registrar un usuario con `POST /api/v1/auth/register` y cuerpo `{ email, password, firstName, lastName, phone }`, y DEBE responder 201 con `{ user: { id, email, firstName, lastName, role, createdAt }, accessToken, refreshToken }`. El usuario creado recibe siempre el rol `JUGADOR`: el registro NO DEBE crear cuentas `DUENO` ni `SUPER_ADMIN`, y el cuerpo NO DEBE poder fijar el rol ni el negocio. Un correo ya registrado DEBE responder 409 con detalle "El correo electrónico ya se encuentra en uso", también cuando los registros con ese correo llegan a la vez: queda una sola cuenta.

Motivo: el teléfono pasa a ser obligatorio y dos registros simultáneos con el mismo correo respondían 500 al segundo.
(Previously: `phone` era opcional en el cuerpo y no se definía el resultado de registros simultáneos.)

#### Escenario: Registro exitoso

- Dado un correo que no está registrado y datos válidos
- Cuando se envía el registro
- Entonces responde 201 con el usuario (sin `passwordHash`), un `accessToken` y un `refreshToken`, y el rol es `JUGADOR`

#### Escenario: Correo ya registrado

- Dado un usuario existente con el mismo correo
- Cuando se envía el registro con ese correo
- Entonces responde 409 con detalle "El correo electrónico ya se encuentra en uso" y no se crea otro usuario

#### Escenario: Registros simultáneos con el mismo correo

- Dado un correo que no está registrado
- Cuando llegan a la vez dos registros válidos con ese correo
- Entonces uno responde 201 y el otro 409 con detalle "El correo electrónico ya se encuentra en uso"
- Y queda una sola cuenta con ese correo

#### Escenario: Intento de fijar el rol

- Dado un cuerpo de registro válido con un campo `role` igual a `DUENO` o `SUPER_ADMIN`
- Cuando se envía el registro
- Entonces el usuario creado tiene rol `JUGADOR` y ningún negocio

### AUT-002: Validación de los datos de registro

El sistema DEBE recortar los espacios de los extremos de `email`, `firstName` y `lastName` antes de validarlos, y normalizar `email` a minúsculas. DEBE rechazar con 400 los registros que incumplan estas reglas: `email` con formato válido y de como máximo 255 caracteres; `password` de al menos 8 caracteres, con al menos una mayúscula y al menos un número, y de como máximo 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres; `phone` obligatorio, con el formato del teléfono de invitado (RES-024): tras quitar espacios, guiones, paréntesis y un `+` inicial, solo dígitos y entre 8 y 15 de ellos. DEBE guardar `phone` normalizado (solo dígitos). Un rechazo DEBE incluir la lista `errors` (`field` y `message`) y NO DEBE crear el usuario; los errores del teléfono DEBEN nombrar el campo `phone`, no `guestPhone`. Las reglas de la contraseña se aplican al crearla; el inicio de sesión (AUT-004) NO DEBE limitar su longitud.

Motivo: un valor largo respondía 500, un nombre formado por espacios se guardaba vacío, el teléfono no tenía validación y la contraseña no tenía máximo, aunque el hash solo usa los primeros 72 bytes.
(Previously: sin máximos de longitud; el recorte no precedía a la validación; `phone` era opcional y sin validación.)

#### Escenario: Contraseña débil

- Dado un cuerpo con `password: "abcdefgh"`
- Cuando se envía el registro
- Entonces responde 400 con la lista `errors` (campo y mensaje) y no se consulta ni crea el usuario

#### Escenario: Correo normalizado

- Dado un cuerpo con `email: "  Juan@Example.COM "` y el resto válido
- Cuando se envía el registro
- Entonces el correo se busca y se guarda como `juan@example.com`

#### Escenario: Nombre formado por espacios

- Dado un cuerpo con `firstName` o `lastName` igual a "  " o a " a "
- Cuando se envía el registro
- Entonces responde 400 con `errors` que indica el campo y no se crea el usuario

#### Escenario: Longitudes máximas

- Dado un cuerpo con `firstName` o `lastName` de 101 caracteres, o un `email` de más de 255
- Cuando se envía el registro
- Entonces responde 400, no 500, con `errors` que indica el campo

#### Escenario: Nombre en el límite

- Dado un cuerpo con `firstName` y `lastName` de 100 caracteres y el resto válido
- Cuando se envía el registro
- Entonces responde 201

#### Escenario: Teléfono con formato libre

- Dado un cuerpo con `phone` igual a "+54 9 11 5555-1234"
- Cuando se envía el registro
- Entonces responde 201 y se guarda "5491155551234"

#### Escenario: Teléfono ausente o inválido

- Dado un cuerpo sin `phone`, o con `phone` igual a "abc", con 5 dígitos o con 16 dígitos
- Cuando se envía el registro
- Entonces responde 400 con `errors` que indica `phone` y no se crea el usuario

#### Escenario: Contraseña en el límite de bytes

- Dada una contraseña válida de exactamente 72 bytes
- Cuando se envía el registro
- Entonces responde 201

#### Escenario: Contraseña demasiado larga

- Dada una contraseña de 73 bytes, o una de 38 caracteres que ocupa 74 bytes por sus caracteres de varios bytes
- Cuando se envía el registro
- Entonces responde 400 con `errors` que indica `password` y no se crea el usuario

#### Escenario: Ingreso con una contraseña larga ya guardada

- Dada una cuenta existente cuya contraseña supera los 72 bytes
- Cuando inicia sesión con esa contraseña
- Entonces responde 200

### AUT-003: Almacenamiento seguro de la contraseña

El sistema DEBE guardar la contraseña únicamente como hash bcrypt (12 rondas) en `passwordHash`, y NO DEBE devolver el hash en las respuestas de registro, de inicio de sesión ni del perfil (AUT-032, AUT-033).

Motivo: el perfil es una respuesta nueva con datos del usuario.
(Previously: solo se mencionaban las respuestas de registro e inicio de sesión.)

#### Escenario: Respuesta sin hash

- Dado un registro o inicio de sesión exitoso
- Cuando se recibe la respuesta
- Entonces el objeto `user` no contiene `passwordHash`

#### Escenario: Perfil sin hash

- Dado un usuario con sesión
- Cuando consulta o edita su perfil
- Entonces la respuesta no contiene `passwordHash`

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

### AUT-007: Secreto JWT obligatorio

El sistema NO DEBE emitir ni aceptar tokens si `JWT_SECRET` no está definido ni usar secretos por defecto, y DEBE fallar con "JWT_SECRET no está definido." al emitir tokens y en la validación de arranque, que `server.ts` ejecuta antes de iniciar.

#### Escenario: Sin secreto

- Dado `JWT_SECRET` vacío
- Cuando se intenta emitir un token o ejecutar la validación de arranque
- Entonces falla con "JWT_SECRET no está definido."

#### Escenario: Token con secreto por defecto

- Dado `JWT_SECRET` vacío y un token firmado con `default_secret` o `clave_secreta_por_defecto_desarrollo`
- Cuando se llama a una ruta protegida
- Entonces responde 401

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

### AUT-010: Límite de intentos fallidos de autenticación

El sistema DEBE limitar `POST /auth/register` y `POST /auth/login` a 10 intentos fallidos por ventana de 15 minutos y responder 429 con "Demasiados intentos. Probá de nuevo más tarde." al superarlos. Las respuestas exitosas NO DEBEN contar para el límite.

#### Escenario: Límite superado

- Dado 10 intentos de login fallidos (401) en la ventana
- Cuando se envía un intento más
- Entonces responde 429 con ese detalle

### AUT-011: Formato de los errores

El sistema DEBE responder los errores de validación (400) y los de negocio (401, 403, 409, 429) con `{ type, title, status, detail, instance }`; los de validación incluyen además `errors: [{ field, message }]`.

#### Escenario: Error de negocio

- Dado un login con credenciales inválidas
- Cuando se recibe la respuesta
- Entonces el cuerpo incluye `status: 401` y `detail: "Credenciales inválidas"`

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

### AUT-013: Envío del token en las peticiones

El frontend DEBE agregar `Authorization: Bearer <token>` a cada petición de la instancia `api` cuando encuentra un token en `localStorage`. Cuando una petición responde 401 y hay un `refreshToken` guardado, DEBE renovar la sesión y reintentar la petición una sola vez con el token nuevo. Un 401 del reintento NO DEBE provocar otra renovación ni otro reintento: se entrega el error a quien hizo la petición. Los 401 de las rutas de registro, inicio de sesión, renovación y cierre NO DEBEN provocar una renovación.

Motivo: el vencimiento del token de acceso se resuelve sin intervención del usuario.
(Previously: solo se agregaba el encabezado; no había renovación ni reintento ante un 401.)

#### Escenario: Petición con sesión

- Dado un token en `localStorage`
- Cuando se hace una petición con la instancia `api`
- Entonces incluye el encabezado `Authorization`

#### Escenario: Token de acceso vencido

- Dada una sesión vigente con el token de acceso vencido
- Cuando una petición responde 401
- Entonces se renueva la sesión, la petición se reintenta con el token nuevo y el usuario no percibe el vencimiento

#### Escenario: El reintento vuelve a fallar

- Dada una petición ya reintentada tras una renovación exitosa
- Cuando vuelve a responder 401
- Entonces se entrega el error, sin renovar de nuevo y sin terminar la sesión

#### Escenario: Credenciales inválidas al ingresar

- Dado un usuario en `/login`
- Cuando el inicio de sesión responde 401
- Entonces no se intenta renovar y el formulario muestra el error

#### Escenario: Visitante sin sesión

- Dado un visitante sin `refreshToken` guardado
- Cuando una petición responde 401
- Entonces no se intenta renovar y se entrega el error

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

### AUT-018: Rotación y gracia de 60 segundos

Cada renovación aceptada DEBE marcar como usado el token de refresco recibido y emitir un reemplazo de la misma sesión. Un token usado por primera vez hace 60 segundos o menos DEBE seguir siendo aceptado y emitir otro reemplazo, sin revocar la sesión, incluso si alguno de sus reemplazos ya se usó. El plazo de 60 segundos se cuenta desde el primer uso y los usos posteriores NO DEBEN extenderlo. Las renovaciones simultáneas con el mismo token DEBEN resolverse de forma consistente con esta regla.

#### Escenario: Pedidos casi simultáneos
- Dado un token de refresco sin usar de una sesión vigente
- Cuando llegan dos renovaciones simultáneas con ese token
- Entonces ambas responden 200 con tokens de refresco distintos y la sesión sigue vigente

#### Escenario: Repetición dentro de la gracia
- Dado un token usado por primera vez hace 30 segundos
- Cuando se envía de nuevo
- Entonces responde 200 con otro reemplazo y la sesión sigue vigente

#### Escenario: Gracia no extensible
- Dado un token usado por primera vez hace más de 60 segundos, aceptado otra vez a los 50 segundos de ese primer uso y con uno de sus reemplazos ya usado
- Cuando se envía de nuevo
- Entonces se trata como reúso (AUT-020)

### AUT-019: Respuesta de renovación perdida

Cuando se presenta un token usado por primera vez hace más de 60 segundos y ninguno de sus reemplazos fue usado, el sistema DEBE considerar que la respuesta anterior se perdió: DEBE invalidar los reemplazos sin usar de ese token emitidos hace más de 60 segundos, emitir uno nuevo y mantener la sesión vigente, dentro del cupo de AUT-028. Los reemplazos emitidos hace 60 segundos o menos NO DEBEN invalidarse. Las renovaciones simultáneas con ese token DEBEN dejar utilizables todos los reemplazos que entregan.

Motivo: dos renovaciones simultáneas tras una respuesta perdida se anulaban entre sí el reemplazo recién emitido, y la renovación siguiente revocaba la sesión.
(Previously: se invalidaban todos los reemplazos sin usar, sin importar cuándo se emitieron.)

#### Escenario: Respuesta que no llegó
- Dado un token usado hace 5 minutos cuyo reemplazo, emitido en ese momento, nunca se usó
- Cuando se envía la renovación con ese token
- Entonces responde 200 con un reemplazo nuevo y el reemplazo anterior queda invalidado

#### Escenario: El reemplazo nuevo funciona
- Dado el reemplazo emitido tras una respuesta perdida
- Cuando se renueva con él
- Entonces responde 200

#### Escenario: Reemplazo reciente conservado
- Dado un token usado hace 5 minutos, con un reemplazo sin usar emitido hace 5 minutos y otro emitido hace 30 segundos
- Cuando se envía la renovación con ese token
- Entonces responde 200, el reemplazo de hace 5 minutos queda invalidado y el de hace 30 segundos sigue permitiendo renovar

#### Escenario: Dos renovaciones tras una respuesta perdida
- Dado un token usado hace 5 minutos cuyo reemplazo nunca se usó
- Cuando se envían dos renovaciones con ese token, una después de otra con menos de 60 segundos entre ellas o a la vez
- Entonces ambas responden 200, el reemplazo antiguo queda invalidado y cada uno de los dos reemplazos entregados permite renovar sin revocar la sesión

### AUT-020: Detección de reúso y revocación

El sistema DEBE revocar la sesión completa cuando se presenta un token usado por primera vez hace más de 60 segundos y alguno de sus reemplazos ya fue usado, o cuando se presenta un token invalidado. En ambos casos DEBE responder 401 (AUT-017), y la revocación DEBE quedar guardada aunque la respuesta sea un error. En una sesión revocada ningún token de refresco DEBE ser aceptado. La revocación NO DEBE afectar a otras sesiones del usuario.

#### Escenario: Reúso de un token antiguo
- Dado un token usado hace 5 minutos cuyo reemplazo ya se usó
- Cuando se envía la renovación con el token antiguo
- Entonces responde 401 y la sesión queda revocada
- Y renovar con el token más reciente de esa sesión también responde 401

#### Escenario: Token invalidado
- Dado un reemplazo invalidado por una respuesta perdida
- Cuando se envía la renovación con él
- Entonces responde 401 y la sesión queda revocada

#### Escenario: Otras sesiones intactas
- Dado un usuario con dos sesiones y una de ellas revocada por reúso
- Cuando renueva la otra
- Entonces responde 200

### AUT-021: Vencimiento por inactividad

Una sesión DEBE vencer cuando pasan 30 días desde su creación o desde su última renovación exitosa sin una renovación nueva. Cada renovación exitosa DEBE extender el plazo 30 días desde ese momento. Renovar una sesión vencida DEBE responder 401 (AUT-017). La sesión no tiene una duración máxima total.

#### Escenario: Uso continuado
- Dada una sesión creada hace 60 días y renovada por última vez hace 29 días
- Cuando se renueva
- Entonces responde 200 y el plazo vuelve a contar 30 días

#### Escenario: Sesión vencida
- Dada una sesión sin renovaciones desde hace más de 30 días
- Cuando se envía la renovación con su último token de refresco
- Entonces responde 401

### AUT-022: Cierre de sesión en el servidor

El sistema DEBE permitir cerrar una sesión con `POST /api/v1/auth/logout` y cuerpo `{ refreshToken }`, sin exigir el encabezado `Authorization`, y DEBE revocar la sesión a la que pertenece ese token, sea el más reciente o uno anterior. DEBE responder 204 sin cuerpo siempre, también si el cuerpo falta o está mal formado, si el token es desconocido o falta, o si la sesión ya está revocada o vencida. El cierre NO DEBE afectar a otras sesiones del usuario. Un `accessToken` ya emitido sigue siendo válido hasta su vencimiento (AUT-006, AUT-008).

#### Escenario: Cierre exitoso
- Dada una sesión vigente
- Cuando se cierra con su token de refresco
- Entonces responde 204 y una renovación posterior con ese token responde 401

#### Escenario: Cierre repetido
- Dada una sesión ya cerrada
- Cuando se envía de nuevo el cierre con el mismo token
- Entonces responde 204

#### Escenario: Token desconocido o ausente
- Dado un cierre con un token que no existe, o sin `refreshToken`
- Cuando se envía
- Entonces responde 204 y ninguna sesión cambia

#### Escenario: Cuerpo ausente o mal formado
- Dado un cierre sin cuerpo, o con un cuerpo que no es JSON válido
- Cuando se envía
- Entonces responde 204 y ninguna sesión cambia

### AUT-023: Límite de renovaciones fallidas

El sistema DEBE limitar `POST /api/v1/auth/refresh` a 30 intentos fallidos por ventana de 15 minutos y responder 429 con "Demasiados intentos. Probá de nuevo más tarde." al superarlos. Las renovaciones exitosas NO DEBEN contar para este límite: se acotan aparte con el cupo por sesión (AUT-028). Las rechazadas con 429 por ese cupo SÍ cuentan como intentos fallidos. Este contador DEBE ser independiente del de registro e inicio de sesión (AUT-010).

Motivo: la regla de que los 429 del cupo por sesión cuentan como intentos fallidos no tenía ningún escenario que la observara.
(Previously: el mismo texto, sin un escenario para los 429 del cupo por sesión.)

#### Escenario: Límite superado

- Dadas 30 renovaciones fallidas en la ventana
- Cuando se envía una más
- Entonces responde 429 con ese detalle

#### Escenario: Contadores separados

- Dado el límite de renovación agotado
- Cuando se inicia sesión con credenciales correctas
- Entonces responde 200

#### Escenario: Renovaciones exitosas

- Dadas más de 30 renovaciones exitosas en la ventana, repartidas entre sesiones que no agotaron su cupo
- Cuando se envía otra renovación válida de una sesión con cupo disponible
- Entonces responde 200

#### Escenario: Los 429 del cupo por sesión cuentan como intentos fallidos

- Dada una sesión con el cupo agotado (AUT-028) y una dirección IP sin intentos fallidos en la ventana
- Cuando desde esa dirección se envían 30 renovaciones de la sesión rechazadas con 429 por el cupo y después una renovación válida de otra sesión con cupo disponible
- Entonces esta última responde 429 con ese detalle, rechazada por el límite por dirección IP, sin renovar su sesión

### AUT-024: Resultado de la renovación en el cliente

Cuando la renovación responde 200, el frontend DEBE reemplazar el `accessToken`, el `refreshToken` y el `user` guardados por los recibidos, y reflejar el rol nuevo sin recargar la página. Solo una respuesta 400 o 401 de la renovación DEBE terminar la sesión local: borrar los datos guardados y quedar sin sesión. Un error de red, un 5xx o un 429 NO DEBEN terminar la sesión: se conservan los datos, la petición original falla con su error y un pedido posterior puede intentar renovar de nuevo. El frontend NO DEBE esperar la respuesta de la renovación más de 10 segundos: pasado ese plazo la trata como un error de red.

#### Escenario: Renovación sin respuesta
- Dado un usuario con sesión
- Cuando la renovación no responde en 10 segundos
- Entonces la petición original falla, se libera la renovación para un intento posterior y se conserva la sesión

#### Escenario: Cambio de rol
- Dado un usuario con sesión cuyo rol cambió en la base
- Cuando la renovación responde 200
- Entonces se guarda el `user` recibido y la interfaz y las rutas protegidas (AUT-014) usan el rol nuevo

#### Escenario: Sesión rechazada en una ruta protegida
- Dado un usuario en `/admin` cuyo token de acceso venció y cuya sesión fue revocada
- Cuando el panel hace una petición y la renovación responde 401
- Entonces se borran los datos locales y es redirigido a `/login` conservando la ubicación de origen

#### Escenario: Servidor caído
- Dado un usuario con sesión
- Cuando la renovación falla por un error de red o un 5xx
- Entonces conserva la sesión y los datos guardados

#### Escenario: Límite de renovaciones
- Dado un usuario con sesión
- Cuando la renovación responde 429
- Entonces conserva la sesión y los datos guardados

### AUT-025: Una sola renovación a la vez

El frontend DEBE ejecutar como máximo una renovación a la vez, compartida entre las peticiones simultáneas de una pestaña y, cuando el navegador ofrece Web Locks, entre las pestañas del mismo navegador. Las peticiones que esperan DEBEN usar el resultado de esa renovación. Si otra pestaña ya renovó la sesión, el frontend DEBE usar los tokens guardados por ella en lugar de iniciar otra renovación. Cuando el navegador no ofrece Web Locks, dos pestañas PUEDEN renovar a la vez con el mismo token, y el sistema DEBE conservar la sesión de ambas: los reemplazos entregados a esas renovaciones siguen siendo utilizables (AUT-018, AUT-019), también si antes se perdió una respuesta.

Motivo: sin Web Locks la renovación única entre pestañas no puede garantizarse en el cliente, y la garantía la da el servidor.
(Previously: se exigía una sola renovación entre pestañas sin contemplar navegadores sin Web Locks.)

#### Escenario: Varias peticiones con el token vencido
- Dado un panel que lanza varias peticiones con el token de acceso vencido
- Cuando todas responden 401
- Entonces se envía una sola renovación y cada petición se reintenta con el token nuevo

#### Escenario: Dos pestañas
- Dadas dos pestañas con la misma sesión y el token de acceso vencido
- Cuando ambas hacen una petición a la vez
- Entonces las dos continúan con sesión y ninguna la termina

#### Escenario: Dos pestañas sin Web Locks tras una respuesta perdida
- Dadas dos pestañas sin Web Locks que conservan un token cuya respuesta de renovación se perdió hace más de 60 segundos
- Cuando ambas renuevan a la vez y más tarde se vuelve a renovar con el token que quedó guardado
- Entonces las renovaciones responden 200 y las dos pestañas conservan la sesión

### AUT-026: Cierre de sesión en el cliente

Al cerrar sesión, el frontend DEBE enviar `POST /api/v1/auth/logout` con el `refreshToken` guardado y borrar `token`, `refreshToken` y `user`. La limpieza local DEBE completarse aunque el pedido al servidor falle. Una renovación en curso NO DEBE volver a guardar tokens ni el `user` después del cierre. En la pestaña donde el usuario cierra sesión, el frontend DEBE llevarlo a `/login` sin ubicación de origen, también si estaba en una ruta protegida (excepción a AUT-014). Las demás pestañas no cambian: reflejan el cierre según AUT-027 y, en una ruta protegida, redirigen a `/login` conservando su ubicación de origen (AUT-014).

Motivo: la redirección de la ruta protegida dejaba la página anterior como destino del siguiente ingreso.
(Previously: no se definía la ubicación de origen después de un cierre voluntario.)

#### Escenario: Cierre normal
- Dado un usuario con sesión
- Cuando cierra sesión desde la barra de navegación
- Entonces se pide el cierre al servidor, se borran las tres claves y queda sin sesión en `/login`

#### Escenario: Cierre desde una ruta protegida
- Dado un usuario en `/mis-reservas` o en `/admin`
- Cuando cierra sesión y después ingresa en la misma pestaña
- Entonces navega a `/` y no a la página donde cerró sesión

#### Escenario: Otra pestaña en una ruta protegida
- Dadas dos pestañas con sesión, una de ellas en `/mis-reservas`
- Cuando se cierra la sesión en la otra y después se ingresa desde la primera
- Entonces la primera navega a `/mis-reservas`

#### Escenario: Sin conexión
- Dado un usuario con sesión y el servidor inaccesible
- Cuando cierra sesión
- Entonces queda sin sesión y las tres claves se borran

#### Escenario: Cierre durante una renovación
- Dada una renovación en curso
- Cuando el usuario cierra sesión y la renovación responde 200 después
- Entonces el usuario sigue sin sesión y no queda ningún token guardado

### AUT-027: Sincronía entre pestañas

El frontend DEBE reflejar en las demás pestañas abiertas el cierre de sesión (voluntario o por rechazo de la renovación), la renovación de tokens y del `user` y la edición del perfil (AUT-037) ocurridos en una, sin recargar la página. Tras guardar el perfil, el `user` guardado DEBE tener el nombre y el apellido nuevos, sin cambiar los tokens, también si había una renovación en curso: al terminar ambas NO DEBE quedar el nombre anterior. Una edición del perfil que termina después de cerrada la sesión NO DEBE volver a guardar el `user` ni ningún token, y NO DEBE reemplazar el `user` de otra cuenta que haya ingresado mientras tanto.

Motivo: la edición del perfil cambia el `user` que comparten todas las pestañas.
(Previously: solo se reflejaban el cierre de sesión y la renovación.)

#### Escenario: Cierre en otra pestaña
- Dadas dos pestañas con sesión, una de ellas en `/mis-reservas`
- Cuando se cierra la sesión en la otra
- Entonces la primera queda sin sesión y es redirigida a `/login`

#### Escenario: Renovación en otra pestaña
- Dadas dos pestañas con la misma sesión
- Cuando una renueva los tokens
- Entonces la siguiente petición de la otra usa los tokens nuevos

#### Escenario: Nombre editado en otra pestaña
- Dadas dos pestañas con la misma sesión
- Cuando una guarda un nombre nuevo en `/perfil`
- Entonces las dos tienen el nombre nuevo en su `user`, sin recargar, y ambas conservan la sesión

#### Escenario: Guardado durante una renovación
- Dada una renovación en curso iniciada antes de editar el perfil
- Cuando terminan la renovación y el guardado
- Entonces el `user` guardado tiene el nombre nuevo y la sesión sigue vigente

#### Escenario: La sesión se cerró mientras se guardaba
- Dado un guardado del perfil en curso
- Cuando se cierra la sesión en otra pestaña antes de que llegue la respuesta
- Entonces ninguna pestaña recupera la sesión y no quedan `user` ni tokens guardados

### AUT-028: Cupo de renovaciones por sesión

El sistema DEBE aceptar como máximo 30 renovaciones exitosas de una misma sesión en cualquier período de 15 minutos. Cuentan todas las renovaciones que respondieron 200 (AUT-017 a AUT-019); el token entregado en el registro o en el inicio de sesión NO cuenta. Cuando una renovación que emitiría un reemplazo supera el cupo, el sistema DEBE responder 429 con detalle "Demasiados intentos. Probá de nuevo más tarde." y NO DEBE producir ningún efecto: no marca como usado el token presentado, no emite ni invalida tokens, no borra tokens, no extiende el vencimiento y no revoca la sesión. Esta regla prevalece sobre la emisión de reemplazos de AUT-017, AUT-018 y AUT-019. El cupo solo se evalúa cuando corresponde emitir: los rechazos (AUT-017, AUT-021) y la revocación (AUT-020) tienen prioridad y se aplican aunque el cupo esté agotado. El cupo DEBE cumplirse también con renovaciones simultáneas. El agotamiento del cupo de una sesión NO DEBE afectar a otras sesiones, ni siquiera del mismo usuario, con una única excepción indirecta: cada 429 por el cupo cuenta como intento fallido en el limitador por dirección IP (AUT-023), por lo que, agotado ese límite, también se rechazan las renovaciones de otras sesiones desde la misma dirección. El sistema NO agrega por este motivo otro limitador por dirección IP.

Motivo: las renovaciones exitosas no tenían límite y cada una guarda un token nuevo.

#### Escenario: Última renovación dentro del cupo
- Dada una sesión con 29 renovaciones exitosas en los últimos 15 minutos
- Cuando se envía una renovación válida
- Entonces responde 200 con un reemplazo

#### Escenario: Cupo superado
- Dada una sesión con 30 renovaciones exitosas en los últimos 15 minutos
- Cuando se envía la renovación número 31 con un token válido
- Entonces responde 429 con ese detalle y no se emite ningún token
- Y el token presentado conserva su estado y la sesión conserva su vencimiento y sigue activa

#### Escenario: El token sirve cuando se libera el cupo
- Dado un token que recibió 429 por el cupo
- Cuando se vuelve a enviar una vez que hay menos de 30 renovaciones exitosas en los últimos 15 minutos
- Entonces responde 200

#### Escenario: El token entregado al ingresar no cuenta
- Dada una sesión recién creada por un inicio de sesión
- Cuando se hacen 30 renovaciones válidas seguidas
- Entonces las 30 responden 200

#### Escenario: La revocación tiene prioridad
- Dada una sesión con el cupo agotado
- Cuando se presenta un token que corresponde tratar como reúso o que está invalidado (AUT-020)
- Entonces responde 401 y la sesión queda revocada

#### Escenario: Renovaciones simultáneas en el borde del cupo
- Dada una sesión con 29 renovaciones exitosas en los últimos 15 minutos
- Cuando llegan dos renovaciones válidas a la vez
- Entonces una responde 200 y la otra 429

#### Escenario: Otra sesión del mismo usuario
- Dado un usuario con dos sesiones y una de ellas con el cupo agotado
- Cuando renueva la otra
- Entonces responde 200

### AUT-029: Purga de tokens de refresco viejos

Con cada renovación exitosa, el sistema DEBE borrar, de los tokens de refresco de esa sesión, los usados cuyo primer uso fue hace más de 30 días y los nunca usados (incluidos los invalidados) creados hace más de 30 días, salvo el token presentado en esa renovación y los tokens que tienen un reemplazo emitido hace menos de 15 minutos (la ventana del cupo de AUT-028). Los tokens usados por primera vez hace 30 días o menos DEBEN conservarse, aunque se hayan creado antes. La purga NO DEBE reducir las renovaciones que cuentan para el cupo de AUT-028 y NO DEBE borrar tokens de otras sesiones. Un token borrado se trata como desconocido: renovar con él responde 401 (AUT-017) y NO revoca la sesión; la revocación de AUT-020 se aplica solo a los tokens que el sistema todavía conserva. Una renovación rechazada o que supera el cupo (AUT-028) NO DEBE purgar.

Motivo: los tokens nunca usados no se borraban mientras la sesión siguiera viva. Los tokens usados conservan su plazo desde el uso para no debilitar la detección de reúso (AUT-020).

#### Escenario: Token viejo sin usar
- Dada una sesión activa con un reemplazo nunca usado creado hace 31 días
- Cuando se renueva con otro token válido de la sesión
- Entonces ese reemplazo se borra

#### Escenario: Token reciente
- Dada una sesión activa con un token creado hace 29 días distinto del presentado
- Cuando se renueva
- Entonces ese token se conserva

#### Escenario: Token creado hace mucho y usado hace poco
- Dada una sesión activa con un token creado hace 35 días, usado hace 10, cuyo reemplazo ya se usó
- Cuando se renueva con otro token válido y después se presenta aquel token
- Entonces la primera renovación lo conserva y la segunda responde 401 y revoca la sesión (AUT-020)

#### Escenario: Token usado hace más de 30 días
- Dada una sesión activa con un token usado por primera vez hace 31 días distinto del presentado, sin reemplazos emitidos en los últimos 15 minutos
- Cuando se renueva
- Entonces ese token se borra

#### Escenario: Token usado hace más de 30 días con un reemplazo reciente
- Dada una sesión activa con un token usado por primera vez hace 31 días, distinto del presentado, con un reemplazo emitido hace menos de 15 minutos
- Cuando se renueva
- Entonces ese token se conserva
- Y se borra en una renovación posterior en la que todos sus reemplazos se hayan emitido hace 15 minutos o más

#### Escenario: La purga no libera cupo de un padre usado hace poco
- Dada una sesión con un token creado hace 31 días, usado hace un momento, con 29 reemplazos emitidos dentro de los últimos 15 minutos
- Cuando se renueva con uno de esos reemplazos y después se envía otra renovación válida
- Entonces la primera responde 200 y la segunda 429 (AUT-028)

#### Escenario: La purga no libera cupo de un padre usado hace más de 30 días
- Dada una sesión con un token usado por primera vez hace más de 30 días (o que cumple ese plazo dentro de la ventana), con 29 reemplazos emitidos dentro de los últimos 15 minutos por respuestas perdidas
- Cuando se renueva con uno de esos reemplazos y después se envía otra renovación válida
- Entonces la primera responde 200 y la segunda 429 (AUT-028)

#### Escenario: Varios tokens usados que cumplen el plazo de forma escalonada
- Dada una sesión con tres tokens usados por primera vez con 5 minutos de diferencia, que suman 29 reemplazos emitidos un minuto antes de que el primero cumpla 30 días de usado
- Cuando se renueva en cadena a medida que cada token cumple ese plazo, dentro de los mismos 15 minutos
- Entonces solo una renovación más responde 200 y las siguientes responden 429 (AUT-028)

#### Escenario: El token presentado se conserva
- Dado un token usado por primera vez hace 31 días, sin reemplazos usados, de una sesión activa
- Cuando se renueva con él (AUT-019)
- Entonces responde 200 y ese token no se borra en esa renovación

#### Escenario: Presentar un token borrado
- Dado un token de una sesión activa borrado por la purga
- Cuando se envía la renovación con él
- Entonces responde 401 "La sesión no es válida. Iniciá sesión de nuevo." y la sesión sigue activa

#### Escenario: Otras sesiones sin purgar
- Dado un usuario con dos sesiones con tokens creados hace más de 30 días
- Cuando renueva una de ellas
- Entonces los tokens de la otra no se borran

### AUT-030: Máximo de sesiones activas por usuario

Un usuario NO DEBE tener más de 10 sesiones activas. Cuando un registro o un inicio de sesión exitoso crea una sesión que superaría el máximo, el sistema DEBE cerrar las sesiones activas con la última actividad más antigua, tantas como haga falta para que queden 10 contando la nueva. La sesión nueva NO DEBE cerrarse y el ingreso NO DEBE rechazarse por este motivo. Las sesiones revocadas o vencidas NO cuentan para el máximo. Ningún token de refresco de una sesión cerrada DEBE ser aceptado (401, AUT-017); un `accessToken` ya emitido sigue siendo válido hasta su vencimiento (AUT-006, AUT-008). El máximo DEBE cumplirse también con ingresos simultáneos del mismo usuario y NO DEBE afectar a las sesiones de otros usuarios.

Motivo: cada ingreso exitoso creaba una sesión sin tope por usuario.

#### Escenario: Ingreso dentro del máximo
- Dado un usuario con 9 sesiones activas
- Cuando inicia sesión
- Entonces responde 200, quedan 10 sesiones activas y ninguna se cierra

#### Escenario: Ingreso número 11
- Dado un usuario con 10 sesiones activas
- Cuando inicia sesión
- Entonces responde 200, se cierra la sesión con la última actividad más antigua y quedan 10 activas, incluida la nueva
- Y renovar con un token de la sesión cerrada responde 401

#### Escenario: Una sesión antigua en uso se conserva
- Dado un usuario con 10 sesiones activas, en el que la creada primero se renovó hace un momento y la creada segundo nunca se renovó
- Cuando inicia sesión
- Entonces se cierra la creada segundo y la creada primero sigue activa

#### Escenario: Sesiones revocadas o vencidas
- Dado un usuario con 9 sesiones activas y otras revocadas o vencidas
- Cuando inicia sesión
- Entonces no se cierra ninguna sesión activa

#### Escenario: Exceso previo al cambio
- Dado un usuario que ya tiene más de 10 sesiones activas
- Cuando inicia sesión
- Entonces quedan 10 activas: la nueva y las 9 con la última actividad más reciente

#### Escenario: Ingresos simultáneos
- Dado un usuario con 10 sesiones activas
- Cuando llegan dos inicios de sesión correctos a la vez
- Entonces ambos responden 200, quedan exactamente 10 sesiones activas y las dos nuevas están entre ellas

#### Escenario: Credenciales inválidas
- Dado un usuario con 10 sesiones activas
- Cuando un inicio de sesión falla con 401
- Entonces no se cierra ninguna sesión

### AUT-031: Página de registro (frontend)

El frontend DEBE exponer, sin exigir sesión, la ruta `/registro` con un formulario de campos obligatorios: nombre, apellido, correo, teléfono, contraseña y "Confirmar contraseña". El teléfono DEBE pedirse con el prefijo fijo `+54 9` a la vista y 10 dígitos (código de área sin 0 y número sin 15), como en el formulario de invitado (RES-020), y DEBE enviarse en formato internacional (`549` seguido de esos dígitos). Bajo el campo del teléfono DEBE mostrarse el aviso "El negocio verá este número".

Al enviar, si la contraseña y su confirmación no coinciden, o el teléfono no tiene 10 dígitos, la página DEBE mostrar un mensaje que indique el problema y NO DEBE enviar el pedido. En caso contrario DEBE enviar `POST /api/v1/auth/register` (AUT-001). Ante un 201 DEBE dejar al usuario con sesión, guardada como en el ingreso, y navegar según AUT-012. Ante un error DEBE mostrar el `detail` o `message` del servidor (en un 400, además los mensajes de cada campo de `errors`), o un mensaje genérico si no hay respuesta del servidor, conservando lo escrito en el formulario.

La barra de navegación sin sesión DEBE ofrecer "Iniciar Sesión" y "Crear cuenta", que llevan a `/login` y a `/registro`; la página de ingreso DEBE ofrecer un enlace a `/registro` y la de registro un enlace a `/login`. La ubicación de origen que reciben esos accesos se rige por AUT-012. Con sesión, la barra NO DEBE ofrecer "Crear cuenta" y DEBE ofrecer "Mi Perfil" (ADM-057). La página de registro NO DEBE redirigir automáticamente a quien ya tiene sesión.

Motivo: el registro solo era accesible por API.
(Previously: con sesión, la barra mostraba el nombre y el apellido del usuario.)

#### Escenario: Registro desde la página

- Dado un visitante sin sesión en `/registro` con datos válidos, el teléfono "11 5555 1234" y las dos contraseñas iguales
- Cuando envía el formulario
- Entonces se envía el registro con `phone` "5491155551234", queda con sesión de rol `JUGADOR` y la barra muestra "Mi Perfil"

#### Escenario: Aviso del teléfono

- Dado un visitante en `/registro`
- Cuando ve el formulario
- Entonces bajo el campo del teléfono figura "El negocio verá este número" y el prefijo `+54 9` está a la vista

#### Escenario: Las contraseñas no coinciden

- Dado un formulario completo cuya confirmación difiere de la contraseña
- Cuando se envía
- Entonces se indica que las contraseñas no coinciden y no se envía ningún pedido

#### Escenario: Teléfono incompleto

- Dado un formulario con un teléfono de 8 dígitos
- Cuando se envía
- Entonces se indica cómo escribir el teléfono y no se envía ningún pedido

#### Escenario: Correo ya registrado

- Dado un correo que ya tiene cuenta
- Cuando se envía el formulario y el servidor responde 409
- Entonces se muestra "El correo electrónico ya se encuentra en uso", sin sesión y con los datos todavía en el formulario

#### Escenario: Datos rechazados por el servidor

- Dada una contraseña sin mayúsculas
- Cuando el servidor responde 400 con la lista `errors`
- Entonces se muestran el detalle y el mensaje de cada campo

#### Escenario: Límite de intentos

- Dado el límite de intentos fallidos agotado (AUT-010)
- Cuando se envía el formulario
- Entonces se muestra "Demasiados intentos. Probá de nuevo más tarde."

#### Escenario: Barra sin sesión

- Dado un visitante sin sesión
- Cuando mira la barra de navegación
- Entonces ve "Iniciar Sesión" y "Crear cuenta"

#### Escenario: Barra con sesión

- Dado un usuario con sesión, también después de recargar la página
- Cuando mira la barra de navegación
- Entonces ve "Mi Perfil" y no ve "Crear cuenta"

#### Escenario: Usuario que ya tiene sesión

- Dado un usuario con sesión
- Cuando abre `/registro`
- Entonces la página se muestra sin redirigirlo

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

### AUT-034: Cambio de contraseña

El sistema DEBE permitir a un usuario autenticado, de cualquier rol, cambiar su contraseña con `PUT /api/v1/perfil/contrasena` y cuerpo `{ passwordActual, passwordNueva, refreshToken }`, y DEBE responder 204 sin cuerpo cuando tiene éxito. `passwordActual` solo DEBE ser un texto no vacío (sin máximo de longitud); `passwordNueva` DEBE cumplir las reglas de contraseña de AUT-002; `refreshToken` DEBE ser un texto no vacío. La contraseña nueva se guarda según AUT-003. El sistema DEBE evaluar los rechazos en este orden y responder 400, nunca 401 ni 403, sin cambiar la contraseña ni cerrar sesiones:

1. Cuerpo inválido: lista `errors` con el campo (`passwordActual`, con el mensaje "La contraseña actual es requerida"; `passwordNueva`, con los mensajes de AUT-002; `refreshToken`, con "El token de refresco es requerido").
2. Contraseña actual incorrecta: detalle "La contraseña actual es incorrecta."
3. Contraseña nueva igual a la actual: detalle "La contraseña nueva debe ser distinta de la actual." La igualdad DEBE comprobarse contra la contraseña guardada: una nueva que el sistema aceptaría como la actual al iniciar sesión es igual a ella.
4. `refreshToken` desconocido, de otro usuario, o de una sesión cerrada o vencida: detalle "La sesión no es válida. Iniciá sesión de nuevo."

Se acepta cualquier token de refresco que el sistema conserve de una sesión activa del propio usuario, sea el más reciente o uno anterior ya rotado. El cambio NO DEBE marcar como usado, rotar ni invalidar ese token, ni aplicarle la detección de reúso (AUT-020), y no consume el cupo de renovaciones (AUT-028). Un identificador de usuario enviado en el pedido NO DEBE tener efecto. Sin token de acceso válido DEBE responder 401 (AUT-008).

#### Escenario: Cambio correcto
- Dado un usuario con sesión, con su contraseña actual correcta y una nueva válida y distinta
- Cuando envía el cambio con el token de refresco de su sesión
- Entonces responde 204 sin cuerpo
- Y el ingreso con la contraseña anterior responde 401 "Credenciales inválidas" y con la nueva responde 200

#### Escenario: Los tres roles
- Dados un jugador, un dueño y un `SUPER_ADMIN` con sesión, con o sin teléfono
- Cuando cada uno cambia su contraseña con datos válidos
- Entonces cada uno responde 204

#### Escenario: Contraseña actual incorrecta
- Dado un usuario con sesión
- Cuando envía una `passwordActual` incorrecta
- Entonces responde 400 con detalle "La contraseña actual es incorrecta.", y la contraseña y las sesiones no cambian

#### Escenario: Contraseña nueva débil o demasiado larga
- Dado un usuario con sesión
- Cuando envía una `passwordNueva` sin mayúscula, sin número, de menos de 8 caracteres o de más de 72 bytes
- Entonces responde 400 con `errors` que indica `passwordNueva` y no cambia nada

#### Escenario: Campos ausentes
- Dado un usuario con sesión
- Cuando envía el cuerpo sin `passwordActual`, sin `passwordNueva` o sin `refreshToken`
- Entonces responde 400 con `errors` que indica el campo y no cambia nada

#### Escenario: Nueva igual a la actual
- Dado un usuario con sesión
- Cuando envía como `passwordNueva` su contraseña actual
- Entonces responde 400 con detalle "La contraseña nueva debe ser distinta de la actual." y no se cierra ninguna sesión

#### Escenario: Contraseña antigua de más de 72 bytes
- Dada una cuenta cuya contraseña guardada supera los 72 bytes
- Cuando la envía completa como `passwordActual` y como `passwordNueva` sus primeros 72 bytes
- Entonces responde 400 con detalle "La contraseña nueva debe ser distinta de la actual."

#### Escenario: Se sale de una contraseña antigua larga
- Dada una cuenta cuya contraseña guardada supera los 72 bytes
- Cuando la envía como `passwordActual` con una nueva válida y distinta
- Entonces responde 204

#### Escenario: Token de refresco ajeno o desconocido
- Dados los usuarios A y B con sesión
- Cuando A envía el cambio con el token de refresco de B, o con un valor que el sistema nunca emitió
- Entonces responde 400 con detalle "La sesión no es válida. Iniciá sesión de nuevo.", y no cambian las contraseñas ni las sesiones de A ni de B

#### Escenario: Token de una sesión cerrada o vencida
- Dado un token de refresco de una sesión propia cerrada o vencida
- Cuando se envía el cambio con él
- Entonces responde 400 con detalle "La sesión no es válida. Iniciá sesión de nuevo." y no cambia nada

#### Escenario: Token ya rotado de la misma sesión
- Dada una sesión activa cuyo token de refresco se rotó después de que el cliente armara el pedido
- Cuando llega el cambio con el token anterior, con la contraseña actual correcta y una nueva válida
- Entonces responde 204, la sesión sigue activa y el token más reciente permite renovar

#### Escenario: Token rotado hace más de 60 segundos
- Dada una sesión activa con un token usado por primera vez hace 5 minutos, cuyo reemplazo ya se usó, y que el sistema todavía conserva
- Cuando se envía el cambio con ese token
- Entonces responde 204 y la sesión no se revoca

#### Escenario: Sin token de acceso
- Dado un pedido sin token de acceso
- Cuando llama a `PUT /api/v1/perfil/contrasena`
- Entonces responde 401 y no cambia nada

### AUT-035: Cierre de las demás sesiones al cambiar la contraseña

Un cambio de contraseña exitoso DEBE cerrar, junto con el cambio de la contraseña y como una sola operación (o se aplican las dos cosas o ninguna), todas las demás sesiones del usuario, y DEBE conservar la sesión a la que pertenece el `refreshToken` enviado, con sus tokens. Ningún token de refresco de una sesión cerrada DEBE ser aceptado (401, AUT-017). Las sesiones de otros usuarios NO DEBEN cambiar. Un token de acceso ya emitido en una sesión cerrada sigue siendo válido hasta su vencimiento, de como máximo 15 minutos (AUT-006, AUT-008): es un acceso residual aceptado.

Con operaciones simultáneas DEBE cumplirse:

- Un ingreso con la contraseña anterior NUNCA DEBE dejar una sesión activa después del cambio: o responde 401 "Credenciales inválidas", sin sesión ni tokens, o la sesión que creó queda cerrada por el cambio.
- Una renovación de otra sesión, simultánea al cambio, NO DEBE dejar ningún token utilizable de esa sesión.
- Una renovación de la sesión conservada, simultánea al cambio, NO DEBE cerrarla.
- De dos cambios simultáneos con la misma contraseña actual, solo uno DEBE responder 204; el otro DEBE responder 400 con "La contraseña actual es incorrecta." sin modificar nada.

Cada cambio exitoso DEBE escribir en el log una línea con el identificador del usuario y la cantidad de sesiones cerradas, sin contraseñas, hashes ni tokens.

#### Escenario: Las demás sesiones se cierran
- Dado un usuario con sesión en tres dispositivos
- Cuando cambia la contraseña desde uno
- Entonces el dispositivo actual renueva con 200 y los otros dos responden 401 al renovar

#### Escenario: Otros usuarios intactos
- Dados los usuarios A y B con sesiones activas
- Cuando A cambia su contraseña
- Entonces las sesiones de B siguen renovando con 200

#### Escenario: Acceso residual
- Dada una segunda sesión con un token de acceso emitido antes del cambio
- Cuando se usa ese token antes de que venza
- Entonces la petición se acepta, y una vez vencido la renovación responde 401

#### Escenario: Ingreso anterior que termina primero
- Dado un ingreso con la contraseña anterior que se completa mientras el cambio está en curso
- Cuando el cambio responde 204
- Entonces renovar con el token de refresco de ese ingreso responde 401

#### Escenario: Ingreso anterior que termina después
- Dado un ingreso con la contraseña anterior que verificó la contraseña antes del cambio y va a crear la sesión después
- Cuando continúa
- Entonces responde 401 "Credenciales inválidas" y no se crea ninguna sesión

#### Escenario: Renovación de otra sesión a la vez
- Dadas la sesión actual y otra sesión del mismo usuario que renueva mientras se cambia la contraseña
- Cuando ambas operaciones terminan
- Entonces ningún token de la otra sesión permite renovar, tampoco uno recién entregado

#### Escenario: Renovación de la sesión actual a la vez
- Dada una renovación de la sesión actual simultánea al cambio
- Cuando ambas operaciones terminan
- Entonces las dos tienen éxito y el token entregado por la renovación permite renovar

#### Escenario: Dos cambios a la vez
- Dados dos pedidos de cambio con la misma contraseña actual y nuevas distintas
- Cuando llegan a la vez
- Entonces uno responde 204 y el otro 400 con "La contraseña actual es incorrecta."
- Y solo la contraseña nueva del que respondió 204 permite ingresar

#### Escenario: Cambio rechazado
- Dado un usuario con varias sesiones
- Cuando un cambio responde 400
- Entonces ninguna sesión se cierra

#### Escenario: Registro en el log
- Dado un cambio exitoso que cerró dos sesiones
- Cuando se revisa el log
- Entonces hay una línea con el identificador del usuario y la cantidad 2, sin contraseñas ni tokens

### AUT-036: Límite de intentos fallidos del cambio de contraseña

El sistema DEBE limitar `PUT /api/v1/perfil/contrasena` a 10 intentos fallidos por ventana de 15 minutos por usuario y, superado el límite, responder 429 con "Demasiados intentos. Probá de nuevo más tarde." sin cambiar nada, también si el pedido es correcto. El contador DEBE ser del usuario del token, sin importar la dirección IP, la sesión ni el dispositivo, y DEBE ser independiente de los de registro e ingreso (AUT-010) y renovación (AUT-023): ninguno consume el de otro. Cuenta como intento fallido toda respuesta de error (estado 400 o superior) a un pedido autenticado de esta operación, incluidos los rechazos de validación. Las respuestas 204 y los pedidos sin token de acceso válido (401 de AUT-008) NO DEBEN contar. El límite NO DEBE afectar a `GET` ni `PATCH /api/v1/perfil`.

#### Escenario: Límite superado
- Dado un usuario con 10 cambios fallidos en la ventana
- Cuando envía uno más con datos correctos
- Entonces responde 429 con "Demasiados intentos. Probá de nuevo más tarde." y la contraseña no cambia

#### Escenario: Otro usuario desde la misma dirección
- Dado el límite agotado para el usuario A
- Cuando el usuario B cambia su contraseña desde la misma dirección IP
- Entonces no recibe 429

#### Escenario: Otra sesión del mismo usuario
- Dado el límite agotado por un usuario desde un dispositivo
- Cuando lo intenta desde otro, con otra dirección IP
- Entonces responde 429

#### Escenario: El ingreso no se bloquea
- Dado el límite del cambio agotado
- Cuando el usuario inicia sesión, renueva su sesión o edita sus datos
- Entonces las operaciones responden con normalidad

#### Escenario: Los intentos de ingreso no consumen el límite
- Dado el límite de ingreso agotado desde una dirección IP (AUT-010)
- Cuando un usuario con sesión cambia su contraseña desde esa dirección
- Entonces no recibe 429 por ese motivo

#### Escenario: Los éxitos no cuentan
- Dado un usuario con 9 cambios fallidos en la ventana
- Cuando cambia la contraseña con éxito y después falla una vez
- Entonces el éxito responde 204, el fallo siguiente responde 400 y el posterior responde 429

### AUT-037: Página de perfil: datos personales

El frontend DEBE exponer la ruta protegida `/perfil` (AUT-014), para cualquier rol, con el título "Mi perfil" y dos secciones independientes, "Datos personales" y "Contraseña" (AUT-038): enviar una NO DEBE enviar, borrar ni marcar con errores la otra.

"Datos personales" DEBE mostrar "Correo electrónico" de solo lectura y los campos "Nombre", "Apellido" y "Teléfono", precargados con `GET /api/v1/perfil`, y el botón "Guardar cambios". Atributos de autocompletado: correo `email`, nombre `given-name`, apellido `family-name` y teléfono `tel-national`.

- **Carga:** mientras no llega el perfil DEBE mostrar un indicador de carga y NO DEBE ofrecer el formulario de datos.
- **Error de carga:** DEBE mostrar el `detail` o `message` del servidor o, sin respuesta, "No se pudo cargar tu perfil.", sin ofrecer el formulario de datos; la sección "Contraseña" sigue disponible.
- **Teléfono:** se escribe como en el registro (prefijo fijo `+54 9` y 10 dígitos) y se envía como `549` seguido de ellos. Según el valor guardado:
  - si normalizado es `549` más 10 dígitos, esos 10 DEBEN precargarse;
  - si es válido en otro formato, DEBE mostrarse como texto "Teléfono actual: <valor>" con el campo vacío; al guardar con el campo vacío se envía el valor guardado tal cual, y con el campo escrito se envía el nuevo;
  - si no hay teléfono, DEBE mostrar "Falta el teléfono. Es obligatorio para guardar los datos.";
  - si no es válido, DEBE mostrar "El teléfono guardado (<valor>) no es válido. Es necesario escribir uno nuevo para guardar los datos."
- **Validación antes de enviar:** si lo escrito no tiene 10 dígitos, o el campo está vacío y no hay un teléfono guardado válido que conservar, o se vació un campo que estaba precargado, DEBE mostrar "Ingresá el código de área sin 0 y el número sin 15: 10 dígitos en total (por ejemplo, 11 5555 1234)." y NO DEBE enviar el pedido.
- **Envío en curso:** el botón DEBE quedar deshabilitado con el texto "Guardando..." y NO DEBE enviarse un segundo pedido.
- **Éxito:** DEBE mostrar "Datos guardados.", reflejar en los campos los valores guardados y actualizar el `user` guardado (AUT-027), sin cambiar los tokens.
- **Error al guardar:** DEBE mostrar el `detail` o `message` del servidor y los mensajes de `errors` (sin respuesta, "Ocurrió un error inesperado al conectar con el servidor."), anunciado como alerta, conservando lo escrito y sin cambiar el `user` guardado.
- **Foco tras un error:** DEBE pasar al primer campo con error y, si el error no señala un campo, al aviso de error.

Si el usuario de la sesión pasa a ser otro (por ejemplo, por un ingreso en otra pestaña), la página NO DEBE seguir mostrando ni enviar los datos del anterior: DEBE cargar los del usuario vigente. La página DEBE poder usarse solo con teclado, con cada campo asociado a su etiqueta, sin desplazamiento horizontal a 320, 360, 768 y 1280 px y con el tema que corresponda (ADM-059). Si el token de acceso venció, la carga y el guardado DEBEN completarse tras una sola renovación (AUT-013).

#### Escenario: Carga de la página
- Dado un jugador con teléfono `5491155551234`
- Cuando abre `/perfil`
- Entonces ve un indicador de carga y después su correo de solo lectura, su nombre, su apellido y "1155551234" en el campo del teléfono, tras el prefijo `+54 9`

#### Escenario: Error al cargar
- Dado que `GET /api/v1/perfil` falla sin respuesta del servidor
- Cuando el usuario abre `/perfil`
- Entonces ve "No se pudo cargar tu perfil.", sin el formulario de datos y con la sección "Contraseña" disponible

#### Escenario: Guardado correcto
- Dado un usuario en `/perfil`
- Cuando cambia el nombre y pulsa "Guardar cambios"
- Entonces el botón muestra "Guardando..." y queda deshabilitado, después ve "Datos guardados." y el `user` guardado tiene el nombre nuevo

#### Escenario: Teléfono guardado en otro formato válido
- Dada una cuenta con el teléfono guardado `12025550123`
- Cuando abre `/perfil` y guarda un cambio de nombre sin escribir un teléfono
- Entonces vio "Teléfono actual: 12025550123", se envía ese valor y se guarda el nombre

#### Escenario: Teléfono ausente
- Dado un dueño sin teléfono
- Cuando abre `/perfil` e intenta guardar sin completarlo
- Entonces ve el aviso de que falta, ve el mensaje de cómo escribirlo, el foco está en "Teléfono" y no se envía ningún pedido

#### Escenario: Teléfono guardado inválido
- Dada una cuenta cuyo teléfono guardado es "s/n"
- Cuando abre `/perfil`
- Entonces ve que "s/n" no es válido y que debe escribir uno nuevo para guardar

#### Escenario: Teléfono incompleto
- Dado un usuario en `/perfil`
- Cuando escribe 8 dígitos y guarda
- Entonces ve el mensaje de 10 dígitos, el foco está en "Teléfono" y no se envía ningún pedido

#### Escenario: Error del servidor en un campo
- Dado un usuario que escribe un nombre de 1 carácter
- Cuando guarda y el servidor responde 400 con `errors` en `firstName`
- Entonces ve el detalle y el mensaje del campo, el foco está en "Nombre" y lo escrito se conserva

#### Escenario: Token de acceso vencido
- Dado un usuario en `/perfil` cuyo token de acceso venció
- Cuando guarda sus datos
- Entonces se renueva la sesión una vez, se guarda y ve "Datos guardados."

#### Escenario: Otro usuario en otra pestaña
- Dado el usuario A en `/perfil` y otra pestaña donde se cierra la sesión e ingresa B
- Cuando vuelve a la primera
- Entonces no ve ni puede enviar los datos de A sobre la cuenta de B

#### Escenario: Teclado y anchos
- Dados los anchos 320, 360, 768 y 1280 px y cada uno de los cinco temas
- Cuando se recorre la página con el teclado
- Entonces se alcanzan todos los campos y botones de ambas secciones, con el foco visible y sin desplazamiento horizontal

### AUT-038: Página de perfil: formulario de contraseña

La sección "Contraseña" de `/perfil` DEBE ofrecer los campos obligatorios "Contraseña actual" (autocompletado `current-password`), "Contraseña nueva" y "Confirmar contraseña nueva" (ambos `new-password`), ocultos al escribir, y el botón "Cambiar contraseña". Si la nueva y su confirmación no coinciden DEBE mostrar "Las contraseñas no coinciden." y NO DEBE enviar el pedido. En otro caso DEBE enviar `PUT /api/v1/perfil/contrasena` con las dos contraseñas y el `refreshToken` de la sesión guardada (AUT-034).

- **Envío en curso:** el botón DEBE quedar deshabilitado con el texto "Cambiando..." y NO DEBE enviarse un segundo pedido.
- **Éxito (204):** DEBE vaciar los tres campos, mostrar "Contraseña cambiada. Las demás sesiones se cerraron." y conservar la sesión, sin redirigir.
- **Error:** DEBE mostrar el `detail` o `message` del servidor y los mensajes de `errors` (sin respuesta, "Ocurrió un error inesperado al conectar con el servidor."), anunciado como alerta, conservando lo escrito y la sesión.
- **Foco tras un error:** a "Contraseña actual" si es incorrecta; a "Contraseña nueva" si es inválida o igual a la actual; a "Confirmar contraseña nueva" si no coinciden; en los demás casos (sesión no válida, límite de intentos, red o servidor), al aviso de error.

Una contraseña actual incorrecta NO DEBE provocar una renovación ni un reintento. Con el token de acceso vencido, el cambio DEBE completarse tras una sola renovación. Las contraseñas NO DEBEN guardarse en el almacenamiento del navegador.

#### Escenario: Cambio correcto
- Dado un usuario en `/perfil`
- Cuando completa los tres campos con datos válidos y envía
- Entonces el botón muestra "Cambiando...", después ve "Contraseña cambiada. Las demás sesiones se cerraron.", los tres campos quedan vacíos y sigue con sesión

#### Escenario: Confirmación distinta
- Dada una confirmación distinta de la contraseña nueva
- Cuando envía el formulario
- Entonces ve "Las contraseñas no coinciden.", el foco está en la confirmación y no se envía ningún pedido

#### Escenario: Contraseña actual incorrecta
- Dado un usuario en `/perfil`
- Cuando envía una contraseña actual incorrecta
- Entonces ve "La contraseña actual es incorrecta.", el foco está en ese campo, no hay renovación ni reintento y sigue con sesión

#### Escenario: Contraseña nueva rechazada
- Dada una contraseña nueva sin mayúsculas o igual a la actual
- Cuando el servidor responde 400
- Entonces ve el mensaje del servidor, el foco está en "Contraseña nueva" y lo escrito se conserva

#### Escenario: Límite de intentos
- Dado el límite agotado (AUT-036)
- Cuando envía el formulario
- Entonces ve "Demasiados intentos. Probá de nuevo más tarde." y sigue con sesión

#### Escenario: Token de acceso vencido
- Dado un usuario en `/perfil` cuyo token de acceso venció
- Cuando cambia la contraseña con datos válidos
- Entonces se renueva la sesión una vez, el cambio se completa y sigue con sesión

#### Escenario: Formularios independientes
- Dado un usuario con cambios sin guardar en "Datos personales"
- Cuando cambia la contraseña
- Entonces lo escrito en "Datos personales" no se envía ni se pierde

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

## Fuera de alcance

- Reglas de titularidad de reservas y pagos (ver `reservas` y `pagos`).
- Multi-tenant, rol `SUPER_ADMIN` y cuenta global de jugador (objetivo, ADR 0002).
- Recuperación de contraseña y verificación de correo (no implementadas).
- Pantalla de sesiones abiertas, "cerrar todas las sesiones" y cookie `httpOnly` (sin cambio asignado).
- CAPTCHA y tope de registros exitosos en el registro (CAPTCHA: `recuperacion-contrasena`, N.º 23).

## Observaciones

1. Resuelta por `registro-jugadores`: existe la página `/registro` (AUT-031). `AUT-001` también sigue accesible por API.
2. Resuelta por `sesion-persistente`: hay cierre de sesión y revocación en el servidor.
3. Resuelta por `sesion-persistente`: el cliente renueva la sesión ante un 401.
4. Inconsistencia de formato: `authenticate` responde `{ message }` en 401, mientras el resto usa `{ detail }`. `LoginPage` solo lee `detail`.
5. `authenticate` confía en el rol del token sin consultar la base; un cambio de rol o la baja del usuario no surten efecto hasta que el token vence. Queda acotada a los 15 minutos del token de acceso; la renovación relee rol, negocio y existencia del usuario. El `EMPLEADO` sí se confirma en la base en cada pedido (AUT-039), así que su desactivación o eliminación rige desde el primer pedido posterior; la limitación sigue para los demás roles.
6. `requireRole` recibe `string[]` sin tipado del rol, y `ProtectedRoute` compara roles ignorando mayúsculas, mientras el backend lo hace de forma exacta.
7. El interceptor de `axios.ts` busca el token en varias claves (`token`, `accessToken`, `auth`, `user`) más allá de la usada por `AuthContext`; comportamiento heredado.
8. Resuelta para el registro por `registro-jugadores` (AUT-002): el teléfono es obligatorio y se valida, y la contraseña tiene un máximo de 72 bytes. Sigue sin validación de formato el teléfono del alta de dueño (NEG-007), y el inicio de sesión no limita la longitud de la contraseña.
9. El límite de intentos usa el almacenamiento en memoria por defecto de `express-rate-limit` y cuenta por IP; no hay prueba que lo verifique para `register`.
10. Cobertura: hay pruebas de login (límite 429), JWT, roles y registro (`registroJugador.test.ts`, incluida la validación de `registerSchema`, y `registroConcurrente.test.ts`), pero ninguna del frontend (sin tests). La suite `integration.test.ts` depende de PostgreSQL con usuarios sembrados.
11. `AuthContext` define `loading: false` fijo, por lo que la rama de carga de `ProtectedRoute` no se usa.
12. En los requisitos que nombran "los tres roles" (AUT-034), la regla rige también para un empleado (AUT-039).

## Evidencia

- AUT-001: `backend/src/modules/auth/auth.service.ts:14-49`, `backend/src/modules/auth/auth.controller.ts:8-20`, `backend/src/modules/auth/auth.routes.ts:8`, `backend/prisma/schema.prisma:15-18`.
- AUT-002: `backend/src/modules/auth/auth.dto.ts:3-23`, `backend/src/core/middlewares/errorHandler.ts:12-25`.
- AUT-003: `backend/src/core/config/security.ts:4,26-28`, `backend/src/modules/auth/auth.service.ts:23,33-40,74-82`.
- AUT-004: `backend/src/modules/auth/auth.service.ts:51-84`, `backend/src/modules/auth/auth.dto.ts:25-32`, `backend/src/modules/auth/auth.controller.ts:22-34`, `backend/tests/integration.test.ts:12-22`.
- AUT-005: `backend/src/modules/auth/auth.service.ts:56-67`, `backend/tests/validacionReservas.test.ts:471-476`.
- AUT-006: `backend/src/core/config/security.ts:5,37-42`, `backend/tests/secretosJwt.test.ts:101-108`.
- AUT-007: `backend/src/core/config/security.ts:12-24`, `backend/src/server.ts:27`, `backend/tests/secretosJwt.test.ts:23-62`.
- AUT-008: `backend/src/core/middlewares/auth.ts:9-26`, `backend/src/core/config/security.ts:44-48`, `backend/src/core/types/express.d.ts:5-7`, `backend/tests/secretosJwt.test.ts:66-99`, `backend/tests/rutasAdminReservas.test.ts:75-132`.
- AUT-009: `backend/src/core/middlewares/role.middleware.ts:4-20`, `backend/src/modules/admin/admin.routes.ts:10-11`, `backend/tests/integration.test.ts:49-67`, `backend/tests/rutasAdminReservas.test.ts:30-69`.
- AUT-010: `backend/src/core/middlewares/limitadorAutenticacion.ts:7-16`, `backend/src/modules/auth/auth.routes.ts:8-9`, `backend/tests/validacionReservas.test.ts:465-487`.
- AUT-011: `backend/src/core/middlewares/errorHandler.ts:12-37`, `backend/src/core/errors/AppError.ts:1-29`, `backend/tests/integration.test.ts:55-57`.
- AUT-012: `frontend/src/context/AuthContext.tsx:5-58`, `frontend/src/pages/LoginPage.tsx:17-39`.
- AUT-013: `frontend/src/api/axios.ts:7-31`.
- AUT-014: `frontend/src/components/ProtectedRoute.tsx:10-34`, `frontend/src/App.tsx:21-36`.
- Observaciones: 1 `frontend/src/App.tsx:19-37`; 2 `frontend/src/context/AuthContext.tsx:39-43`; 3 `frontend/src/api/axios.ts:7-31`; 4 `backend/src/core/middlewares/auth.ts:12-14,25`, `frontend/src/pages/LoginPage.tsx:28-32`; 5 `backend/src/core/middlewares/auth.ts:21`; 6 `backend/src/core/middlewares/role.middleware.ts:4`, `frontend/src/components/ProtectedRoute.tsx:29`; 7 `frontend/src/api/axios.ts:9-23`; 8 `backend/src/modules/auth/auth.dto.ts:22`; 9 `backend/src/core/middlewares/limitadorAutenticacion.ts:7-12`; 11 `frontend/src/context/AuthContext.tsx:51`.
- AUT-004 (`configuracion-y-empleados`): `backend/src/modules/auth/auth.service.ts:84`, `backend/src/modules/auth/bloqueoUsuario.ts:5`, `backend/tests/empleadoDesactivado.test.ts`.
- AUT-005 (`configuracion-y-empleados`): `backend/src/modules/auth/auth.service.ts:19`, `backend/src/modules/auth/mensajes.ts`, `backend/tests/empleadoDesactivado.test.ts`.
- AUT-006 (`configuracion-y-empleados`): `backend/src/core/config/security.ts:9`, `backend/tests/payloadJwt.test.ts`.
- AUT-008 (`configuracion-y-empleados`): `backend/src/core/middlewares/auth.ts:3`, `backend/tests/empleadoDesactivado.test.ts`.
- AUT-009 (`configuracion-y-empleados`): `backend/src/core/middlewares/role.middleware.ts:23`, `backend/src/modules/admin/admin.routes.ts:3`, `backend/tests/matrizDePermisos.test.ts`.
- AUT-012 (`configuracion-y-empleados`): `frontend/src/utils/rol.ts:11`, `frontend/src/api/sesion.ts:4`. Guiones G4 (`tasks.md`, orquestador).
- AUT-014 (`configuracion-y-empleados`): `frontend/src/components/ProtectedRoute.tsx:9`, `frontend/src/App.tsx:14`. Guiones G4 (`tasks.md`, orquestador).
- AUT-015 (`configuracion-y-empleados`): `backend/prisma/schema.prisma:18`, `backend/prisma/migrations/20261225120000_rol_empleado/migration.sql`, `backend/prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql`.
- AUT-016 (`configuracion-y-empleados`): `backend/src/modules/auth/sesion.service.ts:169`, `backend/src/modules/empleados/empleados.service.ts:172`, `backend/tests/eliminacionEmpleado.test.ts`.
- AUT-017 (`configuracion-y-empleados`): `backend/src/modules/auth/sesion.service.ts:219`, `backend/tests/empleadoDesactivado.test.ts`.
- AUT-032 (`configuracion-y-empleados`): `backend/src/modules/perfil/perfil.service.ts:18`, `backend/tests/rutasPerfil.test.ts`.
- AUT-033 (`configuracion-y-empleados`): `backend/src/modules/perfil/perfil.service.ts:5`, `backend/tests/edicionPerfil.test.ts`, `backend/tests/concurrenciaEmpleados.test.ts`.
- AUT-039 (`configuracion-y-empleados`): `backend/src/modules/auth/estadoEmpleado.ts:8`, `backend/src/core/middlewares/auth.ts:3`, `backend/tests/empleadoDesactivado.test.ts`, `backend/tests/concurrenciaDesactivacion.test.ts`. Guiones G6 (`tasks.md`, orquestador).
- AUT-040 (`configuracion-y-empleados`): `backend/tests/matrizDePermisos.test.ts`, `backend/tests/empleadoOperacion.test.ts`, `backend/src/modules/admin/admin.routes.ts:3`.
- AUT-041 (`configuracion-y-empleados`): `frontend/src/components/FormularioDatosPersonales.tsx:8`. Guiones G4 (`tasks.md`, orquestador).
- AUT-042 (`configuracion-y-empleados`): `backend/src/modules/auth/permisos.ts:4`, `backend/src/modules/empleados/empleados.dto.ts:8`, `backend/tests/esquemasEmpleados.test.ts`, `backend/tests/migracionPermisos.test.ts`, `frontend/src/utils/accesos.ts:5`. Guiones G3, G5, G9 (`tasks.md`, orquestador).
