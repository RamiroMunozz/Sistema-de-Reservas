# Delta spec: autenticacion (cambio `sesion-persistente`)

Agrega la sesión persistente: token de refresco con rotación, vencimiento por inactividad, revocación y cierre de sesión en el servidor, y la renovación automática en el cliente. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

Definiciones usadas en esta delta:

- **Sesión**: la que se crea en el servidor con cada registro o inicio de sesión exitoso.
- **Token de refresco**: el valor que identifica a una sesión y permite renovarla.
- **Reemplazo** de un token: el token de refresco emitido al renovar con él.
- **Token usado**: el que ya sirvió para una renovación. **Token invalidado**: un reemplazo anulado por AUT-019.

## AGREGADO

### AUT-016: Sesión y token de refresco

El sistema DEBE crear una sesión nueva en cada registro o inicio de sesión exitoso y entregar un token de refresco opaco e impredecible asociado a ella. El sistema DEBE guardar del token de refresco únicamente su hash SHA-256: el valor en claro NO DEBE persistirse ni escribirse en los logs. Cada sesión es independiente de las demás sesiones del mismo usuario. Al borrarse un usuario DEBEN borrarse sus sesiones y tokens de refresco.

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

Cuando se presenta un token usado por primera vez hace más de 60 segundos y ninguno de sus reemplazos fue usado, el sistema DEBE considerar que la respuesta anterior se perdió: DEBE invalidar esos reemplazos, emitir uno nuevo y mantener la sesión vigente.

#### Escenario: Respuesta que no llegó
- Dado un token usado hace 5 minutos cuyo reemplazo nunca se usó
- Cuando se envía la renovación con ese token
- Entonces responde 200 con un reemplazo nuevo y el reemplazo anterior queda invalidado

#### Escenario: El reemplazo nuevo funciona
- Dado el reemplazo emitido tras una respuesta perdida
- Cuando se renueva con él
- Entonces responde 200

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

El sistema DEBE limitar `POST /api/v1/auth/refresh` a 30 intentos fallidos por ventana de 15 minutos y responder 429 con "Demasiados intentos. Probá de nuevo más tarde." al superarlos. Las renovaciones exitosas NO DEBEN contar para el límite. Este contador DEBE ser independiente del de registro e inicio de sesión (AUT-010).

#### Escenario: Límite superado
- Dadas 30 renovaciones fallidas en la ventana
- Cuando se envía una más
- Entonces responde 429 con ese detalle

#### Escenario: Contadores separados
- Dado el límite de renovación agotado
- Cuando se inicia sesión con credenciales correctas
- Entonces responde 200

#### Escenario: Renovaciones exitosas
- Dadas más de 30 renovaciones exitosas en la ventana
- Cuando se envía otra renovación válida
- Entonces responde 200

### AUT-024: Resultado de la renovación en el cliente

Cuando la renovación responde 200, el frontend DEBE reemplazar el `accessToken`, el `refreshToken` y el `user` guardados por los recibidos, y reflejar el rol nuevo sin recargar la página. Solo una respuesta 400 o 401 de la renovación DEBE terminar la sesión local: borrar los datos guardados y quedar sin sesión. Un error de red, un 5xx o un 429 NO DEBEN terminar la sesión: se conservan los datos, la petición original falla con su error y un pedido posterior puede intentar renovar de nuevo.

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

El frontend DEBE ejecutar como máximo una renovación a la vez, compartida entre las peticiones simultáneas y entre las pestañas del mismo navegador. Las peticiones que esperan DEBEN usar el resultado de esa renovación. Si otra pestaña ya renovó la sesión, el frontend DEBE usar los tokens guardados por ella en lugar de iniciar otra renovación.

#### Escenario: Varias peticiones con el token vencido
- Dado un panel que lanza varias peticiones con el token de acceso vencido
- Cuando todas responden 401
- Entonces se envía una sola renovación y cada petición se reintenta con el token nuevo

#### Escenario: Dos pestañas
- Dadas dos pestañas con la misma sesión y el token de acceso vencido
- Cuando ambas hacen una petición a la vez
- Entonces las dos continúan con sesión y ninguna la termina

### AUT-026: Cierre de sesión en el cliente

Al cerrar sesión, el frontend DEBE enviar `POST /api/v1/auth/logout` con el `refreshToken` guardado y borrar `token`, `refreshToken` y `user`. La limpieza local DEBE completarse aunque el pedido al servidor falle. Una renovación en curso NO DEBE volver a guardar tokens ni el `user` después del cierre.

#### Escenario: Cierre normal
- Dado un usuario con sesión
- Cuando cierra sesión desde la barra de navegación
- Entonces se pide el cierre al servidor, se borran las tres claves y queda sin sesión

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

## MODIFICADO

### AUT-001: Registro de usuario

El sistema DEBE permitir registrar un usuario con `POST /api/v1/auth/register` y cuerpo `{ email, password, firstName, lastName, phone? }`, y DEBE responder 201 con `{ user: { id, email, firstName, lastName, role, createdAt }, accessToken, refreshToken }`. El usuario creado recibe siempre el rol `JUGADOR`: el registro NO DEBE crear cuentas `DUENO` ni `SUPER_ADMIN`, y el cuerpo NO DEBE poder fijar el rol ni el negocio.

Motivo: el registro abre una sesión persistente y entrega su token de refresco (AUT-016).
(Previously: la respuesta no incluía `refreshToken`.)

#### Escenario: Registro exitoso

- Dado un correo que no está registrado y datos válidos
- Cuando se envía el registro
- Entonces responde 201 con el usuario (sin `passwordHash`), un `accessToken` y un `refreshToken`, y el rol es `JUGADOR`

#### Escenario: Correo ya registrado

- Dado un usuario existente con el mismo correo
- Cuando se envía el registro con ese correo
- Entonces responde 409 con detalle "El correo electrónico ya se encuentra en uso" y no se crea otro usuario

#### Escenario: Intento de fijar el rol

- Dado un cuerpo de registro válido con un campo `role` igual a `DUENO` o `SUPER_ADMIN`
- Cuando se envía el registro
- Entonces el usuario creado tiene rol `JUGADOR` y ningún negocio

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

### AUT-012: Sesión en el cliente

El frontend DEBE guardar el `accessToken`, el `refreshToken` y el `user` en `localStorage` (`token`, `refreshToken` y `user`) al iniciar sesión, restaurarlos al cargar la aplicación y borrarlos al cerrar sesión. Si la restauración falla, falta el `refreshToken`, o el rol guardado no es uno de los vigentes (`SUPER_ADMIN`, `DUENO` o `JUGADOR`), DEBE limpiar las tres claves y quedar sin sesión. El estado `isAuthenticated` depende de que haya una sesión guardada con `refreshToken` y un `user` válido, y NO DEBE depender solo del token de acceso: un token de acceso vencido no la termina. Tras iniciar sesión, DEBE volver a la ubicación de origen si fue redirigido a `/login` desde ella, y a `/` en caso contrario.

Motivo: la sesión persiste con el token de refresco; las sesiones guardadas antes del cambio no lo tienen y requieren ingresar una vez más.
(Previously: se guardaban solo `token` y `user`, `isAuthenticated` dependía únicamente de la presencia del token y el ingreso navegaba siempre a `/`.)

#### Escenario: Inicio de sesión

- Dado un usuario que abre `/login` directamente, con credenciales válidas
- Cuando envía el formulario
- Entonces se guardan los dos tokens y el usuario, y navega a `/`

#### Escenario: Vuelta a la página de origen

- Dado un visitante sin sesión que abrió `/mis-reservas` y fue redirigido a `/login`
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

## ELIMINADO

(Sin requisitos eliminados.)

## Observaciones a actualizar al archivar

- "Fuera de alcance": quitar el refresco de token; siguen fuera la recuperación de contraseña y la verificación de correo. Quedan fuera además la pantalla de sesiones abiertas, "cerrar todas las sesiones" y la cookie `httpOnly` (cambio `despliegue`).
- Observación 2: resuelta (hay cierre de sesión y revocación en el servidor).
- Observación 3: resuelta (el cliente renueva ante un 401).
- Observación 5: queda acotada a los 15 minutos del token de acceso; la renovación relee rol, negocio y existencia del usuario.
