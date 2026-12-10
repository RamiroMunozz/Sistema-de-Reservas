# Diseño: politica-cobro (N.º 11)

Fuente: `proposal.md` (decisiones 1 a 20, no se reabren) y `exploration.md` de esta carpeta. Base verificada: `desarrollo` en `d222618`. Alineado con las delta specs y con las decisiones aceptadas el 2026-12-08 (decisiones 21 a 26 de la propuesta).

## Enfoque técnico

Enfoque A de la exploración, ampliado con el medio de cobro final:

1. **Política en `Negocio`** (enum `PoliticaCobro`), con `SENA` por defecto; el porcentaje sigue en `Complex.depositPercent`.
2. **Fotografía de la política en cada reserva nueva** (`Booking.politicaCobro`, nula solo en las anteriores al cambio). La carga manual del dueño guarda `EN_EL_LUGAR` como marca de reserva creada desde este cambio: no se le aplica la política (ni conexión, ni monto en línea, ni vencimiento, ni tope). Todo lo que interpreta una reserva ya creada (preferencia, saldo, recaudación) lee la fotografía, nunca la política vigente: así se cumple la decisión 12 cuando el dueño cambia la política.
3. **Regla pura** `condicionesDeCobro(politica, porcentaje, precio, ahora)` en `bookings/politicaCobro.ts`, consumida por la reserva con cuenta y por la de invitado.
4. **Un solo mecanismo de tope por titular** (`bloquearTitular`), bajo el bloqueo de cancha y con una clave de bloqueo por titular y negocio, que cubre cuenta y teléfono, y los dos tipos de tope (pendientes y futuras activas).
5. **Se reutiliza lo existente**: `depositAmount` y `expiresAt` (en total online, `depositAmount = totalPrice`), vencimiento por barrido y bajo bloqueo, webhook (espera `depositAmount ?? totalPrice`), cancelación con `OWNER_DISCRETION` y reembolso manual.
6. **Cobro en el lugar** como dos columnas nuevas en `Booking` (medio e instante), registradas por el dueño bajo el bloqueo de cancha. El monto no se guarda: es el saldo, `totalPrice` menos el pago online válido.
7. **Medio final, saldo y monto cobrado** como derivaciones puras (en el estilo de `estadoSena.ts`), sin reinterpretar `paymentMethod`.

## Decisiones de arquitectura

### D1. Nombres del modelo

**Elección**:

| Elemento | Prisma | Columna o tipo en PostgreSQL |
|---|---|---|
| Enum de política | `PoliticaCobro { TOTAL_ONLINE, SENA, EN_EL_LUGAR }` | tipo `"PoliticaCobro"` |
| Política del negocio | `Negocio.politicaCobro PoliticaCobro @default(SENA)` | `negocios.politica_cobro`, `NOT NULL DEFAULT 'SENA'` |
| Fotografía en la reserva | `Booking.politicaCobro PoliticaCobro?` | `bookings.politica_cobro`, nula |
| Enum del medio | `MedioCobro { EFECTIVO, MERCADOPAGO }` | tipo `"MedioCobro"` |
| Medio del cobro en el lugar | `Booking.medioCobroLugar MedioCobro?` | `bookings.medio_cobro_lugar`, nula |
| Instante del cobro en el lugar | `Booking.cobradoEnLugarEn DateTime? @db.Timestamptz()` | `bookings.cobrado_en_lugar_en`, nula (instante real) |

**Alternativas descartadas**: reutilizar `PaymentMethod` para el medio final (mezcla intención declarada, `TRANSFER` y lo que escribe el webhook, y la propuesta exige no reinterpretarlo); guardar el monto cobrado en el lugar (la decisión 15 fija que siempre es el saldo exacto, y guardar el monto abre la puerta a incoherencias).

**Motivo**: nombres en español para lo nuevo (AGENTS.md, sección 5), valores en mayúsculas como los enums existentes, y un enum de dos valores separado de `PaymentMethod`.

### D2. Migración aditiva única

**Elección**: una migración `<timestamp>_politica_cobro` con:

```sql
CREATE TYPE "PoliticaCobro" AS ENUM ('TOTAL_ONLINE', 'SENA', 'EN_EL_LUGAR');
CREATE TYPE "MedioCobro" AS ENUM ('EFECTIVO', 'MERCADOPAGO');

ALTER TABLE "negocios"
  ADD COLUMN "politica_cobro" "PoliticaCobro" NOT NULL DEFAULT 'SENA';

ALTER TABLE "bookings"
  ADD COLUMN "politica_cobro" "PoliticaCobro",
  ADD COLUMN "medio_cobro_lugar" "MedioCobro",
  ADD COLUMN "cobrado_en_lugar_en" TIMESTAMPTZ;

-- Restricción manual (Prisma no la representa): el medio y el instante del cobro en el lugar van juntos.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_cobro_en_lugar_coherente"
  CHECK (("medio_cobro_lugar" IS NULL) = ("cobrado_en_lugar_en" IS NULL));
```

- Se crea con `npx prisma migrate dev --create-only --name politica_cobro`, se agrega a mano la restricción y se revisa que el SQL no borre `bookings_sin_solapamiento`, `bookings_titular_valido`, el trigger `bookings_negocio_coherente` ni las demás restricciones manuales (skill `prisma-migraciones`).
- Usar `'SENA'` como valor por defecto en la misma migración es válido: el tipo se crea con `CREATE TYPE`, no con `ALTER TYPE ... ADD VALUE`.
- Sin relleno de datos (decisión 12): los negocios existentes toman `SENA` por el valor por defecto y las reservas existentes quedan con las tres columnas nulas.
- Comentario nuevo sobre el modelo `Booking` en `schema.prisma` que nombre `bookings_cobro_en_lugar_coherente`; actualizar la lista de migraciones y de restricciones de la skill `prisma-migraciones`.

**Alternativas descartadas**: restricciones adicionales de coherencia entre la fotografía y `depositAmount` (por ejemplo, `EN_EL_LUGAR` implica seña nula). Son defendibles, pero ninguna ruta las puede violar fuera de la regla pura, y cada restricción manual agrega mantenimiento al editar el modelo. Se cubren con pruebas.

**Motivo**: reversión simple (una migración nueva que borra columnas, restricción y tipos), sin efecto en datos existentes.

### D3. Regla pura de cobro

**Elección**: archivo nuevo `backend/src/modules/bookings/politicaCobro.ts`. `calcularSena` se traslada desde `public/sena.ts` a este archivo (se borra `sena.ts` y se actualizan sus importaciones y su prueba) para que la dependencia vaya de `public` hacia `bookings`, como hoy, y no al revés.

```ts
import { BookingStatus, PoliticaCobro, Prisma } from "@prisma/client";

export const MINUTOS_PARA_PAGAR = 15;

export type TipoDeTope = "PENDIENTES" | "FUTURAS";

export interface CondicionesDeCobro {
  /** Estado con el que nace la reserva pública. */
  estadoInicial: typeof BookingStatus.PENDING | typeof BookingStatus.CONFIRMED;
  /** Monto a cobrar online (se guarda en depositAmount); nulo en pago en el lugar. */
  montoOnline: Prisma.Decimal | null;
  /** Instante real de vencimiento (expiresAt); nulo en pago en el lugar. */
  venceEn: Date | null;
  /** Si hace falta una conexión vigente de Mercado Pago antes de escribir (decisión 3). */
  requiereMercadoPago: boolean;
  /** Tope que se aplica al titular (decisiones 4, 9 y 19). */
  tope: TipoDeTope;
}

export const calcularSena: (precioTotal: Prisma.Decimal, porcentaje: number) => Prisma.Decimal;

export const condicionesDeCobro: (
  politica: PoliticaCobro,
  porcentaje: number,
  precio: Prisma.Decimal,
  ahora: Date,
) => CondicionesDeCobro;
```

| Política | `estadoInicial` | `montoOnline` | `venceEn` | `requiereMercadoPago` | `tope` |
|---|---|---|---|---|---|
| `TOTAL_ONLINE` | `PENDING` | `precio` | `ahora + 15 min` | sí | `PENDIENTES` |
| `SENA` | `PENDING` | `calcularSena(precio, porcentaje)` | `ahora + 15 min` | sí | `PENDIENTES` |
| `EN_EL_LUGAR` | `CONFIRMED` | `null` | `null` | no | `FUTURAS` |

`ahora` es un instante real (`new Date()`); `venceEn` también. El `switch` es exhaustivo con un `never` en la rama por defecto, como `clasificarPago`.

**Alternativas descartadas**: dos funciones separadas para cuenta e invitado (duplican la regla y la decisión 1 exige igualdad); leer la política dentro de la función (deja de ser pura).

**Motivo**: un único lugar que decide estado, monto, vencimiento, conexión y tope; se prueba sin base.

### D4. Derivaciones del cobro (saldo, medio final y monto cobrado)

**Elección**: en el mismo archivo `politicaCobro.ts`, funciones puras sobre la reserva y sus pagos (reutilizan `pagoValidoVigente` de `estadoSena.ts`):

```ts
import type { MedioCobro } from "@prisma/client";
import type { PagoDeReserva } from "./estadoSena.js";

interface ReservaConCobro {
  totalPrice: Prisma.Decimal;
  medioCobroLugar: MedioCobro | null;
}

/** Lo cobrado online que cuenta: el pago válido sin reembolso, o 0. */
export const cobradoOnline: (pagos: PagoDeReserva[]) => Prisma.Decimal;

/** Saldo que falta cobrar: 0 si ya hay cobro en el lugar; si no, totalPrice − cobradoOnline (nunca negativo). */
export const saldoPendiente: (reserva: ReservaConCobro, pagos: PagoDeReserva[]) => Prisma.Decimal;

/**
 * Medio con el que se pagó al final (decisión 6):
 * - MERCADOPAGO si el pago online válido cubre totalPrice;
 * - si no, el medio del cobro en el lugar, si está registrado;
 * - en otro caso, null ("sin registrar").
 * No usa la fotografía: una reserva anterior pagada online por el total muestra MERCADOPAGO.
 */
export const derivarMedioFinal: (reserva: ReservaConCobro, pagos: PagoDeReserva[]) => MedioCobro | null;

/**
 * Monto cobrado para la recaudación con el criterio nuevo: totalPrice con cobro en el lugar
 * registrado (el cobro siempre es el saldo exacto, decisión 15); si no, cobradoOnline.
 */
export const montoCobrado: (reserva: ReservaConCobro, pagos: PagoDeReserva[]) => Prisma.Decimal;
```

Por qué el saldo es estable sin guardar el monto: en una reserva `CONFIRMED` o `COMPLETED` el pago válido nunca se reembolsa (solo un pago con motivo se reembolsa, y un pago válido solo recibe `OWNER_DISCRETION` al cancelar), y con el cobro registrado todo pago posterior queda no válido (D12). Por eso `cobradoOnline` no cambia mientras el cobro esté registrado.

**Alternativas descartadas**: guardar el medio final en una columna (exigiría escribirla desde el webhook y desde el registro del cobro, y mantenerla coherente al borrar el cobro o reembolsar).

**Motivo**: mismo patrón que `derivarEstadoSena`; todas las vistas y las métricas comparten una sola definición.

### D5. Topes por titular bajo bloqueo

**Elección**: `bloquearTelefono` se reemplaza por `bloquearTitular` en `bookings/bloqueoCancha.ts`:

```ts
export type Titular =
  | { tipo: "CUENTA"; idUsuario: string }
  | { tipo: "TELEFONO"; telefono: string };

/** Debe llamarse dentro de conBloqueoDeCancha, después de liberarReservasVencidas. */
export const bloquearTitular: (
  transaccion: Prisma.TransactionClient,
  idNegocio: string,
  titular: Titular,
  tope: TipoDeTope,
) => Promise<void>;
```

1. Toma `pg_advisory_xact_lock(clave, hashtext(idNegocio || ':' || identificador))`, con clave `2` para teléfono (la de hoy, sin cambio) y clave `4` para cuenta (nueva; la `3` es de la conexión de Mercado Pago).
2. Toma `ahora` (`new Date()`) después de obtener esa clave, no antes: si la espera es larga, una `PENDING` que vence mientras tanto ya no cuenta (corrección 3.9a; antes de T3a el instante también se tomaba bajo el bloqueo).
3. Cuenta las reservas del titular en el negocio (`userId` o `guestPhone`):
   - `PENDIENTES`: `status = PENDING` y `expiresAt > ahora` (como hoy).
   - `FUTURAS`: `filtroReservaFutura(ahora)` de `filtrosReserva.ts` (`PENDING` no vencida o `CONFIRMED`, con `startTime > horaDelNegocio(ahora)`), cualquiera sea la política con la que nació (decisión 19). Compara `startTime` (hora del negocio) con `horaDelNegocio(ahora)` y `expiresAt` (instante real) con `ahora`, sin mezclarlos.
4. Si el titular llega al tope, 429 con un mensaje según el tipo de tope y de titular.

La cuenta (`userId`) y el teléfono de invitado (`guestPhone`) se cuentan por separado, aunque el número coincida.

Topes configurables, con el patrón de hoy (`leerEnteroPositivo`): `TOPE_PENDIENTES_POR_TELEFONO` (por defecto 2) rige ahora los pendientes de cuenta y de teléfono, y `TOPE_FUTURAS_POR_TITULAR` (nueva, por defecto 2) rige las futuras activas. Se documentan en `docs/operacion/variables-entorno.md`.

**Por qué no hay carreras entre canchas distintas del mismo negocio**: dos reservas del mismo titular en canchas distintas toman bloqueos de cancha distintos, pero la misma clave de titular. El conteo y el `INSERT` ocurren en la misma transacción, después de tomar esa clave, y la otra transacción espera hasta el `COMMIT`. En `READ COMMITTED`, el conteo que corre después de obtener el bloqueo usa una instantánea nueva y ve la reserva ya confirmada por la primera.

**Alternativas descartadas**: bloquear la fila del usuario con `FOR UPDATE` (choca con el `FOR NO KEY UPDATE` del inicio de sesión y no sirve para invitados); restricción en la base (un `EXCLUDE` no puede expresar "a lo sumo 2"); bloqueo por negocio (serializa todas las reservas del negocio).

**Motivo**: reutiliza el mecanismo probado del invitado y lo extiende a la cuenta sin un segundo camino.

### D6. Orden de bloqueos

**Elección**: se conserva y se amplía la regla vigente:

| Operación | Fuera de toda transacción (antes) | Dentro de la transacción, en orden |
|---|---|---|
| Reserva con cuenta y de invitado | `validarTurnoReservable` (lee política y porcentaje); si `requiereMercadoPago`, `verificarAplicacionConfigurada()` y `conexion.obtenerCliente(idNegocio)` (puede tomar la clave `3` al renovar) | cancha → `liberarReservasVencidas` → titular (`2` o `4`) → `INSERT` (toma `KEY SHARE` sobre `users` en la reserva con cuenta) |
| Preferencia con cuenta | validaciones y `conexion.ejecutar` (clave `3`) | sin bloqueo de cancha: comparar y reemplazar (`reemplazarPreferenciaVigente`) |
| Webhook | consulta del pago con el cliente del negocio (clave `3`) | cancha (cliente ya resuelto adentro) |
| Registrar, cambiar o borrar el cobro en el lugar | `buscarReservaPropia` | cancha → `liberarReservasVencidas` → lectura y escritura |
| Cambio de estado del dueño (incluye `COMPLETED` → `CONFIRMED`) | `buscarReservaPropia` | cancha (sin cambios) |

- Nadie toma un bloqueo de cancha después de una clave de titular, ni la clave `3` dentro de una transacción de cancha. No hay ciclos posibles.
- `invalidarLinkDePago` corre siempre después del `COMMIT` (PAG-025).

### D7. Lectura de la política al reservar

**Elección**: `validarTurnoReservable` amplía su `include` a `complex: { select: { negocioId, depositPercent, negocio: { select: { politicaCobro: true } } } }` y devuelve también `politicaCobro`. La reserva se crea con las condiciones calculadas con esa lectura (fuera de la transacción), y esa misma política se guarda como fotografía.

**Alternativa descartada**: releer la política dentro de la transacción. Si el dueño la cambia entre la lectura y el `INSERT`, la reserva nace con la anterior, pero de forma coherente: su fotografía coincide con la regla que se le aplicó, y la conexión se verificó según esa misma política. Releer obligaría a repetir la verificación de la conexión bajo el bloqueo de cancha, que el orden de bloqueos prohíbe.

**Motivo**: una sola consulta, sin violar D6.

### D8. Reserva con cuenta según la política

**Elección** (`BookingService.createBooking`):

1. `validarTurnoReservable(..., null, "PUBLICA")` → cancha, fechas, `idNegocio`, `depositPercent`, `politicaCobro`.
2. `condiciones = condicionesDeCobro(politicaCobro, depositPercent, court.pricePerSlot, new Date())`.
3. Si `condiciones.requiereMercadoPago`: `verificarAplicacionConfigurada()` y `await this.conexion.obtenerCliente(idNegocio)` (503 antes de escribir, sin consumir el tope). `BookingService` recibe `ConexionMercadoPagoService` por constructor, como `ReservaInvitadoService`.
4. `conBloqueoDeCancha` → `liberarReservasVencidas` → `bloquearTitular(..., { tipo: "CUENTA", idUsuario }, condiciones.tope, ahora)` → `INSERT` con `status: condiciones.estadoInicial`, `depositAmount: condiciones.montoOnline`, `expiresAt: condiciones.venceEn`, `politicaCobro`. No escribe `paymentMethod` (queda el valor por defecto de la columna, `CASH`, igual que el invitado).
5. Responde la vista del jugador (D15). El jugador pide la preferencia en un segundo paso (`POST /payments/create-preference`), como hoy.

`createBookingSchema` pierde `paymentMethod`; Zod descarta las claves desconocidas, así que un cliente que todavía lo envíe no recibe error. `crearReservaAdminSchema` deja de extender `createBookingSchema` y se declara con sus tres campos.

`createAdminBooking` no llama a `condicionesDeCobro`: crea la reserva `CONFIRMED`, sin `depositAmount` ni `expiresAt`, y guarda `politicaCobro: EN_EL_LUGAR` como marca (recaudación de D14), cualquiera sea la política del negocio.

Si la preferencia falla, la reserva `PENDING` con cuenta no se cancela (a diferencia de RES-032 del invitado): el jugador puede reintentar desde "Mis reservas" hasta el vencimiento, y el tope de 2 pendientes limita el acaparamiento.

### D9. Preferencia con cuenta coherente con el webhook

**Elección** (`PaymentService.createPaymentPreference`), en este orden de respuestas: 404, 409, 503, 502.

1. Busca por `id` y `userId`, con `court`, `user` y los pagos (`isValid`, `refundReason`, `refundedAt`, `amount`). Ajena o de invitado: 404 (sin cambio).
2. `estado = estadoEfectivo(reserva, ahora)`. Rechaza con 409, en este orden (PAG-004):
   - `estado` en `CANCELLED`, `COMPLETED` o `EXPIRED`: `mensajeReservaNoPagable(estado)`;
   - `reserva.politicaCobro === EN_EL_LUGAR`: "Esta reserva se paga en el lugar." (decisión 11; incluye la carga manual);
   - `pagoValidoVigente(pagos)` no es nulo o `medioCobroLugar` no es nulo: "Esta reserva ya está pagada.";
   - `estado !== PENDING` (las `CONFIRMED` anteriores y las confirmadas a mano; decisión 23), o `depositAmount` o `expiresAt` nulos: "Esta reserva no se puede pagar.".
3. `verificarAplicacionConfigurada()` y `conexion.ejecutar(...)` con `crearPreferencia` por `monto: depositAmount`, `venceEn: expiresAt` (el link vence con la reserva y el reintento no extiende el plazo), título "Reserva - cancha" (PAG-005), y `urlRetorno` a `/mis-reservas`.
4. `reemplazarPreferenciaVigente` con la condición del invitado: `status: PENDING`, `expiresAt > ahora`, `payments: { none: { isValid: true, refundedAt: null } }`. Si la reserva venció o se pagó mientras se creaba la preferencia, se vence la nueva y responde 409.

Coherencia con el webhook: el webhook espera `depositAmount ?? totalPrice` (`payment.service.ts:460`), que en una reserva nueva es siempre `depositAmount`, el mismo monto de la preferencia. Un pago exacto de una `PENDING` la confirma sin motivo de reembolso. Si llega después del vencimiento, la rama `EXPIRED` existente la reactiva si el turno sigue libre.

**Motivo**: corrige `payment.service.ts:102` (cobraba `totalPrice`), `:84` (validaba el estado guardado y no el efectivo) y la falta de vencimiento y de guarda de pago registrado.

### D10. Invitado según la política

**Elección** (`ReservaInvitadoService.crear`):

- Usa `condicionesDeCobro` con la política de `validarTurnoReservable`.
- Verifica la conexión solo si `requiereMercadoPago` (en pago en el lugar no se exige Mercado Pago).
- `bloquearTitular(..., { tipo: "TELEFONO", telefono }, condiciones.tope, ahora)`.
- Guarda `politicaCobro`, `depositAmount = montoOnline`, `expiresAt = venceEn` y `status = estadoInicial`.
- Con `montoOnline !== null` genera el link como hoy (si falla, cancela: RES-032). El título es "Seña - cancha" cuando el monto es menor que `totalPrice` y "Reserva - cancha" cuando es igual (PAG-020; también en `reintentarPago`).
- Con pago en el lugar no crea preferencia y responde `{ token, initPoint: null }`.
- `reintentarPago` no cambia: una reserva en el lugar nace `CONFIRMED` y ya responde 409 por estado.

### D11. Registro, cambio y borrado del cobro en el lugar

**Elección**: métodos nuevos en `BookingService`: `registrarCobroEnLugar(idNegocio, idReserva, medio)` y `borrarCobroEnLugar(idNegocio, idReserva)`.

1. `buscarReservaPropia(idNegocio, idReserva)`: ajena o inexistente responde el mismo 404 (NEG-007).
2. `conBloqueoDeCancha(courtId)` → `liberarReservasVencidas` → relee por `id` y `negocioId`, con los pagos.
3. Exige `status` en `CONFIRMED` o `COMPLETED`. Si no, 409. Una `CANCELLED` conserva el cobro que tuviera como registro y no se edita.
4. Registrar o cambiar (`PUT`):
   - Si la reserva no tiene cobro, exige `saldoPendiente > 0` (si no, 409 "La reserva no tiene saldo pendiente.").
   - Si ya tiene cobro, cambia el medio (decisión 14).
   - Escribe `medioCobroLugar = medio` y `cobradoEnLugarEn = now()`, también al cambiar el medio.
5. Borrar (`DELETE`): exige cobro registrado (si no, 409) y pone las dos columnas en `null`.
6. Después del `COMMIT`, solo al registrar un cobro nuevo (no al cambiar el medio ni al borrar), `invalidarLinkDePago(idNegocio, mpPreferenceId)` (mejor esfuerzo): una `PENDING` confirmada a mano por el dueño puede tener un link vivo.
7. Responde `armarVistaAdmin`.

Se aplica a cualquier reserva del negocio, incluidas las anteriores al cambio (decisión 20) y las de la carga manual del dueño (decisión 17). No depende de "Marcar como jugado" (decisión 13).

### D12. Pago online que llega con el cobro en el lugar ya registrado

**Elección**: en `clasificarPago`, después de la comparación de monto y de la detección de duplicado, y antes del `switch` por estado: si `reserva.medioCobroLugar !== null`, el pago se registra como no válido con `DUPLICATE_PAYMENT` (devolución obligatoria). Casos posibles:

- Una reserva anterior al cambio, `CONFIRMED`, con un link viejo todavía pagable.
- Una `PENDING` que el dueño confirmó a mano y cobró en el lugar antes de que el jugador pagara el link (el link se vence al registrar, pero es de mejor esfuerzo).

Como el webhook y el registro del cobro toman el mismo bloqueo de cancha, el orden entre ellos es total:

- Pago primero: queda válido, y después el saldo es `totalPrice − pago`. Si era el total, el registro responde 409.
- Cobro primero: el pago queda `DUPLICATE_PAYMENT`.

Si el dueño borra el cobro después, ese pago sigue no válido (ya se clasificó) y el dueño lo reembolsa a mano. Se acepta y se documenta.

**Alternativas descartadas**: un motivo nuevo en `RefundReason` (exige `ALTER TYPE ... ADD VALUE` en una migración aparte y cambios en el panel y en los rótulos, y semánticamente es un pago de más sobre una reserva ya cobrada); dejarlo válido (duplicaría la recaudación y el medio final).

### D13. Transición `COMPLETED` → `CONFIRMED`

**Elección**: `TRANSICIONES_PERMITIDAS[COMPLETED] = [CONFIRMED]`. Solo la usa `updateBookingStatus`, que es exclusivo del dueño (ruta `/bookings/admin/:id/status`, `soloDueno`) y ya opera bajo el bloqueo de cancha con pertenencia. `actualizarEstadoSchema` ya admite `CONFIRMED`. Interacciones:

- **Turno**: `COMPLETED` y `CONFIRMED` ocupan igual el turno en `bookings_sin_solapamiento`, así que la vuelta no genera conflictos.
- **Cobro**: independiente; las columnas del cobro no cambian.
- **Cancelación**: una vez `CONFIRMED`, vuelve a poder cancelarse por las rutas existentes. Al cancelar, el pago válido pasa a `OWNER_DISCRETION` como hoy, y el cobro en el lugar queda como registro (decisión 10: la devolución queda a criterio del dueño).
- **Webhook**: sin cambios; ya clasifica `CONFIRMED` y `COMPLETED`.
- **Métricas**: la reserva pasa de un estado al otro en `confirmedCount`. Con el criterio nuevo la recaudación no cambia (cuenta `CONFIRMED` y `COMPLETED`); una reserva anterior sin cobro vuelve a sumar al pasar a `CONFIRMED` (D14).
- **Topes**: las transiciones del dueño no aplican tope. Una `COMPLETED` futura que vuelve a `CONFIRMED` puede dejar al titular por encima del tope; se acepta porque es una acción del dueño.

### D14. Recaudación (ADM-006)

**Elección**: `getMetrics` incluye los pagos válidos sin reembolso (como hoy) y las columnas nuevas, y suma por reserva:

- **Criterio anterior** (reserva con `politicaCobro` nula y sin cobro en el lugar registrado; decisión 16): igual que hoy. Solo `CONFIRMED`; sin `depositAmount`, `totalPrice`; con `depositAmount`, los pagos válidos sin reembolso.
- **Criterio nuevo** (reserva con fotografía, incluida la carga manual, o con cobro registrado): `montoCobrado(reserva, pagos)` para las reservas `CONFIRMED` y `COMPLETED` (decisión 22). Una `CANCELLED` con cobro registrado lo conserva y no suma (decisión 25).

La regla queda en una función pura `recaudacionDeReserva(reserva, pagos)` en `admin/recaudacion.ts`.

### D15. Contratos de API

Ver "Interfaces y contratos". Resumen:

| Ruta | Cambio |
|---|---|
| `POST /api/v1/bookings` | Sin `paymentMethod`. Estado, seña y vencimiento según la política. 503 sin conexión en política online. 429 por tope. |
| `GET /api/v1/bookings/my-bookings` | Vista del jugador con estado efectivo, `depositAmount` y `expiresAt`. |
| `POST /api/v1/payments/create-preference` | Monto `depositAmount`, vencimiento y guardas de D9. |
| `POST /api/v1/negocios/:slug/bookings` | `initPoint` puede ser `null` (pago en el lugar). 429 por tope de futuras. |
| `GET /api/v1/negocios/:slug` | Agrega `politicaCobro`. |
| `GET /api/v1/negocios/:slug/courts` y `/courts/:id` | El complejo agrega `depositPercent` (CAN-001, CAN-004). |
| `GET` y `PATCH /api/v1/admin/politica-cobro` | Nuevas: leer y cambiar la política. |
| `PUT` y `DELETE /api/v1/bookings/admin/:id/cobro` | Nuevas: registrar o cambiar, y borrar el cobro en el lugar. |
| `PATCH /api/v1/bookings/admin/:id/status` | Admite `COMPLETED` → `CONFIRMED`. |
| `POST /api/v1/bookings/admin/create` | Sin `paymentMethod` (decisión 17). |
| `GET /api/v1/bookings/admin/daily` y `/all` | Vista de administrador con cobro en el lugar, `cobradoOnline`, `saldoPendiente` y `medioFinal`. |
| `GET /api/v1/admin/metrics` | Recaudación de D14. |

El aviso de política online sin Mercado Pago (decisión 18) lo arma el panel con la respuesta existente de `GET /api/v1/admin/mercadopago`; la ruta de la política no consulta la conexión, para no acoplar el módulo `admin` con la tabla de conexiones (solo `conexionMercadoPago.service.ts` la lee).

### D16. Exposición pública del porcentaje

**Elección**: `SELECCION_COMPLEJO_PUBLICO` agrega `depositPercent`. La grilla muestra "Seña del N %" antes de reservar, y el monto exacto (calculado por el backend) aparece en la respuesta y en "Mis reservas" o en la página del invitado.

**Alternativa descartada**: calcular el monto de la seña en el frontend. Duplica el redondeo `ROUND_HALF_UP` y puede diferir en un centavo de lo que cobra la preferencia.

### D17. Datos y pruebas existentes

- `crearNegocioDePrueba` admite una política opcional (por defecto la de la columna).
- Ayudante nuevo `fijarPoliticaDeCobro(idNegocio, politica)` en `tests/ayudantes/negociosDePrueba.ts`, para las pruebas con base que usan `principal` y necesitan una reserva con cuenta `CONFIRMED`. Restaura en `afterAll`; los archivos corren en serie.
- Las pruebas que crean varias reservas del mismo usuario en un negocio en el lugar (por ejemplo, `concurrenciaReservas.test.ts`) suben `TOPE_FUTURAS_POR_TITULAR` con `vi.stubEnv`, para que un 429 no oculte un 409.
- La semilla no cambia: `principal` queda con `SENA` por el valor por defecto (en desarrollo está conectado a Mercado Pago). Las pruebas que la usan fijan la política que necesitan.

## Flujo de datos

Reserva pública (cuenta o invitado):

```
cliente ──→ controller (Zod) ──→ validarTurnoReservable ──→ {cancha, negocio, depositPercent, politicaCobro}
                                       │
                                       ▼
                         condicionesDeCobro (pura)
                                       │ requiereMercadoPago?
                                       ├── sí ──→ obtenerCliente(negocio)  [clave 3, fuera de transacción] ── 503
                                       ▼
          conBloqueoDeCancha [cancha] ─→ liberarReservasVencidas ─→ bloquearTitular [2 o 4] ── 429
                                       │
                                       ▼
                     INSERT (estado, depositAmount, expiresAt, politicaCobro)
                                       │ COMMIT
                                       ▼
     cuenta: vista jugador ──→ (PENDING) create-preference ──→ link por depositAmount, vence con expiresAt
     invitado: online ──→ preferencia en la misma solicitud (falla: CANCELLED) │ en el lugar ──→ {token, initPoint: null}
```

Pago y cobro:

```
webhook ──→ consulta del pago [clave 3] ──→ conBloqueoDeCancha ──→ clasificarPago
                                                   │ monto ≠ depositAmount ?? totalPrice → AMOUNT_MISMATCH
                                                   │ pago válido previo                  → DUPLICATE_PAYMENT
                                                   │ cobro en el lugar registrado        → DUPLICATE_PAYMENT (nuevo)
                                                   └ estado: PENDING/EXPIRED → CONFIRMED, CONFIRMED/COMPLETED → válido

panel ──→ PUT /bookings/admin/:id/cobro ──→ buscarReservaPropia ──→ conBloqueoDeCancha ──→ saldoPendiente > 0 ──→ UPDATE
                                                                                │ COMMIT
                                                                                └→ invalidarLinkDePago (mejor esfuerzo)

lecturas ──→ armarVistaAdmin ──→ cobradoOnline, saldoPendiente, derivarMedioFinal
métricas ──→ recaudacionDeReserva ──→ criterio anterior | montoCobrado
```

## Cambios por archivo

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` | Modificar | Enums `PoliticaCobro` y `MedioCobro`; `Negocio.politicaCobro`; `Booking.politicaCobro`, `medioCobroLugar` y `cobradoEnLugarEn`; comentario de la restricción nueva |
| `backend/prisma/migrations/<ts>_politica_cobro/migration.sql` | Crear | D2 |
| `backend/src/modules/bookings/politicaCobro.ts` | Crear | Regla pura (D3) y derivaciones (D4); recibe `calcularSena` |
| `backend/src/modules/public/sena.ts` | Borrar | Trasladado a `politicaCobro.ts` |
| `backend/src/modules/bookings/bloqueoCancha.ts` | Modificar | `bloquearTitular` reemplaza a `bloquearTelefono` (D5) |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | `validarTurnoReservable` devuelve la política (D7); `createBooking` (D8); transición `COMPLETED` → `CONFIRMED` (D13); `registrarCobroEnLugar` y `borrarCobroEnLugar` (D11); `createAdminBooking` sin `paymentMethod` y con la marca `EN_EL_LUGAR` |
| `backend/src/modules/bookings/booking.dto.ts` | Modificar | Sin `paymentMethod` en la reserva del jugador ni en la del dueño; `registrarCobroSchema` (`{ medio }`) |
| `backend/src/modules/bookings/booking.controller.ts`, `booking.routes.ts` | Modificar | `PUT` y `DELETE /admin/:id/cobro` (antes de las rutas `/:id`) |
| `backend/src/modules/bookings/vistaJugador.ts` | Modificar | Estado efectivo, `depositAmount` y `expiresAt` (D15) |
| `backend/src/modules/bookings/vistaAdmin.ts` | Modificar | `medioCobroLugar`, `cobradoEnLugarEn`, `cobradoOnline`, `saldoPendiente` y `medioFinal` |
| `backend/src/modules/public/reservaInvitado.service.ts` | Modificar | D10 |
| `backend/src/modules/payments/payment.service.ts` | Modificar | Preferencia (D9); guarda de cobro en el lugar en `clasificarPago` (D12) |
| `backend/src/modules/admin/admin.service.ts`, `admin.controller.ts`, `admin.routes.ts`, `admin.dto.ts` | Modificar | `GET` y `PATCH /politica-cobro`; métricas (D14) |
| `backend/src/modules/admin/recaudacion.ts` | Crear | `recaudacionDeReserva` (D14) |
| `backend/src/modules/negocios/negocio.service.ts`, `negocio.controller.ts` | Modificar | `NegocioPublico` con `politicaCobro`; respuesta por slug |
| `backend/src/modules/courts/court.service.ts` | Modificar | `depositPercent` en el complejo público (D16) |
| `backend/tests/...` | Crear y modificar | Ver "Estrategia de pruebas" |
| `backend/tests/ayudantes/negociosDePrueba.ts` | Modificar | Política opcional y `fijarPoliticaDeCobro` |
| `backend/tests/clasificacion/archivosConBase.ts` | Modificar | Archivos `db` nuevos |
| `frontend/src/types/index.ts` | Modificar | `PoliticaCobro`, `MedioCobro`, vistas ampliadas, `initPoint: string \| null` |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | Una sola acción según la política; puente mínimo en T3 (ver "Tramos") |
| `frontend/src/pages/MyBookingsPage.tsx` | Modificar | `EXPIRED`, monto a pagar, vencimiento y botón de pago para `PENDING` |
| `frontend/src/pages/ReservaInvitadoPage.tsx` | Modificar | Textos de seña, total y pago en el lugar |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | Política con aviso, "Registrar cobro", cambio y borrado, "Desmarcar jugado", seña, saldo y medio final en grilla e historial; quitar la etiqueta "Efectivo" de `paymentMethod` y el selector de medio de la carga manual |
| `docs/producto/glosario.md` | Modificar | Política de cobro, fotografía, cobro en el lugar, saldo y medio final frente a `paymentMethod` |
| `docs/operacion/variables-entorno.md` | Modificar | `TOPE_FUTURAS_POR_TITULAR`; alcance nuevo de `TOPE_PENDIENTES_POR_TELEFONO` |
| `.claude/skills/prisma-migraciones/SKILL.md`, `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Migración, restricción nueva, clave de bloqueo `4` y glosario |

## Interfaces y contratos

```ts
// Política del dueño
// GET /api/v1/admin/politica-cobro → 200
interface RespuestaPoliticaCobro { politicaCobro: "TOTAL_ONLINE" | "SENA" | "EN_EL_LUGAR" }
// PATCH /api/v1/admin/politica-cobro, cuerpo (Zod, enum estricto; otro valor → 400) → 200 RespuestaPoliticaCobro
interface CambioPoliticaCobroDTO { politicaCobro: "TOTAL_ONLINE" | "SENA" | "EN_EL_LUGAR" }

// Cobro en el lugar
// PUT /api/v1/bookings/admin/:id/cobro, cuerpo → 200 VistaReservaAdmin | 404 | 409
interface RegistrarCobroDTO { medio: "EFECTIVO" | "MERCADOPAGO" }
// DELETE /api/v1/bookings/admin/:id/cobro → 200 VistaReservaAdmin | 404 | 409

// Vista de administrador (agregados)
interface AgregadoVistaAdmin {
  medioCobroLugar: MedioCobro | null;
  cobradoEnLugarEn: string | null;       // instante real, ISO
  cobradoOnline: number;                 // pago válido sin reembolso, o 0
  saldoPendiente: number;                // 0 con cobro en el lugar o pago total
  medioFinal: MedioCobro | null;         // null: "sin registrar"
}

// Vista del jugador (agregados y cambio)
interface AgregadoVistaJugador {
  status: BookingStatus;                 // ahora el estado efectivo (EXPIRED si venció sin barrer)
  depositAmount: Prisma.Decimal | null;  // monto a pagar online; JSON como texto, igual que totalPrice
  expiresAt: Date | null;                // instante real
}

// Invitado
interface ReservaInvitadoCreada { token: string; initPoint: string | null }
// VistaPublicaReserva no cambia: depositAmount nulo identifica el pago en el lugar

// Públicas
// GET /negocios/:slug → { nombre, slug, politicaCobro }
// complejo público → { id, name, address, phone, depositPercent }
```

Códigos nuevos o modificados:

| Situación | Código |
|---|---|
| Política online sin conexión vigente (cuenta e invitado) | 503, antes de escribir y sin consumir el tope |
| Tope de pendientes (cuenta o teléfono) o de futuras activas | 429 |
| Preferencia de una reserva en el lugar, ya pagada, no `PENDING` o vencida | 409 |
| Registrar cobro sin saldo ni cobro previo, en estado no admitido, o borrar un cobro inexistente | 409 |
| Medio o identificador inválidos en las rutas del cobro | 400 |
| Reserva de otro negocio en las rutas del cobro | 404, igual que inexistente |

## Estrategia de pruebas

TDD estricto en el backend: RED observado antes de cada implementación. `npm run test:unit` para iterar; `npm test` contra `reservas_prueba` para lo que usa la base. El frontend se verifica con guiones manuales en el navegador.

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unidad, pura | `condicionesDeCobro` (tres políticas, redondeo de la seña, vencimiento de 15 min, `never`); `cobradoOnline`, `saldoPendiente`, `derivarMedioFinal`, `montoCobrado`; `recaudacionDeReserva` (criterio anterior y nuevo, estados) | `politicaCobro.test.ts`, `recaudacion.test.ts`; la prueba de `sena` se traslada |
| Unidad, servicio | `createBooking`: 503 sin conexión solo en política online, `PENDING` con seña o total, `CONFIRMED` en el lugar, fotografía; preferencia: monto, `venceEn`, título y cada 409 en orden; invitado en el lugar sin preferencia y con `initPoint: null`; `clasificarPago` con cobro registrado da `DUPLICATE_PAYMENT`; transición `COMPLETED` → `CONFIRMED` | Prisma y Mercado Pago simulados, como las pruebas actuales |
| Unidad, HTTP | Zod de política y de medio (400), rutas nuevas solo `DUENO` (401 y 403), `paymentMethod` ignorado | `supertest` contra `app` con servicios simulados |
| Base | Migración: valor por defecto `SENA`, columnas nulas en las reservas existentes, restricción `bookings_cobro_en_lugar_coherente` | Archivo `db` nuevo, patrón de `migracionReservaInvitado` |
| Base, concurrencia | Mismo titular en tres canchas distintas del mismo negocio a la vez: exactamente `tope` reservas creadas y el resto 429, para cuenta y teléfono, y para pendientes y futuras | `Promise.all` contra la ruta, con `describe.skipIf(!DATABASE_URL_PRUEBA)` |
| Base, integración | Pago exacto de seña con cuenta confirma sin motivo; cobro y webhook en los dos órdenes; registro, cambio y borrado del cobro; `saldoPendiente` y `medioFinal` en las listas; métricas con mezcla de reservas anteriores y nuevas | Webhook con Mercado Pago simulado, como hoy |
| Base, aislamiento | `PUT` y `DELETE` del cobro con id de otro negocio: misma respuesta que inexistente y sin cambios en la reserva ajena | `negociosDePrueba.ts` |
| Manual | Grilla con las tres políticas, pago con cuenta con el vendedor de prueba y ngrok, "Mis reservas" con `PENDING` y `EXPIRED`, página del invitado en el lugar y en total, panel (política, aviso, cobro, desmarcar jugado, medio final) | Guion por tramo de frontend |

## Matriz de amenazas

N/A: no hay enrutamiento de agentes, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos. Los riesgos de seguridad del dominio (pertenencia por negocio, acaparamiento de turnos e integridad del cobro) se cubren con D5, D11 y D12 y con las pruebas de aislamiento y concurrencia.

## Tramos (orden de commits en `desarrollo`)

Principio: después de cada commit, `desarrollo` compila, pasa las pruebas y el producto sigue usable. Las políticas distintas de `SENA` solo se pueden elegir desde la API hasta T7, así que la interfaz no llega a ellas antes de soportarlas.

| Tramo | Contenido | Por qué funciona solo | Estimación |
|---|---|---|---|
| T1 | Esquema y migración (D1, D2), `politicaCobro.ts` con la regla y las derivaciones (D3, D4; traslado de `calcularSena`), `GET` y `PATCH /admin/politica-cobro`, exposición pública (`/negocios/:slug`, `depositPercent`), ayudantes de pruebas | Nadie consume todavía la política; todo es aditivo | 400 |
| T2 | Preferencia con cuenta (D9): monto `depositAmount ?? totalPrice`, `venceEn` si existe, estado efectivo, rechazo con pago válido y con fotografía `EN_EL_LUGAR`. **Transitorio, termina en T3**: sigue admitiendo una `CONFIRMED` sin fotografía y sin pago, por `totalPrice` (el flujo actual "Pagar con Mercado Pago" crea `CONFIRMED`) | El frontend actual sigue pagando como hoy, por `totalPrice` | 250 |
| T3 | Reserva con cuenta según la política (D7, D8), `bloquearTitular` con cuenta (D5), vista del jugador; se quita la admisión transitoria de T2 (solo `PENDING` vigente, y `unit_price` = `depositAmount`); ajuste de pruebas existentes. **Puente de frontend mínimo** en `BookingsPage`: si `POST /bookings` responde `PENDING`, pide la preferencia y redirige, cualquiera sea el botón; si responde `CONFIRMED`, no la pide | Con `SENA` por defecto, la cuenta paga la seña desde la interfaz actual | 500 (candidato a dividir en T3a, regla y topes, y T3b, vista y ajuste de pruebas) |
| T4 | Invitado según la política (D10), tope de futuras por teléfono, `initPoint: null` | `SENA` no cambia de comportamiento; las otras políticas solo por API | 300 |
| T5 | `COMPLETED` → `CONFIRMED` (D13), registro, cambio y borrado del cobro (D11), guarda del webhook (D12), vista de administrador con medio final y saldo, recaudación (D14), carga manual sin `paymentMethod` y con la marca `EN_EL_LUGAR` | Rutas nuevas sin consumidor; el panel actual sigue enviando `paymentMethod`, que se ignora | 600 (candidato a dividir en T5a, transición, cobro y webhook, y T5b, vistas, métricas y carga manual) |
| T6 | Frontend del jugador: `BookingsPage` con una acción según la política, `MyBookingsPage` y `ReservaInvitadoPage` | Usa contratos de T1 a T4 | 300 |
| T7 | Panel del dueño: política con aviso, registrar, cambiar y borrar el cobro, desmarcar jugado, medio final, seña y saldo en grilla e historial, etiqueta corregida y carga manual sin medio | Último: recién aquí el dueño puede elegir otra política desde la interfaz | 350 |

T2 va antes que T3 para que ninguna reserva con cuenta y `depositAmount` llegue a pedir una preferencia por `totalPrice`. La guarda de D12 va en T5 junto con el registro del cobro, porque antes no existe ningún cobro registrado. La decisión sobre la división o el uso de `size:exception` en T3 y T5 se toma en `sdd-tasks` (estrategia ask-on-risk).

## Migración y despliegue

- Una migración aditiva (D2). En la base de desarrollo: `npx prisma migrate dev`. En `reservas_prueba` y en la CI: `migrate deploy` y luego `db seed`.
- Los negocios existentes quedan en `SENA`. Un negocio sin Mercado Pago conectado deja de recibir reservas en línea hasta conectar o pasar a pago en el lugar. El aviso del panel llega en T7; entre T3 y T7, con `desarrollo` sin integrar en `main`, no afecta a nadie.
- Reversión: `git revert` por tramo en orden inverso. Para el esquema, una migración nueva que borre la restricción, las cuatro columnas y los dos tipos; nunca editar la migración aplicada. Las reservas creadas mientras tanto conservan `depositAmount`, `expiresAt` y su estado, que el código anterior ya entiende.

## Alineación con las specs

- Códigos de D9, D11 y la tabla de códigos: PAG-004, PAG-030 y PAG-031. Pedir la preferencia de una reserva sin seña responde 409, no 404.
- `initPoint: null` del invitado en el lugar: RES-020 y RES-023.
- Vista del jugador con estado efectivo, `depositAmount` y `expiresAt`: RES-001.
- `depositPercent` en el complejo público: CAN-001, CAN-004 y RES-020.
- `DUPLICATE_PAYMENT` con cobro en el lugar registrado: PAG-012; vencimiento del link al registrar: PAG-030.
- Topes: RES-031, RES-038 y RES-039. Las specs no nombran las variables (`TOPE_PENDIENTES_POR_TELEFONO` y `TOPE_FUTURAS_POR_TITULAR`); se documentan en `docs/operacion/variables-entorno.md`.

## Preguntas abiertas

Ninguna. Resueltas el 2026-12-08:

- [x] **1. Recaudación del criterio nuevo**: cuenta `CONFIRMED` y `COMPLETED`; el criterio anterior sigue solo con `CONFIRMED` (D14).
- [x] **2. Preferencia de una `CONFIRMED`**: no se admite, ni anterior al cambio ni confirmada a mano; la admisión de T2 es transitoria y termina en T3 (D9).
- [x] **3. Medio final de una anterior pagada online por el total**: muestra `MERCADOPAGO` (D4).
- [x] **4. Instante del cobro al cambiar el medio**: se actualiza en cada `PUT` (D11).
