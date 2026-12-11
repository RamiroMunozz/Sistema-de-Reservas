## Exploración: politica-cobro (N.º 11)

Fecha: 2026-12-08. Base: `desarrollo` en `d222618`. Solo investigación; no se ejecutaron pruebas.

### Estado actual (verificado)

**Modelo de datos**
- La seña se configura por complejo: `Complex.depositPercent`, por defecto 30 (`backend/prisma/schema.prisma:184`), con `CHECK` de 1 a 100 (`backend/prisma/migrations/20261119120000_reserva_invitado/migration.sql:69-71`). `Negocio` no tiene ningún campo de cobro (`schema.prisma:125-140`).
- `Booking` ya tiene `depositAmount`, `expiresAt`, `mpPreferenceId`, `depositPaidAtCancel` y `paymentMethod` (`schema.prisma:236-269`). Ninguna restricción impide usar `depositAmount` o `expiresAt` en una reserva con cuenta; el titular es cuenta o teléfono de invitado (`migration.sql:61-66`).
- El dueño lee y cambia el porcentaje con `/admin/complexes/:id/deposit-percent` (`backend/src/modules/admin/admin.routes.ts:15-16`, `admin.service.ts:90-109`).

**Creación**
- Jugador con cuenta: nace `CONFIRMED`, sin seña ni vencimiento, también con `TRANSFER` (`backend/src/modules/bookings/booking.service.ts:97-126`, estado en `:120`). La ruta solo exige sesión, sin limitador ni tope (`booking.routes.ts:16`). El problema planteado es real.
- Invitado: exige conexión de Mercado Pago antes de escribir (503, `backend/src/modules/public/reservaInvitado.service.ts:73-74`), calcula la seña (`:76`, `public/sena.ts:9-16`), crea `PENDING` con 15 minutos (`:78-102`) y devuelve `{ token, initPoint }` (`:105-117`). Si falla la preferencia, cancela (`:308-341`). Tope de 2 `PENDING` por teléfono y negocio (`bookings/bloqueoCancha.ts:38-65`) y limitador por IP (`negocios/negocio.routes.ts:23`).
- Dueño: `CONFIRMED`, a su nombre, sin seña (`booking.service.ts:319-358`).

**Estados y vencimiento**
- `PENDING` pasa a `EXPIRED` bajo el bloqueo de cancha (`bookings/vencimiento.ts:9-23`) y por barrido cada 60 s (`barridoVencidas.ts:40-58`). Los filtros ignoran la vencida no barrida (`filtrosReserva.ts:8-18`). Todo depende solo de `expiresAt`, así que sirve para reservas con cuenta sin cambios.

**Preferencia y webhook**
- Preferencia con cuenta (`payment.service.ts:70-139`): cobra siempre `totalPrice` (`:102`), no envía `venceEn`, valida `booking.status` y no el estado efectivo (`:84`) y permite otra preferencia aunque ya haya un pago válido.
- El webhook espera `depositAmount ?? totalPrice` (`:460`) y clasifica por estado (`:498-537`). Solo registra pagos aprobados (`:290-298`). No necesita cambios si `depositAmount` y la preferencia son coherentes.

**Sin Mercado Pago conectado**
- Invitado: 503, no puede reservar de ninguna forma.
- Con cuenta en efectivo: reserva `CONFIRMED` sin restricción.
- Con cuenta por Mercado Pago: la reserva se crea `CONFIRMED` y luego la preferencia responde 503; la reserva queda (`frontend/src/pages/BookingsPage.tsx:313-325`, PAG-019).

**Reembolsos y cancelación**
- Reembolso manual y total, solo de pagos con motivo (`payment.service.ts:145-213`).
- Cancelar (jugador, invitado o dueño) marca el pago válido como `OWNER_DISCRETION` (`cancelacionReserva.ts:9-26`) y vence el link (`linkDePago.ts:25-42`). Ya sirve para reservas con cuenta.

**Métricas**
- Sin `depositAmount` suma `totalPrice`; con `depositAmount` suma lo cobrado (`admin.service.ts:144-150`). El código ya funciona para una seña con cuenta; ADM-006 debe reescribirse.

**Vistas y frontend**
- La vista del jugador no incluye seña ni vencimiento y devuelve el estado crudo (`bookings/vistaJugador.ts:22-52`).
- `GET /negocios/:slug` solo expone `nombre` y `slug` (`negocios/negocio.controller.ts:29`); el complejo público no expone `depositPercent` (`courts/court.service.ts:11-16`). La grilla no puede saber hoy qué ofrecer.
- `BookingsPage.tsx`: dos botones fijos con sesión (`:596-619`), formulario de invitado con texto de seña (`:526-595`), trata la falta de `initPoint` como error (`:273-283`).
- `MyBookingsPage.tsx`: sin `EXPIRED` (`:13`, `:27-32`), sin botón de pago ni cuenta regresiva.
- `AdminDashboard.tsx`: en la grilla la seña solo se muestra para invitados (`:1091-1104`) y `MERCADOPAGO` aparece como "Efectivo" (`:1074-1087`); falta el control de la política (la seña está en `:1218-1250`). El historial ya muestra seña y pagos de cualquier reserva (`:1386-1452`).
- `ReservaInvitadoPage.tsx`: ya oculta la seña si `depositAmount` es nulo; sus textos hablan de "seña" (afecta a total online).

**Sobre el punto A3**
La parte de rechazo de pago ya está resuelta (PAG-016, `payment.service.ts:290-298`). Lo pendiente para este cambio es la otra parte: reserva con cuenta `CONFIRMED` antes de pagar (`openspec/changes/archive/2026-11-18-deuda-auditoria/proposal.md`, D1). La fila 2 de la hoja de ruta lo describe como "rechazo de pago".

### Specs afectadas

| Dominio | Requisitos |
|---|---|
| reservas | RES-001, RES-003, RES-006, RES-010, RES-011, RES-020, RES-021, RES-023, RES-026, RES-028, RES-031, RES-032, RES-034 |
| pagos | PAG-001, PAG-004, PAG-005, PAG-006, PAG-012, PAG-014 (texto), PAG-019, PAG-020, PAG-022, PAG-023 |
| administracion | ADM-006, ADM-008, ADM-012, ADM-016, ADM-018 y requisitos nuevos para configurar la política |
| negocios | NEG-001, NEG-006, NEG-012, "Fuera de alcance" |
| canchas | CAN-001 y CAN-004, solo si se expone `depositPercent` |
| autenticacion | ninguno |

### Observaciones abiertas relacionadas

- pagos 1 y reservas 1: reserva `CONFIRMED` antes del pago (se resuelven aquí).
- pagos 10: una reserva en efectivo puede pagarse online. pagos 14: la vuelta a `/mis-reservas` no consulta el resultado. pagos 17 y reservas 13: `TRANSFER` como sinónimo de Mercado Pago. pagos 18: pago con la cuenta anterior (aceptado, D9).
- reservas 12: `MyBookingsPage` sin `EXPIRED` (pasa a ser necesario).
- administracion 5, 6 y 7: criterio de recaudación; 13: etiqueta "Efectivo".
- Desactualizado, sin efecto en el alcance: pagos 4, 5, 7, 8 y 9 describen comportamiento que el código ya no tiene y no están marcadas como resueltas.

### Enfoques

| Enfoque | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. Enum de política en `Negocio`; porcentaje sigue en el complejo; una regla pura compartida; se reutilizan `depositAmount` y `expiresAt` (total online: `depositAmount` = `totalPrice`) | Cumple DP-06; migración aditiva; webhook, vencimiento, reembolso y métricas se conservan | El nombre `depositAmount` queda impreciso en total online; textos de "seña" a ajustar; porcentaje y política en niveles distintos | Alto |
| B. Como A, moviendo el porcentaje al negocio | Una sola pantalla y un solo nivel | Migración destructiva, conflicto si los complejos tienen porcentajes distintos, rehace ADM-015 y ADM-018 | Alto, mayor que A |
| C. Sin enum: porcentaje 100 = total, 0 = pago en el lugar | Esquema casi sin cambios | Significado sobrecargado, queda por complejo y no por negocio, cambia el `CHECK` | Medio |
| D. Métodos habilitados por negocio (el jugador elige) | Conserva la elección actual online o en el club | Más combinaciones, pruebas e interfaz; si incluye efectivo, el hueco sigue abierto | Muy alto |
| E. Mínimo: la cuenta paga la seña como el invitado, sin configuración | Cierra el hueco con el menor cambio (800 a 1.000 líneas) | No cumple DP-06; sin pago en el lugar | Medio |

### Recomendación

Enfoque A. Una función pura (política, porcentaje, precio) devuelve estado inicial, monto online y vencimiento, y la usan jugador e invitado; el dueño no cambia. Para la cuenta se conservan los dos pasos (`POST /bookings` y `create-preference`), verificando la conexión antes de escribir y corrigiendo monto, vencimiento, estado efectivo y pago ya registrado.

**Migración**: enum nuevo y columna en `negocios` con valor por defecto; sin relleno de datos. Las reservas existentes no se tocan (`depositAmount` nulo). Actualizar semilla y datos de prueba.

**Tamaño estimado (código y pruebas)**

| Tramo | Contenido | Líneas |
|---|---|---|
| 1 | Esquema, migración, regla pura, lectura y cambio por el dueño, exposición pública | 350 |
| 2 | Reserva con cuenta según la política, tope y vista del jugador | 450 |
| 3 | Preferencia con cuenta (monto, vencimiento, guardas) y webhook | 250 |
| 4 | Invitado según la política | 300 |
| 5 | Frontend del jugador (grilla, mis reservas, página de invitado) | 300 |
| 6 | Panel del dueño | 150 |
| Total | | 1.800 (rango 1.600 a 2.400) |

Supera entre cuatro y seis veces el presupuesto de 400 líneas: requiere una cadena de commits en `desarrollo` y probablemente una excepción en el tramo 2. Alternativa: dividir en dos cambios (primero seña para cuentas y política `SENA` o `EN_EL_LUGAR`; después total online).

### Preguntas de producto (por impacto)

1. ¿La política aplica igual a jugador con cuenta e invitado? Recomendación: sí.
2. ¿Una sola opción por negocio o el jugador elige entre varias? Recomendación: una sola (DP-06 dice "o").
3. Política online sin Mercado Pago conectado: ¿rechazar o pasar a pago en el lugar? Recomendación: rechazar con 503 antes de escribir y avisar en el panel; pasar a efectivo reabre el hueco. Consecuencia: ese negocio no recibe reservas en línea.
4. En pago en el lugar, ¿qué frena el acaparamiento? El tope actual solo cuenta `PENDING`. Recomendación: tope de reservas futuras activas por cuenta o teléfono en cada negocio (por ejemplo, 2).
5. ¿Política por defecto para negocios existentes y nuevos? Recomendación: seña (conserva el comportamiento del invitado y cierra el hueco). Un negocio sin Mercado Pago tendría que elegir pago en el lugar.
6. ¿Dónde viven la política y el porcentaje? Recomendación: política por negocio, porcentaje por complejo como hoy.
7. ¿Tope de `PENDING` también para cuentas? Recomendación: sí, el mismo (2 por negocio).
8. En total online, ¿la devolución al cancelar sigue a criterio del canchero? Recomendación: sí (DP-11), sin reembolso automático ni plazos.
9. En pago en el lugar, ¿se sigue ofreciendo pagar online de forma voluntaria? Recomendación: no.
10. Reservas con cuenta ya `CONFIRMED` sin pago: ¿se dejan como están? Recomendación: sí.

Fuera de alcance sugerido: registrar el cobro del saldo en el lugar, cambiar el criterio de las métricas, renombrar `TRANSFER`.

### Riesgos

- Si la reserva con cuenta gana `depositAmount` sin corregir `payment.service.ts:102`, todo pago de seña quedaría como `AMOUNT_MISMATCH`.
- Con seña por defecto, las pruebas que usan `POST /bookings` esperando `CONFIRMED` necesitarán ajustar sus datos (15 archivos de prueba mencionan `CONFIRMED`; no se midió cuántos fallarían).
- El reembolso directo por API sigue sin probarse con una cuenta real (401 con cuentas de prueba); total online aumenta el monto en juego.
- Un cambio de política no debe alterar reservas ya creadas (mismo criterio que PAG-022).
- El frontend no tiene pruebas automáticas.

### Listo para la propuesta

Sí, una vez respondidas al menos las preguntas 1 a 5.
