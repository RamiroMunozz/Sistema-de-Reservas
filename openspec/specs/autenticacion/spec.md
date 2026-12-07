# Spec: autenticacion

## Propósito

Describe el comportamiento vigente (multi-tenant) de la identidad de los usuarios: registro, inicio de sesión con token JWT, verificación del token en rutas protegidas, control de acceso por rol (`JUGADOR` y `DUENO`), límite de intentos y manejo de la sesión en el frontend. Las reglas de cada recurso protegido se documentan en la spec de su dominio.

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

El sistema DEBE guardar la contraseña únicamente como hash bcrypt (12 rondas) en `passwordHash`, y NO DEBE devolver el hash en las respuestas de registro ni de inicio de sesión.

#### Escenario: Respuesta sin hash

- Dado un registro o inicio de sesión exitoso
- Cuando se recibe la respuesta
- Entonces el objeto `user` no contiene `passwordHash`

### AUT-004: Inicio de sesión

El sistema DEBE permitir iniciar sesión con `POST /api/v1/auth/login` y cuerpo `{ email, password }`, y DEBE responder 200 con `{ user: { id, email, firstName, lastName, role }, accessToken, refreshToken }`. El `email` se normaliza igual que en el registro y `password` solo debe ser no vacía.

Motivo: el inicio de sesión abre una sesión persistente y entrega su token de refresco (AUT-016).
(Previously: la respuesta no incluía `refreshToken`.)

#### Escenario: Credenciales correctas

- Dado un usuario registrado
- Cuando envía su correo y su contraseña correcta
- Entonces responde 200 con el usuario, un `accessToken` y un `refreshToken`

#### Escenario: Cuerpo inválido

- Dado un cuerpo con correo mal formado o `password` vacía
- Cuando se envía el inicio de sesión
- Entonces responde 400 con la lista `errors`

### AUT-005: Mensaje uniforme ante credenciales inválidas

El sistema DEBE responder 401 con detalle "Credenciales inválidas" tanto si el correo no existe como si la contraseña es incorrecta, sin distinguir el motivo.

#### Escenario: Correo inexistente

- Dado un correo que no está registrado
- Cuando se intenta iniciar sesión
- Entonces responde 401 "Credenciales inválidas"

#### Escenario: Contraseña incorrecta

- Dado un usuario registrado
- Cuando envía una contraseña incorrecta
- Entonces responde 401 "Credenciales inválidas"

### AUT-006: Contenido y vigencia del token de acceso

El sistema DEBE emitir el `accessToken` como JWT firmado con HS256 con el secreto de `JWT_SECRET`, con una carga que contiene como mínimo `userId` y `role` (uno de `SUPER_ADMIN`, `DUENO` o `JUGADOR`) y vigencia de 15 minutos. Vencido el token de acceso, se obtiene uno nuevo mediante la renovación de la sesión (AUT-017).

Motivo: se emite un token de refresco; la vigencia del token de acceso no cambia.
(Previously: no se emitía refresh token.)

#### Escenario: Token emitido

- Dado un registro, inicio de sesión o renovación exitosos
- Cuando se decodifica el `accessToken`
- Entonces el encabezado indica `HS256`, la carga contiene `userId` y `role`, y vence a los 15 minutos

#### Escenario: Rol del token

- Dados un jugador, un dueño y un `SUPER_ADMIN` que inician sesión
- Cuando se decodifican sus `accessToken`
- Entonces sus `role` son `JUGADOR`, `DUENO` y `SUPER_ADMIN` respectivamente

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

El sistema DEBE exigir el encabezado `Authorization: Bearer <token>` en las rutas protegidas y DEBE responder 401 si falta o no usa el esquema `Bearer` (mensaje "Token no proporcionado o inválido."), o si el token es inválido o está vencido (mensaje "Token inválido o expirado."). Cuando es válido, DEBE exponer `{ userId, role }` como `req.user`. Solo se acepta el algoritmo HS256.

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

El sistema DEBE permitir el acceso a las rutas restringidas solo a los roles permitidos, y DEBE responder 403 con "No tienes los permisos necesarios para realizar esta acción" a un usuario autenticado con otro rol. Si no hay usuario en la petición, DEBE responder 401 con "Usuario no autenticado". Todas las rutas bajo `/api/v1/admin` exigen el rol `DUENO`. Las operaciones de plataforma (alta de negocio, NEG-007) exigen el rol `SUPER_ADMIN`. Un token cuyo rol sea un valor anterior (`USER` o `ADMIN`) NO DEBE conceder acceso a ninguna ruta restringida por rol.

Motivo: control de acceso con los roles nuevos (AUT-015).
(Previously: los roles eran `USER` y `ADMIN`, y las rutas de `/api/v1/admin` exigían `ADMIN`.)

#### Escenario: Usuario sin rol suficiente

- Dado un token con rol `JUGADOR`
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 403

#### Escenario: Dueño

- Dado un token con rol `DUENO`
- Cuando llama a `GET /api/v1/admin/metrics` con fechas válidas
- Entonces responde 200

#### Escenario: SUPER_ADMIN en rutas de dueño

- Dado un token con rol `SUPER_ADMIN`
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 403

#### Escenario: Dueño en rutas de plataforma

- Dado un token con rol `DUENO`
- Cuando llama a la operación de alta de negocio
- Entonces responde 403

#### Escenario: Sin token en ruta de administración

- Dado un pedido sin token
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 401

#### Escenario: Token con rol anterior

- Dado un token válido con rol `ADMIN` emitido antes del cambio
- Cuando llama a una ruta de `/api/v1/admin`
- Entonces responde 403 y el usuario debe iniciar sesión de nuevo para obtener un token con el rol `DUENO`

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

El frontend DEBE guardar el `accessToken`, el `refreshToken` y el `user` en `localStorage` (`token`, `refreshToken` y `user`) al iniciar sesión o registrarse, restaurarlos al cargar la aplicación y borrarlos al cerrar sesión. Si la restauración falla, falta el `refreshToken`, o el rol guardado no es uno de los vigentes (`SUPER_ADMIN`, `DUENO` o `JUGADOR`), DEBE limpiar las tres claves y quedar sin sesión. El estado `isAuthenticated` depende de que haya una sesión guardada con `refreshToken` y un `user` válido, y NO DEBE depender solo del token de acceso: un token de acceso vencido no la termina.

Tras iniciar sesión o registrarse, DEBE volver a la ubicación de origen y, si no la hay, a `/`. Es ubicación de origen la ruta protegida desde la que fue redirigido a `/login`, o la página donde estaba al pulsar "Iniciar Sesión" o "Crear cuenta" en la barra de navegación (por ejemplo, `/<slug>`). Al pasar entre `/login` y `/registro`, por los enlaces cruzados o por los botones de la barra, DEBE conservarse la ubicación de origen recibida. `/login` y `/registro` NO DEBEN ser destino. Un cierre voluntario NO DEBE dejar la página donde se cerró como ubicación de origen en esa pestaña (AUT-026): el ingreso o registro hecho desde la pantalla a la que lleva el cierre DEBE navegar a `/`; una redirección o un clic en la barra posteriores, hechos desde otra página, fijan un origen nuevo.

Motivo: al ingresar desde la barra estando en `/<slug>`, el jugador volvía a `/` y perdía el negocio, y existe una segunda forma de obtener sesión (el registro, AUT-031).
(Previously: solo se volvía al origen tras una redirección a `/login`; no se contemplaban el registro ni los botones de la barra.)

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

El frontend DEBE redirigir a `/login` (conservando la ubicación de origen) a quien no tenga sesión en las rutas envueltas por `ProtectedRoute`, y DEBE redirigir a `/` a quien no tenga el rol requerido. `/mis-reservas` exige sesión y `/admin` exige el rol `DUENO`. La comparación del rol no distingue mayúsculas.

Motivo: el rol de `/admin` pasa de `ADMIN` a `DUENO` (AUT-015).
(Previously: `/admin` exigía el rol `ADMIN`.)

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

### AUT-015: Roles del sistema y vínculo con el negocio

El sistema DEBE reconocer exactamente tres roles: `SUPER_ADMIN` (plataforma), `DUENO` (dueño de un negocio) y `JUGADOR` (cuenta global de jugador). Los valores anteriores `USER` y `ADMIN` DEJAN de existir: `USER` pasa a `JUGADOR` y `ADMIN` pasa a `DUENO`, en la base, en los tokens emitidos, en las respuestas y en las rutas protegidas. Una cuenta `DUENO` DEBE estar vinculada a exactamente un negocio (NEG-009); `JUGADOR` y `SUPER_ADMIN` no tienen negocio. Toda operación del dueño DEBE actuar sobre el negocio de su cuenta, sin aceptar un negocio enviado por el cliente. Las menciones de `USER` y `ADMIN` que permanezcan en las demás specs vigentes se leen como `JUGADOR` y `DUENO`.

Motivo: ADR 0002 y decisión D3 del cambio.

#### Escenario: Roles disponibles
- Dado el sistema tras el cambio
- Cuando se consultan los roles de las cuentas existentes
- Entonces solo hay cuentas con rol `SUPER_ADMIN`, `DUENO` o `JUGADOR`

#### Escenario: Dueño con su negocio
- Dada una cuenta `DUENO`
- Cuando opera sobre el panel
- Entonces actúa solo sobre el negocio al que está vinculada, sin importar valores de negocio enviados en la petición

#### Escenario: Renombre de los roles previos
- Dadas cuentas con rol `USER` y `ADMIN` previas al cambio
- Cuando se aplica la migración
- Entonces las primeras quedan como `JUGADOR` y las segundas como `DUENO` (NEG-011)

### AUT-016: Sesión y token de refresco

El sistema DEBE crear una sesión nueva en cada registro o inicio de sesión exitoso y entregar un token de refresco opaco e impredecible asociado a ella. El sistema DEBE guardar del token de refresco únicamente su hash SHA-256: el valor en claro NO DEBE persistirse ni escribirse en los logs. Cada sesión es independiente de las demás sesiones del mismo usuario, con la única excepción del máximo de sesiones activas: crear una sesión PUEDE cerrar la de última actividad más antigua (AUT-030). Al borrarse un usuario DEBEN borrarse sus sesiones y tokens de refresco.

Motivo: crear una sesión ahora puede cerrar otra del mismo usuario.
(Previously: las sesiones de un usuario eran independientes sin excepciones.)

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

### AUT-017: Renovación de la sesión

El sistema DEBE permitir renovar una sesión con `POST /api/v1/auth/refresh` y cuerpo `{ refreshToken }`, sin exigir el encabezado `Authorization`. Cuando el token de refresco es aceptado (AUT-018 a AUT-021), DEBE responder 200 con `{ user, accessToken, refreshToken }`: `user` con la misma forma que en el inicio de sesión (`{ id, email, firstName, lastName, role }`, sin `passwordHash`), un `accessToken` nuevo (AUT-006) y un `refreshToken` nuevo, distinto del recibido. El `user`, y el rol y el negocio del nuevo `accessToken`, DEBEN leerse de los datos actuales del usuario, no del token anterior. La renovación NO DEBE exigir que el negocio del dueño esté activo: se comporta igual que el inicio de sesión. Todo rechazo de un token de refresco (desconocido, invalidado, reutilizado, de una sesión revocada o vencida, o de un usuario borrado) DEBE responder 401 con detalle "La sesión no es válida. Iniciá sesión de nuevo.", sin distinguir el motivo. Un cuerpo sin `refreshToken`, o con un valor vacío o que no sea texto, DEBE responder 400 con la lista `errors`.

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

El frontend DEBE reflejar en las demás pestañas abiertas el cierre de sesión (voluntario o por rechazo de la renovación) y la renovación de tokens y del `user` ocurridos en una, sin recargar la página.

#### Escenario: Cierre en otra pestaña
- Dadas dos pestañas con sesión, una de ellas en `/mis-reservas`
- Cuando se cierra la sesión en la otra
- Entonces la primera queda sin sesión y es redirigida a `/login`

#### Escenario: Renovación en otra pestaña
- Dadas dos pestañas con la misma sesión
- Cuando una renueva los tokens
- Entonces la siguiente petición de la otra usa los tokens nuevos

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

La barra de navegación sin sesión DEBE ofrecer "Iniciar Sesión" y "Crear cuenta", que llevan a `/login` y a `/registro`; la página de ingreso DEBE ofrecer un enlace a `/registro` y la de registro un enlace a `/login`. La ubicación de origen que reciben esos accesos se rige por AUT-012. Con sesión, la barra NO DEBE ofrecer "Crear cuenta" y DEBE mostrar el `firstName` y el `lastName` del usuario. La página de registro NO DEBE redirigir automáticamente a quien ya tiene sesión.

Motivo: el registro solo era accesible por API y la barra mostraba el nombre del usuario en blanco.

#### Escenario: Registro desde la página

- Dado un visitante sin sesión en `/registro` con datos válidos, el teléfono "11 5555 1234" y las dos contraseñas iguales
- Cuando envía el formulario
- Entonces se envía el registro con `phone` "5491155551234", queda con sesión de rol `JUGADOR` y la barra muestra su nombre y su apellido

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
- Entonces ve su nombre y su apellido y no ve "Crear cuenta"

#### Escenario: Usuario que ya tiene sesión

- Dado un usuario con sesión
- Cuando abre `/registro`
- Entonces la página se muestra sin redirigirlo

## Fuera de alcance

- Reglas de titularidad de reservas y pagos (ver `reservas` y `pagos`).
- Multi-tenant, rol `SUPER_ADMIN` y cuenta global de jugador (objetivo, ADR 0002).
- Recuperación de contraseña y verificación de correo (no implementadas).
- Pantalla de sesiones abiertas, "cerrar todas las sesiones" y cookie `httpOnly` (cambio `despliegue`).
- CAPTCHA y tope de registros exitosos en el registro (cambio `despliegue`).

## Observaciones

1. Resuelta por `registro-jugadores`: existe la página `/registro` (AUT-031). `AUT-001` también sigue accesible por API.
2. Resuelta por `sesion-persistente`: hay cierre de sesión y revocación en el servidor.
3. Resuelta por `sesion-persistente`: el cliente renueva la sesión ante un 401.
4. Inconsistencia de formato: `authenticate` responde `{ message }` en 401, mientras el resto usa `{ detail }`. `LoginPage` solo lee `detail`.
5. `authenticate` confía en el rol del token sin consultar la base; un cambio de rol o la baja del usuario no surten efecto hasta que el token vence. Queda acotada a los 15 minutos del token de acceso; la renovación relee rol, negocio y existencia del usuario.
6. `requireRole` recibe `string[]` sin tipado del rol, y `ProtectedRoute` compara roles ignorando mayúsculas, mientras el backend lo hace de forma exacta.
7. El interceptor de `axios.ts` busca el token en varias claves (`token`, `accessToken`, `auth`, `user`) más allá de la usada por `AuthContext`; comportamiento heredado.
8. Resuelta para el registro por `registro-jugadores` (AUT-002): el teléfono es obligatorio y se valida, y la contraseña tiene un máximo de 72 bytes. Sigue sin validación de formato el teléfono del alta de dueño (NEG-007), y el inicio de sesión no limita la longitud de la contraseña.
9. El límite de intentos usa el almacenamiento en memoria por defecto de `express-rate-limit` y cuenta por IP; no hay prueba que lo verifique para `register`.
10. Cobertura: hay pruebas de login (límite 429), JWT, roles y registro (`registroJugador.test.ts`, incluida la validación de `registerSchema`, y `registroConcurrente.test.ts`), pero ninguna del frontend (sin tests). La suite `integration.test.ts` depende de PostgreSQL con usuarios sembrados.
11. `AuthContext` define `loading: false` fijo, por lo que la rama de carga de `ProtectedRoute` no se usa.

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
