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

## Fase 5d: tablero de estadísticas (2026-12-12)

Alcance agregado por decisión del usuario el 2026-12-12, dentro de este cambio (no es un cambio nuevo). Pedido: una sección de estadísticas delante de "Grilla del Día", con resúmenes y gráficos completos, entendibles y profesionales, todos gobernados por un único filtro; al elegir un día se calculan también las cifras de su mes. Base verificada: `desarrollo` en `7173894` (fase 5c commiteada), con `frontend/src/components/CampoFecha.tsx` modificado sin commitear.

### Enfoque técnico de la fase

1. **Pestaña propia, un solo filtro.** Pestaña "Estadísticas", primera de la barra (`AdminDashboard.tsx:928-973`), con un filtro de período (día o mes) que gobierna todos los bloques.
2. **Dinero por fecha de ingreso, turnos por fecha del turno.** La recaudación sale de `GET /admin/recaudacion` (ADM-026, ya existe). La ocupación, los horarios y los estados de los turnos salen de un endpoint nuevo, `GET /admin/ocupacion`, agrupado por `startTime` (hora de reloj del negocio con rótulo UTC). Cada bloque declara su criterio en pantalla.
3. **Mes como unidad de consulta.** El tablero siempre pide el mes del filtro (máximo 31 días, cabe en ambos endpoints); las cifras de un día se toman de `porDia` del mes, sin pedidos extra.
4. **Gráficos en SVG propio**, sin dependencias nuevas, con alternativa en tabla y resumen textual.
5. **Backend con TDD estricto primero**, como en T2a1 y T2a2: módulo puro y luego endpoint con pruebas de base.

### D16. Pestaña "Estadísticas" (ubicación y nombre)

**Elección**: una quinta pestaña, `"estadisticas"`, primera en la barra, con el rótulo "Estadísticas" y un ícono de gráfico de barras de lucide (el nombre exacto se verifica en la implementación: en lucide 1.x el ícono histórico `BarChart3` puede figurar como `ChartColumn`). El tipo de `activeTab` (`AdminDashboard.tsx:318-319`) suma el valor. La pestaña inicial sigue siendo `"grid"` hasta que el usuario decida lo contrario (pregunta P3); la vuelta de Mercado Pago sigue abriendo `"mercadopago"` (ADM-022).

**Alternativas descartadas**: rótulo "Dashboard" (la regla del proyecto exige español; "Estadísticas" es el término que ya usa el panel, ADM-035); tablero sobre las pestañas en lugar del resumen del mes (vuelve a duplicar el contenido en todas las pestañas, lo que G5 y G8 ya marcaron como confuso).

**Motivo**: el pedido es "por delante de Grilla del Día"; una pestaña propia aísla la carga (solo se pide al abrirla) y no agrega peso a las pestañas operativas.

### D17. Filtro único del tablero

**Elección**:

- Tipo `FiltroDePeriodo = Exclude<FiltroReservas, { modo: "todas" }>` en `utils/filtroReservas.ts` (día `{ modo: "dia", fecha }` o mes `{ modo: "mes", mes }`).
- Se reutiliza el componente `FiltroReservas` con una prop nueva `modos?: ModoFiltroReservas[]` (por defecto los tres actuales; el tablero pasa `["dia", "mes"]`) y una `etiqueta` del grupo, para no clonar el control. `filtroInicialDelModo` y `periodoDelFiltro` se reutilizan sin cambios.
- El estado `filtroTablero` vive en `AdminDashboard` (se conserva al cambiar de pestaña); valor inicial: "Día" con la fecha actual del negocio (`fechaDelNegocio(new Date())`).
- Semántica: con "Día" el tablero muestra el bloque del día y el bloque del mes al que pertenece ese día (`fecha.slice(0, 7)`); con "Mes", solo el bloque del mes. Cambiar el día a otro mes cambia el mes del tablero.
- Sin máximo: los meses futuros se pueden elegir porque tienen turnos reservados (la recaudación será 0).

**Alternativas descartadas**: un control propio con selector de rango libre (un rango arbitrario no tiene mes al que pertenecer ni comparación natural, y el backend limita a 31 días); `SelectorMes` y `CampoFecha` sueltos sin modo (dos controles que compiten por el mismo período).

### D18. Origen de cada dato

| Dato del tablero | Criterio de fecha | Fuente | Pedido |
|---|---|---|---|
| Recaudación del mes (neto, en línea, en el lugar, devuelto) | Fecha de ingreso (ADM-026) | `GET /admin/recaudacion` del mes, `total` | 1 |
| Recaudación del día y por día del mes | Fecha de ingreso | El mismo pedido, `porDia` | — |
| Turnos, horas reservadas y ocupación del mes y del día | Fecha del turno (`startTime`) | `GET /admin/ocupacion` del mes (nuevo, D19), `total` y `porDia` | 2 |
| Turnos por estado, por cancha, por hora y por día de la semana | Fecha del turno | El mismo pedido | — |
| Comparación con el mes anterior | Igual que cada dato | `GET /admin/recaudacion` y `GET /admin/ocupacion` del período anterior (D24) | 3 y 4 |

- Pedidos en paralelo: 1 y 2 son obligatorios (si alguno falla, error del tablero); 3 y 4 son opcionales (`Promise.allSettled`: si fallan, las tarjetas se muestran sin comparación).
- `GET /admin/metrics` no se usa en el tablero si P1 se resuelve como se recomienda (D21). Si el usuario prefiere conservar el criterio por creación, se suman `GET /admin/metrics` del mes y del día (dos pedidos más) y las tarjetas de conteo muestran "por fecha de creación".

**Por qué hace falta un endpoint nuevo**: `/admin/metrics` agrupa por `createdAt` (ADM-004) y devuelve `details` sin `courtId` ni `endTime`; armar la ocupación desde ahí mezclaría "reservas creadas en el período" con "turnos del período" (un turno de enero reservado en diciembre caería en diciembre) y obligaría a bajar el detalle de cada reserva al navegador. `/admin/recaudacion` no conoce turnos. Agregar en el servidor mantiene la regla de pertenencia y la hora del negocio en un único lugar.

### D19. Contrato de `GET /api/v1/admin/ocupacion`

| Aspecto | Decisión |
|---|---|
| Ruta | `router.get("/ocupacion", controller.obtenerOcupacion)` en `admin.routes.ts`, detrás de `router.use(soloDueno)` (`:9`); negocio desde `obtenerIdNegocio(req)`; sin identificadores del cliente |
| Parámetros | `startDate` y `endDate` con las mismas reglas que ADM-026: obligatorios, `YYYY-MM-DD` existente, rango invertido 400, más de 31 días 400. Se reutiliza el esquema: `recaudacionQuerySchema` pasa a llamarse `periodoAcotadoQuerySchema` y `recaudacionQuerySchema` queda como alias exportado (sin tocar el controlador de recaudación ni sus pruebas) |
| Rango | Sobre `startTime` en UTC directo (`startDate T00:00:00.000Z` a `endDate T23:59:59.999Z`), como la agenda y `rangoDelListado` (`filtrosReserva.ts:31-47`), porque `startTime` es hora de reloj del negocio |
| Reservas que cuentan | `filtroNoVencida(ahora)` (`filtrosReserva.ts:22-25`): sin `EXPIRED` ni `PENDING` vencidas sin barrer, como las métricas |
| Turno ocupado | `CONFIRMED`, `COMPLETED` o `PENDING` vigente; `CANCELLED` solo suma en `estados.cancelados` |
| Agrupado | Día: `startTime.toISOString().slice(0, 10)`. Hora: `startTime.getUTCHours()`. Día de la semana: `getUTCDay()` de la fecha (0 = domingo). Minutos: `(endTime - startTime) / 60000`. Un turno que cruza de hora cuenta en su hora de inicio |
| Densidad | `porDia` denso y ascendente (reutiliza `diasDelRango` de `recaudacionPorFecha.ts`); `porHora` denso de 0 a 23; `porDiaSemana` denso de 0 a 6; `porCancha` con todas las canchas activas del negocio (aunque tengan 0) más las inactivas con algún turno en el período, ordenadas por nombre |
| Errores | 400 por validación (manejador común de `ZodError`), 401 sin token, 403 para `JUGADOR` y `SUPER_ADMIN`. No hay 404: la ruta no recibe identificadores |

```ts
// frontend/src/types/index.ts (y tipos equivalentes en backend/src/modules/admin/ocupacion.ts)
export interface EstadosDeTurnos {
  confirmados: number; // CONFIRMED
  jugados: number;     // COMPLETED
  pendientes: number;  // PENDING vigente
  cancelados: number;  // CANCELLED
}

export interface OcupacionDelDia {
  fecha: string;              // YYYY-MM-DD (hora de reloj del negocio)
  turnos: number;             // confirmados + jugados + pendientes
  minutosReservados: number;
  minutosEnHorario: number;   // numerador de la ocupación (ADM-038)
  minutosOfrecidos: number;   // capacidad del día (D20); 0 si el horario cierra a la hora que abre o antes
  estados: EstadosDeTurnos;
}

export interface OcupacionDeCancha {
  idCancha: string;
  nombre: string;
  activa: boolean;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  /** Capacidad del período (D20); null en una cancha inactiva. */
  minutosOfrecidos: number | null;
}

export interface OcupacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: {
    turnos: number;
    minutosReservados: number;          // de todas las canchas
    minutosEnHorario: number;           // solo turnos de canchas activas dentro de su horario (numerador de la ocupación)
    minutosOfrecidos: number;
    estados: EstadosDeTurnos;
  };
  porDia: OcupacionDelDia[];
  porCancha: OcupacionDeCancha[];
  porHora: { hora: number; turnos: number }[];       // 0 a 23
  porDiaSemana: { dia: number; turnos: number }[];   // 0 (domingo) a 6
}
```

Consultas de `AdminService.obtenerOcupacion(idNegocio, dto)`, en un `prisma.$transaction([...])` por lotes (una foto; no hace falta `RepeatableRead` porque no hay partición entre fuentes):

```ts
prisma.booking.findMany({
  where: { negocioId: idNegocio, startTime: rango, ...filtroNoVencida(ahora) },
  select: { courtId: true, startTime: true, endTime: true, status: true },
}),
prisma.court.findMany({
  where: { complex: { negocioId: idNegocio } },
  select: {
    id: true, name: true, isActive: true, createdAt: true,
    schedules: { select: { dayOfWeek: true, openTime: true, closeTime: true } },
  },
}),
```

La primera usa el índice existente `@@index([negocioId, startTime])` (`schema.prisma:287`). Tamaño de la respuesta: a lo sumo 31 + 24 + 7 filas más una por cancha; sin migración ni índices nuevos (D10 sigue vigente).

**Alternativas descartadas**: extender `/admin/metrics` con `?agrupar=` (rompe el criterio único por endpoint de la decisión 4 y las pruebas mockeadas de `metricasAdmin.test.ts`); extender `/admin/recaudacion` (mezcla fecha de ingreso con fecha del turno en una sola respuesta); `GROUP BY` en SQL (otra vez reglas de fecha fuera de TypeScript y sin pruebas puras, como se descartó en D1).

### D20. Módulo puro `admin/ocupacion.ts` y capacidad ofrecida

**Elección**: `backend/src/modules/admin/ocupacion.ts` (puro, sin Prisma Client), con:

```ts
export const minutosOfrecidosDelDia = (cancha: CanchaParaOcupacion, fecha: string): number | null;
export const agruparOcupacion = (
  turnos: TurnoParaOcupacion[],
  canchas: CanchaParaOcupacion[],
  desde: string,
  hasta: string,
): OcupacionPorFecha;
```

Capacidad (denominador de la ocupación), con la misma regla que ya usa la disponibilidad pública (`court.service.ts:86-91`): el horario de la cancha para ese día de la semana (`schedules`) o, si no tiene, de 08:00 a 23:00 en turnos de 60 minutos (900 minutos). Se toman las horas enteras de `openTime` y `closeTime` (`getUTCHours()`), igual que la disponibilidad.

- Cancha inactiva hoy: `minutosOfrecidos = null` y no suma al total ofrecido (no hay historial de activación).
- Cancha creada dentro del período: ofrece desde el día de `fechaDelNegocio(createdAt)`.
- Un horario que cierra a la misma hora que abre o antes de abrir ofrece 0 minutos ese día (nunca negativo ni nocturno).
- La ocupación del negocio es `minutosEnHorario / minutosOfrecidos` (no disponible si `minutosOfrecidos` es 0); los turnos de canchas inactivas y la parte de un turno fuera del horario no entran al numerador (si entraran, podría superar el 100 %).

*Ajustado el 2026-12-14 por ADM-038: `minutosEnHorario` y `minutosOfrecidos` en `porDia`, `porCancha` y `total`; se retira `minutosReservadosConCapacidad`.*

**Riesgo aceptado**: la regla de capacidad se repite en dos lugares (disponibilidad y ocupación). Se agrega un comentario cruzado en ambos y una prueba que fija la regla por defecto; el cambio N.º 13 (`horarios-por-cancha`) debe unificarlas. No se refactoriza `court.service.ts` en este cambio (fuera del dominio del cambio).

**Alternativas descartadas**: ocupación sin capacidad (solo horas absolutas; ver P2); capacidad desde las filas de la grilla (08:00 a 22:00, `ADM-012`), que no coincide con lo que la disponibilidad ofrece al público.

### D21. Criterio de los conteos de reservas en el tablero (pendiente de P1)

**Recomendación**: en el tablero, los conteos de turnos (confirmados, jugados, pendientes y cancelados) son por **fecha del turno** y salen de `/admin/ocupacion`. La decisión 6 (conteos por `createdAt`) sigue rigiendo las tarjetas existentes de ADM-011 y ADM-035 fuera del tablero.

**Motivo**: un tablero que muestra ocupación por cancha y por hora (fecha del turno) junto a "Confirmadas: 10" por fecha de creación da dos números distintos para la "misma" pregunta del dueño ("¿cuántos turnos tuve en diciembre?"). Con un único criterio por bloque, cada gráfico es coherente con sus tarjetas.

**Alternativa**: conservar la decisión 6 también en el tablero (dos pedidos más a `/admin/metrics`, D18) y rotular las tarjetas "Reservas creadas"; el gráfico de estados seguiría siendo por fecha del turno. Es decisión del usuario porque reabre parcialmente la decisión 6.

### D22. Librería de gráficos: SVG propio

**Elección**: componentes propios en SVG con Tailwind, sin dependencia nueva.

| Criterio | SVG propio | Recharts |
|---|---|---|
| React 19 | Sin riesgo (JSX plano) | Soporte declarado en la serie 3.x según la memoria del autor; la serie 2.x pedía ajustar `react-is`. **No verificado**: Context7 no estuvo disponible en esta sesión |
| Bundle | Unos pocos kB | Del orden de 100 kB o más comprimido por sus dependencias de d3 (estimación sin verificar) |
| Accesibilidad | Control total: `role="img"`, `<title>`, resumen y tabla propios | Mejoró con `accessibilityLayer`, pero el texto alternativo y la tabla igual hay que escribirlos |
| Estilo | Clases de Tailwind y la paleta del panel | Colores por props; tema oscuro a mano |
| Mantenimiento | Código propio sin pruebas automáticas en el frontend (riesgo) | Mantenido por terceros, más API que aprender y actualizar |
| Necesidad real | Columnas, barras horizontales y barra de composición | Sobra: zoom, brush y animaciones no se piden |

**Motivo**: los cuatro gráficos elegidos (D23) son barras, que en SVG son rectángulos con una escala lineal; el costo de una dependencia (bundle, compatibilidad, revisión de seguridad) no se justifica. El riesgo de código propio sin pruebas se acota con funciones puras de escala en `utils/graficos.ts`, que quedan listas para probarse cuando llegue `calidad-ci` (N.º 17).

**Alternativas descartadas**: Chart.js (canvas: sin estructura accesible); Nivo y visx (más pesadas o de más bajo nivel que lo necesario); Tremor (depende de Recharts). Si el usuario prefiere Recharts, la tarea 0 del tramo de frontend es verificar con Context7 o con la documentación oficial la versión compatible con React 19 y medir el bundle con `npm run build` antes de instalar.

### D23. Indicadores y gráficos

Bloque del día (solo con "Día"), cuatro tarjetas `TarjetaEstadistica`:

1. **Recaudación del día**: neto con signo (`formatearNeto`) y desglose "En línea · En el lugar · Devuelto" (de `porDia`), más "N % del mes" cuando el neto del mes es positivo.
2. **Turnos del día**: turnos ocupados y horas reservadas.
3. **Ocupación del día**: porcentaje (si P2 lo confirma; si no, se omite la tarjeta).
4. **Cancelaciones del día**: cantidad.

Bloque del mes, cuatro tarjetas con comparación (D24): **Recaudación** (neto y desglose), **Turnos** (y horas), **Ocupación** (P2) y **Cancelaciones** (cantidad y tasa: canceladas / (turnos + canceladas)).

Gráficos del mes:

| Gráfico | Tipo | Dato | Por qué |
|---|---|---|---|
| Ingresos por día | Columnas apiladas (en línea, en el lugar) con las devoluciones como columna negativa bajo el eje; con "Día", ese día queda resaltado (borde y etiqueta) | `recaudacion.porDia` | Muestra el ritmo de caja y explica los días negativos sin otra vista |
| Composición de ingresos | Barra horizontal de composición al 100 % (en línea frente a en el lugar), con "Devuelto" en texto | `recaudacion.total` | Responde qué parte entra por Mercado Pago y qué parte en la cancha |
| Turnos por estado | Barra de composición (jugados, confirmados, pendientes, cancelados) | `ocupacion.total.estados` | Calidad de la demanda: cuánto se juega y cuánto se cae |
| Ocupación por cancha | Barras horizontales ordenadas de mayor a menor, con horas y porcentaje | `ocupacion.porCancha` | Escala con 12 o más canchas (una fila por cancha) |
| Horarios con más demanda | Columnas por hora, recortadas de 08:00 (o la primera hora con turnos) a 22:00 (o la última) | `ocupacion.porHora` | Hora pico: insumo para precios por franja y horarios por cancha (N.º 13) |
| Turnos por día de la semana | 7 columnas, de lunes a domingo | `ocupacion.porDiaSemana` | Estacionalidad semanal típica de las canchas |

**Descartados**:

- Tortas y anillos: comparar ángulos es menos preciso que comparar longitudes; la barra de composición da la misma lectura y se etiqueta mejor.
- Mapa de calor hora por día de la semana: depende solo del color (accesibilidad) y no entra en un móvil; las dos series de columnas cubren lo mismo.
- Ticket promedio (recaudación / turnos): divide dinero por fecha de ingreso entre turnos por fecha del turno; el número sería engañoso.
- Ingresos por medio de cobro en el lugar (efectivo frente a Mercado Pago presencial): `/admin/recaudacion` no lo distingue y las reservas anteriores no tienen medio. Requiere ampliar el libro (`recaudacionPorFecha.ts`) y ADM-026; se documenta como mejora futura (unas 150 líneas con pruebas).

### D24. Comparación con el período anterior

**Elección**: solo en el bloque del mes. Función pura `periodoDeComparacion(mes, hoy)` en `utils/tablero.ts`:

- Mes pasado o futuro: el mes anterior completo ("vs. noviembre").
- Mes en curso: los mismos días del mes anterior, del 1 al día actual del negocio (recortado al último día de ese mes), y el valor actual se suma de `porDia` del 1 al día actual ("vs. 1 al 12 de noviembre"). Así no se compara un mes a medias contra uno completo.
- Dinero: diferencia absoluta con signo ("+$12.000") y porcentaje solo si el valor anterior es positivo. Conteos: diferencia y porcentaje con la misma regla. Sin dato anterior o con anterior 0: "Sin datos para comparar".
- Indicación no solo por color: flecha (`ArrowUp` o `ArrowDown`), signo y texto ("más que", "menos que") en el nombre accesible.

**Alternativas descartadas**: comparar el día contra el mismo día de la semana anterior (puede caer fuera de los datos pedidos y exige pedidos extra; se puede sumar después); comparar contra el promedio de los últimos tres meses (más pedidos y una lectura menos inmediata).

### D25. Carga, error y vacío

- Componente contenedor `TableroEstadisticas` (`{ filtro, onCambioFiltro, version }`) con el patrón de `EstadisticasDelPeriodo.tsx:37-78`: un efecto que pide en paralelo, `isMounted`, y `cargando` derivado de la clave del mes (sin `setState` síncrono en el efecto, AGENTS.md).
- **A diferencia de ADM-035**, el tablero no muestra valores de otro período bajo el título del período nuevo (hallazgo 1 de G8): si los datos no son de la clave pedida, las tarjetas muestran un esqueleto (`animate-pulse` con `motion-safe:`) y, si el pedido falló, "—". Un refresco por `version` con la misma clave conserva los valores (sin esqueleto).
- Error de los pedidos obligatorios: "No se pudieron cargar las estadísticas." con "Reintentar" (`role="alert"`), error en la consola. Error de la comparación: las tarjetas se muestran sin comparación, sin aviso.
- Vacío: un mes sin turnos ni movimientos muestra las tarjetas en $0 y 0 y, en lugar de los gráficos, "No hubo turnos ni ingresos en <mes>." Un gráfico sin datos propios (por ejemplo, sin ingresos pero con turnos) muestra su propio mensaje ("Sin ingresos en <mes>.") en vez de ejes vacíos.
- Región con `aria-busy` mientras carga y un texto `aria-live="polite"` ("Estadísticas de diciembre de 2026 actualizadas").
- Refresco: el tablero se desmonta al cambiar de pestaña y vuelve a pedir al montarse, así que las acciones de otras pestañas (ADM-033) se reflejan al volver; igual recibe `version={versionResumen}` por si en el futuro se agregan acciones en la pestaña.

### D26. Accesibilidad y diseño adaptable

- Cada gráfico es un `<figure>` con `<figcaption>` (título y criterio: "por fecha de ingreso" o "por fecha del turno").
- El `<svg>` lleva `role="img"` y `aria-labelledby` a un resumen textual generado por una función pura (por ejemplo, "Ingreso neto máximo: $25.000 el lunes 7 de diciembre. Total del mes: $120.000."). Cada barra tiene `<title>` con su valor (información emergente nativa).
- Alternativa en tabla: `<details>` "Ver datos en tabla" con una `<table>` real (`<caption>`, `<th scope>`), accesible por teclado y para lectores de pantalla.
- Color: paleta del panel sobre `slate-900` con contraste de objetos gráficos de 3:1 o más (WCAG 1.4.11): `emerald-400` (en línea), `sky-400` (en el lugar), `rose-400` (devuelto), `amber-400` (pendientes), `slate-400` (cancelados). Nunca solo color: leyenda con texto y valores, orden fijo de apilado, devoluciones bajo el eje y con signo, día resaltado con borde y etiqueta.
- Sin animaciones salvo `motion-safe:`; respeta `prefers-reduced-motion`.
- Adaptable: los SVG usan `viewBox` y `width="100%"`; en pantallas angostas el eje de días rotula cada 5 días (la tabla trae todos); grilla de tarjetas de 1, 2 y 4 columnas; gráficos en 1 columna y 2 desde `lg`; sin desplazamiento horizontal salvo la tabla, que va en `overflow-x-auto`.

### D27. Relación con lo ya hecho

Se reutilizan: `TarjetaEstadistica` (se agrega una prop opcional `comparacion?: React.ReactNode` debajo del desglose), `FiltroReservas` (prop `modos`), `CampoFecha`, `SelectorMes`, `periodoDelFiltro`, `filtroInicialDelModo`, `rangoDelMes`, `desplazarMes`, `etiquetaDelMes`, `etiquetaDelDia`, `mesDelNegocio`, `formatearMonto` y `formatearNeto`, y los tipos `RecaudacionPorFecha` y `MontosDelDia`. `EstadisticasDelPeriodo` no se reutiliza en el tablero (su criterio de conteo es por creación y conserva valores viejos ante un error), pero sigue en las otras pestañas.

**Recomendación para el usuario (P3), no decidida aquí**:

| Elemento | Hoy | Recomendación | Motivo |
|---|---|---|---|
| `ResumenDelMes` sobre las pestañas (ADM-011) | Visible en todas las pestañas | Quitarlo: el tablero lo reemplaza con más información | Elimina los dos selectores de mes simultáneos y los dos avisos de error que marcaron G5 y G8 |
| Tarjetas del día en "Grilla del Día" (ADM-035) | Encima de la grilla | Mantenerlas | Son operativas (lo cobrado hoy mientras se trabaja la grilla) y el usuario las pidió en la fase 5c |
| Tarjetas del filtro en "Todas las Reservas" (ADM-035) | Debajo del filtro | Mantenerlas | Acompañan al listado filtrado |
| Pestaña inicial | "Grilla del Día" | Mantenerla | Es la herramienta diaria del canchero; "Estadísticas" queda primera en la barra |

Si se quita `ResumenDelMes`, se borra `components/ResumenDelMes.tsx`, ADM-011 pasa a MODIFICADO (el resumen del mes vive en el tablero) y ADM-031 cambia de contexto (el selector del mes es el del filtro del tablero).

### D28. Archivos de la fase 5d

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/src/modules/admin/ocupacion.ts` | Crear | T5d1 | Tipos, `minutosOfrecidosDelDia` y `agruparOcupacion` (puros) |
| `backend/tests/ocupacion.test.ts` | Crear | T5d1 | Unitaria |
| `backend/src/modules/admin/admin.dto.ts` | Modificar | T5d2 | `periodoAcotadoQuerySchema` (alias `recaudacionQuerySchema`) y `OcupacionQueryDTO` |
| `backend/src/modules/admin/admin.service.ts`, `admin.controller.ts`, `admin.routes.ts` | Modificar | T5d2 | `obtenerOcupacion`, controlador y ruta |
| `backend/src/modules/courts/court.service.ts` | Modificar (comentario) | T5d2 | Comentario cruzado de la regla de capacidad (D20) |
| `backend/tests/ocupacionRutas.test.ts` | Crear | T5d2 | Con base; se agrega a `tests/clasificacion/archivosConBase.ts` |
| `frontend/src/utils/graficos.ts` | Crear | T5d3 | Escala lineal, máximo "redondo" del eje, marcas, posiciones de barras y resúmenes textuales |
| `frontend/src/components/GraficoColumnas.tsx` | Crear | T5d3 | Columnas simples o apiladas, con valores negativos y resaltado |
| `frontend/src/components/GraficoBarrasHorizontales.tsx` | Crear | T5d3 | Barras horizontales con etiqueta y valor |
| `frontend/src/components/BarraComposicion.tsx` | Crear | T5d3 | Barra al 100 % con leyenda textual |
| `frontend/src/components/TablaDelGrafico.tsx` | Crear | T5d3 | `<details>` con la tabla alternativa |
| `frontend/src/types/index.ts` | Modificar | T5d4 | `EstadosDeTurnos`, `OcupacionDelDia`, `OcupacionDeCancha`, `OcupacionPorFecha` |
| `frontend/src/utils/tablero.ts` | Crear | T5d4 | `periodoDeComparacion`, `variacion`, `sumarHasta`, `porcentajeOcupacion`, `formatearHoras` |
| `frontend/src/utils/filtroReservas.ts` | Modificar | T5d4 | `FiltroDePeriodo` |
| `frontend/src/components/FiltroReservas.tsx` | Modificar | T5d4 | Prop `modos` y etiqueta del grupo |
| `frontend/src/components/TarjetaEstadistica.tsx` | Modificar | T5d4 | Prop `comparacion` |
| `frontend/src/components/TableroEstadisticas.tsx` | Crear | T5d4 | Contenedor: filtro, carga, tarjetas y gráficos |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T5d4 | Pestaña, `filtroTablero` y, según P3, quitar `ResumenDelMes` |
| `frontend/src/components/ResumenDelMes.tsx` | Borrar (según P3) | T5d4 | Reemplazado por el tablero |

### D29. Pruebas de la fase 5d

TDD estricto en el backend (RED observado, GREEN, REFACTOR); el frontend sigue sin pruebas automáticas hasta `calidad-ci`. Los 401 y 403 de la ruta nueva pasan antes de que exista (`router.use(soloDueno)`) y no cuentan como RED.

| Tramo | Capa | Qué se prueba |
|---|---|---|
| T5d1 | Unitaria (`ocupacion.test.ts`) | Estados a sus contadores (`CONFIRMED`, `COMPLETED`, `PENDING`, `CANCELLED`); cancelados fuera de `turnos` y de los minutos; hora por `getUTCHours()` (turno de las 23:00 en la hora 23); día por la fecha de `startTime` sin convertir zonas; día de la semana (domingo 0); turno de 90 minutos; `porDia`, `porHora` y `porDiaSemana` densos; capacidad por defecto 900 minutos por día; capacidad con horario propio por día de la semana; cancha creada a mitad del período; cancha inactiva con turnos (aparece, capacidad nula, fuera del numerador) y sin turnos (no aparece); cancha activa sin turnos (aparece en 0); totales iguales a la suma de `porDia` |
| T5d2 | Base (`ocupacionRutas.test.ts`) | 400 (formato, fecha inexistente, falta un parámetro, rango invertido, 32 días); 401 y 403; aislamiento (turnos y canchas de otro negocio no aparecen); `EXPIRED` y `PENDING` vencida sin barrer excluidas; turno de las 23:00 del último día incluido y el de las 00:00 del día siguiente excluido; forma de la respuesta; `recaudacionRutas.test.ts` sigue en verde tras el cambio de nombre del esquema |
| T5d3, T5d4 | Frontend | `npm run lint`, `npm run build` y guiones G9 y G10 |

Guiones:

- **G9 (T5d4, contenido)**: con datos por SQL en `principal` de `reservas_prueba` (ingresos en varios días, una devolución, turnos en varias canchas y horas, una cancelación, una cancha inactiva con un turno y un mes anterior con datos): "Estadísticas" es la primera pestaña; "Día" muestra el bloque del día y el del mes con el día resaltado; "Mes" solo el mes; cambiar a un día de otro mes cambia el mes; las cifras coinciden con `GET /admin/recaudacion` y `GET /admin/ocupacion` (red); comparación del mes en curso con el rango recortado; mes vacío; backend detenido (aviso y "Reintentar", sin valores de otro período); comparación fallida sin aviso.
- **G10 (T5d4, accesibilidad y diseño adaptable)**: navegación por teclado hasta cada "Ver datos en tabla"; nombres accesibles de los gráficos en el árbol de accesibilidad de Chrome; contraste de las series; 1400, 800 y 500 px sin desbordes; con `prefers-reduced-motion` no hay animación.

### D30. Tramos de la fase 5d

| Tramo | Contenido | Depende de | Líneas estimadas |
|---|---|---|---|
| T5d1 | `ocupacion.ts` y `ocupacion.test.ts` (TDD) | — | ~380 (las fases anteriores excedieron 1,7 a 1,9 veces por las pruebas: rango realista 380 a 650) |
| T5d2 | Endpoint `/admin/ocupacion` y pruebas con base (TDD) | T5d1 | ~360 (realista 360 a 650) |
| T5d3 | Primitivas de gráficos y `utils/graficos.ts` | — | ~350 |
| T5d4 | Tablero, pestaña, filtro, comparación, tipos y P3 | T5d2, T5d3 | ~390 |
| Total | | | ~1.480 (realista hasta ~2.000) |

Orden: T5d1, T5d2, T5d3 y T5d4 (T5d3 puede ir antes que T5d1 si conviene). Las delta specs (ADM-036 en adelante) y las tareas las escriben `sdd-spec` y `sdd-tasks` antes de aplicar. Riesgo contra el presupuesto de 400: alto en T5d1 y T5d2 por las pruebas; si se pasan, decide el usuario (`size:exception`, como en T2a1, T2a2 y T3).

### Matriz de amenazas de la fase 5d

N/A: sin enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El endpoint nuevo reutiliza `soloDueno` y toma el negocio del token; el aislamiento se cubre con pruebas (T5d2).

### Riesgos de la fase 5d

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Dos criterios de fecha en una pantalla (ingreso y turno) confunden al dueño | Media | Criterio rotulado en cada `<figcaption>`; P1; tarjetas agrupadas por bloque |
| La capacidad por defecto (08:00 a 23:00) no refleja el horario real hasta N.º 13 | Media | P2; nota "según el horario configurado o 08:00 a 23:00" junto al porcentaje; regla compartida con la disponibilidad |
| Regla de capacidad duplicada entre disponibilidad y ocupación | Media | Comentario cruzado, prueba de la regla por defecto y unificación en N.º 13 |
| Gráficos propios sin pruebas automáticas en el frontend | Media | Escalas puras en `utils/graficos.ts`, tabla alternativa con los mismos datos (permite verificar a ojo) y G9 |
| Exceso del presupuesto de 400 líneas en los tramos de backend | Alta | Estimación realista declarada; `size:exception` a decisión del usuario |
| `AdminDashboard.tsx` sigue creciendo | Baja | El tablero es un contenedor propio; la página solo suma la pestaña y el estado del filtro |
| Nombre del ícono de lucide 1.x | Baja | Verificar en la implementación (D16) |
| Recharts sin verificar (si el usuario lo prefiere) | Baja | Tarea de verificación previa (D22) |

### Preguntas abiertas de la fase 5d

- [ ] P1 (usuario): conteos de turnos del tablero por fecha del turno (recomendado, D21) o por fecha de creación (decisión 6).
- [ ] P2 (usuario): mostrar el porcentaje de ocupación con la capacidad por defecto de 08:00 a 23:00 hasta que exista N.º 13 (recomendado, con la nota), o solo horas y turnos absolutos.
- [ ] P3 (usuario): destino de `ResumenDelMes`, de las tarjetas del día y del filtro, y pestaña inicial (recomendación en D27).
- [ ] Verificar en la implementación: nombre del ícono de lucide 1.x; y, solo si se elige Recharts, compatibilidad con React 19 y tamaño del bundle (Context7 no estuvo disponible).
