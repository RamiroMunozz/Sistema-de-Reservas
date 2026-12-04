# Delta spec: autenticacion (cambio `correccion-sesion`)

Corrige la sesión persistente: conserva los reemplazos recientes ante una respuesta perdida, limita las renovaciones exitosas por sesión, purga los tokens de refresco viejos, fija un máximo de sesiones activas por usuario y evita que un cierre voluntario deje la página anterior como destino del siguiente ingreso. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

Definiciones usadas en esta delta:

- **Reemplazo** de un token: el token de refresco emitido al renovar con él. **Token usado**: el que ya sirvió para una renovación. **Token invalidado**: un reemplazo anulado por AUT-019.
- **Sesión activa**: la que no está revocada ni vencida (AUT-021).
- **Última actividad** de una sesión: su última renovación exitosa o, si nunca se renovó, su creación.
- **Cierre voluntario**: el cierre de sesión que pide el usuario (AUT-026).

## AGREGADO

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

## MODIFICADO

### AUT-012: Sesión en el cliente

El frontend DEBE guardar el `accessToken`, el `refreshToken` y el `user` en `localStorage` (`token`, `refreshToken` y `user`) al iniciar sesión, restaurarlos al cargar la aplicación y borrarlos al cerrar sesión. Si la restauración falla, falta el `refreshToken`, o el rol guardado no es uno de los vigentes (`SUPER_ADMIN`, `DUENO` o `JUGADOR`), DEBE limpiar las tres claves y quedar sin sesión. El estado `isAuthenticated` depende de que haya una sesión guardada con `refreshToken` y un `user` válido, y NO DEBE depender solo del token de acceso: un token de acceso vencido no la termina. Tras iniciar sesión, DEBE volver a la ubicación de origen si fue redirigido a `/login` desde ella, y a `/` en caso contrario. Un cierre voluntario NO DEBE dejar la página donde se cerró como ubicación de origen en esa pestaña: el siguiente ingreso en ella DEBE navegar a `/` (AUT-026).

Motivo: tras cerrar sesión, el siguiente ingreso volvía a la página anterior.
(Previously: no se distinguía el cierre voluntario de otras redirecciones a `/login`.)

#### Escenario: Inicio de sesión

- Dado un usuario que abre `/login` directamente, con credenciales válidas
- Cuando envía el formulario
- Entonces se guardan los dos tokens y el usuario, y navega a `/`

#### Escenario: Vuelta a la página de origen

- Dado un visitante sin sesión que abrió `/mis-reservas` y fue redirigido a `/login`
- Cuando inicia sesión
- Entonces navega a `/mis-reservas`

#### Escenario: Ingreso después de un cierre voluntario

- Dado un usuario que cerró sesión estando en `/mis-reservas` o en `/admin`
- Cuando el siguiente ingreso se hace en esa misma pestaña, con el mismo usuario o con otro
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

### AUT-023: Límite de renovaciones fallidas

El sistema DEBE limitar `POST /api/v1/auth/refresh` a 30 intentos fallidos por ventana de 15 minutos y responder 429 con "Demasiados intentos. Probá de nuevo más tarde." al superarlos. Las renovaciones exitosas NO DEBEN contar para este límite: se acotan aparte con el cupo por sesión (AUT-028). Las rechazadas con 429 por ese cupo SÍ cuentan como intentos fallidos. Este contador DEBE ser independiente del de registro e inicio de sesión (AUT-010).

Motivo: las renovaciones exitosas pasan a tener un cupo por sesión.
(Previously: no existía ningún límite para las renovaciones exitosas.)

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
