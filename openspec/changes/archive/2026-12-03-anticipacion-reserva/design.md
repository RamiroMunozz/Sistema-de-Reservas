# Diseño: anticipacion-reserva

## Enfoque técnico

Se usa el enfoque 1 de la exploración, tal como lo fija la propuesta. Un turno se guarda como **hora de reloj del negocio con rótulo UTC**: las 18:00 de Buenos Aires se guardan como `18:00:00.000Z`. Ese formato no cambia.

El defecto aparece cuando ese valor se compara con un **instante real** (`new Date()`, `Date.now()`). La corrección consiste en llevar el "ahora" al mismo formato antes de comparar:

```
instante real (new Date())  ──horaDelNegocio()──►  hora de reloj del negocio con rótulo UTC
                                                     │
startTime guardado (hora de reloj con rótulo UTC) ───┴──► comparación directa (mismo formato)
```

Las métricas son el caso inverso. `createdAt` es un instante real, pero el período lo eligen como fechas de reloj del negocio. Ahí se convierten los límites del período (hora de reloj) a instantes reales con `instanteDesdeHoraDelNegocio()`.

Piezas:

1. **Backend, núcleo:** módulo puro `backend/src/core/tiempo/horaNegocio.ts` con la constante de zona y las dos conversiones.
2. **Backend, regla:** función pura `validarAnticipacion` en `backend/src/modules/bookings/anticipacion.ts`, que `validarTurnoReservable` llama con una regla obligatoria.
3. **Backend, métricas:** `AdminService.getMetrics` convierte los límites del mes local a instantes reales.
4. **Frontend:** copia de la conversión en `frontend/src/utils/horaNegocio.ts` y su uso en tres páginas.
5. **Documentación:** convención escrita en `AGENTS.md`, la skill `dominio-reservas` y el glosario.

El backend es la autoridad. Si el frontend se equivoca, el backend responde 400 y no se crea una reserva inválida.

## Decisiones de arquitectura

### D1. Convertir el "ahora" a hora del negocio con `Intl`

**Elección:** `horaDelNegocio(instante: Date): Date` usa `Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year, month, day, hour, minute, second })` con `formatToParts`. Con esas partes arma `Date.UTC(...)` y le suma los milisegundos del instante original (`instante.getUTCMilliseconds()`), porque `Intl` no los devuelve.

**Alternativas descartadas:**
- Restar 3 horas fijas: es un número mágico y se rompe si la zona vuelve a tener horario de verano.
- Convertir cada `startTime` a instante real: es más complejo y no aporta nada, porque lo guardado ya es hora de reloj.
- Librería de zonas horarias (`date-fns-tz`, `luxon`): suma una dependencia en dos paquetes para una sola conversión.

**Motivo:** no agrega dependencias, compara directo con lo guardado y la zona queda en un solo lugar. `hourCycle: "h23"` evita que medianoche salga como `24` en algunos motores. Conservar los milisegundos hace que el borde 59:59.999 se pueda probar con exactitud.

### D2. La zona es una constante, no una columna

**Elección:** `export const ZONA_HORARIA_NEGOCIO = "America/Argentina/Buenos_Aires";` en `horaNegocio.ts` (backend) y la misma constante en el frontend.

**Alternativas descartadas:** columna `zonaHoraria` en `Negocio` (fuera de alcance según la propuesta, requiere migración y pantalla de configuración).

**Motivo:** decisión 4 de la propuesta. Si más adelante se agrega la columna, las funciones ya reciben la zona en un solo punto y se puede pasar como parámetro sin cambiar el resto.

### D3. Conversión inversa para las métricas por punto fijo

**Elección:** `instanteDesdeHoraDelNegocio(reloj: Date): Date` calcula el desfase de la zona en ese momento y lo resta, en dos pasadas:

```
desfase1 = horaDelNegocio(reloj) - reloj
candidato = reloj - desfase1
desfase2 = horaDelNegocio(candidato) - candidato
resultado = reloj - desfase2
```

Para Buenos Aires (UTC-3 fijo) las dos pasadas dan lo mismo. La segunda pasada cubre el día de un cambio de horario si algún día vuelve a existir.

**Alternativas descartadas:**
- Sumar 3 horas fijas a los límites: número mágico, mismo problema que en D1.
- Cambiar solo el mes que pide el frontend: deja afuera las reservas creadas entre las 21:00 y las 24:00 del último día (ver exploración, sección B). La propuesta ya eligió alinear el backend (decisión 5).

**Motivo:** reutiliza `horaDelNegocio` y no agrega otra fuente de verdad sobre la zona.

Resultado esperado, como ejemplo: el período `2026-12-01` a `2026-12-31` filtra `createdAt` entre `2026-12-01T03:00:00.000Z` y `2027-01-01T02:59:59.999Z`.

### D4. La regla de anticipación es un parámetro obligatorio

**Elección:** `validarTurnoReservable` recibe un quinto parámetro obligatorio `regla: ReglaAnticipacion`, con dos valores:

| Valor | Quién lo usa | Regla |
|---|---|---|
| `"PUBLICA"` | `createBooking` (jugador, y también el dueño que reserva desde la página pública) y `ReservaInvitadoService.crear` | `inicio - ahora >= 60 min` |
| `"DUENO"` | `createAdminBooking` (carga manual desde el panel) | `inicio > ahora` |

**Alternativas descartadas:**
- Parámetro opcional con valor por defecto: una llamada nueva podría quedar con una regla implícita sin que nadie lo note.
- Deducir la regla del rol del usuario: un dueño que reserva desde la página pública debe recibir la regla del jugador (decisión 3), así que el rol no alcanza; lo que decide es la vía.
- Objeto de opciones: cambia más líneas en las tres llamadas y en las pruebas sin aportar claridad con un solo dato nuevo.

**Motivo:** TypeScript obliga a cada llamada a elegir la regla. El nombre `"PUBLICA"` describe la vía, no el rol, y por eso cubre al jugador, al invitado y al dueño que usa la página pública.

### D5. La regla vive en una función pura aparte

**Elección:** `validarAnticipacion(inicio: Date, regla: ReglaAnticipacion, ahoraNegocio: Date): void` en `backend/src/modules/bookings/anticipacion.ts`. Lanza `AppError` (400):

1. Si `inicio <= ahoraNegocio`: "No se puede reservar un turno pasado." (las dos reglas).
2. Si la regla es `"PUBLICA"` y `inicio - ahoraNegocio < 60 * 60 * 1000`: "Los turnos se pueden reservar hasta 1 hora antes de su inicio."

`validarTurnoReservable` reemplaza `if (start <= new Date())` por `validarAnticipacion(start, regla, horaDelNegocio(new Date()))`, **en el mismo lugar** (después de validar la cancha).

**Alternativas descartadas:** dejar la lógica dentro de `validarTurnoReservable`. Funciona, pero para probar los bordes habría que mockear Prisma en cada caso.

**Motivo:** los bordes (60:00 exactos, 59:59.999, inicio igual a ahora, cruce de día) se prueban sin base y sin mocks. Recibir `ahoraNegocio` como parámetro hace la función determinista. Mantener la posición conserva el orden actual de errores: una cancha inexistente sigue respondiendo "La cancha no existe." antes que el error de tiempo.

### D6. El orden 400 antes de 503 en la reserva de invitado no cambia

**Elección:** no se mueve nada en `ReservaInvitadoService.crear`. `validarTurnoReservable` ya corre antes de `verificarAplicacionConfigurada()` y de `obtenerCliente(idNegocio)`.

**Motivo:** RES-023 pide que un turno a menos de 1 hora responda 400 aunque el negocio no tenga Mercado Pago conectado. El orden actual ya lo cumple; solo hacen falta pruebas que lo fijen.

### D7. Copia de la función en el frontend

**Elección:** `frontend/src/utils/horaNegocio.ts` con la misma `ZONA_HORARIA_NEGOCIO`, la misma `horaDelNegocio` y `MINUTOS_ANTICIPACION = 60`, más dos ayudantes de lectura:
- `fechaDelNegocio(instante: Date): string`: devuelve `YYYY-MM-DD` del día del negocio.
- `estadoTemporalDelTurno(inicio: Date, ahoraNegocio: Date): "PASADO" | "CERRADO" | "ABIERTO"`.

**Alternativas descartadas:** paquete compartido entre backend y frontend. El repositorio no tiene esa infraestructura (sin workspaces) y montarla excede este cambio.

**Motivo:** la función tiene unas 15 líneas. Se mantiene el mismo nombre y la misma implementación para poder compararlas a ojo. El riesgo de que diverjan queda acotado porque el backend es la autoridad.

### D8. Estado "Cerrado" en la grilla pública

**Elección:** en `BookingsPage.tsx`, cada horario tiene uno de estos rótulos, en este orden de prioridad:

| Condición | Rótulo | Botón |
|---|---|---|
| Ocupado | "Ocupado" | deshabilitado |
| `inicio <= ahora del negocio` | "Pasado" | deshabilitado |
| `0 < inicio - ahora < 60 min` | "Cerrado" | deshabilitado |
| resto | sin rótulo | habilitado |

"Cerrado" usa el mismo estilo visual que "Pasado". `handleOpenBookingModal` usa la misma condición para no abrir el modal.

**Motivo:** decisión del usuario. "Pasado" para un turno que todavía no empezó sería falso.

### D9. El "ahora" del frontend sigue siendo un instante real

**Elección:** los estados `ahora` de `BookingsPage` y `MyBookingsPage` siguen guardando `Date.now()`. La conversión se hace al comparar: `horaDelNegocio(new Date(ahora)).getTime()`.

**Alternativas descartadas:** guardar en el estado el valor ya convertido. Mezcla formatos en una misma variable de tipo `number` y es fácil volver a compararlo con un instante real.

**Motivo:** cada variable tiene un solo significado. No se agrega renovación periódica (fuera de alcance): el "ahora" se renueva al cargar la disponibilidad y, si el turno ya cerró, el backend responde 400.

## Flujo de datos

### Alta de reserva (las tres vías)

```
POST /bookings ───────────────► createBooking ─────────┐ regla "PUBLICA"
POST /negocios/:slug/... ─────► ReservaInvitado.crear ─┤ regla "PUBLICA"
POST /bookings/admin/create ──► createAdminBooking ────┤ regla "DUENO"
                                                       ▼
                               validarTurnoReservable(courtId, inicio, fin, idNegocio, regla)
                                 1. validarHorario (inicio < fin)
                                 2. cancha existe, es del negocio y está activa
                                 3. validarAnticipacion(inicio, regla, horaDelNegocio(new Date()))
                                       ├─ inicio <= ahora ──────────► 400 "No se puede reservar un turno pasado."
                                       ├─ PUBLICA y < 60 min ───────► 400 "Los turnos se pueden reservar hasta 1 hora antes de su inicio."
                                       └─ ok
                                                       ▼
                               (invitado) verificar Mercado Pago → 503 si no hay conexión
                               bloqueo de cancha → create
```

### Métricas

```
GET /admin/metrics?startDate=2026-12-01&endDate=2026-12-31
  getMetrics
    inicio = instanteDesdeHoraDelNegocio(2026-12-01T00:00:00.000Z) = 2026-12-01T03:00:00.000Z
    fin    = instanteDesdeHoraDelNegocio(2026-12-31T23:59:59.999Z) = 2027-01-01T02:59:59.999Z
    prisma.booking.findMany({ createdAt: { gte: inicio, lte: fin }, ... })
```

### Frontend

```
Date.now() ──► estado `ahora` (instante real)
                  │
                  ▼ al renderizar
          horaDelNegocio(new Date(ahora))
                  │
     ┌────────────┼───────────────────────────┐
     ▼            ▼                           ▼
BookingsPage   MyBookingsPage             AdminDashboard
"hoy" y        "Cancelar" visible si      fecha inicial de la grilla y
Pasado/        inicio > ahora del         del turno manual; año y mes
Cerrado        negocio                    de las métricas
```

## Cambios por archivo

### Unidad 1: backend

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/core/tiempo/horaNegocio.ts` | Crear | `ZONA_HORARIA_NEGOCIO`, `horaDelNegocio`, `instanteDesdeHoraDelNegocio`. |
| `backend/src/modules/bookings/anticipacion.ts` | Crear | `ReglaAnticipacion`, `MINUTOS_ANTICIPACION`, mensajes y `validarAnticipacion`. |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | Quinto parámetro `regla` en `validarTurnoReservable`; reemplaza la comparación de la línea 85; `createBooking` pasa `"PUBLICA"` y `createAdminBooking` pasa `"DUENO"`. Actualizar el comentario JSDoc. |
| `backend/src/modules/public/reservaInvitado.service.ts` | Modificar | Pasa `"PUBLICA"`. |
| `backend/src/modules/admin/admin.service.ts` | Modificar | `getMetrics` usa `instanteDesdeHoraDelNegocio` para los límites. |
| `backend/tests/horaNegocio.test.ts` | Crear | Pruebas puras de las dos conversiones. |
| `backend/tests/anticipacionReserva.test.ts` | Crear | Pruebas puras de `validarAnticipacion` y pruebas por vía (HTTP con Prisma mockeado). |
| `backend/tests/validacionReservas.test.ts` | Modificar | Las tres llamadas directas a `validarTurnoReservable` (líneas 615, 624 y 636) pasan la regla. |
| `backend/tests/reservaInvitadoCrear.test.ts` | Modificar | Escenarios de RES-023: menos de 1 hora da 400, también sin conexión de Mercado Pago. |
| `backend/tests/metricasAdmin.test.ts` | Modificar | Los límites exactos de `createdAt` para un mes y para diciembre (cruce de año). |

### Unidad 2: frontend y documentación

| Archivo | Acción | Descripción |
|---|---|---|
| `frontend/src/utils/horaNegocio.ts` | Crear | Copia de `ZONA_HORARIA_NEGOCIO` y `horaDelNegocio`, más `MINUTOS_ANTICIPACION`, `fechaDelNegocio` y `estadoTemporalDelTurno`. |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | `selectedDate` inicial con `fechaDelNegocio(new Date())`; `isSlotPast` pasa a usar `estadoTemporalDelTurno`; rótulo "Cerrado"; mismo bloqueo en `handleOpenBookingModal`. |
| `frontend/src/pages/MyBookingsPage.tsx` | Modificar | `puedeCancelar` compara con `horaDelNegocio(new Date(ahora))`. |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | `selectedDate` inicial con `fechaDelNegocio(new Date())`; año, mes y último día de las métricas desde `horaDelNegocio(new Date())` con métodos `getUTC*`. |
| `AGENTS.md` | Modificar | Aclarar "UTC Estricto": `startTime` y `endTime` son hora de reloj del negocio con rótulo UTC; los instantes reales (`createdAt`, `expiresAt`, `refundedAt`) son UTC verdadero; nunca comparar unos con otros sin convertir. |
| `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Misma aclaración en la regla 1 y la regla de anticipación por vía. |
| `docs/producto/glosario.md` | Modificar | Términos "hora del negocio" y "anticipación de la reserva". |

`ReservaInvitadoPage.tsx` no cambia: su cuenta regresiva usa `expiresAt`, que es un instante real.

## Interfaces y contratos

### `backend/src/core/tiempo/horaNegocio.ts`

```ts
export const ZONA_HORARIA_NEGOCIO = "America/Argentina/Buenos_Aires";

/**
 * Recibe un instante real y devuelve la hora de reloj del negocio con rótulo UTC:
 * sus campos getUTC* son la fecha y la hora de Buenos Aires en ese instante.
 * Es el mismo formato en que se guardan startTime y endTime.
 */
export const horaDelNegocio = (instante: Date): Date => { /* Intl + Date.UTC + ms */ };

/**
 * Inversa de horaDelNegocio: recibe una hora de reloj del negocio con rótulo UTC
 * y devuelve el instante real. Se usa para filtrar instantes reales (createdAt)
 * por fechas del negocio.
 */
export const instanteDesdeHoraDelNegocio = (reloj: Date): Date => { /* punto fijo, D3 */ };
```

### `backend/src/modules/bookings/anticipacion.ts`

```ts
export type ReglaAnticipacion = "PUBLICA" | "DUENO";

export const MINUTOS_ANTICIPACION = 60;
export const MENSAJE_TURNO_PASADO = "No se puede reservar un turno pasado.";
export const MENSAJE_ANTICIPACION =
  "Los turnos se pueden reservar hasta 1 hora antes de su inicio.";

/** Lanza AppError (400) si el turno no se puede reservar por la vía indicada. */
export const validarAnticipacion = (
  inicio: Date,
  regla: ReglaAnticipacion,
  ahoraNegocio: Date,
): void => { /* D5 */ };
```

### `validarTurnoReservable` (firma nueva)

```ts
export const validarTurnoReservable = async (
  courtId: string,
  startTime: string | Date,
  endTime: string | Date,
  idNegocio: string | null,
  regla: ReglaAnticipacion,
) => { /* ... */ };
```

El valor de retorno no cambia.

### `frontend/src/utils/horaNegocio.ts`

```ts
export const ZONA_HORARIA_NEGOCIO = "America/Argentina/Buenos_Aires";
export const MINUTOS_ANTICIPACION = 60;
export type EstadoTemporalTurno = "PASADO" | "CERRADO" | "ABIERTO";

export const horaDelNegocio = (instante: Date): Date => { /* igual al backend */ };
export const fechaDelNegocio = (instante: Date): string => { /* YYYY-MM-DD */ };
export const estadoTemporalDelTurno = (
  inicio: Date,
  ahoraNegocio: Date,
): EstadoTemporalTurno => { /* D8 */ };
```

Sin cambios en rutas, DTO, respuestas ni esquema de base. Solo cambian el criterio y un mensaje de error 400 nuevo.

## Estrategia de pruebas

TDD estricto en el backend: cada prueba se escribe primero, se observa el RED y se registra. Todas van al proyecto `unit` (no usan la base), con `vi.useFakeTimers({ toFake: ["Date"] })` y `vi.setSystemTime(...)`. No hace falta tocar `ARCHIVOS_CON_BASE`.

Referencia de horarios: Buenos Aires es UTC-3, así que las 16:00 locales son `19:00:00.000Z`.

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unitaria pura | `horaDelNegocio`: `2026-12-03T19:00:00.000Z` da `2026-12-03T16:00:00.000Z` | `horaNegocio.test.ts` |
| Unitaria pura | Cruce de día: `2026-12-04T01:30:00.000Z` (22:30 local) da el día 3 | ídem |
| Unitaria pura | Fin de mes y fin de año: `2027-01-01T02:59:59.999Z` da `2026-12-31T23:59:59.999Z` | ídem |
| Unitaria pura | Medianoche sale `00`, no `24` | ídem |
| Unitaria pura | Se conservan los milisegundos | ídem |
| Unitaria pura | `instanteDesdeHoraDelNegocio` es la inversa (ida y vuelta) | ídem |
| Unitaria pura | `validarAnticipacion` con regla `PUBLICA`: 60:00 exactos se permite; 59:59.999 da el mensaje de anticipación; inicio igual a ahora y anterior dan "turno pasado" | `anticipacionReserva.test.ts` |
| Unitaria pura | `validarAnticipacion` con regla `DUENO`: 10 minutos se permite; 1 ms se permite; inicio igual a ahora da "turno pasado" | ídem |
| Unitaria pura | A las 23:30 locales, el turno de las 00:00 del día siguiente: `PUBLICA` lo rechaza y `DUENO` lo permite | ídem |
| HTTP (Prisma mockeado) | `POST /bookings` a las 16:00 locales: el turno de las 17:00 da 201 y el de las 16:30 da 400 con el mensaje nuevo | `anticipacionReserva.test.ts`, con el mismo patrón de mocks que `validacionReservas.test.ts` |
| HTTP (Prisma mockeado) | `POST /bookings/admin/create`: turno en 10 minutos se acepta; turno iniciado da "turno pasado" | ídem |
| Servicio (mocks) | Reserva de invitado a menos de 1 hora: 400, sin consultar Mercado Pago (también sin conexión) | `reservaInvitadoCrear.test.ts` |
| Servicio (mocks) | Métricas: `2026-12-01`/`2026-12-31` filtra `createdAt` entre `2026-12-01T03:00:00.000Z` y `2027-01-01T02:59:59.999Z` | `metricasAdmin.test.ts` |
| Regresión | Las pruebas que aseveran "No se puede reservar un turno pasado." siguen pasando | corrida completa de `npm run test:unit` |
| Base | Sin pruebas nuevas; las del proyecto `db` usan fechas lejanas | `npm test` contra `reservas_prueba` al cerrar la unidad 1 |
| Frontend | Sin pruebas automáticas (quedan para `calidad-ci`) | `npm run lint`, `npm run build` y prueba manual con chrome-devtools: grilla a las 22:00 locales, rótulos "Cerrado" y "Pasado", "Cancelar" y mes de las métricas |

Para la prueba manual del frontend se puede cambiar la zona horaria del navegador (chrome-devtools, emulación de zona) y confirmar que el resultado no depende de ella.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos.

Nota de multi-tenant: no se agrega ninguna consulta nueva. `validarTurnoReservable` sigue filtrando la cancha por negocio igual que hoy, y `getMetrics` sigue filtrando por `negocioId`.

## Migración y despliegue

No requiere migración: no cambia el esquema ni los datos guardados.

Entrega en dos unidades, cada una por debajo de 400 líneas, commiteadas por el usuario en `desarrollo` sin PR:

| Unidad | Contenido | Líneas estimadas | Se puede revertir sola |
|---|---|---|---|
| 1. Backend | Núcleo de hora, regla, tres llamadas, métricas y pruebas | 235 a 315 | Sí: vuelve la comparación anterior |
| 2. Frontend y documentación | Función del frontend, tres páginas, `AGENTS.md`, skill y glosario | 100 a 150 | Sí: el backend sigue rechazando lo que corresponde |

La unidad 1 va primero, así el backend ya protege la regla antes de que cambie la interfaz. El cambio de ADM-004 mueve al mes correcto las reservas creadas entre las 21:00 y las 24:00 del último día del mes; es la corrección buscada.

## Preguntas abiertas

Ninguna que bloquee. Dos puntos quedan a revisar en la fase de tareas:

- [ ] Confirmar en las delta specs que la grilla del panel del dueño no necesita rótulos de tiempo nuevos (hoy no marca turnos pasados y la propuesta no lo pide).
- [ ] Confirmar que no hace falta poner un `min` al selector de fecha de `BookingsPage` (no está en el alcance; los días pasados ya muestran todos sus turnos como "Pasado").
