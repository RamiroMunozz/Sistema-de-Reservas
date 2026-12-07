# Delta spec: negocios (cambio `correccion-mercadopago`)

Corrige tres defectos del flujo OAuth de Mercado Pago y aclara el destino de los pagos de la cuenta anterior:

- (a) Una desconexión nunca queda deshecha por un callback en vuelo: el `state` se consume al guardar la conexión, dentro del bloqueo por negocio, y no al llegar el callback.
- (b) Cada negocio tiene como máximo 5 `state` vigentes.
- (d) NEG-020 describe lo que pasa realmente con los pagos de la cuenta anterior (sin cambio de regla; decisión D9).

Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`. NEG-014 (versión de la clave), NEG-016 y la rotación de `MERCADOPAGO_CLAVE_CIFRADO` no cambian: la rotación queda para el cambio `despliegue`.

| Requisito | Qué cambia | Tramo |
|---|---|---|
| NEG-015 | Tope de 5 `state` por negocio al iniciar la conexión | T1 |
| NEG-017 | El `state` se consume al guardar, dentro del bloqueo por negocio; dos callbacks simultáneos; límite aceptado: el descarte del `state` tras un intento fallido es de mejor esfuerzo | T1 |
| NEG-019 | La desconexión prevalece sobre un callback en curso | T1 |
| NEG-020 | Aclaración de los pagos de la cuenta anterior | T2 |

## MODIFICADO

### NEG-015: Inicio de la conexión por el dueño

El sistema DEBE permitir a un `DUENO` iniciar la conexión de su negocio con `POST /api/v1/negocio/mercadopago/conectar` y responder 200 con `{ urlAutorizacion }`, la URL de autorización de Mercado Pago, que lleva el identificador de la aplicación, la `redirect_uri` fija (NEG-017) y el `state` (NEG-016). El negocio se toma siempre del token del dueño. El inicio se permite siempre que el negocio esté activo, también si ya tiene una conexión `CONECTADA` (reconexión, NEG-020). DEBE responder 401 sin token y 403 para los roles `JUGADOR` y `SUPER_ADMIN`. Si el negocio del dueño está inactivo, DEBE rechazar el inicio con 403 y NO DEBE generar ningún `state` (decisión D3). Si falta alguna de las variables de la aplicación (`MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` o `MERCADOPAGO_CLAVE_CIFRADO`), DEBE responder 503 con el mensaje de PAG-007 sin generar `state`. Al iniciar una conexión DEBE descartar los `state` vencidos y DEBE dejar como máximo 5 `state` del negocio (tope fijo, definido como una constante con nombre): conserva los 5 más nuevos, incluido el recién creado (por fecha de creación, y por identificador para desempatar), y borra los demás del mismo negocio. El tope NO DEBE borrar ni modificar los `state` de otros negocios.

Motivo: la tabla de `state` no tenía cota; un dueño autenticado podía acumular filas sin límite durante los 10 minutos de vigencia. El uso legítimo (un intento, un reintento, un doble clic, dos dispositivos) cabe holgadamente en 5. Se conservan los más nuevos porque el último inicio es el de la pestaña que el dueño está usando.
(Previously: solo se descartaban los `state` vencidos; no había tope por negocio.)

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

#### Escenario: Hasta cinco `state` vigentes no se borran
- Dado un negocio con 4 `state` vigentes
- Cuando su dueño inicia la conexión
- Entonces el negocio tiene 5 `state` vigentes: los 4 anteriores y el nuevo

#### Escenario: El sexto inicio borra el más viejo
- Dado un negocio con 5 `state` vigentes
- Cuando su dueño inicia la conexión una sexta vez
- Entonces el negocio queda con exactamente 5 `state`: el nuevo y los 4 más nuevos de los anteriores, y el más viejo deja de existir

#### Escenario: El tope no toca a otros negocios
- Dados el negocio A con 5 `state` vigentes y el negocio B con 3
- Cuando el dueño de A inicia la conexión
- Entonces A queda con 5 `state` y los 3 `state` de B no cambian

#### Escenario: `state` descartado por el tope
- Dado un `state` que el tope descartó porque ya había 5 más nuevos del mismo negocio
- Cuando llega un callback con ese `state`
- Entonces responde 400 (NEG-017) y el dueño debe iniciar la conexión de nuevo

### NEG-017: Callback de autorización

El sistema DEBE exponer, sin autenticación de usuario, `GET /api/v1/mercadopago/callback` con la `redirect_uri` fija `<BACKEND_URL>/api/v1/mercadopago/callback`. Al llegar, DEBE validar el `state` (formato válido, existente, no vencido, no usado y de un negocio activo) sin consumirlo; luego DEBE canjear el `code` con Mercado Pago y, para guardar la conexión, cifrar y guardar los tokens y el `mpUserId` con estado `CONECTADA` y `conectadoEn` actual, y consumir el `state` en ese mismo guardado, dentro del bloqueo por negocio que comparten la desconexión y la renovación (NEG-021), antes de escribir la conexión; después DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=conectado`. El `state` es de un solo uso: si al consumirlo dentro del bloqueo ya no existe (lo borró una desconexión, NEG-019, o lo consumió otro callback), NO DEBE guardar nada y DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=error`. Un `state` validado al llegar NO DEBE rechazarse al guardar solo por haber pasado su vencimiento durante el canje del `code`; si en esa ventana lo borra la purga de vencidos (NEG-015), se aplica la regla del `state` que ya no existe. Con dos callbacks simultáneos con el mismo `state`, como máximo uno completa la conexión y el otro no guarda nada: el `code` de Mercado Pago es de un solo uso y desempata el canje, y si ambos canjes prosperaran, el segundo no encontraría el `state` al consumirlo. Si el callback cuyo canje se rechaza termina antes de que el otro guarde, consume el `state` y ninguno completa la conexión: el dueño inicia la conexión de nuevo. Si el `state` falta, tiene un formato inválido, no existe, está vencido o ya fue usado al llegar el callback, DEBE responder 400 con el formato de error habitual, sin guardar nada y sin llamar a Mercado Pago. Si el negocio del `state` está inactivo, NO DEBE guardar la conexión (D3). Si el usuario rechaza la autorización, falta el `code`, el negocio está inactivo o Mercado Pago rechaza el canje del `code`, NO DEBE guardar ni modificar la conexión, DEBE consumir igualmente el `state` y DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=error`, sin exponer detalle interno ni registrar el `code`. El consumo del `state` tras un intento fallido es de mejor esfuerzo (límite aceptado): si ese borrado falla o el proceso se detiene durante el canje, el `state` sigue siendo utilizable hasta que venza (10 minutos) o lo borre una desconexión (NEG-019) o el tope de NEG-015. Guardar una conexión estando el negocio ya `CONECTADA` (reconexión, NEG-020) DEBE reemplazar la conexión anterior. El guardado se serializa por negocio con la renovación y la desconexión (NEG-021, NEG-019).

Motivo: el `state` se consumía al llegar el callback y el `code` se canjeaba después (hasta 8 segundos). Si el dueño desconectaba en esa ventana, la desconexión borraba los `state` pendientes pero no el ya consumido, y el callback en vuelo dejaba la conexión `CONECTADA` aunque el dueño viera "desconectado". Consumir el `state` al guardar, bajo el mismo bloqueo que la desconexión, hace que quien llega segundo vea el resultado del otro. El "un solo uso" (NEG-016) no cambia de regla. Límite aceptado: el descarte del `state` tras un intento fallido es de mejor esfuerzo; si el borrado falla o el proceso se detiene durante el canje, el `state` sigue vigente hasta su vencimiento, hasta una desconexión (NEG-019) o hasta el tope (NEG-015).
(Previously: el `state` se consumía al validarlo, antes de canjear el `code`; "solo uno prospera" ante dos callbacks simultáneos se cumplía respondiendo 400 al segundo.)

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
- Entonces como máximo uno completa la conexión y el otro no guarda nada: redirige a `<FRONTEND_URL>/admin?mercadopago=error` (porque Mercado Pago rechaza el segundo canje del `code` o porque el `state` ya fue consumido al guardar), o responde 400 si llega después del consumo

#### Escenario: El canje rechazado termina antes de que el otro guarde
- Dado un `state` vigente y dos callbacks simultáneos, uno cuyo canje del `code` Mercado Pago acepta y otro cuyo canje rechaza
- Cuando el rechazado termina antes de que el otro guarde la conexión
- Entonces ninguno guarda la conexión, ambos redirigen a `<FRONTEND_URL>/admin?mercadopago=error` y el dueño inicia la conexión de nuevo

#### Escenario: Dos canjes que prosperan con el mismo `state`
- Dado un `state` vigente y dos callbacks simultáneos cuyos canjes del `code` Mercado Pago acepta
- Cuando ambos llegan a guardar la conexión
- Entonces el primero consume el `state` y guarda la conexión, y el segundo no encuentra el `state`, no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: `state` inexistente
- Dado un callback con un `state` que nunca se emitió
- Cuando llega
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` vencido
- Dado un `state` emitido hace más de 10 minutos
- Cuando llega el callback
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` que vence durante el canje
- Dado un `state` vigente al llegar el callback que vence mientras se canjea el `code`
- Cuando el canje termina y se guarda la conexión
- Entonces la conexión se guarda y el callback no se rechaza por el vencimiento

#### Escenario: La purga borra un `state` vencido durante el canje
- Dado un `state` que vence mientras se canjea el `code` y el inicio de otra conexión que purga los `state` vencidos en esa ventana
- Cuando el canje termina y se intenta guardar la conexión
- Entonces no se guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: `state` reutilizado
- Dado un `state` ya usado en un callback exitoso
- Cuando llega otro callback con el mismo `state`
- Entonces responde 400 y la conexión no cambia

#### Escenario: Negocio inactivo al volver de Mercado Pago
- Dado un `state` vigente cuyo negocio pasó a inactivo después del inicio
- Cuando llega el callback
- Entonces no se guarda la conexión, el `state` queda consumido y un segundo callback con ese `state` responde 400

#### Escenario: Callback sin `code`
- Dado un `state` vigente y un callback sin `code` ni `error`
- Cuando llega
- Entonces no se guarda la conexión, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Autorización rechazada o `code` inválido
- Dado un callback donde el usuario rechazó la autorización, o cuyo `code` Mercado Pago no acepta
- Cuando llega
- Entonces no se guarda ni se modifica la conexión, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: No se pudo descartar el `state` tras un intento fallido
- Dado un intento fallido en el que el borrado del `state` falla, o un proceso que se detiene durante el canje
- Cuando llega otro callback con ese `state` antes de que venza y sin una desconexión de por medio
- Entonces el `state` se trata como vigente

#### Escenario: Desconexión entre el canje y el guardado
- Dado un `state` vigente cuyo callback ya validó el `state` y espera el canje del `code`, y una desconexión del dueño que borra los `state` pendientes del negocio
- Cuando el canje termina y el callback intenta guardar la conexión
- Entonces no encuentra el `state`, no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

### NEG-019: Desconexión

El sistema DEBE permitir a un `DUENO` desconectar la conexión de su negocio con `DELETE /api/v1/negocio/mercadopago`: DEBE borrar el access token, el refresh token y el vencimiento, dejar el estado `DESCONECTADA`, descartar los `state` pendientes del negocio y responder 200 con el estado de NEG-018. La desconexión se permite siempre, aun con reservas `PENDING` o pagos por reembolsar (decisión D4); la advertencia es de la interfaz (ADM-021). Desconectar un negocio sin conexión o ya desconectado DEBE responder 200 sin cambios. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`. La desconexión actúa solo en la base: no revoca la autorización en Mercado Pago. Mientras el negocio no se reconecte, no se pueden crear cobros nuevos ni reembolsar (PAG-024, D13). La desconexión se serializa por negocio con el guardado de la conexión del callback (NEG-017): si hay un callback en curso (con su `state` ya validado y el canje pendiente), la desconexión prevalece. El callback NO DEBE reescribir la conexión como `CONECTADA` después de una desconexión; y si el callback guarda antes, la desconexión que le sigue deja la conexión `DESCONECTADA`.

Motivo: sin esta regla, una desconexión hecha mientras un callback esperaba el canje del `code` quedaba deshecha: el dueño veía "desconectado" y el negocio seguía cobrando con la cuenta. La última acción del dueño (desconectar) debe prevalecer.
(Previously: no se describía la desconexión durante un callback en curso ni el descarte de los `state` pendientes.)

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

#### Escenario: Se descartan los `state` pendientes
- Dado un negocio con `state` pendientes y los de otro negocio
- Cuando su dueño desconecta
- Entonces los `state` pendientes del negocio dejan de existir y los del otro negocio no cambian

#### Escenario: Desconexión durante un callback en curso
- Dado un negocio con un callback en curso (su `state` ya validado y el canje del `code` pendiente) y una desconexión de su dueño mientras tanto
- Cuando el canje termina y el callback intenta guardar la conexión
- Entonces la conexión queda `DESCONECTADA` y sin tokens, el callback no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Desconexión justo después del guardado
- Dado un callback que guarda la conexión y una desconexión del dueño que llega después, bajo el mismo bloqueo
- Cuando ambas terminan
- Entonces la conexión queda `DESCONECTADA` y sin tokens

### NEG-020: Reconexión

El sistema DEBE permitir a un negocio activo conectarse de nuevo con el mismo flujo de NEG-015 a NEG-017 en cualquier estado (`DESCONECTADA`, `REVOCADA` y también `CONECTADA`; D11), conservando una única conexión por negocio: el callback exitoso reemplaza los tokens, el `mpUserId`, `conectadoEn` y el estado, y limpia el último error. Si la cuenta nueva tiene un `mpUserId` distinto del anterior, DEBE aceptarla. Reconectar con otra cuenta tiene estas consecuencias, que la interfaz advierte antes de iniciar (ADM-021): los pagos de preferencias creadas con la cuenta anterior NO se registran y quedan solo en el registro del servidor con una advertencia de revisión manual, sin aviso al dueño ni al invitado; Mercado Pago responde 404 al consultar ese pago con el token nuevo (PAG-017) y la notificación responde 200; si lo devolviera, el `collector_id` distinto del `mpUserId` actual lo descarta con el mismo resultado (PAG-028). La reserva `PENDING` de ese pago vence igual por su plazo (RES sin cambio de transiciones). Los reembolsos de esos pagos no se pueden hacer con el token nuevo (PAG-024). NO DEBE existir reconciliación automática de los pagos recibidos mientras el negocio estaba sin conexión o con otra cuenta (D9).

Motivo: el texto anterior solo mencionaba el `collector_id` distinto. La aclaración describe lo que ocurre de verdad con los pagos de la cuenta anterior, sin cambiar la regla (D9: solo registro en el log, sin tabla de revisión ni panel).
(Previously: "los pagos de preferencias creadas con la cuenta anterior llegan con un `collector_id` distinto y se ignoran con una advertencia de revisión manual (PAG-028)".)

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
- Entonces la conexión queda con `mpUserId` "222" y los tokens nuevos, y los pagos de links creados con la cuenta "111" no se registran y se ignoran con advertencia (PAG-017 y PAG-028)

#### Escenario: Reserva pendiente pagada con la cuenta anterior
- Dado un negocio que reconectó otra cuenta y una reserva de invitado `PENDING` cuyo link se creó con la cuenta anterior y se pagó
- Cuando llega la notificación firmada del pago
- Entonces responde 200, no se registra el pago ni se confirma la reserva, solo queda la advertencia en el registro del servidor, y la reserva vence igual por su plazo

#### Escenario: Reconexión de un negocio inactivo
- Dado un negocio inactivo
- Cuando intenta reconectarse
- Entonces el inicio responde 403 (NEG-015) y la conexión no cambia
