# Propuesta: politica-cobro (N.º 11)

## Intención

Hoy la reserva con cuenta nace `CONFIRMED` sin pago, aun cuando el jugador elige pagar online (`booking.service.ts:97-126`), y la ruta no tiene tope ni limitador. Como el registro de jugadores ya es público, cualquiera puede ocupar turnos sin compromiso. Además, el dueño no puede elegir cómo cobra (DP-06) y el sistema no registra con qué medio se cobró finalmente una reserva: `paymentMethod` refleja lo que el jugador declaró al reservar (o `MERCADOPAGO` si llegó un pago), no el cobro real del saldo o del total.

Este cambio hace que cada negocio tenga una política de cobro única que rige para todas las reservas públicas (con cuenta o de invitado) y que toda reserva nueva deje constancia del medio con el que se cobró al final. Es condición para ofrecer el sistema a negocios reales.

## Decisiones confirmadas (no se reabren)

1. La política del negocio se aplica igual al jugador con cuenta y al invitado.
2. Cada negocio tiene una sola política: total online, seña o pago en el lugar.
3. Con política online (total o seña) y sin Mercado Pago conectado, la reserva se rechaza.
4. Con pago en el lugar, máximo 2 reservas futuras activas por jugador y negocio (cuenta o teléfono de invitado).
5. Política por defecto: seña.
6. En todas las reservas debe figurar con qué medio (efectivo o Mercado Pago) se pagó al final, sea el saldo o el total.
7. El cobro en la cancha lo marca el dueño en el panel; no hay segundo link de pago.
8. La política es por negocio; el porcentaje de seña sigue por complejo.
9. Con cuenta rige el mismo tope que con invitado: 2 pendientes por negocio y 15 minutos para pagar.
10. La devolución al cancelar queda a criterio del dueño, también con total pagado.
11. Con pago en el lugar no se ofrece pagar online.
12. Las reservas ya creadas no se tocan.

13. El cobro en el lugar se registra en reservas `CONFIRMED` o `COMPLETED` con saldo o total pendiente, con una acción independiente de "Marcar como jugado".
14. El dueño puede corregir: cambiar el medio, borrar el cobro registrado y desmarcar "jugado" (la reserva vuelve de `COMPLETED` a `CONFIRMED`).
15. Se registra siempre el saldo exacto, sin descuentos ni pagos parciales.
16. La recaudación suma también lo cobrado en el lugar; las reservas anteriores sin cobro registrado conservan el criterio actual.
17. La política no se aplica a la carga manual del dueño; se quita la elección de medio al crear y el cobro se registra después.
18. El dueño puede elegir una política online sin Mercado Pago conectado, con un aviso visible.
19. Para el tope de 2 reservas futuras cuenta toda `PENDING` no vencida o `CONFIRMED` del mismo titular y negocio que todavía no empezó, cualquiera sea la política con la que nació.
20. El dueño también puede registrar el cobro en reservas anteriores al cambio (acción explícita, no es una migración).
21. Un pago en línea que llega después de registrar el cobro en el lugar se guarda como `DUPLICATE_PAYMENT` (reembolsable); registrar el cobro vence el link de pago.
22. La recaudación con el criterio nuevo incluye `CONFIRMED` y `COMPLETED`. Toda reserva creada desde este cambio, incluida la carga manual del dueño, suma solo lo efectivamente cobrado.
23. Solo se paga en línea una reserva `PENDING` vigente con política en línea; no las `CONFIRMED` anteriores ni las confirmadas a mano.
24. Las reservas anteriores pagadas en línea por el total muestran "Mercado Pago".
25. Una reserva cancelada con cobro en el lugar lo conserva; no suma y no se corrige.
26. El tope se cuenta por separado para la cuenta y para el teléfono de invitado.

Precisiones: cada registro o cambio de medio actualiza el instante del cobro, y `principal` queda con seña en la semilla.

## Alcance

### Incluido

- **Desmarcar "jugado" (decisión 14)**: transición nueva `COMPLETED` a `CONFIRMED`, solo para el dueño del negocio. Hoy `COMPLETED` no tiene transiciones (`booking.service.ts:32`). Las reservas `COMPLETED` siguen ocupando el turno en la restricción de solapamiento, así que la vuelta no genera conflictos de horario.

- **Política por negocio**: enum nuevo (`TOTAL_ONLINE`, `SENA`, `EN_EL_LUGAR`; nombres a fijar en el diseño) en `Negocio`, con valor por defecto `SENA` para negocios existentes y nuevos. El dueño la lee y la cambia desde el panel; el porcentaje sigue en `Complex.depositPercent`.
- **Regla pura compartida**: dada la política, el porcentaje y el precio, devuelve estado inicial, monto a cobrar online y vencimiento. La usan jugador con cuenta e invitado.
- **Reserva con cuenta según la política**:
  - Total online y seña: nace `PENDING` con `depositAmount` (igual a `totalPrice` en total online) y `expiresAt` a 15 minutos; se verifica la conexión de Mercado Pago antes de escribir (503 sin conexión); tope de 2 `PENDING` por cuenta y negocio.
  - Pago en el lugar: nace `CONFIRMED` sin seña ni vencimiento; tope de 2 reservas futuras activas por cuenta y negocio; no se ofrece pago online (la preferencia se rechaza).
  - El jugador deja de elegir medio de pago: `POST /bookings` ya no decide el cobro con `paymentMethod`.
- **Preferencia con cuenta**: solo para una `PENDING` vigente con política en línea; cobra `depositAmount` (no `totalPrice`), envía el vencimiento, valida el estado efectivo y rechaza una reserva ya pagada o con política en el lugar.
- **Invitado según la política**: total online cobra el total; pago en el lugar crea `CONFIRMED` sin link y aplica el tope de 2 reservas futuras activas por teléfono; seña sigue como hoy.
- **Medio de cobro final (decisión 6)**:
  - Datos nuevos en `Booking` para el cobro en el lugar: medio (`EFECTIVO` o `MERCADOPAGO`, enum nuevo, distinto de `PaymentMethod`) e instante en que el dueño lo registró. No se registra monto: el saldo es `totalPrice` menos lo cobrado online.
  - Acción del dueño "Registrar cobro" en el panel, bajo el bloqueo de cancha y con pertenencia por negocio, para reservas con saldo o total pendiente.
  - Medio final derivado en la vista del administrador: total online pagado, `MERCADOPAGO` (por el pago registrado); seña o pago en el lugar, el medio que registró el dueño; sin registrar, nulo.
  - Panel: grilla e historial muestran seña, saldo y medio final; se corrige la etiqueta "Efectivo" para `MERCADOPAGO` (observación 13 de `administracion`).
- **Métricas**: ADM-006 se reescribe para que la recaudación sume lo cobrado online válido y sin reembolsar más lo registrado en el lugar, en reservas `CONFIRMED` o `COMPLETED` (decisiones 16 y 22).
- **Exposición pública**: la grilla debe saber qué ofrecer, así que la política (y el porcentaje del complejo, si hace falta mostrar el monto de la seña) se expone en las lecturas públicas.
- **Frontend del jugador**: `BookingsPage` ofrece una sola acción según la política; `MyBookingsPage` muestra `EXPIRED`, monto a pagar, vencimiento y botón de pago para `PENDING`; textos de `ReservaInvitadoPage` que hoy dicen siempre "seña".
- Datos de prueba actualizados (`principal` queda con seña en la semilla); pruebas que hoy esperan `CONFIRMED` con `POST /bookings` ajustadas a la política.

### Fuera de alcance

- Reembolso automático o plazos de devolución (decisión 10: a criterio del dueño, como hoy).
- Segundo link de pago para el saldo (decisión 7).
- Varias políticas por negocio o elección del jugador entre medios (decisión 2).
- Mover el porcentaje de seña al negocio (decisión 8).
- Migrar o completar datos de reservas ya creadas (decisión 12): no se rellena el medio final ni se cambia su estado.
- Renombrar o eliminar `TRANSFER` y `paymentMethod` del esquema; solo se deja de usar como fuente del cobro.
- Desglose de la recaudación por medio en las métricas.
- Política aplicada a la carga manual del dueño (`POST /bookings/admin/create`); de ella solo se quita la elección de medio (decisión 17) y se guarda la marca de reserva creada desde este cambio (decisión 22).
- Probar el reembolso directo por API con una cuenta real (pendiente operativo, no de código).
- Pruebas automáticas del frontend (cambio `calidad-ci`).

## Capacidades

### Capacidades nuevas

Ninguna. Las specs se organizan por dominio y todos los dominios afectados ya existen.

### Capacidades modificadas

- `reservas`: estado inicial, seña y vencimiento según la política para la reserva con cuenta; topes (2 `PENDING` en política online, 2 futuras activas en el lugar); `paymentMethod` deja de ser elección del jugador; vista del jugador con monto a pagar y vencimiento; `MyBookingsPage` con `EXPIRED`. Requisitos citados en la exploración: RES-001, RES-003, RES-006, RES-010, RES-011, RES-020, RES-021, RES-023, RES-026, RES-028, RES-031, RES-032, RES-034.
- `pagos`: preferencia con cuenta por `depositAmount`, con vencimiento, estado efectivo y rechazo con política en el lugar o reserva ya pagada; invitado en total online y en el lugar; requisito nuevo para el registro del cobro en el lugar y el medio final. Requisitos citados: PAG-001, PAG-004, PAG-005, PAG-006, PAG-012, PAG-014 (texto), PAG-019, PAG-020, PAG-022, PAG-023.
- `administracion`: configurar la política (requisitos nuevos), registrar el cobro, medio final en grilla e historial, criterio de recaudación (ADM-006) y etiqueta de pago. Requisitos citados: ADM-006, ADM-008, ADM-012, ADM-016, ADM-018.
- `negocios`: la política como atributo del negocio, su valor por defecto y su exposición por slug. Requisitos citados: NEG-001, NEG-006, NEG-012 y la sección "Fuera de alcance".
- `canchas`: CAN-001 y CAN-004, porque el complejo público expone `depositPercent`.
- `autenticacion`: sin cambios.

## Enfoque

Enfoque A de la exploración, ampliado con el medio de cobro final:

1. **Política en `Negocio`, porcentaje en `Complex`.** Migración aditiva: enum y columna con valor por defecto, sin relleno de datos.
2. **Una regla pura** (política, porcentaje, precio, ahora) que devuelve estado inicial, monto online y vencimiento. La consumen `BookingService.createBooking` y `reservaInvitado.service.ts`; el dueño no la usa.
3. **Reutilizar lo que ya funciona**: `depositAmount` y `expiresAt` (total online: `depositAmount` = `totalPrice`), el vencimiento por barrido y bajo bloqueo, el webhook (espera `depositAmount ?? totalPrice`), la cancelación con `OWNER_DISCRETION` y el reembolso manual.
4. **Reserva con cuenta en dos pasos**, como hoy (`POST /bookings` y luego `create-preference`), verificando la conexión antes de escribir y corrigiendo el monto, el vencimiento, el estado efectivo y el pago ya registrado en la preferencia.
5. **Fotografía de la política en la reserva.** Se recomienda que el diseño evalúe guardar en `Booking` la política con la que nació (nula en las existentes). Permite distinguir una reserva en el lugar de una con cuenta anterior al cambio (ambas sin `depositAmount`), calcular el saldo y la recaudación sin depender de la política vigente, y cumplir la decisión 12 cuando el dueño cambia la política.
6. **Medio final separado de `paymentMethod`.** `paymentMethod` hoy mezcla la intención declarada por el jugador (`CASH` o `TRANSFER`, usado como sinónimo de Mercado Pago) con lo que escribe el webhook (`MERCADOPAGO`). Se conserva como dato heredado y no se reinterpreta; el medio final se deriva de los pagos online registrados y del cobro en el lugar que marca el dueño. Las reservas anteriores muestran "Mercado Pago" si un pago en línea cubre el total, el medio registrado si el dueño registra el cobro y "sin registrar" en otro caso.
7. **Orden de bloqueos**: la conexión de Mercado Pago se resuelve antes de `conBloqueoDeCancha`, como en el invitado; el registro del cobro solo toma el bloqueo de cancha.

### Análisis del medio de cobro final (decisión 6)

| Aspecto | Situación actual | Propuesta |
|---|---|---|
| Modelo | Solo `paymentMethod` (`CASH`, `TRANSFER`, `MERCADOPAGO`), fijado al crear y sobrescrito por el webhook (`payment.service.ts:505`, `:513`, `:616`) | Enum nuevo de dos valores y dos columnas nulas en `bookings` (medio e instante del cobro en el lugar); migración aditiva |
| Registro | No existe | Ruta del dueño (por ejemplo, `PATCH /bookings/admin/:id/cobro`) con pertenencia, bloqueo de cancha y validación de que haya saldo pendiente |
| Panel | La grilla muestra "Transferencia" o "Efectivo" según `paymentMethod`, y "Efectivo" también para `MERCADOPAGO` (`AdminDashboard.tsx:1079-1086`); "Marcar como jugado" pasa a `COMPLETED` (`:1125-1129`) | Botón "Registrar cobro" con elección de medio; grilla e historial muestran seña, saldo y medio final |
| Historial | Ya muestra seña y pagos online (`AdminDashboard.tsx:1386-1452`) | Agrega el cobro en el lugar y el medio final |
| Métricas | Sin `depositAmount` suma `totalPrice`; con `depositAmount`, los pagos válidos (`admin.service.ts:144-150`) | Suma pagos online válidos y sin reembolsar más el saldo o total registrado en el lugar |
| `paymentMethod` | El jugador elige `CASH` o `TRANSFER` (`booking.dto.ts:13-23`) | Deja de ser elección del jugador; se conserva sin reinterpretar |

Tamaño estimado de esta parte: entre 650 y 850 líneas (unas 300 de código de backend, 200 de frontend y 300 de pruebas).

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` y migración nueva | Modificado | Enum y columna de política en `negocios`; enum y columnas del cobro en el lugar (y, si el diseño lo confirma, la política fotografiada) en `bookings` |
| `backend/src/modules/bookings/booking.service.ts`, `booking.dto.ts`, `booking.routes.ts`, `booking.controller.ts` | Modificado | Creación según política, topes, `paymentMethod` y ruta de registro del cobro |
| `backend/src/modules/bookings/bloqueoCancha.ts` | Modificado | Topes por cuenta y de reservas futuras activas |
| `backend/src/modules/bookings/vistaJugador.ts`, `vistaAdmin.ts`, `estadoSena.ts` | Modificado | Monto a pagar, vencimiento, saldo y medio final |
| `backend/src/modules/public/reservaInvitado.service.ts`, `public/sena.ts` | Modificado | Invitado según la política |
| `backend/src/modules/payments/payment.service.ts` | Modificado | Preferencia con cuenta (monto, vencimiento, guardas) |
| `backend/src/modules/admin/` | Modificado | Leer y cambiar la política; criterio de recaudación |
| `backend/src/modules/negocios/negocio.controller.ts`, `courts/court.service.ts` | Modificado | Exposición pública de la política (y del porcentaje, si corresponde) |
| Módulo nuevo para la regla de cobro (ubicación a definir en el diseño) | Nuevo | Regla pura compartida |
| `backend/tests/` | Modificado y nuevo | Pruebas unitarias y con base; ajustes de pruebas que esperan `CONFIRMED` |
| `frontend/src/pages/BookingsPage.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx`, `AdminDashboard.tsx`, `frontend/src/types/index.ts` | Modificado | Acción según política, pago pendiente, configuración de la política, registro del cobro y medio final |
| `openspec/specs/` (vía delta specs) y `docs/producto/glosario.md` | Modificado | Requisitos y glosario (medio final frente a `paymentMethod`) |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Si la reserva con cuenta gana `depositAmount` sin corregir la preferencia (`payment.service.ts:102` cobra `totalPrice`), todo pago de seña quedaría como `AMOUNT_MISMATCH` | Alta si se separan los tramos sin cuidado | La preferencia con cuenta se corrige en el mismo tramo o antes de que la creación produzca `PENDING` con seña |
| Con seña por defecto, un negocio sin Mercado Pago conectado deja de recibir reservas en línea hasta conectar o cambiar a pago en el lugar | Alta (consecuencia de las decisiones 3 y 5) | Aviso visible en el panel; el dueño puede cambiar la política sin Mercado Pago (decisión 18) |
| Pruebas que crean reservas con `POST /bookings` esperando `CONFIRMED` fallan con la política por defecto | Alta | Ayudante de pruebas que fija la política del negocio de prueba; ajustar en el tramo que cambia la creación |
| Tamaño total muy superior al presupuesto de 400 líneas | Segura | Cadena de commits secuenciales en `desarrollo` (ask-on-risk); posible `size:exception` en los tramos de creación con cuenta y de registro del cobro |
| Cambiar la política altera la interpretación de reservas ya creadas | Media | Fotografía de la política en la reserva (enfoque, punto 5) |
| Confusión entre `paymentMethod` y el medio final | Media | Medio final como concepto separado, documentado en el glosario; `paymentMethod` sin reinterpretar |
| Total online aumenta el monto en juego y el reembolso directo por API no está probado con una cuenta real | Media | Pendiente operativo previo a ofrecer el sistema; el reembolso sigue manual y a criterio del dueño |
| El frontend no tiene pruebas automáticas | Segura | Guiones manuales en el navegador por tramo |
| Carrera entre registrar el cobro y cancelar o completar la reserva | Baja | Registro bajo el bloqueo de cancha, con validación del estado dentro de la transacción |

## Plan de reversión

- Cada tramo es un commit separado en `desarrollo`; se revierte con `git revert` en orden inverso, sin reescribir la historia.
- La migración es aditiva (enums y columnas nuevas con valor por defecto o nulas). Para revertir el esquema se crea una migración nueva que elimina esas columnas y enums; no se edita la migración aplicada. Las reservas creadas durante la vigencia del cambio conservan `depositAmount`, `expiresAt` y su estado, que el código anterior ya entiende (como reservas de invitado).
- Reversión parcial sin código: el dueño puede fijar la política "pago en el lugar", que reproduce lo más parecido al comportamiento actual de la reserva con cuenta, con tope.
- `main` no recibe el cambio hasta que todos los tramos estén verificados; mientras tanto basta con no integrar `desarrollo`.

## Dependencias

- Conexión de Mercado Pago por negocio (`mercadopago-por-negocio`, archivado), vencimiento de `PENDING` y webhook clasificado (`reserva-invitado`, archivado): ya disponibles.
- Base descartable `reservas_prueba` para `npm test`.
- Túnel ngrok y vendedor de prueba conectado para la prueba manual de pagos con cuenta.

## Criterios de éxito

- [ ] Ninguna reserva pública nueva (con cuenta o de invitado) nace `CONFIRMED` sin pago en un negocio con política total online o seña.
- [ ] Con política online y sin Mercado Pago conectado, la reserva se rechaza antes de escribir, para cuenta e invitado.
- [ ] Una cuenta no puede tener más de 2 `PENDING` por negocio; con pago en el lugar, ni cuenta ni teléfono de invitado superan 2 reservas futuras activas por negocio.
- [ ] Un pago de seña o total de una reserva con cuenta, por el monto exacto, la confirma por webhook sin motivo de reembolso.
- [ ] Con pago en el lugar no hay forma de iniciar un pago online, ni desde la interfaz ni llamando a la API.
- [ ] El dueño puede ver y cambiar la política, y el cambio no altera reservas ya creadas.
- [ ] Toda reserva creada desde este cambio muestra en el panel su medio final una vez cobrada (Mercado Pago por el pago online o el medio registrado por el dueño), y las anteriores muestran "Mercado Pago" si se pagaron en línea por el total, el medio registrado si el dueño registra el cobro y "sin registrar" en otro caso.
- [ ] La recaudación de las métricas suma lo efectivamente cobrado en las reservas `CONFIRMED` y `COMPLETED` creadas desde el cambio; las anteriores sin cobro registrado conservan el criterio actual.
- [ ] `tsc` sin errores, lint, `npm run test:unit` y `npm test` en verde; guiones manuales del frontend correctos; CI en verde.

## División en tramos (estimación de código y pruebas)

| Tramo | Contenido | Líneas estimadas |
|---|---|---|
| T1 | Esquema y migración (política en negocio, cobro en el lugar y fotografía de la política en la reserva), regla pura, lectura y cambio de la política por el dueño, exposición pública | 400 |
| T2 | Preferencia con cuenta (monto, vencimiento, estado efectivo, pago ya registrado, rechazo en el lugar) | 250 |
| T3 | Reserva con cuenta según la política, topes por cuenta y vista del jugador; ajuste de pruebas existentes | 500 |
| T4 | Invitado según la política (total online, en el lugar y tope de futuras por teléfono) | 300 |
| T5 | Registro del cobro en el lugar, medio final en la vista del administrador y criterio de recaudación | 450 |
| T6 | Frontend del jugador (`BookingsPage`, `MyBookingsPage`, `ReservaInvitadoPage`) | 300 |
| T7 | Panel del dueño (política, registrar cobro, medio final en grilla e historial, etiqueta corregida) | 300 |
| Total | | 2.500 (rango 2.200 a 3.200) |

La decisión 14 (borrar el cobro y desmarcar "jugado") se suma a T5 y T7; se estiman unas 150 líneas adicionales.

T2 va antes que T3 para que ninguna reserva con cuenta con `depositAmount` llegue a pedir una preferencia por `totalPrice`; T2 admite de forma transitoria las `CONFIRMED` del flujo actual y T3 quita esa admisión (decisión 23). T3 y T5 superan el presupuesto: con la estrategia ask-on-risk, la decisión sobre `size:exception` o una subdivisión se toma en `sdd-tasks`. Alternativa a considerar por el orquestador: separar el medio de cobro final (T5 y parte de T7) en un cambio propio posterior.

## Preguntas abiertas

Ninguna. Las ocho preguntas iniciales (decisiones 13 a 20) y las surgidas en las specs y el diseño (decisiones 21 a 26) se resolvieron el 2026-12-08.
