# Propuesta: panel-dueno-recaudacion (N.º 12)

Cambio N.º 12 de `docs/producto/hoja-de-ruta.md`. Base: `desarrollo` en `c5d656d`. Fuente: `exploration.md` de este cambio (2026-12-11), con las rutas y líneas verificadas allí, y las decisiones del usuario del 2026-12-11.

## Intención

El panel del dueño tiene tres problemas que impiden usarlo como herramienta de caja en un negocio real:

- **Grilla del día.** La tabla (`AdminDashboard.tsx:1104-1253`) usa `w-full min-w-[700px]` sin `table-fixed`: cada columna toma el ancho de su contenido y, con muchas canchas, la grilla se deforma y pierde la columna del horario. El `<input type="date">` (`:1067`) muestra el icono del calendario negro sobre el fondo oscuro.
- **Recaudación.** `getMetrics` (`admin.service.ts:145-204`) imputa la recaudación por el `createdAt` de la reserva (ADM-004): una seña pagada hoy por un turno de dentro de un mes, o un saldo cobrado en el lugar semanas después de reservar, cae en el mes de la creación y no en el día en que entró el dinero. Ya estaba señalado como defecto (observaciones 5 y 6 de `administracion`). Además, solo se ve el mes en curso, sin selector ni desglose por día, y las tarjetas no se refrescan al cobrar, marcar jugado o cancelar (observación 11).
- **Todas las reservas.** `GET /bookings/admin/all` devuelve todo el historial sin filtros (`booking.service.ts:279-290`); el dueño no puede ver un día o un mes.

Por qué ahora: `politica-cobro` (N.º 11) ya registra el cobro en el lugar con su instante (`Booking.cobradoEnLugarEn`) y dejó pendiente la sugerencia B (pago reembolsado después). Es el paso previo a ofrecer el sistema a negocios reales.

Éxito: la grilla se mantiene simétrica y legible con cualquier cantidad de canchas; el dueño elige un mes y ve cuánto dinero entró, en total y día por día, separado en línea y en el lugar, con las devoluciones restadas el día en que ocurrieron; y filtra "Todas las reservas" por día o por mes.

## Decisiones confirmadas (no se reabren)

El usuario cerró estas decisiones el 2026-12-11, sobre las preguntas P1 a P7 de `exploration.md`.

| N.º | Punto | Resolución |
|---|---|---|
| 1 (P1) | Día de lo cobrado en el lugar | El día en que se registra el cobro (`Booking.cobradoEnLugarEn`, ya existe). NO se crea `jugadoEn`. Cambiar el medio de cobro deja de renovar `cobradoEnLugarEn` (`booking.service.ts` ~407) y se ajusta PAG-031. Registrar el cobro sigue siendo independiente de marcar jugado (PAG-030, ADM-025). |
| 2 (P2) | Devolución de un pago en línea | Se resta el día de `refundedAt`; el mes original no cambia. Libro neto: +monto el día del pago (`BookingPayment.createdAt`), −monto el día de `refundedAt`. Resuelve la sugerencia B de `politica-cobro`. |
| 3 (P3) | Seña de una reserva cancelada que el dueño no devolvió | Cuenta: los pagos en línea `isValid` suman sin filtrar por el estado de la reserva. Lo cobrado en el lugar sigue exigiendo `CONFIRMED` o `COMPLETED`. |
| 4 (D7) | Forma de la API | Endpoint nuevo `GET /admin/recaudacion?startDate&endDate` con el total y el desglose por día (`enLinea`, `enLugar`, `devuelto`, `neto`), agrupado en el servidor con `horaDelNegocio`. `/admin/metrics` no cambia su consulta. |
| 5 (P7) | Reservas anteriores (política y medio de cobro nulos) | Conservan el criterio viejo, imputado por `createdAt`. Sin backfill. |
| 6 (P4) | Tarjetas de confirmadas y canceladas | Siguen contando por `createdAt` (ADM-004) y siguen el mismo mes elegido que la recaudación. |
| 7 (P5) | "Por día" | Listado de los días del mes elegido con su monto y el desglose en línea / en el lugar. **Superada el 2026-12-12 (fase 5c):** se quita la lista; la recaudación de un día se ve como tarjetas del día elegido en la grilla o en el filtro de "Todas las reservas" (ADM-035). |
| 8 (P6) | Filtro de "Todas las reservas" | Por la fecha del turno (`startTime`), con `?date=YYYY-MM-DD` o `?month=YYYY-MM` opcionales; sin parámetros, el comportamiento actual. Sin paginación. |
| 9 (D8) | Selector de mes | Componente propio (flechas y etiqueta, p. ej. "diciembre de 2026") en vez de `<input type="month">`; se reutiliza en "Todas las reservas". |
| 10 (D8) | `CampoFecha` | Envuelve `<input type="date">` con `color-scheme: dark` y un botón con el icono `Calendar` de lucide que llama a `showPicker()`. |

Nota: la entrada N.º 12 de la hoja de ruta todavía menciona un campo `jugadoEn` y cita ADM-007; la decisión 1 la reemplaza y ADM-007 no cambia (ver "Capacidades"). Actualizar la hoja de ruta queda para el orquestador.

## Alcance

### Dentro del alcance

- **T1. Grilla simétrica y `CampoFecha` (frontend).**
  - Grilla del día: `table-fixed`, `<colgroup>` con la columna del horario de ancho fijo y las de canchas de ancho igual, ancho mínimo = horario + N × ancho mínimo de cancha, contenedor con `overflow-x-auto`, columna del horario `sticky left-0` con fondo propio, celdas con `min-w-0` y `truncate`.
  - Componente `components/CampoFecha.tsx` reutilizable (decisión 10) y reemplazo de los dos `<input type="date">` (`AdminDashboard.tsx:1067` y `BookingsPage.tsx:438`; en este último solo el campo, sin el filtro de "Mis reservas").
- **T2a. Recaudación por fecha de ingreso (backend, TDD estricto).**
  - Módulo nuevo de cálculo (p. ej. `admin/recaudacionPorFecha.ts`) con tres fuentes, cada una filtrada por `negocioId`:
    - Pagos en línea: `BookingPayment` del negocio con `isValid`, sumados el día de `createdAt` y restados el día de `refundedAt`, sin filtro por el estado de la reserva (decisiones 2 y 3).
    - Cobro en el lugar: reservas con `cobradoEnLugarEn` en el rango, `CONFIRMED` o `COMPLETED`, por el saldo cubierto (`totalPrice` menos lo cobrado en línea, PAG-030).
    - Reservas anteriores: `recaudacionAnterior` por `createdAt` (decisión 5).
  - Agrupado por día del negocio con `horaDelNegocio` y límites del rango con `instanteDesdeHoraDelNegocio`; los días sin movimientos se completan en cero o se omiten según lo que fije el diseño.
  - Endpoint `GET /admin/recaudacion?startDate&endDate` (solo `DUENO`): dto con `esFechaExistente`, controlador y ruta; respuesta `{ total, porDia: [{ fecha, enLinea, enLugar, devuelto, neto }] }`.
  - `registrarCobroEnLugar` deja de renovar `cobradoEnLugarEn` al cambiar solo el medio (decisión 1).
- **T2b. Selector de mes, recaudación y lista por día (frontend).**
  - Componente de selector de mes (decisión 9).
  - Tarjeta de recaudación alimentada por `/admin/recaudacion`; tarjetas de confirmadas y canceladas por `/admin/metrics` con el mismo mes (decisión 6).
  - Lista "Por día" con monto y desglose (decisión 7), con una aclaración visible de que una misma reserva puede aportar en días distintos (seña y saldo).
  - Refresco de las tarjetas y de la lista tras registrar o corregir un cobro, marcar o desmarcar jugado y cancelar (resuelve la observación 11).
  - Tipos en `types/index.ts`.
- **T3. Filtros de "Todas las reservas" (backend con TDD estricto y frontend).**
  - `GET /bookings/admin/all` acepta `?date=` o `?month=` (excluyentes), validados, con el rango sobre `startTime` en UTC directo, como la agenda diaria (`booking.service.ts:292-313`), porque `startTime` es hora de reloj con rótulo UTC.
  - Controles en la pestaña: `CampoFecha` para el día y el selector de mes, más una opción para ver todo.
- **Specs.** Delta specs de `administracion` y `pagos` (ver "Capacidades").
- **Fase 5d, tablero de estadísticas (alcance ampliado por decisión del usuario el 2026-12-12, dentro de este cambio).** Pestaña "Estadísticas" delante de "Grilla del Día", con un único filtro de período (un día también muestra su mes), indicadores con comparación contra el mes anterior y gráficos (ingresos por día, composición de ingresos, turnos por estado, ocupación por cancha, horarios y días con más demanda). Requiere un endpoint nuevo, `GET /admin/ocupacion` (turnos por fecha del turno, backend con TDD estricto). Diseño en `design.md`, sección "Fase 5d" (D16 a D30); requisitos desde ADM-036.

### Fuera del alcance

- Campo `jugadoEn` y cualquier imputación por la fecha en que se marca jugado (decisión 1).
- Paginación de "Todas las reservas" (queda como pendiente documentado).
- Filtro por día de "Mis reservas" del jugador: va en `pagina-publica-negocio` (N.º 15). Este cambio solo reemplaza su campo de fecha por `CampoFecha`.
- Horarios por cancha y duración del turno (N.º 13), bloqueos de turnos (N.º 14) y precios por franja horaria.
- Cambiar los conteos de `/admin/metrics` (siguen por `createdAt`) o el contenido de `details` (ADM-007).
- Backfill de `cobradoEnLugarEn` o de cualquier dato de reservas anteriores.
- Índices nuevos en la base: se evalúan en el diseño solo si hacen falta; no se prevé migración.
- Usar `date_approved` de Mercado Pago como fecha del pago: se usa `BookingPayment.createdAt` (instante del registro por el webhook).
- Pruebas automáticas del frontend: `calidad-ci` (N.º 17).

## Capacidades

### Capacidades nuevas

Ninguna. Todo cae dentro de `administracion` y `pagos`.

### Capacidades modificadas

- `administracion`:
  - ADM-004: aclarar que el período por `createdAt` rige para los conteos y el detalle de `/admin/metrics`, y no para la recaudación por fecha de ingreso.
  - ADM-005: resumen de las métricas; el diseño decide si `totalRevenueARS` se conserva (criterio actual) o se alinea con el endpoint nuevo (ver "Puntos abiertos").
  - ADM-006: recaudación por fecha de ingreso (pagos en línea por `createdAt` y `refundedAt`, cobro en el lugar por `cobradoEnLugarEn`, reservas anteriores por `createdAt`), con la seña de una cancelada no devuelta incluida. Probablemente como requisito nuevo del endpoint `/admin/recaudacion` (número a fijar en la fase de specs) y ADM-006 reescrito o remitido a él.
  - ADM-008: filtros `?date=` y `?month=` por `startTime`.
  - ADM-011: selector de mes, tarjeta de recaudación desde el endpoint nuevo, tarjetas de conteo con el mismo mes, lista "Por día" y refresco tras las acciones.
  - ADM-012: grilla de columnas iguales con horario fijo y scroll horizontal; campo de fecha con icono visible.
  - ADM-013: controles de filtro por día y por mes en "Todas las reservas".
  - Observaciones 5, 6 y 11: resueltas.
  - ADM-025: sin cambio de comportamiento; la fase de specs revisa si cita la renovación del instante.
  - ADM-007: sin cambios.
- `pagos`:
  - PAG-031: cambiar el medio conserva el instante del cobro original; solo un registro nuevo (después de borrar) fija un instante nuevo.
  - PAG-030: solo si la fase de specs necesita precisar que `cobradoEnLugarEn` es la fecha de ingreso de lo cobrado en el lugar; la independencia de "Marcar como jugado" no cambia.
- `reservas`: sin cambios (RES-014 no se toca porque no hay `jugadoEn`).

## Enfoque

Opciones recomendadas en la exploración, confirmadas por las decisiones de arriba.

- **Endpoint separado.** La recaudación sale de `/admin/recaudacion` y los conteos siguen en `/admin/metrics`. Así cada endpoint tiene un único criterio de período y no se rompen los ~8 tests de `metricasAdmin.test.ts`, que mockean la forma de la consulta de `booking.findMany`.
- **Libro por eventos.** Cada ingreso o egreso es un evento con instante real (pago, devolución, cobro en el lugar) o, para las reservas anteriores, el `createdAt` de la reserva. Se consultan las tres fuentes con filtro de rango y de negocio, se convierte cada instante al día del negocio con `horaDelNegocio` y se agrupa en JS. El cálculo puro (eventos a días) se separa de las consultas para probarlo con funciones puras, como hoy `recaudacion.test.ts`.
- **Zona horaria.** Límites del rango con `instanteDesdeHoraDelNegocio`; nunca se mezclan `startTime` (hora de reloj rotulada UTC) con los instantes. En T3, en cambio, el filtro es sobre `startTime` y usa el rango UTC directo, como la agenda.
- **Sin migraciones.** `cobradoEnLugarEn`, `refundedAt` y `BookingPayment.createdAt` ya existen.
- **Frontend.** Sin pruebas automáticas: lint, build y prueba manual en el navegador (backend en 3100 contra `reservas_prueba` y `vite preview` en 4173, sin tocar los servidores abiertos). Context7 y el navegador confirman en el diseño el soporte de `showPicker()` y de `color-scheme` en Tailwind 4.
- **Entrega.** Estrategia `ask-on-risk`; commits secuenciales en `desarrollo`, uno por tramo, hechos por el usuario, sin PR. Orden: T1, T2a1, T2a2, T2b, T3. T1 y T3 no dependen de T2.

### Tamaño estimado

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 | `CampoFecha`, tabla de la grilla, reemplazo de los dos campos | ~150 |
| T2a1 | Módulo de cálculo por fecha de ingreso con sus pruebas puras y de base; `cobradoEnLugarEn` fijo al cambiar el medio, con prueba | ~300-350 |
| T2a2 | Endpoint `/admin/recaudacion` (dto, controlador, rutas) con pruebas de rutas, permisos y aislamiento | ~150-200 |
| T2b | Selector de mes, tarjeta, lista por día, refresco tras acciones, tipos | ~250 |
| T3 | Filtro en el backend con pruebas y controles en la pestaña | ~250 |
| Total | | ~1.100-1.200 |

Riesgo contra el presupuesto de 400: alto para el total, bajo por tramo con la partición propuesta. T2a, en un solo tramo, rondaría las 450-550 líneas; la propuesta lo divide en T2a1 (cálculo) y T2a2 (endpoint), cada uno verificable por separado, para no necesitar `size:exception`. Si el usuario prefiere un solo commit para T2a, sí haría falta `size:exception`. La cadena se confirma con el usuario antes de aplicar (`ask-on-risk`).

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/admin/recaudacionPorFecha.ts` (nombre a fijar) | Nuevo | Cálculo de la recaudación por fecha de ingreso y agrupado por día |
| `backend/src/modules/admin/recaudacion.ts` | Modificado (quizá) | Reutilización de `recaudacionAnterior` y `montoCobrado` |
| `backend/src/modules/admin/admin.service.ts`, `admin.dto.ts`, `admin.controller.ts`, `admin.routes.ts` | Modificado | Endpoint `/admin/recaudacion` |
| `backend/src/modules/bookings/booking.service.ts` | Modificado | `registrarCobroEnLugar` sin renovar el instante; filtros de `getAllBookingsForAdmin` |
| `backend/src/modules/bookings/booking.controller.ts`, `booking.dto.ts` | Modificado | Query `date` y `month` del listado del dueño |
| `backend/tests/*` | Nuevo y modificado | Cálculo, endpoint, cobro en el lugar y filtros; `metricasAdmin.test.ts` sin cambios previstos |
| `frontend/src/components/CampoFecha.tsx`, selector de mes | Nuevo | Componentes reutilizables |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Grilla, tarjetas, lista por día, refresco y filtros |
| `frontend/src/pages/BookingsPage.tsx` | Modificado | Solo el reemplazo del campo de fecha |
| `frontend/src/types/index.ts` | Modificado | Tipos de la recaudación por día |
| `openspec/specs/{administracion,pagos}` | Modificado al archivar | Delta specs de este cambio |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Zona horaria: agrupar por día mezclando instantes con `startTime`, o límites del mes en UTC | Media | `instanteDesdeHoraDelNegocio` y `horaDelNegocio` en un único punto; pruebas en los bordes del día y del mes (21:00 a 24:00 del último día) |
| Doble conteo: un pago de una reserva anterior entra por el libro de pagos y por `recaudacionAnterior` | Media | El diseño fija la frontera entre fuentes (p. ej., excluir del libro de pagos las reservas que se imputan por el criterio viejo, o imputar también sus pagos por fecha); prueba específica |
| Devolución de un pago que nunca sumó (`DUPLICATE_PAYMENT`, `AMOUNT_MISMATCH`, `isValid` falso) restada por error | Media | Solo se restan devoluciones de pagos `isValid`; prueba específica |
| Tests mockeados de `metricasAdmin.test.ts` | Baja | Endpoint nuevo; `/admin/metrics` no cambia su consulta |
| Retroactividad: una devolución altera un mes ya visto | Baja | Libro neto (decisión 2) |
| Turno cobrado y nunca marcado jugado | Baja | La fecha depende del cobro, no del estado (decisión 1) |
| Un día o un mes con neto negativo, o una reserva que aporta en dos días, confunde al dueño | Media | Desglose visible (en línea, en el lugar, devuelto) y aclaración en pantalla |
| Tarjetas obsoletas tras las acciones del dueño | Media | Refresco explícito tras cada acción (T2b) |
| Frontend sin pruebas automáticas; `showPicker()` y `color-scheme` varían por navegador | Media | Lint, build y guion manual en el navegador con muchas canchas; verificación de soporte en el diseño |
| `AdminDashboard.tsx` ya es muy grande | Media | Selector de mes, `CampoFecha` y la lista por día en componentes propios |
| Pagos reales: la fecha del pago es el registro por el webhook, no la aprobación en Mercado Pago | Baja | Aceptado; un pago aprobado cerca de medianoche puede caer el día siguiente si el webhook demora |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`, sin migraciones:

- T3: `git revert`; el listado vuelve a ignorar la query y el panel pierde los filtros.
- T2b: `git revert`; el panel vuelve a la tarjeta del mes en curso desde `/admin/metrics`. El endpoint nuevo queda sin uso.
- T2a2: `git revert`; desaparece `/admin/recaudacion` (revertir antes T2b).
- T2a1: `git revert`; el cálculo nuevo desaparece y `registrarCobroEnLugar` vuelve a renovar el instante. Los instantes conservados mientras tanto son válidos para el criterio anterior.
- T1: `git revert`; la grilla y los campos de fecha vuelven a su forma actual.

Las delta specs se fusionan recién al archivar. `main` no recibe el cambio hasta completarlo.

## Dependencias

- `politica-cobro` archivado (ya en `desarrollo`): `cobradoEnLugarEn`, `medioCobroLugar`, `montoCobrado` y `recaudacionAnterior`.
- Base de datos descartable `reservas_prueba` (puerto 5434) para `npm test`.
- Para el guion con pagos: ngrok y el vendedor de prueba de Mercado Pago (los hace el usuario).
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] Con 10 o más canchas, la grilla mantiene columnas de igual ancho, la columna del horario fija y scroll horizontal; el icono del calendario se ve y abre el selector.
- [ ] `GET /admin/recaudacion` devuelve el total y el desglose por día del negocio, solo con datos del negocio del dueño, y responde 400 ante fechas inválidas y 401 o 403 sin permisos.
- [ ] Una seña pagada en un mes por un turno del mes siguiente suma en el mes y el día del pago.
- [ ] Un saldo cobrado en el lugar suma el día del registro del cobro; cambiar el medio no lo mueve de día; borrarlo lo quita.
- [ ] Una devolución resta el día de `refundedAt` y no cambia el día ni el mes del pago.
- [ ] La seña de una reserva cancelada no devuelta suma; lo cobrado en el lugar de una cancelada no suma.
- [ ] Las reservas anteriores conservan su criterio por `createdAt`, sin sumar dos veces.
- [ ] El dueño elige un mes y ve la recaudación, las confirmadas y las canceladas de ese mes, y las mismas tarjetas para el día de la grilla y para el día o el mes del filtro de "Todas las reservas" (fase 5c; la lista por día se quitó); las tarjetas se actualizan tras cobrar, marcar jugado o cancelar.
- [ ] "Todas las reservas" filtra por día y por mes del turno; sin filtro, devuelve lo mismo que hoy.
- [ ] `tsc --noEmit`, `test:unit`, `npm test` contra `reservas_prueba`, lint y build del frontend en verde; guion en el navegador con muchas canchas y con pagos reales de prueba (pago, devolución y cobro en el lugar en días distintos).

## Puntos abiertos (para el diseño)

1. Frontera entre el libro de pagos y `recaudacionAnterior` para las reservas anteriores con pagos (riesgo de doble conteo).
2. Destino de `totalRevenueARS` en `/admin/metrics`: conservarlo con el criterio actual, alinearlo con el endpoint nuevo o retirarlo del uso del panel (ADM-005).
3. Pagos `isValid` de reservas `EXPIRED` o `PENDING`: confirmar si pueden existir y si suman (la decisión 3 no filtra por estado).
4. Monto de lo cobrado en el lugar si después se devuelve un pago en línea de la misma reserva: el saldo se calcula con lo cobrado en línea vigente al registrar el cobro o con el actual.
5. `porDia`: días sin movimientos completados en cero u omitidos; orden; formato de `fecha`.
6. Validación de `?date=` y `?month=` juntos (400 o precedencia) y rango invertido en `/admin/recaudacion`.
7. Índices por `cobradoEnLugarEn`, `BookingPayment.createdAt` o `refundedAt`: solo si el volumen lo justifica.
8. Soporte de `showPicker()` y de `color-scheme` / `scheme-dark` en Tailwind 4 (verificar con Context7 y el navegador).
