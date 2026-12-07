# Propuesta: correccion-mercadopago

Cuarto y último cambio de "Correcciones previas al N.º 9" (`docs/producto/hoja-de-ruta.md`, fila 4). Base: `desarrollo` en `96d2d2a`. Fuente: `exploration.md` de este cambio (2026-12-07), verificada de nuevo contra el código en esta fase (ver "Verificación en el código").

## Intención

Quedan cinco pendientes de Mercado Pago de la "Segunda pasada" de `correccion-sesion`. Tres se corrigen en este cambio y dos se resuelven por decisión del usuario:

- **(a) Carrera entre `desconectar` y el callback OAuth.** El callback consume el `state` al principio y canjea el `code` después (hasta 8 s). Si el dueño desconecta en esa ventana, `desconectar` borra los `state` pendientes, pero el que ya se consumió no está, y el callback en vuelo vuelve a dejar la conexión `CONECTADA`. El dueño ve "desconectado" y el negocio sigue cobrando con la cuenta.
- **(b) Sin tope de `state` por negocio.** Cada inicio de conexión crea una fila y solo se purgan las vencidas. Un dueño autenticado puede acumular filas sin límite durante 10 minutos. Impacto bajo, pero la tabla no tiene cota.
- **(c) Un 404 de Mercado Pago en el webhook responde 502.** Un error permanente (por ejemplo, consultar con el token nuevo un pago de otra cuenta) cae en el 502 genérico y Mercado Pago reintenta sin fin. El pedido original ("webhook con 502") estaba mal planteado: el 502 ante fallas transitorias ya existe y es correcto.
- **(d) Pagos de la cuenta anterior tras reconectar.** Se mantienen aceptados como hoy (D9): solo se aclaran las specs para que describan lo que pasa realmente.
- **(e) Rotación de `MERCADOPAGO_CLAVE_CIFRADO`.** Fuera de este cambio: se documenta como no objetivo y queda anotada para `despliegue`.

Por qué ahora: es el último cambio de correcciones antes de `registro-jugadores` (N.º 9), y (a) es un defecto real de la desconexión, que el dueño usa para cortar los cobros.

Éxito: una desconexión nunca queda deshecha por un callback en vuelo; cada negocio tiene como máximo 5 `state` vigentes; un 404 al consultar el pago responde 200 con advertencia de revisión manual (si la verificación manual lo confirma); y las specs describen el destino real de los pagos de la cuenta anterior.

## Decisiones confirmadas

El usuario aprobó estas decisiones el 2026-12-07. No se reabren.

| N.º | Punto | Resolución | Tramo |
|---|---|---|---|
| 1 | (d) Pagos de la cuenta anterior | Siguen aceptados como hoy (D9, solo `console.warn`). Sin tabla de revisión ni panel. Se aclaran NEG-020 y PAG-028 y la observación correspondiente | T2 |
| 2 | (e) Rotación de la clave | Fuera del cambio; queda para `despliegue`, cuando haya tokens reales | Documentación |
| 3 | (c) 404 en el webhook | Responde 200 con advertencia de revisión manual. El 5xx, la red, el 401 tras renovar y el 403 siguen en 502. Requiere una verificación manual previa a fijarlo en la spec | T2 |
| 4 | (a) Carrera | Consumir el `state` al final, dentro del bloqueo `(3, negocio)` de `guardarConexion`, sin migración | T1 |
| 5 | (b) Tope de `state` | Tope por negocio conservando los más nuevos; esta propuesta fija N = 5 | T1 |

## Alcance

### Dentro del alcance

- **T1. OAuth ((a) y (b)).**
  - El callback valida el `state` al llegar (existe y no venció) sin consumirlo, canjea el `code` y consume el `state` recién dentro del bloqueo `(3, negocio)` de `guardarConexion`, antes del `upsert`. Si el `state` ya no existe (lo borró `desconectar` o lo consumió otro callback), no se guarda nada y redirige a `?mercadopago=error`.
  - Los caminos que hoy terminan en `error` con un `state` válido (sin `code`, autorización rechazada, negocio inactivo, canje fallido) siguen consumiendo el `state`, para conservar el "un solo uso".
  - El 400 sin llamar a Mercado Pago se conserva para un `state` con formato inválido, inexistente, vencido o ya consumido al llegar.
  - `iniciarConexion` deja como máximo 5 `state` del negocio: después de crear el nuevo, borra los del negocio que no estén entre los 5 más nuevos (por `createdAt`, y `id` para desempatar). Se mantiene la purga de vencidos de todos los negocios.
  - Pruebas: la carrera (desconexión durante el canje), dos callbacks simultáneos con el nuevo resultado, los caminos de error que consumen el `state` y el tope (sexto inicio borra el más viejo y no toca otros negocios).
- **T2. Webhook y specs ((c) y (d)).**
  - **Paso previo obligatorio: verificación manual de (c)** (ver "Verificación manual previa"). Su resultado decide el texto de PAG-017 y del escenario de PAG-028.
  - En `consultarPagoDelNegocio`, un error de Mercado Pago con estado HTTP 404 en la consulta inicial del pago responde 200 sin registrar nada, con una advertencia de revisión manual que identifica el pago y el negocio, sin datos sensibles. Se reutiliza `estadoHttpDeMercadoPago`. El resto de los errores conserva su comportamiento actual.
  - La relectura del monto bajo el bloqueo de la cancha conserva el 502 ante cualquier error, también un 404: el pago se acaba de leer y un 404 ahí no es el caso permanente que motiva la regla.
  - Delta de specs de (d): NEG-020 y PAG-028 describen las dos salidas posibles de un pago de la cuenta anterior (404 al consultarlo o `collector_id` distinto), ambas 200 con advertencia y sin registro; y que la reserva `PENDING` de ese pago vence igual (RES y PAG sin cambio de transiciones).
  - Observación nueva en `pagos`: el invitado que pagó con la cuenta anterior ve su reserva vencida y el pago solo queda en el log del servidor, sin aviso al dueño ni al invitado (consecuencia aceptada de D9).
- **Documentación (con T2).**
  - Hoja de ruta: la fila de `despliegue` incorpora la rotación de `MERCADOPAGO_CLAVE_CIFRADO` y la nota de que el prefijo `v1` es versión de formato, no identificador de clave, aunque NEG-014 dice "la versión de la clave usada".
  - Bitácora (al cerrar la sesión): corregir la nota desactualizada sobre la clave vacía (ver "Verificación en el código") y registrar lo pendiente de (e).

### Fuera del alcance

- **(e) Rotación de `MERCADOPAGO_CLAVE_CIFRADO`.** Motivo: hoy solo existe la conexión `REVOCADA` de `principal`, sin tokens, así que no hay nada que recifrar; reconectar hace de rotación mientras tanto. Diseñar y probar una rotación sin datos reales agrega 180-260 líneas sin beneficio inmediato y con riesgo de dejar tokens ilegibles. Queda para `despliegue`.
- Corregir la redacción de NEG-014 ("versión de la clave usada"): se corrige junto con la rotación en `despliegue`, para no fijar ahora un formato de prefijo que ese cambio va a redefinir.
- Tabla o panel de pagos en revisión, aviso al invitado o al dueño, y reconciliación automática de pagos (D9 se mantiene).
- Impedir reconectar con otra cuenta si hay reservas `PENDING` con link: contradice NEG-020.
- Responder 200 ante cualquier 4xx del webhook: un 400 o 401 transitorio podría perder un pago legítimo.
- Limitador de tasa en `/negocio/mercadopago/conectar`: el tope por negocio alcanza y los limitadores están en memoria.
- Columna `consumido_en` en los `state` y cualquier migración de base de datos.
- Revocar la autorización en Mercado Pago al desconectar (NEG-019 sigue actuando solo en la base).
- El reembolso directo por API (pendiente aceptado que requiere cuenta real) y la revisión de los textos de `SeccionMercadoPago.tsx`.
- Cambios del frontend: el panel ya maneja `?mercadopago=error`.
- Cualquier archivo `.env*`: no se lee, no se edita ni se compara.

## Verificación en el código

Comprobado en esta fase en `96d2d2a` (lectura, sin ejecutar pruebas). `B/` es `backend/src/modules`.

| Punto | Evidencia | Coincide con la exploración |
|---|---|---|
| (a) | `B/mercadopago/oauthMercadoPago.service.ts:73` consume el `state` (`consumirState`, `:118-143`, borrado condicional) antes de `canjearCodigo` (`:97`) y de `guardarConexion` (`:106`) | Sí |
| (a) | `B/mercadopago/conexionMercadoPago.service.ts:235-250`: `desconectar` borra los `state` del negocio bajo `conBloqueoDeConexion` (`:408-418`, `pg_advisory_xact_lock(3, hashtext(idNegocio))`) | Sí |
| (a) | `guardarConexion` (`:183-228`) solo relee `negocio.activo` bajo el bloqueo (`:190-197`) | Sí |
| (a) | `guardarConexion` también se llama directamente desde `tests/conexionMercadoPago.test.ts`, `tests/concurrenciaRenovacionMercadoPago.test.ts` y `tests/aislamientoMercadoPago.test.ts`: un cambio de firma los alcanza | Dato nuevo |
| (b) | `iniciarConexion` (`oauthMercadoPago.service.ts:34-61`) solo purga vencidos (`:51`) | Sí |
| (b) | `EstadoOAuthMercadoPago` (`backend/prisma/schema.prisma:164-175`) tiene `createdAt`, pero solo índice en `venceEn`, no en `negocioId`. Con el tope, la tabla queda acotada a 5 filas vigentes por negocio y no hace falta índice | Dato nuevo |
| (c) | `B/payments/payment.service.ts:301-327`: todo error que no sea `SinConexionMercadoPagoError` ni `AppError` termina en 502 (`:317-320`), también un 404 | Sí |
| (c) | `ejecutar` (`conexionMercadoPago.service.ts:140-155`) solo intercepta el 401 (`estadoHttpDeMercadoPago`, `core/integraciones/mercadoPago.ts:85-91`); un 404 se propaga sin renovar | Sí |
| (d) | `payment.service.ts:268-274` (`collector_id` distinto, 200 con advertencia) y `guardarConexion` `:223-227` (cambio de cuenta solo en el log) | Sí |
| (e) | `core/config/cifrado.ts:15-16`: una sola variable y `VERSION_CLAVE = "v1"` | Sí |
| (e) | `core/config/security.ts:41`: `process.env.MERCADOPAGO_CLAVE_CIFRADO \|\| undefined`, así que una clave vacía se trata como ausente | Sí; la bitácora está desactualizada |

Discrepancias y precisiones respecto de la exploración:

- **Spec de (c):** la exploración ubica la regla del 404 en PAG-027 y PAG-028. El requisito que fija el 502 ante una consulta fallida es **PAG-017** ("Errores del webhook y reintento"); ahí va la excepción. PAG-027 no cambia; PAG-028 cambia solo por (d).
- **Spec de (a):** además de NEG-017, cambia **NEG-019** (escenario de desconexión con un callback en curso). NEG-016 ("un solo uso") no cambia de regla.
- **Spec de (b):** el tope pertenece a **NEG-015** (inicio de la conexión), donde ya está la purga de vencidos.

## Verificación manual previa (punto c)

La regla del 404 supone que Mercado Pago responde 404 al consultar un pago de otra cuenta. No está verificado en la documentación ni con una cuenta. Se verifica antes de escribir el texto de PAG-017 y del escenario de PAG-028, como primera tarea de T2. La hace el usuario (requiere credenciales de Mercado Pago, que los agentes no manejan).

**Preparación:** dos vendedores de prueba, A (`2723328872`, dueño de los pagos `191815764021` y `191822663631`) y B (otra cuenta de prueba). La conexión de `principal` está `REVOCADA`: hay que reconectarla con B.

**Pasos:**

1. Consultar `GET https://api.mercadopago.com/v1/payments/191815764021` con el access token de prueba de B y anotar el estado HTTP y el cuerpo (sin copiar tokens al chat ni al repositorio).
2. Con `principal` conectado a B, enviar una notificación firmada del pago `191815764021` al webhook con `?negocio=<id de principal>`, por la simulación de notificaciones del panel de Mercado Pago, y anotar la respuesta del webhook y el estado que registra `describirError`. No está verificado que la simulación permita una URL con el parámetro `negocio`: si no lo permite, la notificación llega sin negocio y responde 200 por PAG-027 sin consultar el pago; en ese caso el paso 1 es la evidencia suficiente.
3. Opcional, para el 404 genuino: simular una notificación con un `data.id` inexistente y confirmar que el SDK expone `status: 404` (lo que lee `estadoHttpDeMercadoPago`).

**Qué hacer según el resultado:**

| Resultado del paso 1 | Consecuencia |
|---|---|
| 404 | Se cumple la suposición. Se implementa la regla y PAG-028 describe que el pago de la cuenta anterior responde 200 por el 404, sin llegar al chequeo de `collector_id` |
| 200 con el pago | El chequeo de `collector_id` ya lo cubre (200 con advertencia). La regla del 404 sigue siendo válida para pagos inexistentes; el escenario de PAG-028 queda como está y solo se aclara |
| 401 o 403 | La suposición es falsa: el pago de la cuenta anterior sigue dando 502 y reintentos (el 401 además dispara una renovación por cada notificación). No se fija la regla en la spec para ese caso: se vuelve al usuario con la evidencia para decidir si el código observado se trata como permanente. (d) se escribe igual, con el comportamiento observado |
| Otro | Igual que 401 o 403: se vuelve al usuario sin implementar (c) |

Si la verificación no se puede hacer antes de T2, se escriben solo las partes de (d) que no dependen de ella y (c) queda pendiente; T1 no depende de esta verificación.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

| Dominio | Requisito | Qué cambia | Tramo |
|---|---|---|---|
| `negocios` | NEG-015 | Como máximo 5 `state` vigentes por negocio: al iniciar, se conservan los 5 más nuevos (incluido el recién creado) y se borran los demás del negocio. Escenario nuevo | T1 |
| `negocios` | NEG-017 | El `state` se consume al guardar la conexión, serializado con la desconexión y la renovación. Escenario "Dos callbacks simultáneos": uno completa la conexión y el otro no guarda nada (redirige a `error`, o responde 400 si llega después del consumo); lo desempata el `code` de un solo uso | T1 |
| `negocios` | NEG-019 | Escenario nuevo: una desconexión durante un callback en curso queda vigente y el callback no guarda la conexión | T1 |
| `negocios` | NEG-020 | Aclaración de lo que pasa con los pagos de la cuenta anterior (404 o `collector_id` distinto, según la verificación), sin cambio de regla | T2 |
| `pagos` | PAG-017 | Un 404 de Mercado Pago en la consulta inicial del pago responde 200 con advertencia de revisión manual; el resto sigue en 502. Escenario nuevo | T2 (sujeto a la verificación) |
| `pagos` | PAG-028 | Escenario "Pago de un link creado con la cuenta anterior" ajustado al comportamiento verificado | T2 |
| `pagos` | Observaciones | Observación nueva: reserva `PENDING` pagada con la cuenta anterior que vence sin aviso (D9) | T2 |

NEG-014 y NEG-016 no cambian. La fase de specs confirma el texto exacto de cada delta.

## Enfoque

- **(a) Consumo al guardar.** `procesarCallback` busca el `state` por hash y valida que exista y no esté vencido (400 sin llamar a Mercado Pago si no). Ya no lo borra al llegar. `guardarConexion` recibe el identificador del `state` y, dentro de `conBloqueoDeConexion`, lo borra con `deleteMany` filtrado por id y por negocio. Con `count` 0 lanza un error propio y no hace el `upsert`; `procesarCallback` lo traduce a `error` con un `console.warn`, sin el `code`. Como `desconectar` borra los `state` bajo el mismo bloqueo, quien llega segundo ve el resultado del otro: o la desconexión borró el `state` y el callback no guarda, o el callback guardó y la desconexión lo deja `DESCONECTADA` después.
  - Dentro del bloqueo no se vuelve a exigir vigencia: el `state` se validó al llegar y no debe fallar porque venció durante el canje. La fase de diseño confirma este punto.
  - Los caminos de error previos al guardado consumen el `state` con un borrado simple por id.
  - Dos callbacks simultáneos con el mismo `state` llegan los dos al canje; Mercado Pago acepta el `code` una sola vez, así que uno falla en el canje y redirige a `error`. Si los dos canjes prosperaran, el segundo encontraría el `state` ya consumido dentro del bloqueo y no guardaría.
  - El parámetro del `state` en `guardarConexion` puede ser opcional o obligatorio; lo decide el diseño según las tres pruebas que lo llaman directamente.
- **(b) Tope N = 5.** Justificación del valor:
  - El uso legítimo genera pocos `state` simultáneos: un intento, un reintento tras cerrar la pestaña, un doble clic o dos dispositivos. Cinco cubre esos casos con margen.
  - Cada `state` dura 10 minutos; con 5 por negocio, la tabla queda acotada a 5 filas vigentes por negocio sin índice nuevo ni migración.
  - Se conservan los más nuevos porque el último inicio es el de la pestaña que el dueño está usando; uno viejo es el más probable de estar abandonado. Si el dueño completa la autorización desde una pestaña muy vieja, recibe el 400 habitual y vuelve a iniciar.
  - Sin bloqueo: dos inicios simultáneos pueden dejar una fila de más durante un instante, y el siguiente inicio la corrige. Es tolerable y evita acoplar el inicio con el bloqueo de la renovación.
  - El valor se fija como constante con nombre. El usuario puede cambiarlo antes de las specs sin afectar el resto del enfoque.
- **(c) 404 en la consulta.** Dentro de `consultarPagoDelNegocio`, antes del 502 genérico, un `estadoHttpDeMercadoPago(error) === 404` registra la advertencia de revisión manual (mismo estilo que `payment.service.ts:323-325`) y devuelve `undefined`, que `processWebhook` ya trata como "no registrar nada" (200). El 401 tras renovar, el 403, el 5xx y los errores de red siguen igual. Solo se implementa con el resultado de la verificación manual en la mano.
- **(d) Solo specs.** No cambia código.
- **TDD estricto en el backend.** RED observado antes de cada cambio de código: la carrera y el consumo tardío fallan con el código actual; el tope falla hoy al sexto inicio; el 404 hoy da 502. Las pruebas unitarias van en `tests/oauthMercadoPago.test.ts`, `tests/conexionMercadoPago.test.ts` y `tests/webhookPago.test.ts` (`npm.cmd run test:unit`). La carrera con bloqueos reales va en una prueba `db` (junto a `tests/concurrenciaRenovacionMercadoPago.test.ts` o en un archivo nuevo agregado a `ARCHIVOS_CON_BASE`), contra `reservas_prueba` en el puerto 5434 (`npm.cmd test`), con el canje simulado y demorado.
- **Reglas del proyecto:** cada borrado de `state` filtra por negocio; cero `any`; controladores sin cambios (la lógica queda en los servicios); fechas en UTC; todo en español.

## Áreas afectadas

`B/` es `backend/src/modules` y `T/` es `backend/tests`.

| Área | Impacto | Tramo |
|---|---|---|
| `B/mercadopago/oauthMercadoPago.service.ts` | Modificado (validación sin consumo, consumo en los caminos de error, tope de `state`) | T1 |
| `B/mercadopago/conexionMercadoPago.service.ts` | Modificado (`guardarConexion` consume el `state` bajo el bloqueo) | T1 |
| `B/mercadopago/errores.ts` | Posiblemente modificado (error de `state` ya consumido) | T1 |
| `T/oauthMercadoPago.test.ts`, `T/conexionMercadoPago.test.ts` | Modificado | T1 |
| `T/concurrenciaRenovacionMercadoPago.test.ts`, `T/aislamientoMercadoPago.test.ts` | Modificado si cambia la firma de `guardarConexion` | T1 |
| Prueba `db` de la carrera (archivo existente o nuevo, y `ARCHIVOS_CON_BASE`) | Nuevo o modificado | T1 |
| `B/payments/payment.service.ts` | Modificado (`consultarPagoDelNegocio`) | T2 |
| `T/webhookPago.test.ts` | Modificado | T2 |
| `openspec/changes/correccion-mercadopago/specs/negocios/spec.md` | Nuevo (delta NEG-015, NEG-017, NEG-019, NEG-020) | T1 y T2 |
| `openspec/changes/correccion-mercadopago/specs/pagos/spec.md` | Nuevo (delta PAG-017, PAG-028) | T2 |
| `openspec/specs/pagos/spec.md` (observaciones) | Modificado al archivar | Archivo |
| `docs/producto/hoja-de-ruta.md` | Modificado (nombre del cambio y nota de (e) en `despliegue`) | T2 |
| `docs/bitacora.md` | Modificado al cerrar la sesión | Cierre |

## Pronóstico y entrega

| Tramo | Exploración | Presupuesto (código, pruebas y delta) |
|---|---|---|
| T1 OAuth ((a) y (b)) | 100-160 | 140-220 |
| T2 Webhook y specs ((c) y (d)) | 70-120 | 90-150 |
| Total autorado | 170-280 | 230-370 |

- Se presupuesta por encima de la exploración porque las estimaciones previas se quedaron cortas y T1 reescribe pruebas existentes de `procesarCallback` y `guardarConexion`, además de la prueba `db` de la carrera.
- Los dos tramos caben juntos bajo 400 líneas, pero van en commits y revisiones separados: T1 toca el flujo OAuth y T2 el webhook, y T2 depende de la verificación manual.
- Si T1 pasa de unas 250 líneas, se separa la prueba `db` de la carrera en su propio commit.
- Estrategia `ask-on-risk`: commits secuenciales en `desarrollo`, sin PR, uno por tramo, con su revisión. Los commits los hace el usuario.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| La suposición del 404 es falsa y el pago de otra cuenta devuelve 401 o 403 | Media | Verificación manual antes de fijar la spec; si falla, se vuelve al usuario sin implementar (c) |
| La simulación de notificaciones del panel no permite la URL con `?negocio=` | Media | La consulta directa con el token de B (paso 1) basta como evidencia |
| El cambio de NEG-017 obliga a reescribir pruebas de `procesarCallback` y `guardarConexion` | Alta | Presupuesto de T1 ajustado; las pruebas nuevas se escriben primero (RED) |
| Un `state` que vence durante el canje se rechaza en el bloqueo | Baja | Dentro del bloqueo se exige solo existencia, no vigencia (a confirmar en diseño) |
| Dos inicios simultáneos dejan 6 `state` un instante | Baja | Tolerado; el siguiente inicio corrige el exceso |
| El tope de 5 deja sin efecto la pestaña más vieja de un dueño con muchos intentos | Baja | Recibe el 400 habitual y vuelve a iniciar |
| El dueño pierde la conexión si desconecta mientras otro callback suyo está en curso | Baja | Es el comportamiento buscado: la última acción del dueño (desconectar) prevalece |
| Un 404 legítimo pero transitorio (pago recién creado aún no visible) pierde la notificación | Baja | Advertencia de revisión manual con el id del pago; Mercado Pago suele mandar más de una notificación por pago (no verificado) |
| (d) sigue dejando reservas de invitado pagadas y vencidas sin aviso | Alta (aceptado) | Decisión del usuario (D9); queda descrito en la observación nueva |
| Sin rotación, una filtración de la clave obliga a reconectar todos los negocios | Baja hoy | No hay tokens guardados; la rotación queda para `despliegue` |
| El clasificador de permisos bloquea las pruebas `db` de los agentes | Media | El usuario las corre con `!`, solo contra `reservas_prueba` |
| Al fusionar las specs puede hacer falta el puente de formato de `sdd-archive-compose` | Baja | Revisar la fusión en el archivo |

## Plan de reversa

- No hay migración: revertir un tramo no toca la base de datos.
- Cada tramo es un commit propio en `desarrollo`. Se revierte con `git revert <commit>`, en orden inverso si hay más de uno.
- Revertir T1 vuelve al consumo del `state` al llegar (reaparece la carrera) y quita el tope; los `state` guardados siguen siendo válidos con el código anterior.
- Revertir T2 vuelve al 502 ante un 404; no hay datos que deshacer porque la regla nueva no escribe nada.
- Las delta specs viven en la carpeta del cambio hasta el archivo. Si se revierte antes de archivar, las specs vigentes no cambian.
- Nada llega a `main` sin verificación completa al cerrar el día.

## Dependencias

- La base descartable `reservas_prueba` (puerto 5434), con migraciones y semilla, para la prueba `db` de la carrera y `npm.cmd test`.
- Para la verificación de (c): dos vendedores de prueba de Mercado Pago, la reconexión de `principal` (hoy `REVOCADA`), el túnel de ngrok y el panel de la aplicación `Reservas Prueba`. La hace el usuario.
- Ninguna dependencia nueva de producción.

## Criterios de éxito

- [ ] Una prueba `db` observa que una desconexión durante el canje del `code` queda vigente: la conexión termina `DESCONECTADA` y sin tokens.
- [ ] Con dos callbacks simultáneos del mismo `state`, la conexión se guarda una sola vez y el otro no guarda nada.
- [ ] Un `state` válido se consume también cuando el callback termina en `error` (sin `code`, autorización rechazada, negocio inactivo o canje fallido).
- [ ] Un `state` inválido, inexistente, vencido o ya consumido al llegar sigue respondiendo 400 sin llamar a Mercado Pago.
- [ ] Tras un sexto inicio de conexión, el negocio tiene exactamente 5 `state` (los más nuevos) y los de otros negocios no cambian.
- [ ] La verificación manual de (c) quedó registrada con su resultado antes de escribir PAG-017.
- [ ] Si se confirma el 404: el webhook responde 200 con advertencia de revisión manual y sin registrar nada; el 5xx, la red, el 401 tras renovar y el 403 siguen respondiendo 502.
- [ ] NEG-020 y PAG-028 describen el destino real de los pagos de la cuenta anterior, y `pagos` tiene la observación nueva.
- [ ] La hoja de ruta anota la rotación de la clave y el significado del prefijo `v1` en `despliegue`.
- [ ] En cada tramo: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit` sin errores en el backend.
- [ ] Antes de archivar: `npm.cmd test` completo contra `reservas_prueba` y CI en verde.
- [ ] Cada tramo autorado tiene menos de 400 líneas y su propia revisión.
