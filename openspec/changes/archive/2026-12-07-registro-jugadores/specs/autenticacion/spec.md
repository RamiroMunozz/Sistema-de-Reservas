# Delta spec: autenticacion (cambio `registro-jugadores`)

Agrega la página de registro del jugador, exige el teléfono al registrarse, cierra los huecos de validación del registro y hace que el ingreso y el registro devuelvan al usuario a la página donde estaba. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

| Requisito | Tramo |
|---|---|
| AUT-001, AUT-002 | T1 |
| AUT-012, AUT-031 | T3 |

## AGREGADO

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

## MODIFICADO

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

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/autenticacion/spec.md`, además de la fusión de los requisitos:

- Observación 1: marcar como resuelta; existe la página `/registro` (AUT-031).
- Observación 8: marcar como resuelta para el registro (AUT-002). Dejar constancia de que el teléfono del alta de dueño sigue sin validación de formato (NEG-007) y de que el inicio de sesión no limita la longitud de la contraseña.
- Observación 10: actualizar la cobertura según las pruebas que existan al archivar (registro y validación de `registerSchema`); el frontend sigue sin pruebas.
- "Fuera de alcance": agregar CAPTCHA y tope de registros exitosos (cambio `despliegue`).
