# Exploración: bloqueo-de-turnos (N.º 15)

Base: `desarrollo` en `2b063f3` (N.º 14 `horarios-por-cancha` archivado). Fuente de la exploración: agente `sdd-explore` del 2026-12-17. Espejo breve en Engram: `sdd/bloqueo-de-turnos/explore`.

Pedido (hoja de ruta, fila 15): el dueño bloquea tantos turnos como quiera, para un cliente fijo o por cualquier eventualidad: estado `BLOCKED` sobre `Booking` con nota, carga en lote (rango de horas, varias canchas y fechas, repetición semanal) y liberación por turno o por serie. No suma a métricas, recaudación ni topes; el jugador lo ve como ocupado, sin la nota. Modifica RES-016, ADM-012 y ADM-013.

## 1. Resumen ejecutivo

Modelar el bloqueo como `Booking` con estado nuevo `BLOCKED` es viable y barato. La restricción `bookings_sin_solapamiento` y la disponibilidad ya lo tratan como turno ocupado, porque su filtro es `status NOT IN (CANCELLED, EXPIRED)`. Lo difícil no es crearlo sino que no se filtre a las demás cuentas: seis consumidores contarían un `BLOCKED` por error si no se los toca de forma explícita (sección 2.3). Los dos más graves son "Mis reservas" del dueño y el cancelar del jugador, que dejaría pasar un `BLOCKED` (`booking.service.ts:242-254`).

Recomendación:
- `BLOCKED` como estado de `Booking`, con `userId` = dueño, `totalPrice` 0 y dos columnas nuevas: `nota` y `serieId`.
- El lote genera un `Booking` por turno real del horario de la cancha.
- Liberación borrando la fila (o, si se quiere auditoría, pasándola a `CANCELLED`).
- Conflicto con reservas ya existentes: no pisar nada y mostrar la lista de conflictos antes de confirmar.

El paso 4 de `validarTurnoReservable` (`booking.service.ts:127-128`) no es necesario con este modelo: el `EXCLUDE` ya rechaza el solape con 409. El gancho solo serviría para dar un mensaje distinto.

Tamaño estimado: 1.500 a 1.900 líneas en 4 o 5 tramos (sección 5).

## 2. Hallazgos (estado actual)

### 2.1 Modelo y restricciones

- `BookingStatus` tiene `PENDING, CONFIRMED, CANCELLED, COMPLETED, EXPIRED` (`schema.prisma:35-41`). Agregar `BLOCKED` es una migración aditiva.
  - `ALTER TYPE ... ADD VALUE` debe ir en una migración separada de cualquier uso del valor (el proyecto ya lo hizo con `SUPER_ADMIN`; nota en `20261125120100_roles_negocio`).
  - Un CHECK parcial que mencione `'BLOCKED'` debe ir en una migración posterior.
- `Booking` (`schema.prisma:252-290`) tiene `totalPrice` obligatorio (`Decimal`): para un bloqueo valdría 0. `paymentMethod` tiene valor por defecto `CASH`, así que no estorba.
- `bookings_titular_valido` es un CHECK: o hay `user_id` y no `guest_phone`, o al revés (`20261119120000_reserva_invitado/migration.sql:62-66`). Un `BLOCKED` necesita entonces `userId`: lo natural es el dueño que lo carga, igual que `createAdminBooking` (`booking.service.ts:529-543`). Eso resuelve la auditoría mínima de quién bloqueó, junto con `createdAt`.
- `bookings_sin_solapamiento` es un EXCLUDE gist por `court_id` y `tstzrange(start,end)`, `WHERE status NOT IN ('CANCELLED','EXPIRED')` (`20261119120100_sin_solapamiento_excluye_vencidas`). Un `BLOCKED` entra sin cambiar nada: un bloqueo no se puede crear sobre una reserva viva y una reserva no se puede crear sobre un bloqueo.
- `conBloqueoDeCancha` toma `pg_advisory_xact_lock(hashtext(courtId))` (`bloqueoCancha.ts:18-31`) y convierte la violación del EXCLUDE en 409 (`convertirReservaSolapada`). El lote debe usarlo una vez por cancha.
- Los topes por titular usan `filtroReservaFutura` (solo `PENDING` o `CONFIRMED`, `filtrosReserva.ts:53-57`): un `BLOCKED` no suma ahí y no hay que tocarlo.

### 2.2 Disponibilidad y validación

- `marcarDisponibilidad(turnos, ocupados)` es agnóstica del origen (`court.service.ts:26-41`); su comentario ya dice que el N.º 15 suma aquí los bloqueos.
- `getCourtAvailability` (`court.service.ts:112-125`) lee con `filtroOcupaTurno`, que ya incluye `BLOCKED`. El jugador y el invitado lo ven como `isAvailable: false` sin ningún campo nuevo y no reciben la nota.
- `getOccupiedSlots` (`booking.service.ts:280-305`) devuelve solo la hora de inicio y también incluye el bloqueo.
- `validarTurnoReservable` (`booking.service.ts:80-141`): el paso 3 valida el horario, el 5 la anticipación; el 4 queda vacío.
- `reactivarSiElTurnoEstaLibre` (`payment.service.ts:677-685`) usa `filtroOcupaTurno`: un pago tardío sobre un turno bloqueado queda `SLOT_TAKEN` (reembolso). Es correcto.

### 2.3 Consumidores que contarían mal un `BLOCKED` (hay que tocarlos)

| Lugar | Hoy | Problema |
|---|---|---|
| `getMetrics` (`admin.service.ts:344-376`) con `filtroNoVencida` (`filtrosReserva.ts:22-25`) | solo excluye `EXPIRED` | suma a `totalBookings`; los demás conteos se derivan por estado |
| `obtenerOcupacion` (`admin.service.ts:318`) y `contarEstado` (`ocupacion.ts:80-95`) | el `else` cuenta como `confirmados` | un bloqueo contaría como turno confirmado |
| `getUserBookings` (`booking.service.ts:202-213`), `where: { userId }` | sin filtro de estado | el dueño vería sus bloqueos en "Mis reservas" |
| `cancelBooking` del jugador (`booking.service.ts:242-254`) | rechaza `CANCELLED`, `COMPLETED` y `EXPIRED` | un `BLOCKED` del dueño pasaría y se cancelaría como reserva |
| `getAllBookingsForAdmin` (`booking.service.ts:307-331`) | sin filtro de estado | los bloqueos aparecerían en "Todas las Reservas" con precio 0 |
| `TRANSICIONES_PERMITIDAS` (`booking.service.ts:46-54`) | `Record<BookingStatus,...>` exhaustivo | no compila hasta agregar `BLOCKED: []` |

Consumidores que ya quedan bien sin cambios: recaudación (`recaudacion.ts:18-19,38`: solo `CONFIRMED` o `COMPLETED`), cobro en el lugar (`ESTADOS_COBRABLES_EN_EL_LUGAR`, `booking.service.ts:57-60`), vencimiento y barrido (solo `PENDING`), `reservasFuturas` del listado de canchas y `reservasFueraDelHorario` (`admin.service.ts:155-164`, usan `filtroReservaFutura`) y `actualizarEstadoSchema` (`booking.dto.ts:34`, no incluye `BLOCKED`). El tipo `Record<BookingStatus,...>` del frontend (`AdminDashboard.tsx:126-137`, `frontend/src/types/index.ts` y otros) romperá la compilación hasta cubrir el valor nuevo (39 menciones en 11 archivos).

### 2.4 Frontend

- `utils/grillaDelDia.ts`: `estaVigente` (línea 22) deja pasar `BLOCKED`. Hace falta un tipo de celda nuevo, `bloqueada` (con la nota), con precedencia propia; un bloqueo que cubre varias filas queda como "En curso" (líneas 76-80).
- `TarjetaReservaGrilla.tsx`, `DetalleReserva.tsx`, `cobroPanel.ts`: `resumenDeCobro`, `muestraCobro` y `sePuedeCancelar` (`AdminDashboard.tsx:143`) deben ignorar o diferenciar `BLOCKED`.
- La grilla va por `/bookings/admin/daily` (`booking.service.ts:333-354`, `filtroOcupaTurno`, incluye bloqueos). El historial usa `/admin/all`. El turno manual usa `/bookings/admin/create`.
- `BookingsPage.tsx` (jugador) usa `isAvailable` del servidor (línea 488), así que muestra el bloqueo ocupado sin cambios.

## 3. Specs afectadas (`openspec/specs/`)

- **RES-016** (`reservas/spec.md:723`): hoy "reserva creada por el dueño, CONFIRMED". Aclarar que el bloqueo es otra vía y que el solape con un bloqueo responde 409.
- **ADM-012** (`administracion/spec.md:560`): precedencia de celdas. Se agrega la celda "Bloqueado" (con la nota) y se reescriben los pasos de precedencia.
- **ADM-013** (`administracion/spec.md:755`): historial. Decidir si los bloqueos aparecen.
- A revisar con delta spec: métricas (ADM-004 a ADM-006), `/admin/ocupacion` (ADM-036 a ADM-038), estadísticas del período (ADM-035), RES-001, RES-010 y RES-011 (vista y cancelación del jugador), topes (RES-031, RES-038, RES-039), disponibilidad (CAN-005, CAN-006, CAN-022) y cancelar (RES-022).
- Observación abierta de CAN-006: una reserva desalineada cargada por SQL no marca ocupado el turno contiguo.

## 4. Decisiones abiertas: tradeoffs y recomendación

### (a) `Booking` con `BLOCKED` o tabla propia

**`Booking` con `BLOCKED` (recomendado).**
- A favor: el EXCLUDE, el bloqueo por cancha, la disponibilidad, la grilla y `filtroOcupaTurno` funcionan sin cambios; un solo lugar de verdad para "turno ocupado".
- En contra: `Booking` carga campos de dinero y titular que aquí no aplican (`totalPrice` 0, `userId` = dueño) y hay que excluir `BLOCKED` en cada consumidor. Mitigación: un helper `filtroReservaReal` y una prueba de consumidores por estado.
- Costo: migración de enum, `nota` y `serieId`, y opcionalmente un CHECK de coherencia.

**Tabla propia (`BloqueoCancha`).**
- A favor: sin riesgo de contaminar métricas.
- En contra: hay que duplicar la restricción de no solape contra `bookings` (un EXCLUDE no cruza tablas) con vista, trigger o chequeo manual bajo el mismo lock, con riesgo de carrera; la disponibilidad y la grilla deben unir dos fuentes.

Campos que un bloqueo debe cumplir hoy: `courtId`, `negocioId` (el trigger `bookings_negocio_coherente` exige que coincida con el del complejo), `startTime`, `endTime`, `totalPrice` y titular (`userId`).

### (b) Lote y series

- Identificar la serie con `serieId` (UUID nullable) en `Booking`; cada ocurrencia es una fila `BLOCKED` con el mismo `serieId`. Alternativa: tabla `SerieBloqueo` con nota, creador y regla; más limpia para auditoría pero agrega un modelo.
- Repetición semanal: exigir un fin explícito (`hasta` y/o `cantidad`) y un tope (por ejemplo 12 meses o 200 turnos por pedido). No permitir "para siempre".
- Orden de creación: por cancha, bajo `conBloqueoDeCancha`; varias canchas implican varias transacciones, así que hay que decidir la atomicidad.

### (c) Turno del lote que ya tiene reserva

- Rechazar todo con 409 y la lista de conflictos: simple y predecible.
- Omitir los ocupados con informe `{creados, omitidos[]}`: cómodo para un cliente fijo semanal, pero una semana que falla en silencio puede dar la falsa impresión de que se bloqueó.
- Previsualizar con el mismo cálculo (sin escribir) y que el dueño elija.
- Recomendación: vista previa con la lista de conflictos y confirmar con "omitir ocupados" explícito. Nunca cancelar la reserva de un jugador sin acción manual (habría devoluciones y pagos de por medio). Una `PENDING` vencida que aún no se barrió: llamar a `liberarReservasVencidas` primero.

### (d) Vista del jugador e invitado

- Ya sale ocupado vía `isAvailable`, sin la nota. No hay que cambiar la API pública.
- Ninguna vista del jugador o del invitado debe devolver `status: "BLOCKED"` ni la nota: el bloqueo solo aparece en `GET /bookings/admin/*`. `vistaJugador.ts` es lista blanca, pero `getUserBookings` filtra solo por `userId` y hay que excluirlo ahí.
- El invitado consume la disponibilidad pública y `reservaInvitado.service.ts` (`validarTurnoReservable`); el EXCLUDE devuelve 409 si choca con un bloqueo.

### (e) Interacción con horarios

- Para el lote, generar los turnos con `turnosDelDia(filas, fecha)` (`horarios.ts:158`) y recortar contra el rango pedido: cada bloqueo coincide con un turno real y "liberar por turno" funciona por celda.
- Un rango libre que no coincide con los turnos crea un `Booking` de duración arbitraria: se vería "En curso" y no sería liberable fila por fila. Se puede permitir validando múltiplos de 15 minutos; falta decidir si puede caer fuera del horario.
- Cruce de la medianoche: el turno pertenece al día calendario en que empieza (decisión del N.º 14).
- Turnos de distinta duración por día: `turnosDelDia` resuelve cada día con su fila.
- Cambio de horario posterior: los bloqueos que queden fuera del nuevo horario no se cuentan hoy en `reservasFueraDelHorario`.

### (f) Liberación

- Por turno: `DELETE /bookings/admin/bloqueos/:id` (solo `BLOCKED`, del negocio, 404 igual que inexistente).
- Por serie: `DELETE .../series/:serieId`. Recomendación: solo las futuras.
- Borrado físico o `CANCELLED`: borrar es más simple y no ensucia métricas ni historial (un bloqueo no tiene pagos); `CANCELLED` conserva el rastro pero obliga a filtrar los bloqueos en `cancelledCount` (`admin.service.ts:366-368`) y en "Todas". Recomendación: borrado físico y registrar en un log de aplicación quién liberó.
- Liberar toma `conBloqueoDeCancha` por cancha.

### (g) Auditoría mínima

`userId` = dueño que bloqueó y `createdAt` bastan con una sola cuenta de dueño por negocio (`users_un_dueno_por_negocio`). Quién liberó solo se guarda con `CANCELLED` o con una tabla de eventos; no hace falta hoy.

## 5. Tamaño estimado por tramos (presupuesto ~400 líneas)

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 | Migraciones (enum `BLOCKED`; `nota`, `serieId`, índice y CHECK de coherencia), módulo puro `bloqueos.ts` (expandir lote y repetición semanal con `turnosDelDia`, detección de conflictos), pruebas unitarias | 400-450 |
| T2 | Servicio y rutas: previsualizar y crear lote con `conBloqueoDeCancha`, liberar por turno y por serie, pruebas con base | 450-550 |
| T3 | Exclusiones en consumidores (métricas, ocupación, "Mis reservas", cancelar del jugador, historial, `TRANSICIONES_PERMITIDAS`), helper `filtroReservaReal` y pruebas por estado | 250-350 |
| T4 | Frontend: tipo de celda `bloqueada`, tarjeta y detalle, `Record<BookingStatus,...>`, liberar desde la grilla | 300-400 |
| T5 | Frontend: formulario de lote (rango de horas, varias canchas y fechas, repetición semanal, vista previa de conflictos) | 400-500 |
| Cierre | Guiones del navegador, documentación, fusión de specs y archivo | docs |

El total (1.500 a 1.900 líneas) supera el presupuesto de un cambio: se parte en tramos con commit propio.

## 6. Riesgos

1. Fuga de `BLOCKED` en consumidores olvidados (riesgo principal). Mitigación: T3 con una prueba que recorra cada consumidor con un bloqueo y un helper único.
2. Cancelación por la vía del jugador: el guard actual deja pasar `BLOCKED`. Corregir con una guarda explícita y 404, no 409, para no revelar su existencia.
3. Tamaño del lote y bloqueo por cancha: `conBloqueoDeCancha` tiene `timeout: 10000` y `lock_timeout 5s` (`bloqueoCancha.ts:10,24`); un lote grande puede acercarse al límite. Usar `createMany` y/o un tope por pedido.
4. Migración de enum: `ADD VALUE` en transacción aparte; la base descartable debe aplicarla. Las pruebas que simulan Prisma con listas de estados pueden requerir ajuste (17 archivos del backend mencionan estados).
5. Cambio posterior de horarios: un bloqueo puede quedar fuera del horario.
6. Grilla del frontend: un `BLOCKED` sin tratamiento aparecería como reserva con precio 0.
7. Tipos del frontend: 39 menciones deben cubrir el estado nuevo para compilar.

## 7. Preguntas de producto abiertas (de a una, por impacto)

1. Conflicto con reservas existentes en el lote: ¿rechazar todo, omitir los ocupados con informe, o vista previa y que el dueño decida? (recomendado: vista previa más "omitir ocupados" explícito).
2. ¿El bloqueo cuenta como ocupado en el porcentaje de ocupación de Estadísticas? Opciones: no cuenta en nada, o no suma turnos pero resta de la capacidad.
3. ¿Se puede bloquear fuera del horario de la cancha? (recomendado: no).
4. Atomicidad del lote entre canchas: ¿todo o nada, o por cancha?
5. Repetición semanal: ¿hasta una fecha, por cantidad, o ambas? ¿Máximo permitido?
6. ¿Dónde se ven y se gestionan los bloqueos? ¿En "Todas las Reservas" con estado propio o en una sección aparte? Determina si ADM-013 los lista y cómo cuentan en `reservasFuturas`.
7. Liberar por serie: ¿solo los turnos futuros o todos? ¿Se puede liberar un turno suelto sin romper el resto?
8. Nota: ¿obligatoria u opcional, longitud máxima (propuesta: 200 caracteres)? ¿Editable después?
9. ¿El dueño puede bloquear un turno que ya empezó? (propuesta: la misma regla que RES-016).

## 8. Recomendación final

- Modelo: `BLOCKED` en `Booking` (`userId` = dueño, `totalPrice` 0, `nota`, `serieId`), borrado físico al liberar.
- Lote: un `Booking` por turno de `turnosDelDia`, bajo `conBloqueoDeCancha` por cancha, con vista previa de conflictos; nunca se cancelan reservas existentes.
- Primero T1 y T2 (backend y migraciones), después T3 (exclusiones: lo que más riesgo cubre) y por último el frontend.
- Antes de proponer, resolver las preguntas 1, 2 y 6: cambian el alcance de las specs y de T3.

## Notas del entorno

- No hay índice `.codegraph/` (se usó lectura y búsqueda de texto).
- Context7 no se consultó: nada depende de una librería salvo `ALTER TYPE ... ADD VALUE` de PostgreSQL y las migraciones de Prisma 5.22, que se infiere de la nota de `20261125120100_roles_negocio` y no está verificado contra la documentación.
