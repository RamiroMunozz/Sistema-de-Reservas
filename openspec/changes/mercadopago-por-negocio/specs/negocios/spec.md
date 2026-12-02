# Delta spec: negocios (cambio `mercadopago-por-negocio`)

Agrega la conexión de Mercado Pago de cada negocio (OAuth en modo marketplace, DP-15): una conexión por negocio, flujo de autorización del dueño, consulta de estado, desconexión, tokens cifrados y nunca expuestos, renovación serializada y tratamiento de la revocación. Todos los requisitos son nuevos (continúan la numeración `NEG`); no se modifica ninguno de `NEG-001` a `NEG-012`. El uso de la conexión en los cobros se describe en `pagos` (PAG-028 en adelante) y la sección del panel en `administracion` (ADM-020 en adelante). Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

Vocabulario: "conexión vigente" es una conexión en estado `CONECTADA` (no `DESCONECTADA` ni `REVOCADA`) cuyo negocio puede usar su token (de ser necesario, renovándolo según NEG-021). Los estados literales son `CONECTADA`, `REVOCADA` y `DESCONECTADA`. Un negocio sin fila de conexión se comporta y se informa como `DESCONECTADA`.

## AGREGADO

### NEG-013: Una conexión de Mercado Pago por negocio

El sistema DEBE permitir, como máximo, una conexión de Mercado Pago por negocio (relación 1:1), aunque el negocio tenga varios complejos. La conexión DEBE guardar el usuario de Mercado Pago (`mpUserId`), el access token y el refresh token cifrados (NEG-014), el vencimiento del access token, el estado de la conexión (`CONECTADA`, `REVOCADA` o `DESCONECTADA`), el instante de conexión (`conectadoEn`, en UTC) y el último error (solo un código fijo, nunca un mensaje de Mercado Pago). Solo el estado `CONECTADA` tiene tokens y vencimiento: la desconexión y la revocación conservan la fila (con el `mpUserId`) y borran los tokens. NO DEBE existir unicidad sobre `mpUserId`: la misma cuenta de Mercado Pago PUEDE estar conectada a varios negocios (D12), y el aislamiento se mantiene por la reserva y el negocio (PAG-028). Los negocios existentes, incluido `principal`, NO DEBEN tener conexión tras aplicar el cambio: se conectan a mano como cualquier otro negocio, y el token de `MERCADOPAGO_ACCESS_TOKEN` no se migra ni se siembra.

Motivo: DP-15 y decisiones D1, D5 y D8 de la propuesta.

#### Escenario: Conexión única por negocio
- Dado un negocio con una conexión guardada
- Cuando se intenta guardar una segunda conexión para el mismo negocio
- Entonces la base la rechaza y el negocio sigue con una sola conexión

#### Escenario: Varios complejos, una conexión
- Dado un negocio con dos complejos y una conexión vigente
- Cuando se cobra una seña en cualquiera de los dos complejos
- Entonces se usa la misma conexión del negocio

#### Escenario: Misma cuenta en dos negocios
- Dados los negocios A y B
- Cuando ambos dueños conectan la misma cuenta de Mercado Pago (mismo `mpUserId`)
- Entonces ambas conexiones se guardan, cada una con sus propios tokens

#### Escenario: La desconexión conserva la fila
- Dado un negocio con una conexión vigente
- Cuando se desconecta
- Entonces la fila sigue siendo única para el negocio, con estado `DESCONECTADA` y sin tokens ni vencimiento

#### Escenario: Negocio `principal` sin conexión inicial
- Dada la migración del cambio aplicada sobre una base con el negocio `principal` y `MERCADOPAGO_ACCESS_TOKEN` definido en el entorno
- Cuando se consulta el estado de la conexión de `principal`
- Entonces el negocio figura sin conexión y el token del entorno no se usó para crear ninguna conexión

### NEG-014: Tokens cifrados en reposo y nunca expuestos

El sistema DEBE guardar el access token y el refresh token de cada conexión cifrados en reposo (AES-256-GCM) con la clave de la variable `MERCADOPAGO_CLAVE_CIFRADO` (32 bytes), con un valor de inicialización propio de cada registro y la versión de la clave usada. Solo el servicio de conexión PUEDE leer y descifrar los tokens. Los tokens y el `code` de autorización NO DEBEN aparecer en ninguna respuesta de la API (incluidas las de error), en el log ni en los mensajes de error, y consultar un negocio u otra entidad NO DEBE arrastrar los tokens. Cada token queda atado a su negocio y a su campo (access o refresh): un token copiado a la fila de otro negocio, o puesto en el campo del otro token, NO DEBE poder descifrarse. La clave es de 32 bytes codificados en base64. Cuando la clave está definida pero no es válida, el servidor NO DEBE arrancar; cuando falta, el servidor arranca con el aviso de PAG-008 y toda operación que necesite cifrar o descifrar (iniciar la conexión, cobrar, renovar) responde 503 (PAG-007).

#### Escenario: Token cifrado en la base
- Dada una conexión recién guardada con el access token `APP_USR-123`
- Cuando se lee la fila directamente de la base
- Entonces el valor guardado no contiene `APP_USR-123` y se puede descifrar con la clave y el valor de inicialización del registro

#### Escenario: Valor de inicialización distinto por registro
- Dadas dos conexiones guardadas con el mismo token
- Cuando se comparan los valores cifrados
- Entonces son distintos

#### Escenario: Respuestas y errores sin tokens
- Dada una conexión vigente
- Cuando el dueño consulta el estado, o una operación de Mercado Pago falla y se registra el error
- Entonces ni la respuesta ni el log ni el último error guardado contienen el access token, el refresh token ni el `code`

#### Escenario: Token atado a su negocio
- Dado un access token cifrado para el negocio A
- Cuando se intenta descifrar como token del negocio B, o como refresh token de A
- Entonces el descifrado falla sin revelar el token

#### Escenario: Clave de cifrado inválida
- Dada `MERCADOPAGO_CLAVE_CIFRADO` definida con una longitud distinta de 32 bytes o con formato no válido
- Cuando arranca el servidor
- Entonces falla la validación de arranque y el servidor no inicia

#### Escenario: Clave de cifrado ausente
- Dada `MERCADOPAGO_CLAVE_CIFRADO` sin definir
- Cuando arranca el servidor y luego un dueño inicia la conexión
- Entonces el servidor arranca con el aviso de PAG-008 y el inicio responde 503

### NEG-015: Inicio de la conexión por el dueño

El sistema DEBE permitir a un `DUENO` iniciar la conexión de su negocio con `POST /api/v1/negocio/mercadopago/conectar` y responder 200 con `{ urlAutorizacion }`, la URL de autorización de Mercado Pago, que lleva el identificador de la aplicación, la `redirect_uri` fija (NEG-017) y el `state` (NEG-016). El negocio se toma siempre del token del dueño. El inicio se permite siempre que el negocio esté activo, también si ya tiene una conexión `CONECTADA` (reconexión, NEG-020). DEBE responder 401 sin token y 403 para los roles `JUGADOR` y `SUPER_ADMIN`. Si el negocio del dueño está inactivo, DEBE rechazar el inicio con 403 y NO DEBE generar ningún `state` (decisión D3). Si falta alguna de las variables de la aplicación (`MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` o `MERCADOPAGO_CLAVE_CIFRADO`), DEBE responder 503 con el mensaje de PAG-007 sin generar `state`. Al iniciar una conexión DEBE descartar los `state` vencidos.

#### Escenario: Inicio exitoso
- Dado el dueño de un negocio activo y la aplicación configurada
- Cuando llama a `POST /negocio/mercadopago/conectar`
- Entonces responde 200 con `urlAutorizacion`, que contiene su `state` y la `redirect_uri` fija

#### Escenario: Inicio estando conectado
- Dado el dueño de un negocio activo con la conexión `CONECTADA`
- Cuando llama a `POST /negocio/mercadopago/conectar`
- Entonces responde 200 con `urlAutorizacion` y la conexión actual no cambia hasta completarse el callback

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a la operación
- Entonces responde 403 y no se genera ningún `state`

#### Escenario: Sin token
- Dado un pedido sin token válido
- Cuando llama a la operación
- Entonces responde 401

#### Escenario: Negocio inactivo
- Dado el dueño de un negocio con `activo` falso
- Cuando llama a la operación
- Entonces responde 403 y no se genera ningún `state`

#### Escenario: Se descartan los `state` vencidos
- Dados `state` vencidos de cualquier negocio guardados
- Cuando un dueño inicia la conexión
- Entonces los `state` vencidos dejan de existir y se guarda el nuevo

#### Escenario: Aplicación sin configurar
- Dada `MERCADOPAGO_CLIENT_ID` vacía
- Cuando el dueño de un negocio activo llama a la operación
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se genera ningún `state`

### NEG-016: `state` de un solo uso con vencimiento

El sistema DEBE generar, en cada inicio de conexión, un `state` aleatorio, único por intento y sin datos sensibles, guardado en el servidor asociado al negocio del dueño, con un vencimiento de unos 10 minutos y de un solo uso. El negocio de la conexión se determina siempre por el `state` guardado, nunca por un dato enviado en el callback.

#### Escenario: `state` distinto por intento
- Dado un dueño que inicia la conexión dos veces
- Cuando se comparan las URLs devueltas
- Entonces los `state` son distintos

#### Escenario: `state` asociado al negocio
- Dados los negocios A y B con un inicio de conexión cada uno
- Cuando llega el callback con el `state` del negocio A
- Entonces la conexión resultante pertenece al negocio A

### NEG-017: Callback de autorización

El sistema DEBE exponer, sin autenticación de usuario, `GET /api/v1/mercadopago/callback` con la `redirect_uri` fija `<BACKEND_URL>/api/v1/mercadopago/callback`. DEBE validar el `state` (existente, no vencido, no usado y de un negocio activo), canjear el `code` con Mercado Pago, cifrar y guardar los tokens y el `mpUserId` con estado `CONECTADA` y `conectadoEn` actual, consumir el `state` (de un solo uso, aun ante dos callbacks simultáneos con el mismo `state`: solo uno prospera), y redirigir a `<FRONTEND_URL>/admin?mercadopago=conectado`. Si el `state` falta, tiene un formato inválido, no existe, está vencido o ya fue usado, DEBE responder 400 con el formato de error habitual, sin guardar nada y sin llamar a Mercado Pago. Si el negocio del `state` está inactivo, NO DEBE guardar la conexión (D3). Si el usuario rechaza la autorización, falta el `code` o Mercado Pago rechaza el canje del `code`, NO DEBE guardar ni modificar la conexión y DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=error`, sin exponer detalle interno ni registrar el `code`. Guardar una conexión estando el negocio ya `CONECTADA` (reconexión, NEG-020) DEBE reemplazar la conexión anterior. El guardado se serializa por negocio con la renovación (NEG-021).

#### Escenario: Conexión exitosa
- Dado un `state` vigente del negocio A y un `code` que Mercado Pago acepta
- Cuando llega el callback
- Entonces la conexión de A queda `CONECTADA` con los tokens cifrados y su `mpUserId`, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=conectado`

#### Escenario: `state` con formato inválido
- Dado un callback con un `state` ausente o con caracteres o longitud no válidos
- Cuando llega
- Entonces responde 400 sin consultar la base ni llamar a Mercado Pago

#### Escenario: Dos callbacks simultáneos con el mismo `state`
- Dado un `state` vigente
- Cuando llegan dos callbacks simultáneos con ese `state`
- Entonces uno completa la conexión y el otro responde 400

#### Escenario: `state` inexistente
- Dado un callback con un `state` que nunca se emitió
- Cuando llega
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` vencido
- Dado un `state` emitido hace más de 10 minutos
- Cuando llega el callback
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` reutilizado
- Dado un `state` ya usado en un callback exitoso
- Cuando llega otro callback con el mismo `state`
- Entonces responde 400 y la conexión no cambia

#### Escenario: Negocio inactivo al volver de Mercado Pago
- Dado un `state` vigente cuyo negocio pasó a inactivo después del inicio
- Cuando llega el callback
- Entonces no se guarda la conexión

#### Escenario: Callback sin `code`
- Dado un `state` vigente y un callback sin `code` ni `error`
- Cuando llega
- Entonces no se guarda la conexión y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Autorización rechazada o `code` inválido
- Dado un callback donde el usuario rechazó la autorización, o cuyo `code` Mercado Pago no acepta
- Cuando llega
- Entonces no se guarda ni se modifica la conexión y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

### NEG-018: Consulta del estado de la conexión

El sistema DEBE permitir a un `DUENO` consultar la conexión de su negocio con `GET /api/v1/negocio/mercadopago` y responder 200 con exactamente `{ conectado, estado, mpUserId, conectadoEn }` (`conectadoEn` en ISO UTC), sin tokens ni datos de otro negocio. `conectado` es verdadero solo con `estado` `CONECTADA`. Un negocio sin fila de conexión, o con estado `DESCONECTADA`, DEBE informar `conectado` falso, `estado` `DESCONECTADA` y `mpUserId` y `conectadoEn` nulos. Con estado `REVOCADA` DEBE informar `conectado` falso y conservar `mpUserId` y `conectadoEn` de la última conexión. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`.

#### Escenario: Negocio conectado
- Dado un negocio con una conexión vigente
- Cuando su dueño consulta el estado
- Entonces responde 200 con `conectado` verdadero, `estado` `CONECTADA`, su `mpUserId` y `conectadoEn`, y exactamente esas cuatro claves, sin ningún token

#### Escenario: Negocio sin conexión
- Dado un negocio sin fila de conexión
- Cuando su dueño consulta el estado
- Entonces responde 200 con `conectado` falso, `estado` `DESCONECTADA` y `mpUserId` y `conectadoEn` nulos

#### Escenario: Conexión revocada
- Dado un negocio cuya conexión fue marcada `REVOCADA` (NEG-023)
- Cuando su dueño consulta el estado
- Entonces `conectado` es falso, `estado` es `REVOCADA` y el `mpUserId` de la última conexión se conserva

#### Escenario: Aislamiento
- Dados los negocios A y B, solo B conectado
- Cuando el dueño de A consulta el estado
- Entonces ve su negocio sin conexión y ningún dato de B

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando consulta el estado
- Entonces responde 403

### NEG-019: Desconexión

El sistema DEBE permitir a un `DUENO` desconectar la conexión de su negocio: con `DELETE /api/v1/negocio/mercadopago`: DEBE borrar el access token, el refresh token y el vencimiento, dejar el estado `DESCONECTADA`, y responder 200 con el estado de NEG-018. La desconexión se permite siempre, aun con reservas `PENDING` o pagos por reembolsar (decisión D4); la advertencia es de la interfaz (ADM-021). Desconectar un negocio sin conexión o ya desconectado DEBE responder 200 sin cambios. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`. La desconexión actúa solo en la base: no revoca la autorización en Mercado Pago. Mientras el negocio no se reconecte, no se pueden crear cobros nuevos ni reembolsar (PAG-024, D13).

#### Escenario: Desconexión exitosa
- Dado un negocio con una conexión vigente
- Cuando su dueño la desconecta
- Entonces responde 200 con `estado` `DESCONECTADA`, los tokens quedan borrados y la consulta de estado informa `mpUserId` y `conectadoEn` nulos

#### Escenario: Con reservas pendientes
- Dado un negocio conectado con una reserva de invitado `PENDING` y un pago pendiente de reembolso
- Cuando su dueño desconecta
- Entonces la desconexión se realiza igual, las reservas y los pagos no se modifican y el reembolso pendiente queda sin poder hacerse hasta reconectar

#### Escenario: Ya desconectado
- Dado un negocio sin conexión vigente
- Cuando su dueño desconecta
- Entonces responde 200 con `estado` `DESCONECTADA` y nada cambia

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando intenta desconectar
- Entonces responde 403 y la conexión no cambia

#### Escenario: Solo el propio negocio
- Dados los negocios A y B, ambos conectados
- Cuando el dueño de A desconecta
- Entonces la conexión de A queda desconectada y la de B no cambia

### NEG-020: Reconexión

El sistema DEBE permitir a un negocio activo conectarse de nuevo con el mismo flujo de NEG-015 a NEG-017 en cualquier estado (`DESCONECTADA`, `REVOCADA` y también `CONECTADA`; D11), conservando una única conexión por negocio: el callback exitoso reemplaza los tokens, el `mpUserId`, `conectadoEn` y el estado, y limpia el último error. Si la cuenta nueva tiene un `mpUserId` distinto del anterior, DEBE aceptarla. Reconectar con otra cuenta tiene estas consecuencias, que la interfaz advierte antes de iniciar (ADM-021): los pagos de preferencias creadas con la cuenta anterior llegan con un `collector_id` distinto y se ignoran con una advertencia de revisión manual (PAG-028), y los reembolsos de esos pagos no se pueden hacer con el token nuevo (PAG-024). NO DEBE existir reconciliación automática de los pagos recibidos mientras el negocio estaba sin conexión o con otra cuenta (D9).

#### Escenario: Reconexión tras una desconexión
- Dado un negocio desconectado
- Cuando su dueño completa el flujo de conexión
- Entonces la conexión queda `CONECTADA` con tokens nuevos y sigue habiendo una sola fila para el negocio

#### Escenario: Reconexión tras una revocación
- Dado un negocio con conexión `REVOCADA`
- Cuando su dueño completa el flujo de conexión
- Entonces la conexión queda `CONECTADA` y el último error se limpia

#### Escenario: Reconexión estando conectado con la misma cuenta
- Dado un negocio `CONECTADA` con `mpUserId` "111"
- Cuando su dueño completa el flujo con la misma cuenta
- Entonces los tokens se reemplazan, `conectadoEn` se actualiza y el negocio sigue con una sola conexión

#### Escenario: Reconexión estando conectado con otra cuenta
- Dado un negocio `CONECTADA` con `mpUserId` "111"
- Cuando su dueño completa el flujo con una cuenta de `mpUserId` "222"
- Entonces la conexión queda con `mpUserId` "222" y los tokens nuevos, y los pagos de links creados con la cuenta "111" se ignoran con advertencia (PAG-028)

#### Escenario: Reconexión de un negocio inactivo
- Dado un negocio inactivo
- Cuando intenta reconectarse
- Entonces el inicio responde 403 (NEG-015) y la conexión no cambia

### NEG-021: Renovación del token bajo demanda y serializada

El sistema DEBE renovar el access token de un negocio bajo demanda: cuando al necesitarlo le quedan menos de 7 días de vigencia (o ya venció), o cuando Mercado Pago lo rechaza con un 401 durante una operación (NEG-023). Como el refresh token rota en cada renovación, DEBE serializar la renovación por negocio y volver a leer la conexión dentro del bloqueo: si otra solicitud ya renovó, DEBE usar los tokens nuevos sin renovar otra vez. Si Mercado Pago no informa el vencimiento, DEBE asumir el plazo documentado de 180 días. La renovación DEBE guardar de forma atómica el access token y el refresh token nuevos. DEBE usar solo las credenciales del negocio dueño de la conexión. No hay renovación programada fuera de una solicitud.

#### Escenario: Token por vencer
- Dada una conexión vigente con el access token vencido o con menos de 7 días de vigencia
- Cuando se necesita el token del negocio
- Entonces se renueva con el refresh token, se guardan los dos tokens nuevos y se usa el access token nuevo

#### Escenario: Token vigente
- Dada una conexión con el access token lejos de vencer
- Cuando se necesita el token
- Entonces no se llama a Mercado Pago para renovar

#### Escenario: Renovaciones simultáneas
- Dadas dos solicitudes simultáneas del mismo negocio con el token vencido
- Cuando ambas necesitan renovarlo
- Entonces Mercado Pago recibe una única renovación, ambas usan el access token nuevo y queda un único refresh token válido guardado

#### Escenario: Renovaciones de negocios distintos
- Dados los negocios A y B con el token vencido
- Cuando se renuevan al mismo tiempo
- Entonces cada renovación usa solo las credenciales de su negocio y no se bloquean entre sí

#### Escenario: Falla transitoria de Mercado Pago
- Dada una renovación que falla por un error de red o un 5xx de Mercado Pago
- Cuando se necesita el token
- Entonces la conexión conserva los tokens anteriores y su estado, y la operación que la necesitaba responde 502 sin detalle interno

### NEG-022: Negocio inactivo no conecta ni renueva

El sistema NO DEBE renovar los tokens de un negocio con `activo` falso (D3), y DEBE tratarlo, para los efectos de cobro, como sin conexión vigente cuando el token necesita renovarse, sin llamar a Mercado Pago y sin modificar la fila de la conexión. Un negocio inactivo con el token todavía vigente no se ve afectado por este requisito (el arreglo general del acceso del negocio inactivo queda fuera). El arreglo general del acceso de un dueño de negocio inactivo queda fuera de este cambio.

#### Escenario: Renovación bloqueada
- Dado un negocio inactivo con el access token vencido
- Cuando se necesita su token
- Entonces no se llama a Mercado Pago para renovar y el negocio se trata como sin conexión vigente

#### Escenario: Negocio reactivado
- Dado un negocio inactivo con conexión que vuelve a `activo` verdadero
- Cuando se necesita su token vencido
- Entonces se renueva con normalidad

### NEG-023: Conexión revocada

El sistema DEBE marcar la conexión como `REVOCADA` (borrando los tokens y guardando un código de último error sin datos sensibles) y responder 503 con el mensaje de negocio sin conexión de PAG-007 en un único caso: Mercado Pago rechaza con 400, 401 o 403 el endpoint de tokens (`/oauth/token`) al renovar la conexión. Ante un 401 en una operación del negocio, el sistema DEBE renovar el token y reintentar una sola vez. Si la renovación funciona y el reintento vuelve a recibir 401, la conexión NO DEBE revocarse: Mercado Pago rechaza esa operación y no el permiso del negocio, y el error se propaga con el error propio de la operación, registrando solo códigos (NEG-014). Un 403 en una operación (por ejemplo, una política de Mercado Pago para ese vendedor) y cualquier otro error (400 de datos, 404, 5xx, red) NO DEBEN revocar la conexión: se propagan con el error propio de la operación. Una conexión `REVOCADA` NO DEBE volver a usarse hasta una nueva conexión (NEG-020).

#### Escenario: Renovación rechazada
- Dada una conexión vigente cuyo refresh token Mercado Pago rechaza con 400, 401 o 403 al renovar
- Cuando se necesita el token del negocio
- Entonces la conexión pasa a `REVOCADA`, los tokens se borran y responde 503

#### Escenario: Un 401 se recupera renovando
- Dada una conexión vigente cuya operación recibe un 401 por un token vencido antes de lo esperado
- Cuando se ejecuta la operación
- Entonces se renueva una vez, se reintenta una vez con el token nuevo y la operación termina con normalidad sin cambiar el estado

#### Escenario: Segundo 401 tras renovar
- Dada una conexión vigente cuya renovación funciona y cuyo reintento vuelve a recibir 401
- Cuando se ejecuta la operación (por ejemplo, un reembolso o la creación de una preferencia)
- Entonces la conexión sigue `CONECTADA` con los tokens renovados y la operación falla con su error propio (502 sin detalle interno)

#### Escenario: Un 403 en una operación no revoca
- Dada una conexión vigente cuya operación de cobro recibe un 403 de Mercado Pago
- Cuando se ejecuta la operación
- Entonces la conexión sigue `CONECTADA` y la operación falla con su error propio

#### Escenario: Conexión ya revocada
- Dada una conexión `REVOCADA`
- Cuando se necesita el token del negocio
- Entonces no se llama a Mercado Pago y el negocio se trata como sin conexión vigente

#### Escenario: Error ajeno a las credenciales
- Dado un rechazo de Mercado Pago que no es por credenciales (por ejemplo, datos inválidos de la preferencia)
- Cuando se procesa
- Entonces la conexión no se marca revocada
