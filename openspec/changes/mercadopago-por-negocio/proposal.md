# Propuesta: mercadopago-por-negocio

Copia en Engram: `sdd/mercadopago-por-negocio/proposal`. Exploración: `openspec/changes/mercadopago-por-negocio/exploration.md` (Engram `sdd/mercadopago-por-negocio/explore`). Decisión de producto: DP-15 en `docs/producto/decisiones.md`. Decisiones del usuario sobre los huecos de la exploración: Engram `producto/mercadopago-por-negocio-decisiones`. Hoja de ruta: cambio N.º 6.

## Intención

El sistema ya es multi-tenant (ADR 0002), pero todos los cobros siguen usando una sola cuenta de Mercado Pago, la del `.env` (`MERCADOPAGO_ACCESS_TOKEN`). Con dos negocios en la instalación, la seña que paga el cliente de un negocio entraría en la cuenta de la plataforma, y los reembolsos saldrían de esa misma cuenta. Eso impide ofrecer el sistema a negocios reales.

Este cambio hace que cada negocio conecte su propia cuenta de Mercado Pago con OAuth ("Conectar con Mercado Pago", modo marketplace, DP-15) y que las preferencias, la consulta de pagos del webhook, el vencimiento de links y los reembolsos usen el token del negocio dueño de la reserva. No se cobra comisión: no se envía `marketplace_fee`.

**Por qué ahora:** es el paso siguiente de la hoja de ruta después de `multi-tenant-negocios` y es requisito para ofrecer el producto. Todavía no hay negocios contratados ni clientes reales en `principal`, así que el corte de la cuenta global no afecta cobros reales.

## Decisiones tomadas

Todas del usuario (DP-15 y 2026-11-30); no se reabren.

| N.º | Decisión |
|---|---|
| D1 | Cada negocio conecta su cuenta de Mercado Pago con OAuth, en modo marketplace, sin `marketplace_fee` (DP-15). |
| D2 | Negocio sin conexión de Mercado Pago: la reserva de invitado con seña se bloquea con un 503 claro, antes de escribir la reserva. |
| D3 | W7 entra solo en lo mínimo: un negocio inactivo no puede conectar su cuenta ni renovar tokens. El arreglo general de `authenticate` (dueño de un negocio inactivo que sigue operando) queda fuera de alcance. |
| D4 | Se permite desconectar, con una advertencia. No se bloquea por reservas `PENDING` ni por pagos por reembolsar. |
| D5 | `principal` se reconecta a mano como un negocio más: no se siembra el token desde el `.env`. |
| D6 | Sin PKCE (el SDK `mercadopago` 3.6.0 no lo soporta y es opcional). |
| D7 | En desarrollo se usa un túnel con dominio fijo para la `redirect_uri`, que Mercado Pago exige registrada en forma exacta. |
| D8 | Una conexión por negocio, aunque el negocio tenga varios complejos. |
| D9 | Pago recibido para un negocio sin conexión válida (desconectado o revocado entre la creación de la preferencia y el webhook): el webhook responde 200 y registra una advertencia para revisión manual; el pago queda sin registrar hasta esa revisión. Modifica PAG-017. La reconciliación al reconectar queda fuera de alcance. |
| D10 | La preferencia de pago de una reserva con cuenta, en un negocio sin conexión de Mercado Pago, responde 503 claro, igual que D2 para el invitado. |
| D11 | Reconectar se permite siempre, también estando conectado, y reemplaza los tokens aunque la cuenta de Mercado Pago sea otra. Antes de reconectar, el panel advierte que los pagos de links creados con la cuenta anterior se ignoran para revisión manual y que sus reembolsos no se pueden hacer con la cuenta nueva. |
| D12 | La misma cuenta de Mercado Pago puede conectarse a varios negocios. |
| D13 | Reembolso con el negocio desconectado o con la conexión revocada: 503 sin llamar a Mercado Pago; el reembolso queda pendiente hasta reconectar. |

Texto aprobado del 503 por negocio sin conexión: "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online."

## Alcance

### Dentro del alcance

1. **Modelo y cifrado:**
   - Tabla `ConexionMercadoPago` 1:1 con `Negocio` (`negocioId` único) con el usuario de Mercado Pago (`mpUserId`), el access token y el refresh token cifrados, el vencimiento, el estado de conexión (por ejemplo `CONECTADA`, `REVOCADA`, `DESCONECTADO`; los nombres los fija el diseño), `conectadoEn` y el último error.
   - Cifrado en reposo AES-256-GCM con `node:crypto`, clave de 32 bytes en la variable nueva `MERCADOPAGO_CLAVE_CIFRADO`, IV por registro y versión de clave. La clave se valida en `validarConfiguracionDeSeguridad`.
   - Migración Prisma estándar (tabla nueva, sin tocar las restricciones manuales existentes).
2. **Servicio de conexión y adaptador:**
   - Servicio nuevo `conexionMercadoPago.service`: único punto que lee y descifra los tokens del negocio y entrega un cliente del SDK.
   - `core/integraciones/mercadoPago.ts` deja de leer `MERCADOPAGO_ACCESS_TOKEN` y recibe el cliente o el negocio.
   - Renovación bajo demanda (cerca del vencimiento o ante un rechazo por token vencido), serializada por negocio con `pg_advisory_xact_lock`, porque el refresh token rota en cada renovación. Un negocio inactivo no renueva (D3).
   - Un token revocado (rechazo de Mercado Pago por credenciales) marca la conexión como revocada y responde 503.
3. **Flujo OAuth del dueño:**
   - Iniciar la conexión (solo `DUENO`, negocio activo, D3): devuelve la URL de autorización con un `state` aleatorio, de un solo uso, guardado en el servidor con el negocio y un vencimiento de unos 10 minutos.
   - Callback público con `redirect_uri` fija (`<BACKEND_URL>/api/v1/mercadopago/callback`): valida el `state`, canjea el `code`, cifra y guarda los tokens, y redirige al panel con el resultado. Un `state` inválido, vencido o reutilizado responde 400 sin guardar nada.
   - Consultar el estado de la conexión: la API nunca devuelve tokens, solo `{ conectado, mpUserId, conectadoEn, estado }`.
   - Desconectar: borra los tokens y deja el estado desconectado; se permite siempre, con advertencia (D4).
4. **Cobros con el token del negocio:**
   - Preferencia de la reserva con cuenta (PAG-001) y de la seña del invitado (PAG-020, PAG-021) con el token del negocio de la reserva. `createPaymentPreference` pasa a tomar el negocio de `booking.negocioId`.
   - Reserva de invitado con seña en un negocio sin conexión: 503 claro antes de escribir la reserva (D2). La preferencia de una reserva con cuenta en un negocio sin conexión también responde 503.
   - `invalidarLinkDePago` y `expirarPreferencia` (PAG-025) reciben el negocio.
   - Reembolso manual (PAG-024) con el token del negocio que cobró.
   - Se conservan: no enviar `expiration_date_from`, el margen de una hora al vencer, la clave de idempotencia por intento del reembolso y `auto_return` solo con `https`.
5. **Webhook:**
   - `notification_url` con el negocio como parámetro (`?negocio=<id>`), que solo elige qué token usar para consultar el pago.
   - Después de consultar el pago, se verifica que el `collector_id` coincida con el `mpUserId` de la conexión y que el `external_reference` sea una reserva de ese negocio; si no coincide, se ignora con 200.
   - La firma se sigue validando con `MERCADOPAGO_WEBHOOK_SECRET`, que es uno por aplicación.
   - Negocio sin conexión válida al recibir un pago: respuesta 200 con advertencia para revisión manual (D9).
6. **Configuración global:** las variables de la aplicación de la plataforma pasan a ser `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_CLAVE_CIFRADO`. Se retira `MERCADOPAGO_ACCESS_TOKEN`. El aviso de arranque (PAG-008) y el 503 por configuración (PAG-007) se ajustan a estas variables.
7. **Panel del dueño:** sección "Mercado Pago" en `AdminDashboard` con el estado, el botón "Conectar con Mercado Pago" y "Desconectar" con advertencia.
8. **Pruebas del backend** (TDD estricto): cifrado, servicio de conexión (incluida la renovación concurrente), flujo OAuth (`state`), aislamiento entre negocios (el token de un negocio nunca se usa para otro), webhook con `?negocio=` falsificado y ajuste de las pruebas existentes que hoy simulan la cuenta global. Toda prueba nueva con base se registra en `ARCHIVOS_CON_BASE`.
9. **Documentación:** `docs/operacion/variables-entorno.md`, la creación de la aplicación en el panel de desarrolladores de Mercado Pago, el túnel con dominio fijo (D7), el glosario y la skill `dominio-reservas`.

### Fuera del alcance

- Comisión de la plataforma (`marketplace_fee`); queda como idea a futuro ligada a DP-03.
- Arreglo general de W7 en `authenticate` (D3). Las advertencias W6, S3 y S6 tampoco entran.
- PKCE (D6).
- Más de una conexión por negocio o por complejo (D8).
- Migrar o sembrar el token actual de `principal` desde el `.env` (D5).
- Renovación proactiva con un job programado.
- Reconciliación automática de pagos recibidos mientras el negocio estaba sin conexión (D9).
- Procesar el tópico `mp-connect` (su payload no está documentado).
- **N.º 7 `politica-cobro`:** total online, seña o pago en el lugar por negocio. La seña por complejo (`depositPercent`) no cambia.
- **N.º 9 `panel-super-admin`:** ver o gestionar las conexiones de los negocios desde la plataforma.
- **N.º 10 `calidad-ci`:** pruebas del frontend.

## Capacidades

### Capacidades nuevas

Ninguna. La conexión se modela dentro del dominio `negocios`.

### Capacidades modificadas

- `negocios`: requisitos nuevos de conexión de Mercado Pago (una por negocio, inicio de la conexión solo por el dueño de un negocio activo, `state` de un solo uso, callback, consulta de estado sin tokens, desconexión con advertencia, tokens cifrados y nunca expuestos, renovación serializada y bloqueada para negocios inactivos, revocación).
- `pagos`: PAG-001, PAG-005, PAG-006 (`notification_url` con el negocio), PAG-007 (503 por negocio sin conexión y variables nuevas), PAG-008 (variables del aviso), PAG-009 (secreto de la aplicación), PAG-017 (falta de token al consultar el pago), PAG-019, PAG-020, PAG-021, PAG-024 y PAG-025 (token del negocio). Posible requisito nuevo para la verificación de `collector_id` y del negocio de la reserva en el webhook.
- `reservas`: la creación de la reserva de invitado con seña verifica la conexión del negocio y responde 503 antes de escribir la reserva (D2).
- `administracion`: sección "Mercado Pago" del panel del dueño (estado, conectar y desconectar con advertencia).

## Enfoque

Se sigue la recomendación de la exploración (sección 10):

- **Datos aislados:** la tabla `ConexionMercadoPago`, separada de `Negocio`, evita que un `include` del negocio arrastre los tokens. Solo el servicio de conexión la lee.
- **Un solo punto de contacto con el SDK:** el adaptador recibe el cliente del negocio; ningún servicio de reservas o pagos lee tokens ni variables de Mercado Pago.
- **Negocio antes que pago en el webhook:** el parámetro `?negocio=` resuelve qué token usar para consultar el pago; la pertenencia se confirma después con `collector_id` y con el `negocioId` de la reserva ("ajeno ≡ inexistente": lo que no coincide se ignora).
- **Renovación bajo demanda con bloqueo por negocio:** evita un job nuevo y protege la cadena del refresh token.
- **Credenciales de la plataforma en el `.env`; por negocio, solo los tokens.**
- Capas: controladores delgados para el inicio, el callback, el estado y la desconexión; reglas y Prisma en servicios; sin `any`; fechas en UTC.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` y `backend/prisma/migrations/` | Modificado / nuevo | Modelo `ConexionMercadoPago` y su migración; almacenamiento del `state` (lo decide el diseño). |
| `backend/src/core/config/security.ts` | Modificado | Validación de `MERCADOPAGO_CLAVE_CIFRADO`. |
| `backend/src/core/integraciones/mercadoPago.ts` | Modificado | Recibe el cliente del negocio; sin `MERCADOPAGO_ACCESS_TOKEN`; funciones OAuth del SDK. |
| `backend/src/modules/negocios/` (o un módulo `mercadopago`, según el diseño) | Nuevo | `conexionMercadoPago.service`, cifrado, rutas OAuth del dueño y callback. |
| `backend/src/modules/payments/payment.service.ts` | Modificado | Preferencia por `booking.negocioId`, webhook con `?negocio=` y verificación de `collector_id`, reembolso con el token del negocio. |
| `backend/src/modules/bookings/reservaInvitado.service.ts` y `linkDePago.ts` | Modificado | Verificación de la conexión antes de escribir; vencimiento del link con el negocio. |
| `backend/src/server.ts` | Modificado | Aviso de arranque con las variables nuevas. |
| `backend/src/app.ts` | Modificado | Registro de las rutas nuevas. |
| `backend/tests/` | Modificado / nuevo | Pruebas nuevas y ajuste de los mocks de Mercado Pago; `backend/tests/clasificacion/archivosConBase.ts`. |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Sección "Mercado Pago". |
| `docs/operacion/variables-entorno.md`, `docs/producto/glosario.md`, `.claude/skills/dominio-reservas/SKILL.md`, `backend/.env.example` | Modificado | Variables nuevas y retiro de `MERCADOPAGO_ACCESS_TOKEN`; alta de la aplicación y túnel fijo. |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| La prueba de punta a punta de OAuth necesita una aplicación real en el panel de Mercado Pago, un vendedor de prueba y un túnel con dominio fijo; no está verificado que una cuenta de prueba pueda autorizar por OAuth. | Media | Crear la aplicación y el túnel antes de la unidad del flujo OAuth; las pruebas automáticas simulan el SDK; la prueba manual queda como tarea explícita. |
| Carrera en la renovación: dos renovaciones simultáneas pierden la cadena del refresh token. | Media | Bloqueo por negocio y releer la conexión dentro del bloqueo; prueba de concurrencia. |
| Falsificación del parámetro `?negocio=` en el webhook. | Media | Firma de la aplicación y verificación de `collector_id` y del negocio de la reserva; lo que no coincide se ignora con 200. |
| Fuga de tokens por respuestas, `include`, logs o pruebas. | Media | Tabla separada, API que solo devuelve el estado, nada de tokens en logs ni en errores, y pruebas que lo comprueban. |
| Pérdida de la clave de cifrado: los tokens guardados quedan ilegibles. | Baja | Versión de clave en cada registro; si se pierde, los negocios reconectan. Documentar el respaldo de la clave. |
| Comportamientos no verificados de Mercado Pago: código de error de un token revocado, presencia de `expires_in`, `notification_url` en modo marketplace. | Media | Diseño tolerante (sin `expires_in`, se asume el plazo documentado de 180 días); confirmarlos en la prueba manual y ajustar. |
| Reservas `PENDING` creadas con el link de la cuenta global al desplegar. | Baja | Ventana de 15 minutos; no hay clientes reales. Se acepta. |
| Tamaño: el cambio supera las 400 líneas en total. | Alta | Partición en unidades de trabajo autónomas (abajo), cada una cerca o por debajo del presupuesto. |

## Plan de reversa

- Cada unidad de trabajo es un commit (o un grupo de commits) en `desarrollo`; se revierte con `git revert` en orden inverso.
- La migración solo agrega una tabla: revertirla es borrar la tabla `ConexionMercadoPago` con una migración inversa. No modifica columnas ni datos existentes. Antes de aplicarla en la base de desarrollo se hace un respaldo, como en los cambios anteriores.
- Para volver a la cuenta global hay que restaurar `MERCADOPAGO_ACCESS_TOKEN` en `backend/.env` junto con el código revertido; los pagos ya registrados (`BookingPayment`) no se tocan.
- Hasta la unidad de cobros (UT-4), el sistema sigue cobrando con la cuenta global: las unidades 1 a 3 se pueden revertir sin efecto en los pagos.

## Partición tentativa en unidades de trabajo

Estimación orientativa; la fija `sdd-tasks`. Cada unidad tiene sus pruebas y deja `tsc` y las pruebas en verde.

| UT | Contenido | Estimación |
|---|---|---|
| UT-1 | Esquema `ConexionMercadoPago`, migración y cifrado AES-256-GCM con la validación de la clave. | ~250 líneas |
| UT-2 | Servicio de conexión: lectura, descifrado, cliente del SDK, renovación bajo demanda con bloqueo, revocación y bloqueo para negocios inactivos. | ~350 líneas |
| UT-3 | Rutas OAuth del dueño: inicio con `state`, callback, estado y desconexión. | ~350 líneas |
| UT-4 | Preferencias (cuenta e invitado), 503 sin conexión antes de escribir, vencimiento del link y reembolso con el token del negocio. | ~400 líneas |
| UT-5 | Webhook: `?negocio=`, consulta con el token del negocio y verificación de `collector_id` y del negocio de la reserva. | ~300 líneas |
| UT-6 | Panel del dueño: sección "Mercado Pago". | ~200 líneas |
| UT-7 | Retiro de `MERCADOPAGO_ACCESS_TOKEN`, aviso de arranque, documentación y prueba manual de punta a punta. | ~200 líneas |

Total estimado: unas 2000 líneas. Con la estrategia "preguntar si hay riesgo", `sdd-tasks` debe pronosticar el presupuesto y el orquestador consultar la estrategia de entrega antes de implementar. Ramas: solo `desarrollo` y `main`, sin PR; el usuario commitea a mano.

## Dependencias

- Aplicación creada en el panel de desarrolladores de Mercado Pago, con la `redirect_uri` registrada, el scope `offline_access` y el webhook configurado (secreto de la aplicación).
- Túnel con dominio fijo en desarrollo (D7).
- Al menos una cuenta de vendedor de prueba para la prueba manual de OAuth.
- Base descartable `reservas_prueba` (puerto 5434) para las pruebas con base.

## Preguntas abiertas

Ninguna. P1 y P2 quedaron resueltas por el usuario el 2026-11-30 (D9 y D10).

## Criterios de éxito

- [ ] Un dueño de un negocio activo conecta su cuenta de Mercado Pago desde el panel y ve el estado "conectado" sin que la API exponga tokens.
- [ ] Las preferencias, el vencimiento de links, la consulta de pagos del webhook y los reembolsos usan el token del negocio de la reserva; con dos negocios, el token de uno nunca se usa para el otro (pruebas de aislamiento).
- [ ] La reserva de invitado con seña en un negocio sin conexión responde 503 claro y no escribe la reserva.
- [ ] Un negocio inactivo no puede iniciar la conexión ni renovar tokens.
- [ ] Un `state` inválido, vencido o reutilizado responde 400 sin guardar nada.
- [ ] Un webhook con `?negocio=` falsificado no registra el pago en otro negocio.
- [ ] Dos renovaciones simultáneas del mismo negocio dejan un único refresh token válido (prueba de concurrencia).
- [ ] Los tokens están cifrados en la base y no aparecen en respuestas ni en logs.
- [ ] `MERCADOPAGO_ACCESS_TOKEN` ya no se usa en el código.
- [ ] `npm test` contra la base descartable, `npx tsc --noEmit`, y lint y build del frontend sin errores; CI en verde.
- [ ] Prueba manual de punta a punta: conectar `principal`, pagar una seña con la tarjeta de prueba y recibir el webhook.
