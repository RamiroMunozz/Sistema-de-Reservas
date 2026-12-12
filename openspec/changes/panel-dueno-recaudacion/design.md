# Diseño: panel-dueno-recaudacion (N.º 12)

Fuente: `proposal.md` (decisiones 1 a 10, no se reabren) y `exploration.md` de esta carpeta. Base verificada: `desarrollo` en `99c1b7c`. Este diseño resuelve los ocho puntos abiertos de la propuesta (en D2 a D7 y D10 a D12) y los diez pedidos del orquestador; cada afirmación sobre el código cita la ruta y la línea verificadas.

## Enfoque técnico

1. **Libro de caja por eventos.** La recaudación por fecha de ingreso se arma con movimientos que tienen un instante real: el pago en línea (`BookingPayment.createdAt`), su devolución (`BookingPayment.refundedAt`) y el cobro en el lugar (`Booking.cobradoEnLugarEn`). Las reservas anteriores a `politica-cobro` aportan un único movimiento en su `createdAt` (decisión 5).
2. **Partición sin solapamiento.** Cada reserva cae en una sola fuente según sus campos actuales: libro (`politicaCobro` o `medioCobroLugar` no nulos) o criterio anterior (ambos nulos). Es el mismo predicado que ya usa `recaudacionDeReserva` (`admin/recaudacion.ts:52`).
3. **Cálculo puro separado de las consultas.** Un módulo puro (`admin/recaudacionPorFecha.ts`) convierte filas en movimientos y los agrupa por día del negocio; el servicio solo consulta. Se prueba con funciones puras, como hoy `recaudacion.test.ts`.
4. **Endpoint propio.** `GET /api/v1/admin/recaudacion` con su único criterio de período; `/admin/metrics` no cambia su consulta (decisión 4) y `metricasAdmin.test.ts` sigue igual.
5. **Frontend por componentes.** `CampoFecha`, `SelectorMes`, `ResumenDelMes` (contenedor con su propia carga) y `FiltroReservas` salen de `AdminDashboard.tsx`, que ya supera las 1.500 líneas.
6. **Sin migraciones.** Todas las columnas ya existen; no se agregan índices (D12).

## Decisiones de arquitectura

### D1. Módulo puro y servicio

**Elección**:

- `backend/src/modules/admin/recaudacionPorFecha.ts` (nuevo, puro, sin Prisma Client): tipos de movimiento, conversión de filas en movimientos y agrupado por día.
- `backend/src/modules/admin/recaudacion.ts`: se exportan `recaudacionAnterior` (hoy privada, `:26`) y un predicado `esReservaAnterior(reserva)` (`politicaCobro === null && medioCobroLugar === null`), que `recaudacionDeReserva` pasa a usar. Sin cambio de comportamiento.
- `backend/src/core/tiempo/horaNegocio.ts`: se agrega `fechaDelNegocio(instante): string` (`YYYY-MM-DD`), igual a la del frontend (`frontend/src/utils/horaNegocio.ts:47`).
- `AdminService.obtenerRecaudacion(idNegocio, dto)` en `admin.service.ts`: las tres consultas y la llamada al módulo puro.

**Alternativas descartadas**: calcular en SQL con `GROUP BY (instante AT TIME ZONE ...)::date` (tres consultas crudas, duplica la regla de zona horaria fuera de `horaNegocio.ts` y pierde las pruebas puras); extender `recaudacionDeReserva` (mezcla el criterio por reserva con el criterio por evento).

**Motivo**: la zona horaria se resuelve en un único punto (`horaDelNegocio`), el riesgo de bug más probable según la exploración; y las reglas delicadas (partición, devoluciones, bordes de día) quedan cubiertas por pruebas unitarias rápidas.

### D2. Frontera entre el libro y el criterio anterior (punto abierto 1)

**Elección**: la partición es por reserva y por sus campos actuales.

| Fuente | Reservas | Filtro de período | Monto | Día |
|---|---|---|---|---|
| Pagos en línea (libro) | `politicaCobro` no nula **o** `medioCobroLugar` no nulo | `createdAt` o `refundedAt` del pago en el rango | `+amount` el día del pago; `-amount` el día de la devolución | `fechaDelNegocio(createdAt)` y `fechaDelNegocio(refundedAt)` |
| Cobro en el lugar (libro) | `cobradoEnLugarEn` en el rango, `CONFIRMED` o `COMPLETED` | `cobradoEnLugarEn` | `totalPrice - cobradoOnline(pagos)`, nunca negativo (D4) | `fechaDelNegocio(cobradoEnLugarEn)` |
| Anteriores | `politicaCobro` nula **y** `medioCobroLugar` nulo, `CONFIRMED` | `createdAt` de la reserva | `recaudacionAnterior` (`recaudacion.ts:26-41`) | `fechaDelNegocio(createdAt)` |

Consultas exactas (en `obtenerRecaudacion`), con `desde = instanteDesdeHoraDelNegocio(startDate T00:00:00.000Z)` y `hasta = instanteDesdeHoraDelNegocio(endDate T23:59:59.999Z)`, igual que `getMetrics` (`admin.service.ts:147-148`):

```ts
const rango = { gte: desde, lte: hasta };
const camposDePago = { amount: true, isValid: true, refundReason: true, refundedAt: true } as const;

const [pagos, cobros, anteriores] = await prisma.$transaction(
  [
    // 1. Libro de pagos: solo pagos válidos de reservas del libro, sin filtrar por estado (decisión 3).
    prisma.bookingPayment.findMany({
      where: {
        isValid: true,
        booking: {
          negocioId: idNegocio,
          OR: [{ politicaCobro: { not: null } }, { medioCobroLugar: { not: null } }],
        },
        OR: [{ createdAt: rango }, { refundedAt: rango }],
      },
      select: { amount: true, isValid: true, createdAt: true, refundedAt: true },
    }),
    // 2. Cobro en el lugar: medioCobroLugar no nulo está implícito (CHECK bookings_cobro_en_lugar_coherente).
    prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        cobradoEnLugarEn: rango,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
      },
      select: {
        totalPrice: true,
        cobradoEnLugarEn: true,
        payments: { where: { isValid: true, refundedAt: null }, select: camposDePago },
      },
    }),
    // 3. Anteriores: criterio viejo por createdAt (decisión 5); solo CONFIRMED suma.
    prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        politicaCobro: null,
        medioCobroLugar: null,
        status: BookingStatus.CONFIRMED,
        createdAt: rango,
      },
      select: {
        status: true,
        totalPrice: true,
        depositAmount: true,
        politicaCobro: true,
        medioCobroLugar: true,
        createdAt: true,
        payments: { where: { isValid: true, refundedAt: null }, select: camposDePago },
      },
    }),
  ],
  { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
);
```

Prueba de que no hay solapamiento: sea `P = politicaCobro ≠ null ∨ medioCobroLugar ≠ null`. La consulta 1 exige `P`; la 2 exige `cobradoEnLugarEn ≠ null`, que por el CHECK implica `medioCobroLugar ≠ null` y por lo tanto `P`; la 3 exige `¬P`. Ningún pago de una reserva anterior entra por la consulta 1 y ninguna reserva del libro entra por la 3. Las consultas 1 y 2 cuentan componentes distintos de la misma reserva (lo cobrado en línea y el saldo), que suman `totalPrice` igual que `montoCobrado` (`politicaCobro.ts:108-112`).

La transacción por lotes con `RepeatableRead` da una única foto de la base: si entre dos consultas una reserva anterior recibe un cobro en el lugar (y pasa de la fuente 3 a las 1 y 2), no se cuenta dos veces. Es la primera vez que el código usa `isolationLevel` (no hay otro uso en `backend/src`); con Prisma 5.22 la opción existe para `$transaction([...])`.

Consecuencias aceptadas:

- Una reserva anterior a la que el dueño registra un cobro en el lugar pasa al libro: sus pagos se imputan por su `createdAt` de pago y el saldo por `cobradoEnLugarEn`. Si se borra el cobro, vuelve al criterio anterior. Es la misma transición que ya hace `recaudacionDeReserva` en `/admin/metrics`.
- Las reservas anteriores no restan devoluciones por fecha: el criterio anterior ya excluye los pagos reembolsados (`recaudacion.ts:39`). Una seña de una anterior cancelada no suma (el criterio anterior solo suma `CONFIRMED`).

**Alternativas descartadas**: imputar también los pagos de las reservas anteriores por su fecha (cambia el criterio de las anteriores, contra la decisión 5); excluir de la consulta 3 las reservas con pagos (deja de sumar señas de anteriores que hoy suman).

**Motivo**: frontera demostrable con un solo predicado, ya usado en producción por `recaudacionDeReserva`, y cubierta por una prueba específica de doble conteo.

### D3. Devoluciones (pedido 2)

**Elección**: solo se restan devoluciones de pagos con `isValid` verdadero (filtro de la consulta 1 y guarda defensiva en el módulo puro).

Verificación en el código:

- Los pagos no válidos nacen con motivo `AMOUNT_MISMATCH`, `DUPLICATE_PAYMENT`, `PAID_AFTER_CANCEL` o `SLOT_TAKEN` e `isValid: false` (`registrarNoValido`, `payment.service.ts:639-664`, llamado en `:550-556`, `:565-573`, `:604-612`, `:688-694` y `:496-502`).
- El CHECK `booking_payments_motivo_coherente` (migración `20261119120000_reserva_invitado`, `:76-80`) obliga a que un pago válido tenga motivo nulo u `OWNER_DISCRETION`, y uno no válido un motivo distinto de `OWNER_DISCRETION`.
- `reembolsarPago` (`payment.service.ts:232-261`) exige `refundReason` no nulo y fija `refundedAt = new Date()` (`:250-253`). Un pago no válido devuelto nunca sumó (no entra por la consulta 1), así que tampoco resta.

**Motivo**: una devolución de un pago que nunca se sumó dejaría el día en negativo sin haber entrado dinero al libro.

### D4. Saldo del cobro en el lugar y pagos devueltos (puntos 3 y 4 del pedido; punto abierto 4)

**Elección**: el monto del cobro en el lugar es `max(totalPrice - cobradoOnline(pagos vigentes), 0)` calculado con los pagos actuales. No hace falta guardar el monto ni bloquear nada.

Verificación (invariante del código):

- Un pago válido solo recibe motivo de reembolso al cancelar la reserva: `cancelarEnTransaccion` lo marca `OWNER_DISCRETION` (`cancelacionReserva.ts:14-17`) y es la única escritura de `refundReason` sobre pagos existentes (búsqueda de `refundReason:` en `backend/src`). Sin motivo no se puede reembolsar (`payment.service.ts:236-240`). Por lo tanto, un pago válido solo se devuelve si su reserva está `CANCELLED`, que es terminal (`booking.service.ts:30-38`).
- Con el cobro en el lugar registrado, todo pago nuevo queda `DUPLICATE_PAYMENT` e `isValid` falso (`payment.service.ts:564-573`).
- Mientras la reserva está `CONFIRMED` o `COMPLETED` (único caso en que el cobro en el lugar suma, decisión 3), lo cobrado en línea vigente es el mismo que al registrar el cobro. Usar los pagos actuales o los del momento del registro da el mismo resultado.

Comportamiento resultante: si el dueño cancela una reserva con seña y cobro en el lugar y luego devuelve la seña, el saldo deja de sumar en el día del cobro (la reserva ya no está `CONFIRMED` ni `COMPLETED`) y la seña resta el día de la devolución. Ver la pregunta para el usuario.

**Alternativas descartadas**: guardar el monto cobrado en el lugar (contradice D1 de `politica-cobro`, que decidió no guardarlo); bloquear la devolución de pagos con cobro en el lugar (el caso no es alcanzable sin cancelar).

### D5. Pagos válidos de reservas `PENDING` o `EXPIRED` (pedido 4; punto abierto 3)

**Elección**: no se filtra por estado de la reserva en la consulta 1 (decisión 3). Un pago válido de una reserva `PENDING` o `EXPIRED` no puede persistir:

- `PENDING`: el pago válido se crea y la reserva pasa a `CONFIRMED` en la misma transacción, bajo el bloqueo de la cancha (`payment.service.ts:587-596`).
- `EXPIRED`: o se reactiva a `CONFIRMED` en la misma transacción (`:698-706`) o el pago queda `SLOT_TAKEN`, no válido (`:687-695`).
- El barrido solo vence reservas `PENDING`, que con un pago válido ya no lo son.

Quedan `CONFIRMED`, `COMPLETED` y `CANCELLED`; la última suma por la decisión 3. Una prueba de base fija la regla (pago válido de una reserva `CANCELLED` sin devolver suma).

### D6. `totalRevenueARS` de `/admin/metrics` (pedido 5; punto abierto 2)

**Elección**: se conserva sin cambios en la API (criterio por `createdAt` de ADM-006), y el panel deja de mostrarlo: la tarjeta de recaudación pasa a leer `/admin/recaudacion`. La delta de ADM-005 y ADM-006 aclara que `totalRevenueARS` es la recaudación de las reservas creadas en el período, distinta de la recaudación por fecha de ingreso (requisito nuevo), y que se mantiene por compatibilidad.

**Alternativas descartadas**:

- Alinearlo con el criterio nuevo: cambia la consulta de `getMetrics`, rompe las pruebas de `metricasAdmin.test.ts` que mockean solo `prisma.booking.findMany` (`:13-17`) y vuelve a mezclar dos criterios de período en un endpoint (lo que la decisión 4 evita).
- Retirarlo: rompe la forma de la respuesta (ADM-005) y sus pruebas sin beneficio; el único consumidor es el panel.

**Impacto en `metricasAdmin.test.ts`**: ninguno. El endpoint nuevo usa `prisma.$transaction` y `prisma.bookingPayment`, que ese archivo no mockea, pero ninguna de sus pruebas llama a `/admin/recaudacion`.

### D7. Contrato de `GET /api/v1/admin/recaudacion` (pedido 6; punto abierto 5)

**Elección**:

| Aspecto | Decisión |
|---|---|
| Ruta | `router.get("/recaudacion", controller.obtenerRecaudacion)` en `admin.routes.ts`, detrás de `router.use(soloDueno)` (`:9`): solo `DUENO`; el negocio sale del token (`obtenerIdNegocio`), sin identificadores del cliente |
| Parámetros | `startDate` y `endDate`, obligatorios, `YYYY-MM-DD` con `esFechaExistente` (mismo `fechaMetricaSchema`, `admin.dto.ts:46-49`) |
| Rango invertido | 400 "La fecha de inicio no puede ser posterior a la de fin." (a diferencia de `/admin/metrics`, que lo acepta y da 0) |
| Máximo de rango | 31 días inclusive; más, 400 "El rango no puede superar 31 días." Alcanza para cualquier mes y acota `porDia` |
| Días sin movimientos | Se completan en cero: `porDia` es denso, un elemento por cada día del rango, en orden ascendente |
| Formato de `fecha` | `YYYY-MM-DD` del calendario del negocio |
| Montos | Números (`Prisma.Decimal` hasta el final y `toNumber()` al responder, como `getMetrics`, `admin.service.ts:177-182`); `devuelto` es positivo; `neto = enLinea + enLugar - devuelto`, puede ser negativo |
| Errores | 400 (validación, `ZodError` por el manejador común), 401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN` |

```ts
// admin.dto.ts
const MAXIMO_DIAS_RECAUDACION = 31;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export const recaudacionQuerySchema = metricsQuerySchema
  .refine((q) => q.startDate <= q.endDate, {
    message: "La fecha de inicio no puede ser posterior a la de fin.",
    path: ["endDate"],
  })
  .refine(
    (q) =>
      (Date.parse(`${q.endDate}T00:00:00.000Z`) - Date.parse(`${q.startDate}T00:00:00.000Z`)) /
        MS_POR_DIA <
      MAXIMO_DIAS_RECAUDACION,
    { message: `El rango no puede superar ${MAXIMO_DIAS_RECAUDACION} días.`, path: ["endDate"] },
  );

export type RecaudacionQueryDTO = z.infer<typeof recaudacionQuerySchema>;
```

La comparación de cadenas `YYYY-MM-DD` es válida porque el formato ya se validó. Los `refine` del objeto corren solo si los campos pasaron (comportamiento de Zod 4); si el implementador observa lo contrario, se reemplazan por un `superRefine` que lo controle.

Respuesta 200:

```json
{
  "periodo": { "desde": "2026-12-01", "hasta": "2026-12-31" },
  "total": { "enLinea": 7500, "enLugar": 17500, "devuelto": 0, "neto": 25000 },
  "porDia": [
    { "fecha": "2026-12-01", "enLinea": 0, "enLugar": 0, "devuelto": 0, "neto": 0 },
    { "fecha": "2026-12-02", "enLinea": 7500, "enLugar": 0, "devuelto": 0, "neto": 7500 }
  ]
}
```

`total` es un objeto con el mismo desglose que cada día (precisa el "`{ total, porDia }`" de la propuesta): la tarjeta muestra el neto y el desglose sin recalcular en el cliente.

Reservas anteriores: su aporte se reparte en las mismas columnas, `enLinea = min(cobradoOnline(pagos), aporte)` y `enLugar = aporte - enLinea`. Con seña, el aporte son los pagos (todo en línea); sin seña, el `totalPrice` (en línea si hay un pago válido de ese monto, en el lugar si no). Así no hace falta una cuarta columna.

**Motivo**: un `porDia` denso simplifica el cliente (no hay huecos que reconstruir) y con 31 días como máximo pesa poco; el rango invertido es un error del cliente y no un período vacío.

### D8. Agrupado por día

**Elección**:

```ts
// recaudacionPorFecha.ts
export type TipoDeMovimiento = "EN_LINEA" | "EN_LUGAR" | "DEVOLUCION";

export interface Movimiento {
  /** Instante real. */
  instante: Date;
  tipo: TipoDeMovimiento;
  monto: Prisma.Decimal;
}

export interface MontosDelDia { enLinea: number; enLugar: number; devuelto: number; neto: number }
export interface RecaudacionDelDia extends MontosDelDia { fecha: string }
export interface RecaudacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: MontosDelDia;
  porDia: RecaudacionDelDia[];
}

/** Días del calendario del negocio entre desde y hasta, ambos incluidos (cadenas YYYY-MM-DD). */
export const diasDelRango = (desde: string, hasta: string): string[];

/** +monto el día del pago y -monto el día de la devolución; un pago no válido no produce nada. */
export const movimientosDePago = (pago: PagoDelLibro): Movimiento[];

/** El saldo cubierto: totalPrice menos lo cobrado en línea vigente, nunca negativo. */
export const movimientoDeCobroEnLugar = (reserva: ReservaCobradaEnLugar): Movimiento | null;

/** Aporte del criterio anterior en el createdAt de la reserva, repartido en línea y en el lugar. */
export const movimientosDeReservaAnterior = (reserva: ReservaAnteriorConPagos): Movimiento[];

/** Agrupa por fechaDelNegocio(instante); descarta los movimientos fuera del rango y los de monto 0. */
export const agruparPorDia = (movimientos: Movimiento[], desde: string, hasta: string): RecaudacionPorFecha;
```

- `diasDelRango` trabaja con fechas de calendario (`Date.UTC` y suma de días sobre la cadena), sin instantes: no depende de la zona del servidor.
- `movimientosDePago` produce siempre los dos eventos si existen; `agruparPorDia` descarta el que cae fuera del rango. Así, un pago de noviembre devuelto en diciembre resta en diciembre sin sumar.
- Cada día suma con `Prisma.Decimal` y convierte a número al final.

**Motivo**: el filtro por rango vive en un solo lugar (el día del negocio) y las funciones son triviales de probar en los bordes (21:00 a 24:00 del último día del mes).

### D9. `cobradoEnLugarEn` fijo al cambiar el medio (pedido 7)

**Elección**: en `registrarCobroEnLugar` (`booking.service.ts:404-409`):

```ts
registrada: await transaccion.booking.update({
  where: { id: idReserva },
  // El instante es el del primer registro: cambiar el medio no lo mueve de día (PAG-031).
  data: esCobroNuevo
    ? { medioCobroLugar: medio, cobradoEnLugarEn: new Date() }
    : { medioCobroLugar: medio },
  include: incluirParaVistaAdmin,
}),
```

Se actualiza el comentario de la función (`:366-370`, "se renueva también al cambiar el medio"). El CHECK `bookings_cobro_en_lugar_coherente` sigue cumpliéndose: en el cambio de medio ambos campos ya son no nulos.

Prueba (TDD, RED primero): en `backend/tests/cobroEnLugar.test.ts`, la prueba "cambia el medio con un instante nuevo..." (`:320-342`) pasa a "cambia el medio conservando el instante del cobro..." y su aserción de `:336-338` cambia a `expect(despues.cobradoEnLugarEn).toEqual(primero.cobradoEnLugarEn)`. Falla con el código actual (el instante es posterior) y pasa con el cambio. Se agrega un caso: borrar y volver a registrar fija un instante nuevo, posterior al primero.

PAG-031 queda: "Cambiar el medio NO DEBE crear un segundo cobro, alterar el monto cubierto ni cambiar el instante del cobro, que es el de su registro. Solo un registro nuevo, después de borrar el cobro, fija un instante nuevo." El escenario "Cambiar el medio" termina en "con medio `MERCADOPAGO` y el instante del registro original".

### D10. Índices (punto abierto 7)

**Elección**: sin índices nuevos ni migración.

- La consulta 1 recorre `booking_payments` (un pago por reserva pagada, como mucho unos pocos) unida a `bookings` por clave primaria; la 2 y la 3 filtran `bookings` por `negocio_id`, que ya tiene `@@index([negocioId, startTime])` (`schema.prisma:287`) como prefijo.
- El volumen de un negocio (decenas de reservas por día) no justifica el costo de una migración con restricciones manuales a revisar (skill `prisma-migraciones`).
- Candidatos documentados para `despliegue` si el volumen crece: `booking_payments(created_at)`, `booking_payments(refunded_at)`, `bookings(negocio_id, cobrado_en_lugar_en)` y `bookings(negocio_id, created_at)` (este también ayuda a `getMetrics`).

### D11. Filtros de "Todas las reservas" (pedido 9; punto abierto 6)

**Elección**:

```ts
// booking.dto.ts
const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "El mes debe tener el formato YYYY-MM");

export const listadoAdminSchema = z
  .object({ date: fechaSchema.optional(), month: mesSchema.optional() })
  .refine((q) => !(q.date && q.month), {
    message: "Usá date o month, no los dos a la vez.",
    path: ["month"],
  });

export type ListadoAdminDTO = z.infer<typeof listadoAdminSchema>;
```

- `date` y `month` juntos: 400 (sin precedencia: un pedido ambiguo es un error del cliente).
- Un parámetro repetido (`?date=a&date=b`) llega como arreglo y falla el `string`: 400.
- Rango sobre `startTime` en UTC directo, como la agenda (`booking.service.ts:293-294`), porque `startTime` es hora de reloj rotulada UTC. Función pura `rangoDelListado(filtro)` en `bookings/filtrosReserva.ts`:
  - `date`: `gte YYYY-MM-DDT00:00:00.000Z`, `lte YYYY-MM-DDT23:59:59.999Z`.
  - `month`: `gte YYYY-MM-01T00:00:00.000Z`, `lt` el día 1 del mes siguiente (`Date.UTC(anio, mes, 1)`, que pasa de diciembre a enero).
  - Sin parámetros: `undefined` (sin filtro de fecha).
- `getAllBookingsForAdmin(idNegocio, filtro: ListadoAdminDTO = {})` agrega `startTime: rango` al `where` solo si hay rango; conserva `negocioId`, el orden descendente y todos los estados (incluidas `EXPIRED`, ADM-008). Sin paginación.
- El controlador `getAllAdmin` (`booking.controller.ts:98-108`) valida `listadoAdminSchema.parse(req.query)`.

Frontend: componente `FiltroReservas` en la pestaña con tres modos ("Todas", "Día", "Mes"): `CampoFecha` para el día (valor inicial: hoy del negocio) y `SelectorMes` para el mes (inicial: mes en curso, sin máximo porque hay turnos futuros). Al abrir la pestaña el modo es "Todas" (sin parámetros, decisión 8 y ADM-013 actuales). Mensaje vacío según el modo: "No hay reservas registradas en el sistema." (todas, el texto actual), "No hay reservas para este día." y "No hay reservas para este mes.".

### D12. `CampoFecha` (pedido 8)

**Elección**: `frontend/src/components/CampoFecha.tsx`.

```tsx
interface CampoFechaProps {
  valor: string;                      // YYYY-MM-DD
  onCambio: (valor: string) => void;
  etiqueta: string;                   // aria-label del campo
  id?: string;
  className?: string;
}
```

- `<input type="date">` con la clase `[color-scheme:dark]` (propiedad arbitraria de Tailwind: el navegador pinta los controles nativos y el calendario en oscuro) y `[&::-webkit-calendar-picker-indicator]:hidden` para no duplicar el icono en Chromium y Safari.
- Botón `type="button"` con el icono `Calendar` de lucide y `aria-label="Abrir calendario"`, que abre el selector:

```ts
const abrirCalendario = () => {
  const campo = referencia.current;
  if (!campo) return;
  try {
    campo.showPicker(); // requiere activación del usuario: el clic la da
  } catch {
    campo.focus(); // navegador sin soporte o bloqueo: queda el teclado
  }
};
```

- Verificación de soporte: Context7 no estuvo disponible en esta sesión, así que no se pudo verificar la utilidad `scheme-dark` de Tailwind 4.3 ni la tabla de soporte de `showPicker()`. Por eso se usa la propiedad arbitraria `[color-scheme:dark]`, que no depende de una utilidad con nombre, y `showPicker()` va en `try/catch` con `focus()` como respaldo. Si en la implementación se confirma `scheme-dark`, es un reemplazo equivalente. El guion G1 confirma el comportamiento en Chromium y Firefox.
- Reemplaza los dos usos: `AdminDashboard.tsx:1067-1075` (el `onChange` actual pone `setLoadingDaily(true)` antes de `setSelectedDate`: se conserva dentro de `onCambio`) y `BookingsPage.tsx:437-442` (solo el campo).

**Alternativas descartadas**: un selector de fecha de terceros (dependencia nueva para un problema de estilo); dejar el indicador nativo con `color-scheme` y sin botón (contradice la decisión 10).

### D13. Grilla simétrica (pedido 8)

**Elección**: en `AdminDashboard.tsx:1104-1253`:

- Constantes en `utils/canchasPanel.ts`: `ANCHO_COLUMNA_HORARIO = 96` (el `w-24` actual), `ANCHO_MINIMO_CANCHA = 176` y `anchoMinimoDeLaGrilla(cantidad) = ANCHO_COLUMNA_HORARIO + cantidad * ANCHO_MINIMO_CANCHA`.
- `<table className="w-full table-fixed border-separate border-spacing-0 text-left" style={{ minWidth: anchoMinimoDeLaGrilla(columnas.length) }}>` dentro del contenedor `overflow-x-auto` existente. Se quita `min-w-[700px]`.
- `<colgroup>` con `<col style={{ width: ANCHO_COLUMNA_HORARIO }} />` y un `<col />` sin ancho por cancha: con `table-fixed`, las columnas sin ancho se reparten el resto por igual, y el `minWidth` garantiza el mínimo de cada una.
- Columna del horario (encabezado y celdas): `sticky left-0 z-10 bg-slate-900` (fondo propio para que el contenido no se vea debajo al desplazar).
- `border-separate` porque con `border-collapse` los bordes de una celda `sticky` se desplazan con la tabla. Consecuencia: los bordes de `tr` y `divide-y` del `tbody` (`:1129`) no se dibujan en ese modelo; pasan a las celdas (`border-b border-slate-800/60` en cada `td` y `th`).
- Celdas con `min-w-0`; el nombre de la cancha en el encabezado con `truncate block` y `title={c.name}`; el nombre del jugador pierde `max-w-[110px]` (`:1157`) y pasa a `truncate min-w-0`.

**Motivo**: es la forma estándar de una tabla de columnas iguales con primera columna fija; sin `table-fixed`, el algoritmo automático reparte por contenido (la causa del defecto).

### D14. Selector de mes (pedido 8)

**Elección**:

- `frontend/src/utils/meses.ts` (funciones puras, fuera del archivo del componente por `react-refresh`): `mesDelNegocio(instante): string` (`YYYY-MM`, con `fechaDelNegocio`), `desplazarMes(mes, delta)`, `rangoDelMes(mes): { startDate, endDate }` (último día con `Date.UTC(anio, mes, 0)`, como `AdminDashboard.tsx:423-425`) y `etiquetaDelMes(mes)` con `Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })` sobre `Date.UTC(anio, mes - 1, 1)` ("diciembre de 2026").
- `frontend/src/components/SelectorMes.tsx`: `{ mes, onCambio, maximo?, deshabilitado? }`; flecha anterior, etiqueta con `aria-live="polite"` y flecha siguiente (deshabilitada si `mes === maximo`), botones `type="button"` con `aria-label` "Mes anterior" y "Mes siguiente".
- En el resumen, `maximo` es el mes en curso del negocio (no hay ingresos futuros); en "Todas las reservas" no hay máximo.

### D15. Resumen del mes y refresco (pedido 8)

**Elección**: contenedor `frontend/src/components/ResumenDelMes.tsx` con la misma forma que `SeccionPoliticaCobro` (`AdminDashboard.tsx:1047`, prop `versionConexion`):

```tsx
interface ResumenDelMesProps {
  /** Cambia tras una acción del dueño que mueve dinero o estados: se vuelve a pedir sin indicador de carga. */
  version: number;
}
```

- Estado propio: `mes` (inicial `mesDelNegocio(new Date())`), `metricas: MetricsSummary | null`, `recaudacion: RecaudacionPorFecha | null`, `cargando` y `error`.
- Un efecto con dependencias `[mes, version]` pide juntos `GET /admin/metrics` y `GET /admin/recaudacion` con `rangoDelMes(mes)`, con la bandera `isMounted` del patrón actual. `cargando` se pone en verdadero en el manejador de `SelectorMes` (antes de `setMes`), nunca en el cuerpo del efecto (regla de AGENTS.md); el refresco por `version` es silencioso y conserva los valores mostrados.
- Tres tarjetas: "Recaudación" (neto de `recaudacion.total`, con el desglose "En línea", "En el lugar" y "Devuelto" debajo), "Reservas confirmadas" y "Reservas canceladas" (de `metricas`, por `createdAt`, decisión 6), con el `SelectorMes` encima.
- Lista "Por día" (presentacional, `components/RecaudacionPorDia.tsx`): solo los días con algún movimiento, del más reciente al más antiguo, con fecha ("lun 7 dic"), neto y desglose; aclaración fija: "Una misma reserva puede sumar en dos días: la seña el día del pago y el saldo el día del cobro. Las devoluciones restan el día en que se hacen." Vacía: "No hubo ingresos en este mes."
- Nota (fase 5b, 2026-12-12): las tres tarjetas y cada día de "Por día" usan `components/TarjetaEstadistica.tsx` (fila de ícono, etiqueta y valor, y desglose debajo; grilla `items-stretch`), y "Por día" pasa de lista a grilla de tarjetas (1, 2 y 3 columnas). Lo anterior sobre la forma de la lista queda superado; el contenido y el orden no cambian.
- Nota (fase 5c, 2026-12-12): la lista "Por día" y `RecaudacionPorDia.tsx` se quitan. Nuevo `components/EstadisticasDelPeriodo.tsx` (`inicio`, `fin`, `titulo?`, `version`): concentra la carga de `GET /admin/metrics` y `GET /admin/recaudacion` y las tres tarjetas, sin estado de carga propio (`cargando` se deriva de si los datos son del período pedido, así que el efecto no activa estado de forma síncrona). `ResumenDelMes` lo reutiliza para el mes y se muestra también encima de la grilla del día (`selectedDate`) y en "Todas las Reservas" según el filtro (`periodoDelFiltro`, nada en "Todas"). Sin cambios en el backend. Lo anterior sobre la lista "Por día" (forma, aclaración y mensaje vacío) queda superado.
- Carga: "..." en las tarjetas mientras `cargando`. Error: "No se pudo cargar el resumen." con un botón "Reintentar" (sube una versión interna), sin borrar valores anteriores, y el error en la consola.
- `AdminDashboard.tsx`: se quitan `metrics`, `loadingMetrics`, `MetricsSummary` (pasa a `types/index.ts`) y el bloque `:997-1043`; la carga de complejos (`:416-460`) queda sola (resuelve la observación 12: un fallo de métricas ya no vacía las canchas). Estado nuevo `versionResumen` y `refrescarResumen = () => setVersionResumen((v) => v + 1)`, llamado tras una respuesta correcta de: registrar, cambiar o borrar el cobro (`aplicarCambioDeCobro`, `:645-647`), cambio de estado en la grilla (marcar o desmarcar jugado, cancelar; `:699-701`), cancelación desde el historial (`:875-893`, reemplaza el ajuste local de las tarjetas, que puede ser de otro mes), reembolso de un pago (`:614-623`, cambia lo devuelto) y alta de un turno manual (`:725-733`, cambia las confirmadas).

**Alternativas descartadas**: mantener el estado en `AdminDashboard` (suma ~150 líneas a un archivo ya enorme); ajustes locales de los contadores (fallan cuando la reserva es de otro mes, observación 11).

## Flujo de datos

```
Dueño (panel)                         Backend                                 Base
─────────────                         ───────                                 ────
SelectorMes ─ mes ─▶ ResumenDelMes
                     │  GET /admin/metrics?startDate&endDate ─▶ getMetrics ─▶ bookings (createdAt)
                     └─ GET /admin/recaudacion?startDate&endDate
                                        │
                          recaudacionQuerySchema (400)
                                        │
                          AdminService.obtenerRecaudacion
                            $transaction RepeatableRead ─────────▶ 1 booking_payments (libro)
                                                         ─────────▶ 2 bookings (cobro en el lugar)
                                                         ─────────▶ 3 bookings (anteriores)
                                        │
                          recaudacionPorFecha (puro)
                            filas → movimientos (instante real)
                            fechaDelNegocio(instante) → día
                            agruparPorDia (denso, ascendente)
                                        │
                     ◀──── { periodo, total, porDia }

Acción del dueño (cobro, estado, reembolso, alta) ─ 200 ─▶ refrescarResumen() ─▶ version + 1 ─▶ nueva carga
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `frontend/src/components/CampoFecha.tsx` | Crear | T1 | Campo de fecha con `color-scheme` oscuro y botón con `showPicker()` |
| `frontend/src/components/SelectorMes.tsx` | Crear | T1 | Flechas y etiqueta del mes |
| `frontend/src/utils/meses.ts` | Crear | T1 | `mesDelNegocio`, `desplazarMes`, `rangoDelMes`, `etiquetaDelMes` |
| `frontend/src/utils/canchasPanel.ts` | Modificar | T1 | Anchos de la grilla |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T1, T2b, T3 | Grilla y `CampoFecha` (T1); `ResumenDelMes` y refresco (T2b); filtros (T3) |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | T1 | Solo el campo de fecha |
| `backend/src/core/tiempo/horaNegocio.ts` | Modificar | T2a1 | `fechaDelNegocio` |
| `backend/src/modules/admin/recaudacion.ts` | Modificar | T2a1 | Exporta `recaudacionAnterior` y `esReservaAnterior` |
| `backend/src/modules/admin/recaudacionPorFecha.ts` | Crear | T2a1 | Movimientos y agrupado por día |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | T2a1, T3 | Instante fijo al cambiar el medio; filtro del listado |
| `backend/src/modules/admin/admin.dto.ts`, `admin.controller.ts`, `admin.routes.ts`, `admin.service.ts` | Modificar | T2a2 | Endpoint `/admin/recaudacion` |
| `frontend/src/components/ResumenDelMes.tsx`, `RecaudacionPorDia.tsx` | Crear | T2b | Tarjetas, selector y lista por día |
| `frontend/src/types/index.ts` | Modificar | T2b | `MetricsSummary`, `MontosDelDia`, `RecaudacionDelDia`, `RecaudacionPorFecha` |
| `backend/src/modules/bookings/booking.dto.ts`, `booking.controller.ts`, `filtrosReserva.ts` | Modificar | T3 | `listadoAdminSchema` y `rangoDelListado` |
| `frontend/src/components/FiltroReservas.tsx` | Crear | T3 | Modos "Todas", "Día" y "Mes" |
| `backend/tests/recaudacionPorFecha.test.ts` | Crear | T2a1 | Unitaria |
| `backend/tests/horaNegocio.test.ts` | Modificar | T2a1 | Casos de `fechaDelNegocio` |
| `backend/tests/cobroEnLugar.test.ts` | Modificar | T2a1 | Instante conservado (con base) |
| `backend/tests/recaudacionRutas.test.ts` | Crear | T2a2 | Con base; se agrega a `tests/clasificacion/archivosConBase.ts` |
| `backend/tests/listadoAdmin.test.ts` | Crear | T3 | Unitaria: esquema y `rangoDelListado` |
| `backend/tests/listadoAdminFiltros.test.ts` | Crear | T3 | Con base; se agrega a `archivosConBase.ts`. No se toca `rutasAdminReservas.test.ts` (no es UTF-8 válido, observación 2) |

## Estrategia de pruebas (pedido 10)

TDD estricto en el backend: RED observado antes de cada implementación, GREEN y REFACTOR; `npm run test:unit` para iterar y `npm test` contra `reservas_prueba` para lo que usa la base. Como ya pasó en T1c de `politica-cobro`, los 401 y 403 de una ruta de `admin` pasan antes de que exista (`router.use(soloDueno)`) y no cuentan como RED.

| Tramo | Capa | Qué se prueba | Cómo |
|---|---|---|---|
| T2a1 | Unitaria (`horaNegocio.test.ts`) | `fechaDelNegocio`: `2026-09-01T02:59:59.999Z` es `2026-08-31`; `2026-09-01T03:00:00.000Z` es `2026-09-01`; fin de año | Funciones puras |
| T2a1 | Unitaria (`recaudacionPorFecha.test.ts`) | `diasDelRango` (febrero de 28 y de 29 días, diciembre a enero, un solo día); pago en el rango suma el día del pago; seña pagada a las 22:00 del 31 (01:00Z del 1) cae el 31; pago y devolución el mismo día dan neto 0; pago fuera del rango devuelto dentro resta sin sumar; pago no válido devuelto no suma ni resta; cobro en el lugar de 1000 con seña de 300 aporta 700 y sin pagos 1000; anterior sin seña `CONFIRMED` aporta el total en el lugar; anterior con seña aporta los pagos en línea; anterior `COMPLETED` aporta 0; anterior sin seña con pago del total aporta en línea; día con neto negativo; `total` igual a la suma de `porDia`; `porDia` denso y ascendente | Funciones puras con `Prisma.Decimal` |
| T2a1 | Base (`cobroEnLugar.test.ts`) | Cambiar el medio conserva `cobradoEnLugarEn`; borrar y volver a registrar fija un instante posterior | Se cambia la prueba existente (RED) y se agrega una |
| T2a2 | Base (`recaudacionRutas.test.ts`) | 400: formato, fecha inexistente, falta un parámetro, rango invertido, 32 días; 401 y 403; aislamiento (pagos, cobros y anteriores del negocio B no aparecen para A); sin doble conteo (anterior con pago válido cuenta una vez, por `createdAt`; anterior con cobro registrado cuenta por el libro y no por `createdAt`); seña de una `CANCELLED` sin devolver suma y su cobro en el lugar no; `DUPLICATE_PAYMENT` y `AMOUNT_MISMATCH` devueltos no restan; borde del mes por `createdAt` del pago; `porDia` con un elemento por día; una seña pagada en un mes por un turno del siguiente suma en el mes del pago | Negocios propios con `crearNegocioDePrueba`; filas con `createdAt`, `refundedAt` y `cobradoEnLugarEn` fijados a mano en fechas lejanas (2031) |
| T3 | Unitaria (`listadoAdmin.test.ts`) | `listadoAdminSchema`: `date` y `month` juntos, mes `2026-13`, fecha inexistente, parámetro repetido; `rangoDelListado`: día, mes de 29 días (`2028-02`), diciembre a enero, sin filtro | Funciones puras |
| T3 | Base (`listadoAdminFiltros.test.ts`) | `?date=` devuelve solo los turnos de ese día, incluido el de las 23:00; `?month=` devuelve los del mes y no los del 1 del siguiente; ambos o inválidos, 400; sin parámetros, todas (incluidas `EXPIRED`) en orden descendente; aislamiento entre negocios | Contra `reservas_prueba` |
| T1, T2b, T3 | Frontend | Sin pruebas automáticas hasta `calidad-ci` | `npm run lint`, `npm run build` y guiones |

`metricasAdmin.test.ts` y `recaudacion.test.ts` no cambian; deben seguir en verde (prueba de no regresión del criterio por `createdAt`).

### Guiones en el navegador

Backend en 3100 contra `reservas_prueba` y `vite preview` en 4173 compilado con `VITE_API_URL=http://localhost:3100/api/v1` (volver a compilar sin ella al terminar), sin tocar los servidores abiertos.

- **G1 (T1, `CampoFecha`)**: en Chromium y en Firefox, el icono se ve sobre el fondo oscuro, el botón abre el calendario, el calendario es oscuro, escribir la fecha con el teclado funciona y cambiar la fecha recarga la grilla. Lo mismo en "Mis reservas". Revisar que Firefox no muestre dos iconos.
- **G2 (T1, grilla)**: con 2, 6 y 12 canchas (una inactiva con reserva), las columnas tienen el mismo ancho, el horario queda fijo al desplazar en horizontal, los nombres largos se recortan con el texto completo en el `title`, y el ancho de 375 px permite desplazarse.
- **G3 (T2b, resumen)**: cambiar de mes con las flechas actualiza las tres tarjetas y la lista; la flecha siguiente se deshabilita en el mes en curso; registrar un cobro, cambiar el medio, borrarlo, marcar y desmarcar jugado, cancelar desde la grilla y desde el historial, reembolsar y cargar un turno manual actualizan las tarjetas sin recargar; con el backend detenido aparece "No se pudo cargar el resumen." y "Reintentar" funciona.
- **G4 (T2b, días)**: una reserva con seña pagada un día y saldo cobrado otro aparece en los dos días con la aclaración; un mes sin ingresos muestra "No hubo ingresos en este mes.".
- **G5 (T3, filtros)**: "Todas" lista lo mismo que antes; "Día" con `CampoFecha` y "Mes" con `SelectorMes` filtran por la fecha del turno, incluidos los meses futuros; los mensajes vacíos corresponden a cada modo.
- **G6 (usuario, con ngrok y el vendedor de prueba)**: pago de una seña, devolución en otro día y cobro en el lugar en un tercer día; cada monto cae en su día.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El control de acceso del endpoint nuevo reutiliza `soloDueno` y el aislamiento multi-tenant se cubre con pruebas (D7, T2a2 y T3).

## Migración y despliegue

Sin migración ni relleno de datos. Cada tramo es un commit independiente en `desarrollo`; la reversa es la de la propuesta. `metricasAdmin.test.ts` no cambia.

## Plan de tramos (pedido 10)

| Tramo | Contenido | Depende de | Specs | Líneas aprox. |
|---|---|---|---|---|
| T1 | `CampoFecha`, `SelectorMes`, `utils/meses.ts`, grilla simétrica, reemplazo de los dos campos | — | ADM-012 | ~250 |
| T2a1 | `fechaDelNegocio`, `recaudacionPorFecha.ts`, exportes de `recaudacion.ts`, instante fijo al cambiar el medio, con sus pruebas | — | PAG-031 | ~380 |
| T2a2 | Consultas de `obtenerRecaudacion`, dto, controlador y ruta, pruebas con base | T2a1 | ADM-004, ADM-005, ADM-006 y el requisito nuevo de la recaudación por fecha de ingreso | ~350 |
| T2b | `ResumenDelMes`, `RecaudacionPorDia`, tipos, refresco tras acciones, carga de complejos separada | T1, T2a2 | ADM-011, ADM-014; observaciones 5, 6, 11 y 12 | ~330 |
| T3 | `listadoAdminSchema`, `rangoDelListado`, filtro del servicio, pruebas, `FiltroReservas` | T1 | ADM-008, ADM-013 | ~300 |
| Total | | | | ~1.600 |

Orden: T1, T2a1, T2a2, T2b y T3. T3 solo depende de T1 y puede ir antes de T2b si conviene. El total supera la estimación de la propuesta (~1.100 a 1.200) por las pruebas de base de T2a2 y T3 y por mover `SelectorMes` a T1; ningún tramo pasa de 400 líneas, así que no hace falta `size:exception`. T2a1 es el más ajustado: si se pasa, la prueba del instante conservado (D9) va en un commit propio antes del módulo.

Nota para la fase de specs: además de lo que lista la propuesta, cambian ADM-014 (la cancelación desde el historial ya no ajusta las tarjetas localmente: las vuelve a pedir) y la observación 12 (carga de complejos separada).

## Preguntas abiertas

- [x] Frontera entre fuentes, devoluciones, saldo con pagos devueltos, pagos de `PENDING` o `EXPIRED`, `totalRevenueARS`, forma de la API, índices, filtros y `CampoFecha`: resueltos en D2 a D14.
- [ ] Pregunta para el usuario (no bloquea T1, T2a1 ni T3): cancelar una reserva que ya tenía el cobro en el lugar registrado hace que ese dinero deje de sumar en el día en que se cobró, porque la decisión 3 exige `CONFIRMED` o `COMPLETED`; un mes ya visto puede bajar. Recomendación: mantenerlo, porque cancelar después de cobrar en la cancha implica devolver el efectivo, que el sistema no registra, y es coherente con la decisión 3. La alternativa (sumarlo siempre) requiere modelar la devolución del efectivo.
- [ ] Verificar en la implementación (sin Context7 en esta sesión): la utilidad `scheme-dark` de Tailwind 4.3 y el soporte de `showPicker()`; el diseño no depende de ninguno de los dos (D12).
