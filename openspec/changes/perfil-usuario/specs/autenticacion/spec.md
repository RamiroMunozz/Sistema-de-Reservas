# Delta spec: autenticacion (cambio `perfil-usuario`)

Cada usuario consulta sus datos, corrige su nombre, apellido y teléfono, y cambia su contraseña con la sesión iniciada. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

Los requisitos del frontend (AUT-037, AUT-038 y los escenarios de navegador de AUT-014 y AUT-027) no tienen pruebas automáticas (`calidad-ci`): se verifican en el navegador con guiones, en Chromium. Que la compilación, el linter y las suites queden en verde sin pruebas omitidas es un criterio de verificación del cambio y no un comportamiento del sistema: no tiene escenario.

## AGREGADO

### AUT-032: Consulta del perfil propio

El sistema DEBE permitir a un usuario autenticado, de cualquier rol (`JUGADOR`, `DUENO` o `SUPER_ADMIN`), consultar sus datos con `GET /api/v1/perfil`, y DEBE responder 200 con exactamente `{ id, email, firstName, lastName, phone, role }`. `phone` es el valor guardado, sin transformarlo, o `null` si la cuenta no tiene teléfono. La respuesta NO DEBE incluir `passwordHash` ni datos de otra cuenta. El usuario DEBE ser siempre el del token de acceso: ningún identificador enviado por el cliente DEBE tener efecto. Sin token, o con uno inválido o vencido, DEBE responder 401 (AUT-008). Si el usuario del token ya no existe, `GET /api/v1/perfil`, `PATCH /api/v1/perfil` y `PUT /api/v1/perfil/contrasena` DEBEN responder 401 con detalle "La sesión no es válida. Iniciá sesión de nuevo." sin modificar nada. El teléfono NO DEBE agregarse al `user` del registro, del ingreso ni de la renovación.

#### Escenario: Cada rol obtiene su perfil
- Dados un jugador, un dueño y un `SUPER_ADMIN` con sesión
- Cuando cada uno llama a `GET /api/v1/perfil`
- Entonces cada uno responde 200 con sus propios `id`, `email`, `firstName`, `lastName`, `phone` y `role`, sin `passwordHash`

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

El sistema DEBE permitir a un usuario autenticado, de cualquier rol, editar sus datos con `PATCH /api/v1/perfil` y cuerpo `{ firstName, lastName, phone }`, los tres obligatorios, sin pedir la contraseña. `firstName`, `lastName` y `phone` DEBEN cumplir las reglas del registro (AUT-002): nombre y apellido se recortan y tienen de 2 a 100 caracteres; el teléfono se normaliza, tiene de 8 a 15 dígitos y se guarda normalizado. Con datos válidos DEBE responder 200 con el perfil actualizado, con la forma de AUT-032. Un valor ausente, nulo, vacío o inválido DEBE responder 400 con la lista `errors` (`field` y `message`, con `field` igual a `firstName`, `lastName` o `phone`) y NO DEBE modificar ningún dato. La regla del teléfono rige para los tres roles: no se puede vaciar ni guardar otro dato sin un teléfono válido. Cualquier otro campo del cuerpo (entre ellos `email`, `role`, `negocioId`, `id`, `userId`, `password` y `passwordHash`) NO DEBE tener efecto. La edición NO DEBE modificar otras cuentas, cerrar sesiones ni cambiar tokens. No se guarda una copia de los datos anteriores: las reservas con cuenta, también las pasadas, DEBEN mostrar los datos actuales; las reservas de invitado conservan los suyos.

#### Escenario: Edición válida
- Dado un jugador con sesión
- Cuando envía `firstName` "  Ana  ", `lastName` "Pérez" y `phone` "+54 9 11 5555-1234"
- Entonces responde 200 con `firstName` "Ana", `lastName` "Pérez" y `phone` "5491155551234", y eso queda guardado

#### Escenario: Teléfono obligatorio en los tres roles
- Dados un jugador, un dueño y un `SUPER_ADMIN`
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
- Entonces el dueño ve los datos nuevos en esa reserva, y las reservas de invitado del negocio no cambian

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

## MODIFICADO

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

### AUT-014: Rutas protegidas en el frontend

El frontend DEBE redirigir a `/login` (conservando la ubicación de origen) a quien no tenga sesión en las rutas envueltas por `ProtectedRoute`, y DEBE redirigir a `/` a quien no tenga el rol requerido. `/mis-reservas` y `/perfil` exigen sesión, de cualquier rol, y `/admin` exige el rol `DUENO`. La comparación del rol no distingue mayúsculas.

Motivo: se agrega la ruta protegida `/perfil`.
(Previously: las rutas protegidas eran `/mis-reservas` y `/admin`.)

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

#### Escenario: Visitante en el perfil

- Dado un visitante sin sesión
- Cuando abre `/perfil`, es redirigido a `/login` e inicia sesión
- Entonces vuelve a `/perfil`

#### Escenario: Perfil para los tres roles

- Dados un jugador, un dueño y un `SUPER_ADMIN` con sesión
- Cuando abren `/perfil`
- Entonces cada uno ve su propio perfil

### AUT-016: Sesión y token de refresco

El sistema DEBE crear una sesión nueva en cada registro o inicio de sesión exitoso y entregar un token de refresco opaco e impredecible asociado a ella. El sistema DEBE guardar del token de refresco únicamente su hash SHA-256: el valor en claro NO DEBE persistirse ni escribirse en los logs. Cada sesión es independiente de las demás sesiones del mismo usuario, con dos únicas excepciones: el máximo de sesiones activas (crear una sesión PUEDE cerrar la de última actividad más antigua, AUT-030) y el cambio de contraseña, que cierra las demás sesiones (AUT-035). Al borrarse un usuario DEBEN borrarse sus sesiones y tokens de refresco.

Motivo: el cambio de contraseña cierra las demás sesiones del usuario.
(Previously: la única excepción a la independencia era el máximo de sesiones activas.)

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
