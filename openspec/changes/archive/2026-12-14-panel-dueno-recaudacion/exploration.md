# Exploración: panel-dueno-recaudacion

Fecha: 2026-12-11. Solo lectura; el repositorio no tiene índice de CodeGraph. Espejo en Engram: `sdd/panel-dueno-recaudacion/explore` (obs. #219).

## Resumen ejecutivo

La recaudación hoy se imputa por `createdAt` de la reserva. Conviene pasarla a la fecha de ingreso del dinero:

- Lo cobrado en línea se imputa al día de `BookingPayment.createdAt` y las devoluciones se restan el día de `refundedAt`.
- Lo cobrado en el lugar se imputa a `Booking.cobradoEnLugarEn`, que ya existe.

Hallazgo central: el campo `jugadoEn` pedido por el usuario es en gran parte redundante con `cobradoEnLugarEn` y contradice una decisión vigente (PAG-030 y ADM-025: registrar el cobro es independiente de "Marcar como jugado"). La primera pregunta de producto es sobre eso (D1 y P1).

## Alcance pedido por el usuario

- Fase 1 (frontend): la grilla del día no se deforma con muchas canchas (columnas de igual ancho, horario fijo, scroll horizontal, simétrica) y un campo de fecha reutilizable (`CampoFecha`) con el icono del calendario visible.
- Fase 2 (backend y frontend): la recaudación se suma cuando entra el dinero (pago en línea) o cuando se juega el turno (lo cobrado en el lugar), con selector de mes y vista por día.
- Fase 3 (backend y frontend): filtros por día y por mes en "Todas las reservas" del dueño.
- Fuera de alcance: el filtro por día de "Mis reservas" del jugador (va en `pagina-publica-negocio`, N.º 15).

## Estado actual (verificado)

### Recaudación (backend)

- `admin.service.ts:145-204` (`getMetrics`) filtra `booking.createdAt` entre `instanteDesdeHoraDelNegocio(startDate 00:00)` y `(endDate 23:59:59.999)`. Excluye vencidas con `filtroNoVencida`, incluye `payments` con `isValid: true, refundedAt: null` y suma con `recaudacionDeReserva` (`:177-182`). Responde `summary { totalBookings, confirmedCount, cancelledCount, totalRevenueARS }` y `details`; los conteos también salen por `createdAt`.
- `admin/recaudacion.ts:48-57` tiene dos criterios: con `politicaCobro` o `medioCobroLugar` no nulos suma `montoCobrado` si el estado es CONFIRMED o COMPLETED; las reservas "anteriores" (ambos nulos) usan `recaudacionAnterior`, que suma solo las CONFIRMED (el `totalPrice` sin seña; con seña, los pagos vigentes). Una COMPLETED anterior suma 0.
- `bookings/politicaCobro.ts:83-112`: `cobradoOnline` es el pago `isValid` con `refundedAt` nulo (`pagoValidoVigente`, `estadoSena.ts:37`); `montoCobrado` es `totalPrice` si hay `medioCobroLugar` y, si no, `cobradoOnline`; `saldoPendiente` vale 0 con cobro en el lugar.
- `admin.dto.ts:46-54`: `startDate` y `endDate` con `esFechaExistente`; un rango invertido se acepta y da 0.
- Schema `Booking` (`schema.prisma:252-290`): `cobradoEnLugarEn` (`:275`) es un instante real; el CHECK `bookings_cobro_en_lugar_coherente` obliga a que `medioCobroLugar` y `cobradoEnLugarEn` vayan juntos o ninguno. No hay índice por `createdAt` ni por `cobradoEnLugarEn`; `BookingPayment` solo indexa `bookingId` (`:306`).
- `booking.service.ts`: `TRANSICIONES_PERMITIDAS` en `:30-38`; `COMPLETED → CONFIRMED` es "desmarcar jugado" (RES-014) y no toca cobro ni pagos. `updateBookingStatus` (`:315-364`) solo actualiza el estado. `registrarCobroEnLugar` (`:371-420`) guarda `cobradoEnLugarEn: new Date()` también al cambiar el medio (el instante se renueva). `borrarCobroEnLugar` (`:426-461`) pone ambos campos en null. `cancelarEnTransaccion` (`cancelacionReserva.ts:9-26`) marca el pago vigente como `OWNER_DISCRETION` sin reembolsarlo.
- No existe ningún paso automático a COMPLETED: es manual desde el panel.
- Pagos (`payment.service.ts`): `bookingPayment.create` en `:577` y `:655`; `createdAt` es el instante en que el webhook registra el pago, no `date_approved` de Mercado Pago. `refundedAt = new Date()` en `:250-253`.

### Specs vigentes relevantes

- `administracion`: ADM-004 (período por `createdAt`), ADM-005 y ADM-006 (recaudación), ADM-011 (tarjetas del mes, un solo pedido al montar), ADM-012, ADM-013 y ADM-025; observaciones 5, 6 y 11 (la recaudación por `createdAt` ya estaba señalada como defecto y las tarjetas no se refrescan al marcar jugado, cobrar o cancelar).
- `pagos`: PAG-026, PAG-030 y PAG-031. PAG-030 y ADM-025 dicen que registrar el cobro es independiente de "Marcar como jugado".
- Pruebas: `recaudacion.test.ts` cubre `recaudacionDeReserva` con funciones puras; `metricasAdmin.test.ts` mockea `prisma.booking.findMany` y verifica la forma de la consulta (cambiarla rompe unos 8 tests).
- Migraciones: patrón aditivo con SQL manual para los CHECK (`20261208163641_politica_cobro`); respetar la skill `prisma-migraciones`.

### Frontend

- `AdminDashboard.tsx`: métricas pedidas una sola vez al montar (`:416-460`, mes en curso con `horaDelNegocio`); tarjeta "Recaudación del Mes" en `:999-1013`; `<input type="date">` en `:1067-1075`; tabla en `:1104-1253` con `w-full min-w-[700px]` sin `table-fixed` (las columnas toman el ancho del contenido); `timeSlots` en `:397-413`; `columnas` en `:930` (`utils/canchasPanel.ts:30`); "Todas las Reservas" (`:1424+`) pide `GET /bookings/admin/all` sin parámetros (`:492-518`).
- Solo hay dos `<input type="date">` en todo el frontend: `AdminDashboard.tsx:1067` y `BookingsPage.tsx:438`. No hay `type="month"` ni `color-scheme`; con tema oscuro el icono nativo queda negro sobre fondo oscuro.
- El frontend no tiene pruebas hasta `calidad-ci`: la verificación es lint, build y navegador.

### Filtros de reservas

- `getAllBookingsForAdmin` (`booking.service.ts:279-290`) hace `findMany({ where: { negocioId }, orderBy startTime desc })`, sin filtros ni paginación.
- La agenda diaria (`:292-313`) ya filtra `startTime` entre `dateStr T00:00Z` y `T23:59:59.999Z`; es correcto porque `startTime` es hora de reloj con rótulo UTC. `consultaDiariaSchema` (`booking.dto.ts:47`) ya valida con `esFechaExistente`.

## Áreas afectadas

- Backend: `prisma/schema.prisma` (y migración solo si se elige `jugadoEn`), `admin/admin.service.ts`, `admin/recaudacion.ts` o un módulo nuevo `admin/recaudacionPorFecha.ts`, `admin.dto.ts`, `admin.controller.ts`, `admin.routes.ts`, `bookings/booking.service.ts`, `booking.controller.ts`, `booking.dto.ts` y `vistaAdmin.ts`.
- Pruebas: `recaudacion.test.ts`, `metricasAdmin.test.ts` y `rutasAdminReservas.test.ts`.
- Frontend: `components/CampoFecha.tsx` (nuevo), `pages/AdminDashboard.tsx`, `pages/BookingsPage.tsx`, `types/index.ts` y quizá `utils/horaNegocio.ts`.
- Specs a modificar: `administracion` (ADM-004, 005, 006, 008, 011, 012, 013 y observaciones 5, 6 y 11), `pagos` (PAG-030 y 031 si cambia la renovación de la fecha) y `reservas` (RES-014 si hay `jugadoEn`).

## Decisiones abiertas

### D1. Fecha de ingreso de lo cobrado en el lugar

| Opción | Pros | Contras |
|---|---|---|
| A. Reusar `cobradoEnLugarEn` (instante real del registro del cobro) | Sin migración ni campo nuevo. Se limpia al borrar el cobro y el CHECK ya lo ata al medio. Coherente con PAG-030 y ADM-025. Un CONFIRMED cobrado sigue sumando. | No es "cuando se marca jugado". `registrarCobroEnLugar` renueva el instante al cambiar el medio: hay que dejar de renovarlo (`:407`) y ajustar PAG-031. |
| B. `jugadoEn` nuevo (se fija al marcar COMPLETED, null al desmarcar) | Es lo literal que pidió el usuario. | Rompe la independencia "registrar cobro ≠ marcar jugado". Un turno cobrado y nunca marcado no suma jamás (no hay auto-COMPLETED). Un CONFIRMED con cobro pasaría a sumar 0 (cambia ADM-006). Requiere migración, backfill y tocar RES-014. |
| C. Híbrida: fecha `cobradoEnLugarEn`, suma solo si COMPLETED | Mantiene el "cuando se juega" sin campo nuevo. | Mismo problema del turno olvidado; mezcla dos eventos. |

Recomendación: A, con `cobradoEnLugarEn` fijo (sin renovar al cambiar el medio).

### D2. Sugerencia B: pago en línea reembolsado después

- B1. Ledger neto: +monto el día del pago, −monto el día de `refundedAt`. Los meses cerrados no cambian y cuadra con la caja; un día o mes puede dar negativo. Requiere una segunda consulta.
- B2. Solo pagos vigentes en su día original: simple, pero un reembolso modifica retroactivamente un mes ya visto.
- B3. Nunca descontar: infla la recaudación con plata devuelta.

Recomendación: B1 (el sistema aún no está ofrecido a negocios reales; es barato decidirlo ahora).

### D3. Seña de una reserva cancelada que el dueño no devolvió

Hoy no suma (ADM-006 excluye CANCELLED), pero el dinero entró y sigue en poder del dueño. Recomendación: ledger sin filtro de estado para pagos en línea (`isValid`); lo cobrado en el lugar sigue exigiendo CONFIRMED o COMPLETED, porque una cancelación no modela la devolución de efectivo. Es pregunta de producto (P3).

### D4. Reserva marcada jugada y luego desmarcada

Con A no pasa nada: la fecha depende del cobro registrado, no del estado; si se borra el cobro, deja de sumar. Con B lo cobrado en el lugar dejaría de sumar hasta volver a marcarla y el cobro quedaría "huérfano".

### D5. Reservas viejas

Las reservas anteriores (`politicaCobro` y `medioCobroLugar` nulos) conservan `recaudacionAnterior`, imputada por `createdAt` y solo sobre esas reservas. Sin backfill de `cobradoEnLugarEn`. Una COMPLETED vieja sin cobro sigue sumando 0. Solo con `jugadoEn` haría falta backfill con `(start_time AT TIME ZONE 'UTC') AT TIME ZONE 'America/Argentina/Buenos_Aires'` (`updatedAt` no sirve).

### D6. Seña y saldo en días distintos

Con el ledger cada componente cae en su día (la seña el día del pago, el saldo el día de `cobradoEnLugarEn`). Una misma reserva puede aparecer en dos días; hay que explicarlo en pantalla. Un pago en línea posterior al cobro en el lugar queda como `DUPLICATE_PAYMENT` e `isValid` falso y no suma.

### D7. Forma de la API

Recomendación: endpoint nuevo `GET /admin/recaudacion?startDate&endDate` → `{ total, porDia: [{ fecha, enLinea, enLugar, devuelto, neto }] }`. Separa los conteos (por `createdAt`) de la recaudación (por ingreso), agrupa por día en el servidor con `horaDelNegocio` y no rompe `metricasAdmin.test.ts`. Alternativa descartada: extender `/admin/metrics` (mezcla dos criterios de período y rompe los tests mockeados).

Cálculo: pagos (`bookingPayment` del negocio con `isValid` y `createdAt` o `refundedAt` en el rango), lugar (`booking` con `cobradoEnLugarEn` en el rango y estado CONFIRMED o COMPLETED), legado (reservas anteriores por `createdAt`). Agrupar en JS por `fechaDelNegocio(instante)`. Filtro por `negocioId` en cada consulta.

### D8. Grilla y `CampoFecha` (fase 1)

- Tabla: `table-fixed`, `<colgroup>` con la primera columna fija (`w-24`) y las demás de ancho igual, `minWidth` = horario + N × ancho mínimo, contenedor `overflow-x-auto`, columna Horario `sticky left-0` con fondo propio, celdas con `min-w-0` y `truncate`.
- `CampoFecha`: envolver el `<input type="date">` con `color-scheme: dark` y un botón con el icono `Calendar` de lucide que llame a `showPicker()`. A verificar en el diseño (Context7 y navegador): soporte de `showPicker` y de la utilidad `scheme-dark` en Tailwind 4.3.
- Selector de mes: componente propio (flechas y etiqueta "diciembre de 2026") en vez de `<input type="month">` (soporte incompleto en Firefox de escritorio); se reutiliza en la fase 3.

### D9. Filtros de "Todas las reservas" (fase 3)

Query opcional `?date=YYYY-MM-DD` o `?month=YYYY-MM`, validada con `esFechaExistente`, filtrando por `startTime` (rango UTC directo, como la agenda). Sin parámetros se conserva el comportamiento actual. Sin paginación en este cambio (pendiente documentado).

## Riesgos

- Contradicción de specs: `jugadoEn` choca con PAG-030, ADM-025 y RES-014 (decidir D1 antes de proponer).
- Turno olvidado: exigir COMPLETED hace que un turno cobrado y nunca marcado no sume jamás.
- Pruebas mockeadas: cambiar la consulta de métricas rompe unos 8 tests; el endpoint nuevo los evita.
- Retroactividad: B2 modifica meses cerrados.
- Zona horaria: mezclar `startTime` (hora de reloj con rótulo UTC) con instantes reales; usar siempre `instanteDesdeHoraDelNegocio` y `horaDelNegocio`. Es el riesgo de bug más probable en el agrupado por día.
- Tarjetas obsoletas: no se refrescan al cobrar, marcar jugado o cancelar (obs. 11); hay que refrescarlas.
- Una reserva en dos días puede confundir si no se explica.
- Frontend sin pruebas: la grilla y `CampoFecha` solo se verifican con lint, build y navegador.
- `color-scheme` y `showPicker` varían por navegador.
- Presupuesto: la fase 2 ronda las 700 a 900 líneas con pruebas; debe partirse.

## Estimación y tramos (presupuesto ~400 líneas por unidad)

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 (fase 1) | `CampoFecha` (~60), tabla de la grilla (~40), reemplazo de los 2 usos (~20), spec ADM-012 | ~150 |
| T2a (fase 2, backend) | Cálculo por fecha de ingreso (módulo ~120 y pruebas ~200), endpoint con dto, controller y rutas (~50 y pruebas ~80), dejar de renovar `cobradoEnLugarEn` (~10 y prueba) | ~450 (al límite; si se pasa, separar el endpoint) |
| T2b (fase 2, frontend) | Selector de mes, tarjeta de recaudación, lista por día, refresco tras acciones, tipos | ~250 |
| T3 (fase 3) | Filtro backend (~40 y pruebas ~100), controles en la pestaña (~80) | ~250 |

Total ~1.100 líneas con pruebas. T2a podría necesitar `size:exception`. Con `jugadoEn` (D1-B) se agrega un tramo previo de schema, migración con backfill y set/clear en `updateBookingStatus` (~150 a 250). Orden sugerido: T1, T2a, T2b, T3. T1 y T3 no dependen de D1.

## Preguntas de producto (por importancia)

1. P1. Para lo cobrado en el lugar, ¿alcanza con la fecha en que el dueño registra el cobro (sin campo nuevo) o debe contar recién cuando marca el turno como jugado?
2. P2. Si el dueño devuelve una seña, ¿el mes en que se cobró queda igual y se resta en el mes de la devolución (recomendado) o se descuenta del mes original?
3. P3. Una seña de una reserva cancelada que el dueño decide no devolver, ¿cuenta como recaudación?
4. P4. Las tarjetas de confirmadas y canceladas, ¿siguen la selección de mes de la recaudación o solo la recaudación tiene selector?
5. P5. "Por día": ¿listado de los días del mes elegido con su monto, o solo el total del día de la grilla? ¿Con desglose en línea y en el lugar?
6. P6. En "Todas las reservas", ¿el filtro es por la fecha del turno (recomendado) o por la de creación? ¿Qué se muestra al abrir?
7. P7. Las reservas anteriores sin política ni cobro, ¿conservan el criterio viejo por fecha de creación (recomendado) o se excluyen de la recaudación por día?

## Listo para la propuesta

Sí, condicionado a las respuestas de P1 a P3 (las demás pueden resolverse en el diseño). T1 puede avanzar en paralelo.
