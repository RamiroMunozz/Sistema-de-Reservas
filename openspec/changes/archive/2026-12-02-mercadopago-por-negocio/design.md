# Diseño: mercadopago-por-negocio

Copia en Engram: `sdd/mercadopago-por-negocio/design`. Entradas: `proposal.md` (decisiones D1 a D10, que no se reabren), `exploration.md`, ADR 0002, `AGENTS.md` y la delta `specs/negocios/spec.md` (NEG-013 a NEG-023, escrita en paralelo). Las deltas de `pagos`, `reservas` y `administracion` se escriben en paralelo: este diseño cita los requisitos vigentes y los nuevos de `negocios` cuando ya existen. Verificado contra el código de `desarrollo` (2026-11-30) y el SDK instalado `mercadopago` 3.6.0 (`backend/node_modules/mercadopago/dist`).

Decisiones del usuario incorporadas el 2026-11-30, además de D1 a D10:

| N.º | Decisión | Dónde se aplica |
|---|---|---|
| D11 | Reconectar se permite siempre, también con la conexión `CONECTADA`; el callback reemplaza los tokens aunque cambie el `mpUserId` y registra el cambio de cuenta en el log, sin tokens. El panel advierte antes de conectar estando conectado. | Decisiones 2, 7, 10 y 11 |
| D12 | La misma cuenta de Mercado Pago puede conectarse a varios negocios: sin restricción única en `mp_user_id`. | Decisión 2 |
| D13 | Reembolso con el negocio desconectado o revocado: 503 sin llamar a Mercado Pago; `refundedAt` sigue nulo y el pago queda pendiente hasta reconectar. | Decisión 10 |
| — | Texto del 503 por negocio sin conexión: "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online." | Errores |
| — | Inicio de la conexión con el negocio inactivo: 403 sin generar `state`. | Decisión 7 |

## Enfoque técnico

- **Módulo nuevo `backend/src/modules/mercadopago/`:** contiene la conexión (servicio de uso en tiempo de ejecución), el flujo OAuth del dueño, sus rutas y sus errores. La spec sigue en el dominio `negocios` (la propuesta no crea capacidades nuevas); el módulo de código es independiente para no mezclar OAuth y tokens con el alta de negocios y el resolutor por slug.
- **Datos aislados:** tabla `conexiones_mercadopago` (1:1 con `negocios`) y tabla `estados_oauth_mercadopago` (el `state` de un solo uso). Solo el módulo `mercadopago` las lee.
- **Cifrado en `core`:** `backend/src/core/config/cifrado.ts` implementa AES-256-GCM con `node:crypto`, con la versión de la clave dentro del texto cifrado y datos asociados (AAD) que atan cada token a su negocio y a su campo.
- **Adaptador sin estado global:** `core/integraciones/mercadoPago.ts` deja de leer `MERCADOPAGO_ACCESS_TOKEN`. Las operaciones de cobro reciben un `ClienteMercadoPago` (la configuración del SDK con el token del negocio). Las operaciones OAuth usan las credenciales de la aplicación (`MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET`).
- **Un solo punto que entrega clientes:** `ConexionMercadoPagoService.ejecutar(idNegocio, operacion)` lee la conexión, descifra, renueva si hace falta (bajo bloqueo por negocio), ejecuta la operación y recupera un rechazo por credenciales (una renovación y un reintento, o la revocación). Ningún servicio de reservas o pagos toca tokens ni variables de Mercado Pago.
- **Webhook por negocio:** la `notification_url` lleva `?negocio=<id>`, que solo elige qué conexión usar para consultar el pago. La pertenencia se confirma después con `collector_id` igual al `mpUserId` de la conexión y con la reserva buscada por id y por negocio a la vez ("ajeno ≡ inexistente").
- **Capas según `AGENTS.md` y `openspec/config.yaml`:** controladores delgados (leen `req`, validan con Zod, eligen el código de estado o la redirección); Prisma y reglas en servicios; sin `any`; fechas en UTC (`toISOString()`).

## Decisiones de arquitectura

### Decisión 1: nombres de los estados de la conexión

**Elección:** enum Prisma `EstadoConexionMercadoPago` con `CONECTADA`, `REVOCADA` y `DESCONECTADA`. Un negocio sin fila se informa como `DESCONECTADA` (NEG-018).

| Estado | Tokens | Se usa para cobrar | Cómo se llega |
|---|---|---|---|
| `CONECTADA` | Presentes | Sí (renovando si hace falta) | Callback exitoso (NEG-017) o reconexión (NEG-020) |
| `REVOCADA` | Borrados | No | Rechazo por credenciales o renovación rechazada (NEG-023) |
| `DESCONECTADA` | Borrados | No | Desconexión del dueño (NEG-019) |

**Alternativas consideradas:**

- Masculino (`CONECTADO`, `DESCONECTADO`), como el ejemplo de la propuesta. Se descarta: el sustantivo es "la conexión".
- Un estado `SIN_CONECTAR` para "nunca conectado". Se descarta: la ausencia de fila ya lo expresa, y la spec pide informar `DESCONECTADA`.
- Un estado `VENCIDA`. Se descarta: el vencimiento se resuelve renovando; si la renovación es rechazada, la conexión pasa a `REVOCADA`.

**Justificación:** tres estados cubren los tres comportamientos distintos (usar, no usar por causa externa, no usar por decisión del dueño). `REVOCADA` y `DESCONECTADA` se separan porque el panel muestra mensajes distintos (ADM) y porque `ultimoError` solo tiene sentido en `REVOCADA`.

### Decisión 2: tabla `ConexionMercadoPago` con tokens nulos fuera de `CONECTADA` y una restricción `CHECK`

**Elección:**

- Una fila por negocio (`negocio_id` único). La desconexión y la revocación conservan la fila (con `mp_user_id`, `conectado_en` y `ultimo_error`) y ponen en nulo los tokens y el vencimiento. La reconexión reutiliza la fila (`upsert`), así que nunca hay dos.
- **Sin restricción única en `mp_user_id` (D12):** la misma cuenta de Mercado Pago puede conectarse a varios negocios. El aislamiento no depende de esa unicidad: el webhook decide por la reserva buscada por id y por negocio (decisión 9), y cada negocio usa solo los tokens de su propia fila.
- **Reconexión siempre permitida (D11):** también con la conexión `CONECTADA`. El callback reemplaza los tokens, el `mpUserId`, `conectadoEn` y el estado, y limpia `ultimoError`, aunque el `mpUserId` nuevo sea distinto del anterior. Si cambia la cuenta, `guardarConexion` registra en el log `[MERCADOPAGO] El negocio <id> cambió de cuenta de Mercado Pago (<mpUserId anterior> → <mpUserId nuevo>).`, sin tokens. No se bloquea el cambio de cuenta.
- Restricción SQL manual `conexiones_mercadopago_tokens_segun_estado`: `CHECK ((estado = 'CONECTADA') = (access_token_cifrado IS NOT NULL AND refresh_token_cifrado IS NOT NULL AND vence_en IS NOT NULL))`. Se documenta con un comentario sobre el modelo, como las demás restricciones manuales.
- `onDelete: Cascade` hacia `Negocio`: sin negocio, los tokens no tienen sentido. Así `borrarNegocioDePrueba` no necesita cambios.

**Alternativas consideradas:**

- Columnas en `negocios`. Se descarta (exploración, 4a): un `include` o un `findFirst` sin `select` del negocio arrastraría los tokens.
- Borrar la fila al desconectar. Se descarta: se pierde el `mpUserId` que el webhook usa para registrar una advertencia útil cuando llega un pago de un negocio desconectado (D9).
- Validar la coherencia solo en la aplicación. Se descarta como única garantía: una fila `CONECTADA` sin tokens rompería el descifrado en cada cobro. El `CHECK` es barato y Prisma 5 no borra restricciones que no modela (solo índices; skill `prisma-migraciones`).

**Justificación:** la tabla separada concentra el riesgo de fuga en un único modelo, que solo lee el servicio de conexión. El `CHECK` vuelve imposible el estado incoherente.

### Decisión 3: el `state` OAuth se guarda en una tabla, como hash, y se consume con un borrado condicional

**Elección:**

- `state` = `randomBytes(32).toString("base64url")` (43 caracteres). Se guarda solo su hash SHA-256 en hexadecimal (`hash_estado CHAR(64)` único), con el negocio y `vence_en` = ahora + 10 minutos. Es el mismo patrón que `accessTokenHash` de la reserva de invitado (`modules/public/tokenAcceso.ts`).
- En el callback:
  1. Un `state` ausente o con formato distinto de `^[A-Za-z0-9_-]{43}$` responde 400 sin consultar la base.
  2. Se busca por hash. Sin fila: 400.
  3. Consumo atómico: `deleteMany({ where: { id, venceEn: { gt: ahora } } })`. Solo el pedido que obtiene `count === 1` sigue; con `count === 0` (vencido o consumido por otro pedido simultáneo) responde 400. Si estaba vencido, se borra igual.
  4. El negocio sale siempre de la fila del `state` (NEG-016), nunca de un parámetro del callback.
- Limpieza: al iniciar una conexión se borran los `state` vencidos de cualquier negocio (`deleteMany({ where: { venceEn: { lt: ahora } } })`). No hace falta un job.

**Alternativas consideradas:**

- `Map` en memoria. Se descarta: se pierde al reiniciar (el túnel y `tsx watch` reinician seguido en desarrollo) y no sirve con más de una instancia.
- `state` firmado (JWT o HMAC) sin almacenamiento. Se descarta: no se puede garantizar un solo uso sin guardar algo.
- Cookie de sesión con el `state`. Se descarta: el backend no maneja cookies hoy, y el callback llega desde otro dominio (Mercado Pago) al backend, no al frontend.

**Justificación:** el hash evita que una lectura de la base permita completar un flujo ajeno; el borrado condicional resuelve el uso doble sin bloqueos.

### Decisión 4: formato del cifrado

**Elección:** AES-256-GCM, IV aleatorio de 12 bytes por cada cifrado (cada token, cada escritura), etiqueta de 16 bytes. El texto guardado es una cadena autodescriptiva:

```
v1.<iv base64url>.<etiqueta base64url>.<cifrado base64url>
```

- `v1` es la versión de la clave. Hoy solo existe la versión 1, que corresponde a `MERCADOPAGO_CLAVE_CIFRADO`. Una rotación futura agrega otra versión sin migrar el formato (fuera de alcance).
- Datos asociados (AAD): `mercadopago:<negocioId>:access` o `mercadopago:<negocioId>:refresh`. Un token copiado a la fila de otro negocio, o el access token puesto en el campo del refresh token, no se descifra.
- Clave: 32 bytes codificados en base64 estándar (44 caracteres, con `=` final). Se valida con `^[A-Za-z0-9+/]{43}=$` y con la longitud decodificada (32), porque `Buffer.from(..., "base64")` tolera entradas mal formadas. Se genera con `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` (se documenta).
- `validarConfiguracionDeSeguridad` (`core/config/security.ts`): si la variable está definida y no es válida, lanza y el servidor no arranca (NEG-014). Si falta, no lanza: rige el aviso de arranque (PAG-008) y los cobros y el inicio de la conexión responden 503 (PAG-007).
- Un texto con versión desconocida, partes faltantes, etiqueta alterada o AAD distinto lanza un error interno sin el texto cifrado ni el claro en el mensaje.

**Alternativas consideradas:**

- Una columna `version_clave` en la tabla. Se descarta: cada token lleva su propia versión en el texto, lo que permite rotar la clave token por token; una columna obligaría a cifrar los dos con la misma.
- Clave en hexadecimal. Se descarta por consistencia con el resto de los secretos en base64; no hay diferencia de seguridad.
- Derivar la clave de una frase con `scrypt`. Se descarta: suma un parámetro (sal) sin beneficio si la clave ya es aleatoria de 32 bytes.

**Justificación:** GCM autentica el contenido; el AAD convierte el aislamiento por negocio en una propiedad criptográfica, además de la de aplicación.

### Decisión 5: renovación bajo demanda con la clave de bloqueo `(3, hashtext(negocioId))`

**Claves de bloqueo en uso (verificado con búsqueda en `backend/src`):**

| Forma | Uso | Archivo |
|---|---|---|
| `pg_advisory_xact_lock(hashtext(idCancha))` (un argumento, espacio de 64 bits) | Bloqueo de cancha | `modules/bookings/bloqueoCancha.ts:23` |
| `pg_advisory_xact_lock(2, hashtext(negocio \|\| ':' \|\| telefono))` (dos enteros) | Tope por teléfono | `modules/bookings/bloqueoCancha.ts:43` |
| `pg_advisory_xact_lock(3, hashtext(idNegocio))` (dos enteros) | **Nuevo:** conexión de Mercado Pago | `modules/mercadopago/conexionMercadoPago.service.ts` |

PostgreSQL no superpone el espacio de un argumento con el de dos enteros. El primer entero `1` no está en uso; se elige `3` para que la numeración siga el orden de alta y no se confunda con el bloqueo de cancha.

**Elección:**

- `obtenerCliente(idNegocio)`:
  1. Verifica la configuración de la aplicación (`verificarAplicacionConfigurada`, 503 de PAG-007).
  2. Lee la fila (`select` explícito). Sin fila o con estado distinto de `CONECTADA`: `SinConexionMercadoPagoError` (503).
  3. Si `venceEn - ahora` es menor que 7 días, llama a `renovar(idNegocio, accessTokenCifradoObservado)`.
  4. Descifra el access token y devuelve `{ cliente, mpUserId }`.
- `renovar(idNegocio, observado)` corre en `prisma.$transaction` con `SET LOCAL lock_timeout = '5s'`, la clave `(3, hashtext(idNegocio))` y opciones `{ maxWait: 5000, timeout: 15000 }`. Dentro del bloqueo:
  1. Relee la fila. Si no está `CONECTADA`: sin conexión.
  2. Si `accessTokenCifrado !== observado`, otro pedido ya renovó o reconectó: devuelve la fila actual sin llamar a Mercado Pago (NEG-021, renovaciones simultáneas). El IV aleatorio garantiza que dos cifrados nunca coincidan, así que la comparación detecta cualquier escritura.
  3. Si el negocio está inactivo: sin conexión, sin llamar a Mercado Pago y sin cambiar la fila (NEG-022).
  4. Llama a `renovarTokens(refreshToken)` con `maxRetries: 0` y `timeout: 8000`.
  5. Éxito: guarda los dos tokens cifrados, `venceEn` (con `expires_in` o 180 días si falta), `renovadoEn` y limpia `ultimoError`, en la misma transacción.
  6. Rechazo por credenciales (`MPBadRequestError`, `MPAuthenticationError` o `MPForbiddenError` del endpoint `/oauth/token`): pasa a `REVOCADA`, borra los tokens y guarda `ultimoError = "renovacion_rechazada"`. La transacción devuelve un resultado discriminado y el error 503 se lanza **después** del commit, para que el cambio a `REVOCADA` no se revierta.
  7. Falla transitoria (red, 5xx, 429): no cambia la fila; se registra `ultimoError = "renovacion_fallida"` fuera de la transacción de renovación y se lanza `AppError` 502 sin detalle (NEG-021).
- **Regla de orden de bloqueos:** nunca se obtiene un cliente ni se renueva dentro de una transacción de cancha. Los servicios obtienen el cliente antes de `conBloqueoDeCancha` y, si lo necesitan adentro (`releerMonto` del webhook), reciben el cliente ya resuelto.

**Alternativas consideradas:**

- Renovación con un job programado. Fuera de alcance (propuesta).
- `SELECT ... FOR UPDATE` sobre la fila en lugar del bloqueo de aviso. Se descarta: no cubre el caso de una fila que todavía no existe (conexión simultánea con renovación) y el proyecto ya usa bloqueos de aviso con el mismo patrón.
- Llamar a Mercado Pago fuera de la transacción y guardar con un "comparar y reemplazar". Se descarta: dos procesos usarían el mismo refresh token y Mercado Pago invalidaría la cadena del perdedor; el bloqueo debe cubrir la llamada y la escritura.
- Reintentos del SDK en la renovación. Se descartan (`maxRetries: 0`): si el primer intento renovó en Mercado Pago pero la respuesta se perdió, el reintento usaría un refresh token ya rotado y la conexión quedaría revocada sin necesidad.

**Justificación:** la llamada de red dentro del bloqueo es inevitable para proteger la rotación; el tiempo de espera del SDK (8 s) queda por debajo del de la transacción (15 s). Ver riesgo de commit fallido en "Migración / despliegue".

### Decisión 6: recuperación de un rechazo por credenciales en las operaciones

**Elección:** `ejecutar(idNegocio, operacion)`:

1. `obtenerCliente(idNegocio)` (puede renovar por vencimiento).
2. Ejecuta `operacion(cliente)`.
3. Si lanza `MPAuthenticationError` (401): llama a `renovar(idNegocio, observado)` una vez (si otro pedido ya renovó, usa ese token) y reintenta la operación una sola vez.
4. Si el reintento vuelve a dar 401: registra los códigos del rechazo y propaga el error sin cambiar la conexión (NEG-023, corregida el 2026-12-02). La renovación recién aceptada prueba que el permiso sigue vigente: en la prueba real, Mercado Pago rechazó solo el reembolso (401, causa 7) y la regla anterior dejaba al negocio sin cobrar. Riesgo aceptado: si Mercado Pago quitara el permiso pero aceptara renovar, el panel diría conectado y cada operación fallaría con 502.
5. Cualquier otro error (400 de datos, 404, 5xx, red) se propaga sin cambiar la conexión (NEG-023, "error ajeno a las credenciales"); cada servicio conserva su traducción actual (502 en la preferencia del invitado y en el reembolso).

Un 403 en una operación de cobro **no** revoca la conexión: Mercado Pago lo usa también para políticas (por ejemplo, una operación no permitida a ese vendedor). Solo se trata como revocación en el endpoint `/oauth/token` (decisión 5). La spec NEG-023 debe reflejar esta distinción (401 en las operaciones; 400, 401 o 403 en la renovación).

**Alternativas consideradas:**

- Revocar ante el primer 401 sin intentar renovar. Se descarta: un token vencido antes de lo esperado (sin `expires_in`, se asumen 180 días) se recupera solo con la renovación.
- Reintentar más de una vez. Se descarta: no aporta y alarga el pedido.

**Justificación:** concentra en un único lugar la política de credenciales; los servicios de reservas y pagos solo ven 503 (sin conexión) o su error de siempre.

### Decisión 7: mapa de rutas

**Elección:** dos routers en `modules/mercadopago/mercadoPago.routes.ts`, montados en `app.ts`.

| Método y ruta | Acceso | Respuesta | Requisito |
|---|---|---|---|
| `POST /api/v1/negocio/mercadopago/conectar` | `soloDueno` | 200 `{ urlAutorizacion }`; 403 negocio inactivo; 503 aplicación sin configurar | NEG-015, NEG-016 |
| `GET /api/v1/negocio/mercadopago` | `soloDueno` | 200 `EstadoConexionRespuesta` | NEG-018 |
| `DELETE /api/v1/negocio/mercadopago` | `soloDueno` | 200 `EstadoConexionRespuesta` (desconectada); idempotente | NEG-019 |
| `GET /api/v1/mercadopago/callback?code&state[&error]` | Pública | 302 a `<FRONTEND_URL>/admin?mercadopago=conectado` o `?mercadopago=error`; 400 con `state` inválido | NEG-017 |

- `app.use("/api/v1/negocio/mercadopago", rutasDuenoMercadoPago)` y `app.use("/api/v1/mercadopago", rutasCallbackMercadoPago)`. El prefijo singular `/negocio` es el del dueño (negocio del token); el plural `/negocios/:slug` sigue siendo el público. No colisionan.
- Inicio en negocio inactivo: el servicio lee `negocio.activo` en la base (el token no lo lleva) y responde 403 sin generar `state` (D3, NEG-015). La verificación ocurre antes de borrar los `state` vencidos y antes de crear el nuevo.
- Inicio con la conexión ya `CONECTADA`: se permite (D11); el servicio no consulta el estado de la conexión para iniciar. `SUPER_ADMIN` y `JUGADOR` reciben 403 por `requireRole`.
- `redirect_uri` = `<BACKEND_URL>/api/v1/mercadopago/callback`, armada en un solo lugar (`urlCallbackMercadoPago()` del adaptador) y usada igual en la URL de autorización y en el canje (Mercado Pago exige que coincidan).
- Callback, en orden: validar `state` (400 si falla, sin llamar a Mercado Pago); consumirlo; si llegó `error` o falta `code`, redirigir con error; si el negocio está inactivo, redirigir con error sin guardar (NEG-017); canjear; guardar bajo el bloqueo `(3, …)`; redirigir con éxito. Un fallo del canje redirige con error y registra solo `error.name` y `error.status` (nunca el `code` ni el cuerpo).

**Alternativas consideradas:**

- Rutas dentro de `admin.routes.ts` (`/api/v1/admin/mercadopago`). Se descarta: la spec fija el prefijo `/api/v1/negocio/mercadopago`, y mezclaría módulos.
- Un único router con el callback y las rutas del dueño. Se descarta: el callback y el dueño tienen prefijos distintos por la `redirect_uri` fija.
- Responder el callback con JSON. Se descarta: es una navegación del navegador; el resultado vuelve al panel por redirección (NEG-017). Solo el 400 por `state` inválido responde JSON con el formato de error habitual, porque no hay un negocio confiable al que volver.

### Decisión 8: firma del adaptador

**Elección:** el adaptador recibe el cliente; no conoce negocios salvo para armar la `notification_url`. Contratos en "Interfaces / contratos".

- `crearCliente(accessToken)` es la única construcción de `MercadoPagoConfig` con token de vendedor, y solo la llama el servicio de conexión.
- Las funciones OAuth construyen su propia configuración con `MERCADOPAGO_CLIENT_SECRET` como portador (el SDK envía `Authorization: Bearer <accessToken de la configuración>` también en `/oauth/token`; el cuerpo lleva `client_id` y `client_secret`). A confirmar en la prueba manual (riesgo R2).
- La respuesta OAuth se valida con Zod (`access_token`, `refresh_token` y `user_id` obligatorios; `expires_in` opcional). Una respuesta incompleta es un error transitorio sin datos del cuerpo.
- `verificarAplicacionConfigurada()` reemplaza a `obtenerVariableMercadoPago` en los servicios: exige `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO`, y lanza el 503 "Los pagos con Mercado Pago no están configurados." (PAG-007). La misma lista (`VARIABLES_APLICACION_MERCADOPAGO`) usa el aviso de arranque de `server.ts` (PAG-008).

**Alternativas consideradas:**

- El adaptador recibe `idNegocio` y busca el token. Se descarta: `core` dependería de un módulo y de Prisma, y las pruebas del adaptador necesitarían la base.
- Llamar a `/oauth/token` con `fetch` sin el SDK. Se descarta por ahora: el SDK ya trae `OAuth.create`, `refresh` y `getAuthorizationURL`, y sus errores tipados (`MPAuthenticationError`, etc.) sirven para clasificar. Queda como plan B si R2 falla.

### Decisión 9: webhook por negocio

**Elección:**

1. `validarFirma` sin cambios (secreto de la aplicación, PAG-009). Firma inválida: 401, como hoy.
2. El controlador lee `negocio` con un esquema propio (`z.object({ negocio: z.uuid() }).safeParse(req.query)`), separado de `consultaWebhookSchema`, porque ese esquema usa `.catch({})` y un `negocio` inválido borraría también `data.id`.
3. Sin `negocio` válido: advertencia "notificación sin negocio" y 200, sin consultar a Mercado Pago (incluye las preferencias creadas con la cuenta global antes del despliegue).
4. `ejecutar(idNegocio, (cliente) => obtenerPago(cliente, idPago))`. Si lanza `SinConexionMercadoPagoError` (negocio inexistente, desconectado o revocado): advertencia de revisión manual con el negocio y el id de pago, y 200 (D9). El pago no se registra.
5. Se obtiene también el cliente y el `mpUserId` de esa conexión. Si `String(pago.collector_id) !== mpUserId`: advertencia y 200, sin registrar.
6. `registrarPagoAprobado(idNegocio, idReserva, idPago, monto, cliente)`: la reserva se busca con `findFirst({ where: { id, negocioId } })` antes del bloqueo y otra vez dentro (`clasificarPago`). Una reserva de otro negocio responde igual que una inexistente: advertencia y 200, sin registrar.
7. `releerMonto` usa el cliente ya resuelto (no renueva bajo el bloqueo de cancha).

**Alternativas consideradas:**

- Una URL por negocio (`/webhook/:slug`). Se descarta (exploración, 6B): el secreto es uno por aplicación y no agrega seguridad.
- Usar el `user_id` del cuerpo de la notificación para elegir la conexión. Se descarta: el cuerpo no está firmado (la firma cubre `data.id`, `x-request-id` y `ts`).
- Responder 4xx ante un negocio falsificado. Se descarta: Mercado Pago reintentaría cada 15 minutos y no hay nada que corregir.

**Justificación:** el parámetro solo elige qué token consultar; lo que decide el registro es el `collector_id` (dato de Mercado Pago, obtenido con el token del negocio) y la reserva del mismo negocio. Un `?negocio=` falsificado como mucho produce una consulta con el token equivocado, que Mercado Pago responde con 404 (el pago no es de ese vendedor) o con un `collector_id` distinto.

### Decisión 10: cobros con el token del negocio

| Punto | Negocio de la operación | Antes de escribir | Sin conexión |
|---|---|---|---|
| `PaymentService.createPaymentPreference` (PAG-001) | `booking.negocioId` | Validaciones actuales (404, 403, 409) primero | 503 (D10) |
| `ReservaInvitadoService.crear` (PAG-020) | `idNegocio` de `validarTurnoReservable` | `verificarAplicacionConfigurada` y `obtenerCliente` **antes** de `conBloqueoDeCancha` | 503 sin escribir la reserva (D2) |
| `ReservaInvitadoService.reintentarPago` (PAG-021) | `reserva.negocioId` | Igual que hoy | 503 |
| `invalidarLinkDePago(idNegocio, idPreferencia)` (PAG-025) | El de la reserva | Después del commit, como hoy | Advertencia en el log; nunca lanza |
| `reemplazarPreferenciaVigente({ idNegocio, ... })` | El de la reserva | Sin cambios | Igual que `invalidarLinkDePago` |
| `PaymentService.reembolsarPago(idNegocio, idPago)` (PAG-024) | El del token del dueño (`buscarPagoPropio`) | Sin cambios | 503 sin llamar a Mercado Pago; `refundedAt` sigue nulo y el pago queda pendiente hasta reconectar (D13) |

- **Reembolso sin conexión (D13):** con el negocio desconectado, revocado o sin fila, `ejecutar` lanza `SinConexionMercadoPagoError` antes de cualquier llamada (ni `obtenerPago` ni `reembolsarPago`). El error se lanza antes del `updateMany` de `refundedAt`, así que el pago no cambia. `reembolsarEnMercadoPago` deja pasar ese error sin traducirlo a 502 (hoy traduce todo error a 502).
- **Reembolso tras un cambio de cuenta (D11):** se intenta con el token de la cuenta conectada; Mercado Pago no encuentra el pago de la cuenta anterior y responde un error que no es de credenciales, que se traduce al 502 actual sin revocar la conexión. Esa limitación la advierte el panel antes de conectar otra cuenta.

- Si la conexión se revoca entre la verificación y la preferencia del invitado, `generarLinkDePago` ya cancela la reserva y relanza el `AppError` (RES-032): el invitado recibe 503 y el turno se libera.
- Se conservan sin cambios: no enviar `expiration_date_from`, el margen de una hora al vencer, `auto_return` solo con `https` y la clave de idempotencia por intento del reembolso.
- `notification_url` = `<BACKEND_URL>/api/v1/payments/webhook?source_news=webhooks&negocio=<idNegocio>`.
- Llamadores de `invalidarLinkDePago` a ajustar: `booking.service.ts:204` (cancelación del jugador, `booking.negocioId`), `booking.service.ts:319` (dueño, `idNegocio`), `reservaInvitado.service.ts:153`, `:198` y `:294`, y `linkDePago.ts:63` y `:67`.

### Decisión 11: sección del panel como componente aparte

**Elección:** componente nuevo `frontend/src/components/SeccionMercadoPago.tsx` (contenedor con su propio estado y llamadas), mostrado en una pestaña nueva `"mercadopago"` de `AdminDashboard`. `AdminDashboard` solo agrega la pestaña y elige la pestaña inicial con un inicializador perezoso de `useState` que lee `?mercadopago=` (sin `setState` en un efecto).

- Carga el estado con `GET /negocio/mercadopago` en un `useEffect` con la bandera `isMounted` del archivo actual.
- "Conectar con Mercado Pago": `POST /negocio/mercadopago/conectar` y `window.location.assign(urlAutorizacion)`. Con la conexión `CONECTADA`, el botón sigue visible (D11) y antes del pedido muestra `window.confirm` con la advertencia: si se conecta otra cuenta, los pagos de los links creados con la cuenta anterior se ignoran con advertencia de revisión manual y sus reembolsos no se pueden hacer con el token nuevo. La redacción final es de la spec de `administracion`.
- "Desconectar": `window.confirm` con la advertencia (D4) y `DELETE /negocio/mercadopago`; el estado se actualiza con la respuesta.
- El resultado del callback (`conectado` o `error`) se muestra como aviso; "Cerrar" lo quita con `setSearchParams` en el manejador del clic.

**Alternativas consideradas:** agregar el bloque dentro de `AdminDashboard.tsx` (más de 600 líneas). Se descarta para no crecer ese archivo y mantener la revisión de la UT-6 acotada.

## Flujo de datos

### Conexión (OAuth)

```
Panel ──POST /negocio/mercadopago/conectar──> OAuthMercadoPagoService.iniciarConexion(idNegocio)
                                                 │ negocio activo? (403)  app configurada? (503)
                                                 │ borra states vencidos; guarda hash(state), venceEn
                                                 └─> armarUrlAutorizacion(state) ──> { urlAutorizacion }
Navegador ──> auth.mercadopago.com ──(redirect_uri)──> GET /mercadopago/callback?code&state
                                                 │ formato (400) → buscar hash (400) → consumir (400)
                                                 │ error/sin code → 302 ?mercadopago=error
                                                 │ negocio inactivo → 302 ?mercadopago=error
                                                 │ canjearCodigo(code) ─x→ 302 ?mercadopago=error
                                                 └─> ConexionMercadoPagoService.guardarConexion
                                                       [tx + lock (3, negocio)] upsert CONECTADA, tokens cifrados
                                                     ──> 302 <FRONTEND_URL>/admin?mercadopago=conectado
```

### Cobro (preferencia del invitado)

```
POST /negocios/:slug/bookings
  └─ validarTurnoReservable ─> verificarAplicacionConfigurada ─> conexion.obtenerCliente(idNegocio)
                                                                    │ sin fila / no CONECTADA → 503 (nada escrito)
                                                                    │ vence en < 7 días → renovar [lock (3, negocio)]
  └─ conBloqueoDeCancha: crear PENDING
  └─ conexion.ejecutar(idNegocio, c => crearPreferencia(c, idNegocio, datos))
         │ 401 → renovar + reintento; 401 otra vez → 502 sin revocar (reserva cancelada, RES-032)
         └─> notification_url ...?negocio=<idNegocio>
```

### Webhook

```
POST /payments/webhook?data.id=..&negocio=<id>
  └─ validarFirma (401) ─> negocio válido? (no: warn, 200)
  └─ conexion.ejecutar(negocio, c => obtenerPago(c, idPago))  (sin conexión: warn, 200 — D9)
  └─ collector_id == mpUserId? (no: warn, 200)
  └─ reserva = findFirst({ id: external_reference, negocioId })  (no: warn, 200)
  └─ conBloqueoDeCancha: clasificarPago (relee con negocioId; releerMonto con el cliente ya resuelto)
```

## Cambios de archivos

| Archivo | Acción | Descripción | UT |
|---|---|---|---|
| `backend/prisma/schema.prisma` | Modificar | Enum `EstadoConexionMercadoPago`; modelos `ConexionMercadoPago` y `EstadoOAuthMercadoPago`; relaciones en `Negocio` | 1 |
| `backend/prisma/migrations/<timestamp>_conexion_mercadopago/migration.sql` | Crear | Tablas, índices, `CHECK` manual `conexiones_mercadopago_tokens_segun_estado` | 1 |
| `backend/src/core/config/cifrado.ts` | Crear | `leerClaveDeCifrado`, `validarClaveDeCifrado`, `cifrarToken`, `descifrarToken` | 1 |
| `backend/src/core/config/security.ts` | Modificar | `validarConfiguracionDeSeguridad` valida la clave si está definida | 1 |
| `backend/src/core/integraciones/mercadoPago.ts` | Modificar | `crearCliente`, operaciones con `cliente`, OAuth (`armarUrlAutorizacion`, `canjearCodigo`, `renovarTokens`), `verificarAplicacionConfigurada`, `urlCallbackMercadoPago`; sin `MERCADOPAGO_ACCESS_TOKEN` | 2 (OAuth y firma), 7 (retiro del cliente transitorio) |
| `backend/src/modules/mercadopago/errores.ts` | Crear | `SinConexionMercadoPagoError` (503) | 2 |
| `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` | Crear | `obtenerCliente`, `ejecutar`, `renovar`, `guardarConexion`, `desconectar`, `consultarEstado` | 2 |
| `backend/src/modules/mercadopago/oauthMercadoPago.service.ts` | Crear | `iniciarConexion`, `procesarCallback` (state, canje, guardado) | 3 |
| `backend/src/modules/mercadopago/mercadoPago.dto.ts` | Crear | Esquemas Zod del callback | 3 |
| `backend/src/modules/mercadopago/mercadoPago.controller.ts` | Crear | Controladores delgados (estado, inicio, desconexión, callback) | 3 |
| `backend/src/modules/mercadopago/mercadoPago.routes.ts` | Crear | `rutasDuenoMercadoPago` y `rutasCallbackMercadoPago` | 3 |
| `backend/src/app.ts` | Modificar | Montar los dos routers | 3 |
| `backend/src/modules/payments/payment.service.ts` | Modificar | Preferencia por `booking.negocioId`, reembolso con `ejecutar`, webhook por negocio | 4 (preferencia y reembolso), 5 (webhook) |
| `backend/src/modules/payments/payment.controller.ts` y `payment.dto.ts` | Modificar | Lectura de `?negocio=` con esquema propio | 5 |
| `backend/src/modules/public/reservaInvitado.service.ts` | Modificar | Verificación de conexión antes de escribir; `ejecutar` en preferencias; `invalidarLinkDePago` con negocio | 4 |
| `backend/src/modules/bookings/linkDePago.ts` | Modificar | `invalidarLinkDePago(idNegocio, idPreferencia)`; `idNegocio` en `ReemplazoDePreferencia` | 4 |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | Pasar el negocio a `invalidarLinkDePago` (dos llamadas) | 4 |
| `backend/src/server.ts` | Modificar | Aviso de arranque con `VARIABLES_APLICACION_MERCADOPAGO` | 7 |
| `backend/tests/ayudantes/conexionMercadoPagoFalsa.ts` | Crear | Simulación de `ConexionMercadoPagoService` (cliente por negocio, sin conexión, revocada) para las pruebas sin base | 2 |
| `backend/tests/clasificacion/archivosConBase.ts` | Modificar | Registrar las pruebas nuevas con base | 1, 2, 3, 5 |
| `backend/tests/*.test.ts` existentes con mocks de Mercado Pago | Modificar | `adaptadorMercadoPago`, `preferenciaPago`, `reembolsoPago`, `webhookPago`, `reservaInvitadoCrear`, `linkDePago`, `cancelacionBajoBloqueo`, `rutasPublicasToken`, `aislamientoReservasPagos`, `respuestasListaBlanca`, `negociosPorSlug` y las migraciones que lo simulan | 2, 4, 5 |
| `frontend/src/components/SeccionMercadoPago.tsx` | Crear | Estado, conectar y desconectar con advertencia | 6 |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | Pestaña "Mercado Pago" y pestaña inicial según `?mercadopago=` | 6 |
| `backend/.env.example`, `docs/operacion/variables-entorno.md`, `docs/producto/glosario.md`, `.claude/skills/dominio-reservas/SKILL.md`, `.claude/skills/prisma-migraciones/SKILL.md` | Modificar | Variables nuevas, retiro de `MERCADOPAGO_ACCESS_TOKEN`, alta de la aplicación, túnel fijo (D7), respaldo de la clave, restricción nueva, migración nueva | 7 (la skill de migraciones, en 1) |

## Interfaces / contratos

### Prisma

```prisma
enum EstadoConexionMercadoPago {
  CONECTADA
  REVOCADA
  DESCONECTADA
}

// La migración <timestamp>_conexion_mercadopago agrega una restricción que Prisma no representa:
// conexiones_mercadopago_tokens_segun_estado (CHECK: solo CONECTADA tiene tokens y vencimiento).
// Solo modules/mercadopago/conexionMercadoPago.service.ts lee esta tabla.
model ConexionMercadoPago {
  id                  String                    @id @default(uuid()) @db.Uuid
  negocioId           String                    @unique @map("negocio_id") @db.Uuid
  estado              EstadoConexionMercadoPago
  mpUserId            String                    @map("mp_user_id") @db.VarChar(30)
  accessTokenCifrado  String?                   @map("access_token_cifrado") @db.Text
  refreshTokenCifrado String?                   @map("refresh_token_cifrado") @db.Text
  venceEn             DateTime?                 @map("vence_en") @db.Timestamptz()
  conectadoEn         DateTime                  @map("conectado_en") @db.Timestamptz()
  renovadoEn          DateTime?                 @map("renovado_en") @db.Timestamptz()
  ultimoError         String?                   @map("ultimo_error") @db.VarChar(50)
  updatedAt           DateTime                  @updatedAt @map("updated_at") @db.Timestamptz()

  negocio Negocio @relation(fields: [negocioId], references: [id], onDelete: Cascade)

  @@map("conexiones_mercadopago")
}

model EstadoOAuthMercadoPago {
  id         String   @id @default(uuid()) @db.Uuid
  hashEstado String   @unique @map("hash_estado") @db.Char(64)
  negocioId  String   @map("negocio_id") @db.Uuid
  venceEn    DateTime @map("vence_en") @db.Timestamptz()
  createdAt  DateTime @default(now()) @map("created_at") @db.Timestamptz()

  negocio Negocio @relation(fields: [negocioId], references: [id], onDelete: Cascade)

  @@index([venceEn])
  @@map("estados_oauth_mercadopago")
}

// En Negocio: conexionMercadoPago ConexionMercadoPago?  y  estadosOAuthMercadoPago EstadoOAuthMercadoPago[]
```

`ultimoError` guarda solo códigos fijos: `renovacion_rechazada`, `renovacion_fallida`. Nunca un mensaje de Mercado Pago.

SQL manual que se agrega al final de la migración generada:

```sql
ALTER TABLE "conexiones_mercadopago"
  ADD CONSTRAINT "conexiones_mercadopago_tokens_segun_estado"
  CHECK (("estado" = 'CONECTADA') = (
    "access_token_cifrado" IS NOT NULL AND
    "refresh_token_cifrado" IS NOT NULL AND
    "vence_en" IS NOT NULL));
```

### Cifrado (`core/config/cifrado.ts`)

```ts
export type CampoToken = "access" | "refresh";

export interface ContextoCifrado {
  idNegocio: string;
  campo: CampoToken;
}

/** Lanza Error si la variable está definida y no es una clave base64 de 32 bytes. */
export function validarClaveDeCifrado(valor: string | undefined): void;

/** Devuelve la clave o lanza ServiceUnavailableError (PAG-007) si falta. */
export function leerClaveDeCifrado(): Buffer;

/** "v1.<iv>.<etiqueta>.<cifrado>" en base64url; IV nuevo en cada llamada. */
export function cifrarToken(texto: string, contexto: ContextoCifrado): string;

/** Lanza Error sin datos del token si la versión, el formato, la etiqueta o el AAD no coinciden. */
export function descifrarToken(cifrado: string, contexto: ContextoCifrado): string;
```

### Adaptador (`core/integraciones/mercadoPago.ts`)

```ts
import type { MercadoPagoConfig } from "mercadopago";
import type { PaymentResponse } from "mercadopago/dist/clients/payment/commonTypes.js";
import type { PaymentRefundResponse } from "mercadopago/dist/clients/paymentRefund/commonTypes.js";

export type ClienteMercadoPago = MercadoPagoConfig;

export const VARIABLES_APLICACION_MERCADOPAGO: readonly string[]; // CLIENT_ID, CLIENT_SECRET, WEBHOOK_SECRET, CLAVE_CIFRADO

export interface TokensMercadoPago {
  accessToken: string;
  refreshToken: string;
  mpUserId: string;              // String(user_id)
  expiraEnSegundos: number | undefined;
}

export function verificarAplicacionConfigurada(): void;           // 503 PAG-007
export function urlCallbackMercadoPago(): string;                 // <BACKEND_URL>/api/v1/mercadopago/callback
export function crearCliente(accessToken: string): ClienteMercadoPago;

export function crearPreferencia(
  cliente: ClienteMercadoPago,
  idNegocio: string,
  datos: DatosPreferencia,
): Promise<PreferenciaCreada>;
export function expirarPreferencia(cliente: ClienteMercadoPago, idPreferencia: string): Promise<void>;
export function obtenerPago(cliente: ClienteMercadoPago, idPago: string): Promise<PaymentResponse>;
export function reembolsarPago(
  cliente: ClienteMercadoPago,
  idPagoMp: string,
  claveIdempotencia: string,
): Promise<PaymentRefundResponse>;

export function armarUrlAutorizacion(state: string): string;
export function canjearCodigo(code: string): Promise<TokensMercadoPago>;
export function renovarTokens(refreshToken: string): Promise<TokensMercadoPago>;
```

Las rutas de importación de los tipos del SDK se confirman al implementar; si no se exportan, se usan `Awaited<ReturnType<Payment["get"]>>` y equivalentes, sin `any`.

### Servicio de conexión (`modules/mercadopago/conexionMercadoPago.service.ts`)

```ts
export interface ClienteDelNegocio {
  cliente: ClienteMercadoPago;
  mpUserId: string;
}

export type EstadoConexion = "CONECTADA" | "REVOCADA" | "DESCONECTADA";

export interface EstadoConexionRespuesta {
  conectado: boolean;          // estado === "CONECTADA"
  estado: EstadoConexion;      // sin fila: "DESCONECTADA"
  mpUserId: string | null;     // null si DESCONECTADA o sin fila
  conectadoEn: string | null;  // ISO UTC; null si DESCONECTADA o sin fila
}

export class ConexionMercadoPagoService {
  obtenerCliente(idNegocio: string): Promise<ClienteDelNegocio>;
  ejecutar<T>(idNegocio: string, operacion: (c: ClienteDelNegocio) => Promise<T>): Promise<T>;
  guardarConexion(idNegocio: string, tokens: TokensMercadoPago, ahora: Date): Promise<void>;
  desconectar(idNegocio: string): Promise<EstadoConexionRespuesta>;
  consultarEstado(idNegocio: string): Promise<EstadoConexionRespuesta>;
}
```

`consultarEstado` y `desconectar` arman la respuesta campo por campo desde un `select` explícito; nunca devuelven la fila. Una prueba comprueba que las claves de la respuesta son exactamente las cuatro.

### Errores (`modules/mercadopago/errores.ts`)

```ts
export class SinConexionMercadoPagoError extends ServiceUnavailableError {}
```

Mensajes (los fija la spec): aplicación sin configurar, "Los pagos con Mercado Pago no están configurados." (el actual de PAG-007); negocio sin conexión vigente (`SinConexionMercadoPagoError`), "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online." (aprobado por el usuario el 2026-11-30). El mensaje se define una sola vez como constante del módulo.

### Servicio OAuth (`modules/mercadopago/oauthMercadoPago.service.ts`)

```ts
export type ResultadoCallback = "conectado" | "error";

export class OAuthMercadoPagoService {
  iniciarConexion(idNegocio: string): Promise<{ urlAutorizacion: string }>;
  /** Lanza AppError 400 si el state no es válido; si no, devuelve el resultado para redirigir. */
  procesarCallback(consulta: ConsultaCallback): Promise<ResultadoCallback>;
}
```

```ts
// mercadoPago.dto.ts
export const consultaCallbackSchema = z.object({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().min(1).max(512).optional(),
  error: z.string().max(100).optional(),
});
```

### Webhook

```ts
export interface NotificacionWebhook {
  firma: string | string[] | undefined;
  idPedido: string | string[] | undefined;
  idPago: string | undefined;
  tipo: string | undefined;
  idNegocio: string | undefined; // de ?negocio=, ya validado como UUID
}
```

### Frontend

```ts
type EstadoConexion = "CONECTADA" | "REVOCADA" | "DESCONECTADA";

interface EstadoConexionMercadoPago {
  conectado: boolean;
  estado: EstadoConexion;
  mpUserId: string | null;
  conectadoEn: string | null;
}
```

`conectadoEn` se muestra con los métodos UTC (`formatearTurnoUTC` o equivalente).

## Estrategia de pruebas

TDD estricto en el backend: cada prueba se escribe y se ve fallar (RED) antes del código. `npm run test:unit` para iterar; `npm test` contra la base descartable para el proyecto `db`. Toda prueba nueva con base va a `ARCHIVOS_CON_BASE`.

| Capa | Qué se prueba | Enfoque | Proyecto |
|---|---|---|---|
| Cifrado | Ida y vuelta; IV distinto en dos cifrados del mismo token; etiqueta alterada, AAD de otro negocio o de otro campo, versión desconocida y formato roto lanzan; el mensaje del error no contiene el token; clave mal formada (longitud, caracteres) | `cifradoTokens.test.ts`, sin simulaciones | `unit` |
| Arranque | `validarConfiguracionDeSeguridad` lanza con una clave inválida y no lanza sin clave (NEG-014) | `claveCifradoArranque.test.ts` con `vi.stubEnv` | `unit` |
| Adaptador | La preferencia usa el token del cliente recibido y la `notification_url` lleva `negocio`; URL de autorización con `client_id`, `state` y la `redirect_uri` fija; `canjearCodigo` y `renovarTokens` validan la respuesta, pasan `maxRetries: 0` en la renovación y no exponen el cuerpo en el error | `adaptadorMercadoPago.test.ts` (ajustado), `vi.mock("mercadopago")` | `unit` |
| Servicio de conexión | Sin fila o no `CONECTADA`: 503 sin llamar a Mercado Pago; token lejos de vencer: no renueva; por vencer: renueva y guarda los dos tokens; sin `expires_in`: 180 días; negocio inactivo: 503 sin renovar (NEG-022); renovación rechazada: `REVOCADA` persistida y 503; falla transitoria: fila intacta y 502; 401 en la operación: una renovación y un reintento; 401 dos veces con renovación exitosa: no revoca y propaga el error; 400 o 403 en la operación: no revoca; el SQL del bloqueo es `pg_advisory_xact_lock(3, hashtext(?))`; `console` nunca recibe tokens | `conexionMercadoPago.test.ts`, Prisma simulado con `$transaction` que ejecuta la función (patrón de `limitadorPublico.test.ts`) | `unit` |
| Renovación concurrente | Dos `obtenerCliente` simultáneos del mismo negocio con el token vencido: `OAuth.refresh` se llama una vez y los dos usan el token nuevo; dos negocios distintos no se bloquean | `concurrenciaRenovacionMercadoPago.test.ts`, base real y `OAuth.refresh` simulado con demora | `db` |
| Migración | La tabla existe; el `CHECK` rechaza `CONECTADA` sin tokens y `DESCONECTADA` con tokens; `negocio_id` único; borrar el negocio borra la conexión y los `state`; `prisma migrate diff` no propone borrar la restricción | `migracionConexionMercadoPago.test.ts` | `db` |
| Rutas OAuth | Inicio: 401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN`, 403 negocio inactivo sin `state`, 503 sin configurar sin `state`, 200 con `state` guardado como hash; callback: formato inválido, inexistente, vencido y reutilizado responden 400 sin llamar a Mercado Pago ni guardar; `error` de Mercado Pago y canje fallido redirigen con error sin guardar; negocio inactivo al volver no guarda; éxito guarda y redirige; reconexión estando `CONECTADA` con otro `mpUserId` reemplaza tokens y registra el cambio de cuenta sin tokens en el log (D11); estado con exactamente cuatro claves; desconexión idempotente | `rutasMercadoPagoDueno.test.ts` (Prisma simulado, `supertest`) | `unit` |
| `state` y aislamiento OAuth | Dos consumos simultáneos del mismo `state`: uno gana; el `state` de A conecta A aunque el dueño de B lo use; consultar y desconectar A no toca B; A y B conectados con el mismo `mpUserId` se guardan sin error (D12); el token guardado no aparece en texto claro en la fila | `aislamientoMercadoPago.test.ts`, fixtures de dos negocios | `db` |
| Cobros | Preferencia de cuenta con el cliente de `booking.negocioId` y 503 sin conexión después de 404/403/409; invitado sin conexión: 503 y `booking.create` no se llama (D2); revocación entre la verificación y la preferencia: reserva cancelada y 503; reintento con el negocio de la reserva; `invalidarLinkDePago` sin conexión no lanza; reembolso con el negocio del pago; reembolso sin conexión: 503 con el texto aprobado, sin llamar a Mercado Pago y con `refundedAt` nulo (D13) | Ajuste de `preferenciaPago`, `reservaInvitadoCrear`, `linkDePago`, `cancelacionBajoBloqueo`, `rutasPublicasToken`, `reembolsoPago` con `conexionMercadoPagoFalsa.ts` | `unit` |
| Aislamiento de cobros | Con A y B conectados con tokens distintos, cada preferencia, vencimiento y reembolso usa el token de su negocio (se captura `accessToken` en el `MercadoPagoConfig` simulado) | Ajuste de `aislamientoReservasPagos.test.ts` | `db` |
| Webhook | Sin `negocio` o con formato inválido: 200 sin consultar; firma inválida: 401 como hoy; sin conexión: 200 y advertencia (D9); `collector_id` distinto: 200 sin registrar; reserva de otro negocio con el `negocio` de la conexión: 200 sin registrar; caso válido registra; `releerMonto` usa el mismo cliente | Ajuste de `webhookPago.test.ts` y un caso de `aislamientoReservasPagos.test.ts` con `?negocio=` falsificado | `unit` y `db` |
| Frontend | Lint y build | `npm run lint` y `npm run build` (sin pruebas hasta N.º 10) | — |
| Punta a punta | Conectar `principal`, pagar una seña con la tarjeta `APRO`, recibir el webhook y reembolsar; confirmar `collector_id`, `expires_in`, el portador de `/oauth/token` y el código de un token revocado | Manual, con la aplicación real, el túnel de dominio fijo y un vendedor de prueba | — |

## Matriz de amenazas

La matriz de `references/threat-matrix.md` no aplica: el cambio no toca comandos de shell, subprocesos, automatización de VCS o de PR ni clasificación de archivos ejecutables.

| Límite | Aplicabilidad |
|---|---|
| Rutas tipo documentación | N/A: no se clasifican ni ejecutan archivos. |
| Selección de repositorio Git | N/A: no hay operaciones Git. |
| Estado del commit | N/A: no hay operaciones Git. |
| Estado del push | N/A: no hay operaciones Git. |
| Comandos de PR | N/A: no hay automatización de PR. |

Amenazas de la aplicación que este diseño sí cubre (cada una tiene su prueba en la tabla anterior):

| Amenaza | Respuesta |
|---|---|
| CSRF o fijación de sesión en el callback | `state` aleatorio de un solo uso, ligado al negocio, con vencimiento de 10 minutos |
| Robo de la base | Tokens cifrados con AES-256-GCM; `state` guardado como hash |
| Intercambio de tokens entre filas | AAD con negocio y campo |
| `?negocio=` falsificado | Firma de la aplicación, `collector_id` y reserva por id y negocio |
| Pérdida de la cadena del refresh token | Bloqueo `(3, negocio)`, relectura dentro del bloqueo y `maxRetries: 0` |
| Fuga por respuestas o logs | `select` explícito, respuesta armada campo por campo, `ultimoError` con códigos fijos y logs sin cuerpos de OAuth |

## Migración / despliegue

1. **UT-1:** respaldo de la base de desarrollo (5433) antes de aplicar, como en los cambios anteriores. `npx prisma migrate dev --create-only --name conexion_mercadopago` (o `prisma migrate diff` si la terminal no es interactiva, hallazgo del 2026-11-18), agregar el `CHECK` a mano y revisar que el SQL no toque `bookings_sin_solapamiento`, `users_un_dueno_por_negocio`, `users_negocio_segun_rol` ni el trigger `bookings_negocio_coherente`. La migración no crea filas: `principal` queda sin conexión (D5, NEG-013).
2. **Cliente transitorio:** para que cada UT deje `tsc` y las pruebas en verde, la UT-2 cambia la firma del adaptador y los llamadores existentes pasan, hasta la UT-4 y la UT-5, un `crearClienteGlobalTransitorio()` que lee `MERCADOPAGO_ACCESS_TOKEN`. La UT-7 lo borra junto con la variable. Hasta la UT-4 el sistema cobra con la cuenta global, como prevé el plan de reversa.
3. **UT-4 y UT-5 se integran juntas en `main`:** con la UT-4 sola, las preferencias se crean con el token del negocio pero el webhook todavía consulta con la cuenta global y no encontraría esos pagos.
4. **Variables:** agregar `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO` en `backend/.env` y en `.env.example`; conservar `MERCADOPAGO_WEBHOOK_SECRET`; retirar `MERCADOPAGO_ACCESS_TOKEN` en la UT-7. La CI no necesita ninguna: las pruebas usan `vi.stubEnv` y el servidor arranca sin la clave.
5. **Dependencias externas (antes de la prueba manual):** aplicación en el panel de desarrolladores con la `redirect_uri` exacta del túnel de dominio fijo (D7), el scope `offline_access` y el webhook; vendedor de prueba.
6. **Riesgo aceptado de la renovación:** si Mercado Pago renueva pero el commit falla (tiempo de transacción agotado o caída del proceso), el refresh token nuevo se pierde, el siguiente intento es rechazado y la conexión pasa a `REVOCADA`: el dueño reconecta. Se documenta en `variables-entorno.md`.
7. **Pérdida de la clave de cifrado:** los tokens quedan ilegibles; `descifrarToken` lanza y los cobros responden 502. Se documenta respaldar la clave fuera del repositorio y, si se pierde, desconectar y reconectar cada negocio.
8. **Reversa:** `git revert` en orden inverso; una migración inversa borra las dos tablas y el enum. Los pagos registrados (`BookingPayment`) no se tocan.

## Preguntas abiertas

Técnicas, a confirmar en la prueba manual (no bloquean el diseño; cada una tiene un comportamiento tolerante definido):

- [x] R1. `collector_id` de un pago creado con el token del vendedor en modo marketplace es el `user_id` del vendedor. Si no lo fuera, la verificación de la decisión 9 ignoraría todos los pagos: se detecta en la prueba de punta a punta antes de integrar en `main`.
- [x] R2. El portador que espera `/oauth/token` cuando el SDK envía `Authorization: Bearer <client_secret>`. Plan B: `fetch` directo sin cabecera, en el mismo adaptador.
- [ ] Código de error de un token revocado en operaciones de cobro (se asume 401) y presencia de `expires_in` (se asumen 180 días si falta).

De producto: ninguna. Las preguntas P1 y P2 de la versión anterior quedaron resueltas por el usuario el 2026-11-30 (D12 y D11).
