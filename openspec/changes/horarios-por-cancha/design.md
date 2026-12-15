# Diseño: horarios-por-cancha (N.º 14)

Fuente: `proposal.md` (decisiones 1 a 6 y pregunta 4 resuelta: no se reabren), `exploration.md` de esta carpeta y la decisión del usuario del 2026-12-15 sobre la ventana más corta que el turno (D10). Base verificada: `desarrollo` en `ddebffe`. Cada afirmación sobre el código cita la ruta y la línea leídas. Las delta specs de `canchas`, `reservas` y `administracion` fijan los nombres del contrato (`schedules`, `dayOfWeek`, `openTime`, `closeTime` en texto `HH:MM`, `slotDurationMinutes`, `reservasFueraDelHorario`), los mensajes 400, la forma del `PUT` y los textos visibles; este diseño los usa tal cual. Ante cualquier diferencia de texto o de nombre, gana la spec; en la mecánica técnica, gana este diseño.

**Pasada de alineación (2026-12-15).** El diseño y las delta specs se escribieron en paralelo; esta pasada los dejó coherentes: mensaje de RES-004, regla de superposición sin horario por defecto dentro del `PUT` (D10), ventana más corta que el turno rechazada (D10, decisión nueva), `schedules` del panel como filas guardadas (D12, ADM-046), editor en ADM-047 con su validación previa (D16), textos de las celdas, de la nota y del aviso (D14 a D16), reparto de `minutosEnHorario` por día calendario (D8) y recuento de las pruebas afectadas (D5).

Context7 no estuvo disponible para este agente en ninguna de las dos pasadas (no figura entre sus herramientas). Lo que depende de documentación externa se marca "sin verificar" con su plan de verificación en ejecución: la representación de `@db.Time` en Prisma 5.22 (D3), si `superRefine` de Zod 4.4 corre con elementos inválidos (D9) y el comportamiento de `<input type="time">` en los navegadores (D16).

## Enfoque técnico

1. **Un módulo puro, `backend/src/modules/courts/horarios.ts`**, dueño exclusivo de CAN-022: horario por defecto, día cerrado, cruce de la medianoche, fila que rige un turno (la del día o la del día anterior), generación de turnos de un día calendario, validación de un turno, ventanas abiertas de un día calendario (capacidad) y validación de la semana del `PUT`. Trabaja en minutos; no toca Prisma. Ningún otro archivo del backend decide qué fila rige un turno.
2. **Integración en tres consumidores existentes**: `validarTurnoReservable` (jugador, invitado y dueño), `CourtService.getCourtAvailability` y `admin/ocupacion.ts`. Se borran las dos copias del horario por defecto.
3. **Escritura nueva** `PUT /api/v1/admin/courts/:id/horarios` en el módulo `admin` (patrón de `updateCourt`), con el bloqueo de cancha existente como transacción; **lectura** con `schedules` en `GET /admin/complexes`.
4. **Frontend**: una copia mínima de la generación de turnos en `frontend/src/utils/horarios.ts` (precedente: la copia de `horaDelNegocio`) para la grilla del dueño; la grilla del jugador consume la disponibilidad del servidor y deja de calcular `endTime`. Editor de horarios nuevo sobre `VentanaDialogo`.
5. **Sin migraciones ni dependencias nuevas.** Orden de tramos con el editor al final, para que ninguna cancha real tenga un horario distinto del defecto mientras las grillas viejas sigan vivas.

## Decisiones de arquitectura

### D1. Modelo interno en minutos y tipos del módulo

**Elección**: el módulo representa todo en minutos enteros desde la medianoche del día de la fila; el fin de una fila que cruza la medianoche se guarda "corrido" (más de 1440).

```ts
// backend/src/modules/courts/horarios.ts
export const GRANULARIDAD_MINUTOS = 15; // decisión 1: se puede bajar a 5 cambiando solo esto
export const DURACION_MINIMA_MINUTOS = 15;
export const DURACION_MAXIMA_MINUTOS = 240;
export const MINUTOS_POR_DIA = 1440;
/** CAN-022: sin fila para el día = 08:00 a 23:00 con turnos de 60 minutos. */
export const HORARIO_POR_DEFECTO = { apertura: 8 * 60, cierre: 23 * 60, duracion: 60 } as const;

/** Subconjunto de `CourtSchedule` que el módulo necesita (lo que devuelve Prisma). */
export interface FilaHorario {
  dayOfWeek: number;
  openTime: Date;   // @db.Time, ver D3
  closeTime: Date;
  slotDurationMinutes: number;
}

/** Horario efectivo de un día de la semana (fila o defecto). */
export type HorarioDelDia =
  | { cerrado: true }
  | {
      cerrado: false;
      apertura: number;  // 0..1425
      fin: number;       // corrido: apertura < fin < apertura + 1440 (fin > 1440 = cruza la medianoche)
      duracion: number;
    };

/** Fila que rige un inicio de turno y el inicio expresado en minutos corridos de esa fila. */
export interface FilaAplicable {
  diaSemana: number;           // 0..6, el de la fila (C o C-1)
  horario: HorarioDelDia;
  minutoCorrido: number;       // minutos del inicio desde la medianoche del día de la fila
}

export interface TurnoGenerado { inicio: Date; fin: Date } // hora de reloj del negocio con rótulo UTC

export type MotivoFueraDeHorario =
  | "DIA_CERRADO" | "ANTES_DE_LA_APERTURA" | "DESALINEADO" | "OTRA_DURACION" | "PASA_EL_CIERRE";
export type ResultadoTurno = { valido: true } | { valido: false; motivo: MotivoFueraDeHorario };
```

Funciones (todas puras; `filas` es `ReadonlyArray<FilaHorario> | undefined`, y `undefined` equivale a "sin filas" = defecto todos los días, ver D5):

| Función | Tramo | Qué hace |
|---|---|---|
| `minutosDeHora(hora: Date): number` | T1a | `getUTCHours() * 60 + getUTCMinutes()` |
| `horaDeMinutos(minutos: number): Date` | T1a | `new Date(Date.UTC(1970, 0, 1, h, m))` (D3) |
| `textoDeMinutos(minutos): string` / `minutosDeTexto("HH:MM"): number` | T1a | Conversión del contrato `HH:MM` |
| `horarioDelDia(filas, diaSemana): HorarioDelDia` | T1a | Fila del día o defecto; `openTime == closeTime` = cerrado; `closeTime <= openTime` (distintos) = cruza: `fin = cierre + 1440` |
| `filaAplicable(filas, inicio: Date): FilaAplicable` | T1a | Regla "Fila que rige un turno" de CAN-022 (D2) |
| `validarTurno(filas, inicio: Date, fin: Date): ResultadoTurno` | T1a | Paso de RES-004 (D4) |
| `turnosDelDia(filas, fecha: string): TurnoGenerado[]` | T2a | Turnos del día calendario `YYYY-MM-DD` (D6) |
| `ventanasDelDia(filas, fecha): Array<{ desde: number; hasta: number }>` | T2a | Intervalos abiertos del día calendario, recortados a [0, 1440] (D8) |
| `validarSemana(dias: ReadonlyArray<DiaDeLaSemana>): ErrorDeSemana[]` | T2b | Ventana más corta que el turno y cierre contra la apertura del día siguiente, sobre el cuerpo de 7 días (D10) |

**Alternativas descartadas**: trabajar con `Date` de punta a punta (cada comparación arrastra la fecha base y el cruce de día; más difícil de probar); guardar el cierre corrido en la base (exige migración y rompe la convención `openTime == closeTime` de ADM-038 y CAN-022).

### D2. Fila que rige un turno (cruce de la medianoche)

**Elección**: un único algoritmo, en `filaAplicable`:

```ts
export const filaAplicable = (filas, inicio: Date): FilaAplicable => {
  const dia = inicio.getUTCDay();              // sin conversión de zona (CAN-022)
  const minuto = minutosDeHora(inicio);        // 0..1439 del día calendario C
  const anterior = (dia + 6) % 7;
  const horarioAnterior = horarioDelDia(filas, anterior);
  // Madrugada: la fila de C-1 cruza la medianoche y el inicio es anterior a su cierre.
  if (!horarioAnterior.cerrado && minuto + MINUTOS_POR_DIA < horarioAnterior.fin) {
    return { diaSemana: anterior, horario: horarioAnterior, minutoCorrido: minuto + MINUTOS_POR_DIA };
  }
  return { diaSemana: dia, horario: horarioDelDia(filas, dia), minutoCorrido: minuto };
};
```

- La madrugada gana si, por datos cargados fuera del `PUT` (semilla o SQL), la madrugada de C-1 y la apertura de C se superpusieran: la regla es determinista y nunca hay dos filas aplicables. El `PUT` impide esa superposición (D10).
- Cierre `00:00` con apertura 08:00: `fin = 0 + 1440 = 1440`; `minuto + 1440 < 1440` nunca se cumple, así que el día siguiente no recibe madrugada (escenario "Cierre 00:00" de CAN-022), sin caso especial.
- Inicio a la 01:00 con la fila del viernes de 18:00 a 01:00 (`fin` 1500): `60 + 1440 < 1500` es falso, se usa la fila del sábado; si abre a las 18:00, el inicio queda antes de la apertura y es rechazado (prueba obligatoria).

**Alternativas descartadas**: decidir la fila por "la que tenga un turno con ese inicio" (con datos superpuestos podría haber dos y el resultado dependería del orden); dejar que cada consumidor resuelva el día anterior (el riesgo que la propuesta busca eliminar).

### D3. `@db.Time` en Prisma 5.22: lectura, escritura y conversión

**Elección**:

- **Lectura**: Prisma entrega `openTime` y `closeTime` como `Date`; los minutos se leen con `getUTCHours()` y `getUTCMinutes()` (`minutosDeHora`). La fecha del `Date` se ignora.
- **Escritura**: `horaDeMinutos(m) = new Date(Date.UTC(1970, 0, 1, Math.floor(m / 60), m % 60))`, igual que la semilla (`backend/prisma/seed.ts:112-113`, `new Date("1970-01-01T08:00:00Z")`) y que `ocupacionRutas.test.ts:76` (`horaDelDia`).
- **Zona**: ninguna conversión. Las horas del horario son hora de reloj del negocio con rótulo UTC, igual que `startTime` (regla de `AGENTS.md`).
- Los segundos y milisegundos se ignoran al leer; al escribir siempre son 0.

Estado de verificación:

- **Verificado en ejecución (horas enteras)**: `ocupacionRutas.test.ts:422-435` escribe `Date.UTC(1970, 0, 1, 10)` y `Date.UTC(1970, 0, 1, 14)` en `court_schedules` y el servicio lee 240 minutos con `getUTCHours()` (`ocupacion.ts:112-113`); la prueba pasa contra `reservas_prueba`. La semilla escribe 08:00 y la disponibilidad lee 8.
- **Sin verificar con documentación** (Context7 no disponible): que Prisma 5.22 conserve los minutos de un `@db.Time` (no solo la hora), que serialice siempre el `Date` en UTC (independiente de la zona del proceso o de la sesión de PostgreSQL) y que la fecha base devuelta sea `1970-01-01`.
- **Plan de verificación en T2b** (prueba con base, obligatoria): el `PUT` guarda 08:30 a 01:00 y 18:45 a 23:15; (1) `GET /admin/complexes` devuelve `"08:30"`, `"01:00"`, `"18:45"` y `"23:15"`; (2) `SELECT open_time::text, close_time::text FROM court_schedules WHERE court_id = $1` devuelve `08:30:00` y `01:00:00` (lo que se ve en la base coincide con lo que se quiso guardar; necesario para la reversa manual y los datos por SQL de los guiones); (3) la misma prueba corre con `TZ=America/Argentina/Buenos_Aires` en el proceso de pruebas si la configuración de Vitest lo permite sin tocar otras pruebas; si no, se registra como no verificado.

**Alternativas descartadas**: cambiar la columna a `Int` de minutos (migración, fuera de alcance); guardar como texto (migración y pérdida del tipo).

### D4. Validación de un turno (RES-004) y su lugar en `validarTurnoReservable`

**Elección**:

```ts
export const validarTurno = (filas, inicio: Date, fin: Date): ResultadoTurno => {
  const { horario, minutoCorrido } = filaAplicable(filas, inicio);
  if (horario.cerrado) return { valido: false, motivo: "DIA_CERRADO" };
  if (minutoCorrido < horario.apertura) return { valido: false, motivo: "ANTES_DE_LA_APERTURA" };
  if (inicio.getUTCSeconds() !== 0 || inicio.getUTCMilliseconds() !== 0 ||
      (minutoCorrido - horario.apertura) % horario.duracion !== 0) {
    return { valido: false, motivo: "DESALINEADO" };
  }
  if (fin.getTime() - inicio.getTime() !== horario.duracion * 60_000) {
    return { valido: false, motivo: "OTRA_DURACION" };
  }
  if (minutoCorrido + horario.duracion > horario.fin) return { valido: false, motivo: "PASA_EL_CIERRE" };
  return { valido: true };
};
```

`motivo` existe para que las pruebas unitarias digan por qué se rechaza; hacia afuera el mensaje es uno solo.

En `booking.service.ts`:

- El `include` de `prisma.court.findFirst` (`booking.service.ts:85-93`) suma `schedules: { select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true } }` (las 7 filas como máximo: hace falta la del día y la del anterior).
- La función se reordena como una secuencia de pasos con nombre (el punto de enganche de D17):

```ts
validarHorario(start, end);                                   // 1. inicio anterior al fin (sin cambio)
const court = await prisma.court.findFirst({ ... });          // 2. cancha del negocio y activa (sin cambio)
if (!court) throw new AppError("La cancha no existe.");
if (!court.isActive) throw new AppError("La cancha no está disponible.");
validarTurnoEnHorario(court.schedules, start, end);           // 3. NUEVO: dentro del horario (RES-004)
// 4. (N.º 15) turno no bloqueado: se agrega aquí, antes de la regla temporal.
validarAnticipacion(start, regla, horaDelNegocio(new Date())); // 5. regla temporal (sin cambio)
```

```ts
// booking.service.ts (módulo, no exportada)
const MENSAJE_FUERA_DE_HORARIO = "El turno está fuera del horario de la cancha."; // texto exacto: RES-004
const validarTurnoEnHorario = (filas: ReadonlyArray<FilaHorario> | undefined, inicio: Date, fin: Date) => {
  if (!validarTurno(filas, inicio, fin).valido) throw new AppError(MENSAJE_FUERA_DE_HORARIO); // 400
};
```

- `AppError` responde 400 por defecto (`core/errors/AppError.ts:5`). El mensaje no depende de la hora del pedido ni de la vía: es el mismo para jugador (`booking.service.ts:126`), invitado (`reservaInvitado.service.ts:75`) y dueño (`booking.service.ts:490`), que no cambian.
- Va después de "cancha activa" para que una cancha inexistente o ajena siga respondiendo "La cancha no existe." (NEG-010) sin revelar su horario, y antes de la anticipación (orden fijado por la propuesta).
- Sigue fuera de la transacción de `conBloqueoDeCancha` (`bloqueoCancha.ts:18-31`), como hoy (D11 cubre la carrera con el `PUT`).
- No es una restricción SQL: el horario cambia y las reservas existentes deben conservarse (decisión 4).

**Alternativas descartadas**: validar en el DTO (no conoce la cancha); un paso aparte en cada una de las tres vías (tres lugares que olvidar; el N.º 15 tendría que repetirlo); lanzar un mensaje por motivo (la propuesta pide un mensaje propio único y la spec lo fija).

### D5. Tolerancia a `schedules` indefinido y ajuste de las pruebas existentes

**Elección**: todas las funciones del módulo aceptan `filas` indefinido y lo tratan como "sin filas" (defecto los 7 días). Así, las pruebas unitarias que simulan `prisma.court.findFirst` con un objeto sin `schedules` (por ejemplo `validacionReservas.test.ts`, que importa `validarTurnoReservable` en `:62` y la prueba en `:730-760`) no necesitan agregar `schedules: []`.

Eso no alcanza: con el defecto vigente, un turno de 16:30, de 23:00 o de 17 minutos pasa a ser rechazado, y como la regla de horario va antes de la anticipación, una prueba de anticipación con un turno desalineado recibiría el mensaje de horario en lugar del suyo.

**Recuento (pasada de alineación, con `rg` sobre `backend/tests/`).** La cifra de la exploración (~68 apariciones en 21 archivos) contaba toda marca de tiempo con minutos distintos de 00 o fuera de 08:00 a 23:00: `rg "T\d{2}:([0-5][1-9]|[1-5]0):\d{2}"` da 54 en 21 archivos y `rg "T(0[0-7]|23):00:\d{2}"` da 50 en 13. Casi todas son instantes (`createdAt`, `expiresAt`, el "ahora" de `vi.setSystemTime`), pruebas puras de otras funciones (`horaNegocio`, `validarAnticipacion`, `ocupacion`, `recaudacionPorFecha`) o reservas creadas con `prisma.booking.create` directo (`cobroEnLugar.test.ts:130`, `recaudacionRutas.test.ts:98`, `listadoAdmin*`, `ocupacionRutas`), que no pasan por `validarTurnoReservable`. Los ayudantes de turno de las pruebas que sí pasan por la validación arman horas en punto dentro del defecto (`turno(...)` de `aislamientoReservasPagos.test.ts:61`, `cobroSegunPolitica.test.ts:48`, `topesPorTitular.test.ts:61`; `enDias(10, 10)` de `validacionReservas.test.ts:77` y `liberarAlCrearReserva.test.ts:56`; 18:00 a 19:00 de `reservaInvitadoCrear.test.ts:112`, `datosInvitado.test.ts:11` y `reservaCuentaSegunPolitica.test.ts:82`). Lo que de verdad cambia son **8 lugares en 3 archivos**:

| Archivo | Líneas | Problema | Ajuste |
|---|---|---|---|
| `anticipacionReserva.test.ts` (bloque por vía, con `pedirTurno`) | `:165` | Turno de 23:00 a 24:00 (el defecto cierra a las 23:00) | La cancha simulada de ese caso trae `schedules` con el martes cerrando a las `00:00` (RES-004, escenario "Cambio de día UTC antes que el día local") |
| ídem | `:174`, `:186`, `:200` | Turno de 16:30 | Mover el "ahora" y no el turno: turno de 17:00 con el instante real a las 16:30 del negocio (`19:30Z`) |
| ídem | `:232`, `:233` | Turnos de 16:49 y 16:50 | Turno de 17:00 con el ahora a las 17:01 y a las 17:00 del negocio |
| `reservaCuentaSegunPolitica.test.ts` | `:227` | Inicio "ahora más 30 minutos" (minutos y segundos arbitrarios) | Fijar el reloj (`vi.setSystemTime`) y usar un turno en punto a 30 minutos |
| `validacionReservas.test.ts` | `:731` | Inicio `Date.now()` más 10 días (minutos y segundos arbitrarios) | `setUTCHours(10, 0, 0, 0)`, como `enDias` del mismo archivo |

Las pruebas puras de `validarAnticipacion` (`anticipacionReserva.test.ts:52-100`, incluida la medianoche de `:91`) no cambian: no pasan por la regla de horario.

Además, en T1b2 (no en T1b1, porque depende del `include` nuevo): `reservaCuentaSegunPolitica.test.ts:138` compara el `include` completo de `prisma.court.findFirst` con `toEqual` y debe sumar `schedules`.

Estrategia (T1b1, D18):

- Se cambian solo las horas de los datos de prueba, sin cambiar lo que cada prueba verifica. Cuando el objeto de la prueba es la anticipación, se mueve el "ahora" y no el turno. Una prueba cuyo objeto sea justamente una hora fuera del defecto se conserva dándole a la cancha simulada un `schedules` que admita ese turno, nunca borrando el caso.
- Como la validación actual acepta cualquier hora, ese ajuste es verde antes y después de T1b2: se commitea primero, aislado, y el RED de T1b2 es solo el de las pruebas nuevas.
- Las pruebas con base que crean reservas con `prisma.booking.create` directo no se tocan. Las que crean canchas propias sin filas de horario usan el defecto; las de la semilla, sus filas de 08:00 a 23:00 con 60 minutos (`backend/prisma/seed.ts:112-113`).
- Al aplicar, la suite completa (`test:unit` y `npm test`) con la validación activa es la comprobación final del recuento: si aparece otro caso, se ajusta en T1b2 con el mismo criterio.

**Alternativas descartadas**: agregar `schedules: []` a cada simulación (no evita el rechazo por hora y engorda el diff); un interruptor de entorno que apague la validación en pruebas (código muerto en producción y pruebas que no prueban lo real).

### D6. Generación de turnos de un día calendario

**Elección**:

```ts
export const turnosDelDia = (filas, fecha: string): TurnoGenerado[] => {
  const base = Date.parse(`${fecha}T00:00:00.000Z`);          // medianoche del día C, rótulo UTC
  const dia = new Date(base).getUTCDay();
  const turnos: TurnoGenerado[] = [];
  const agregar = (horario: HorarioDelDia, desplazamiento: number, desde: number, hasta: number) => {
    // `desplazamiento`: minutos de la medianoche de la fila a la de C (-1440 para C-1, 0 para C).
    if (horario.cerrado) return;
    for (let m = horario.apertura; m + horario.duracion <= horario.fin; m += horario.duracion) {
      const enC = m + desplazamiento;
      if (enC < desde || enC >= hasta) continue;
      turnos.push({
        inicio: new Date(base + enC * 60_000),
        fin: new Date(base + (enC + horario.duracion) * 60_000),
      });
    }
  };
  agregar(horarioDelDia(filas, (dia + 6) % 7), -MINUTOS_POR_DIA, 0, MINUTOS_POR_DIA); // madrugada de C-1
  agregar(horarioDelDia(filas, dia), 0, 0, MINUTOS_POR_DIA);                         // turnos que empiezan en C
  return turnos; // ya en orden ascendente: la madrugada termina antes de la apertura de C (D10)
};
```

- Un turno de la fila de C que empieza antes de las 24:00 y termina después (23:00 a 00:30) figura en C con su fin real del día siguiente (CAN-005).
- Los turnos de la fila de C que empiezan en C+1 se descartan (`enC >= 1440`): figuran en la disponibilidad de C+1, que los genera desde su madrugada.
- Coherencia con `validarTurno`: todo turno generado es válido, y todo turno válido que empieza en C está en `turnosDelDia(C)`. Es una propiedad que la prueba unitaria verifica recorriendo los turnos generados de varios horarios con `validarTurno`.
- Si por datos superpuestos (no creados por el `PUT`) la madrugada y la apertura de C se cruzaran, el orden podría romperse; se ordena igual por `inicio` al final (un `sort` barato) para no depender de D10.

### D7. Disponibilidad (CAN-005) y `getOccupiedSlots`

**Elección** en `CourtService.getCourtAvailability` (`court.service.ts:64-156`):

- La consulta de la cancha incluye todas sus filas (`schedules: { select: {...} }`, sin `where: { dayOfWeek }`, hoy `:76-78`): hace falta la del día anterior.
- Los slots salen de `turnosDelDia(court.schedules, dateStr)`; desaparecen `openHour`, `closeHour`, `durationMinutes`, el bucle propio y el comentario "REGLA DUPLICADA ... (N.º 13)" (`:88-90`).
- Las reservas que marcan ocupado siguen siendo las de `startTime` dentro del día calendario con `filtroOcupaTurno` (`:99-109`), sin cambio: la delta spec de `canchas` (CAN-006 sin cambios y observación 5) fija que el turno de madrugada se marca ocupado solo por reservas que empiezan ese día. La prueba `disponibilidad.test.ts:63-69` sigue valiendo.
- La marca de ocupación se extrae a una función pura del módulo de cancha (`marcarDisponibilidad(turnos, ocupados)` en `court.service.ts` o en `horarios.ts`), que recibe intervalos ocupados sin conocer su estado: es el punto donde el N.º 15 suma los bloqueos (D17).
- Respuesta sin cambio de forma: `{ courtId, courtName, pricePerSlot, date, slots: [{ startTime, endTime, isAvailable }] }`, ahora con minutos y `endTime` real.
- `getOccupiedSlots` (`booking.service.ts:253-278`) y su ruta `GET /negocios/:slug/bookings/availability` (`negocio.routes.ts:21`) **no cambian**: después de T4 quedan sin consumidores (observación 2 de la delta spec). Borrarlos es trabajo de otro cambio; no se hace aquí.

**Alternativa descartada**: consultar reservas por solapamiento con los slots (`startTime < fin` y `endTime > inicio`), que marcaría ocupado un turno de madrugada tapado por una reserva del día anterior que cruza la medianoche. Es más correcto en un caso marginal (reserva vieja de otra duración), pero contradice CAN-006 y la observación 5 de la spec; la restricción `EXCLUDE` igual impide la doble reserva (409).

### D8. Capacidad ofrecida (ADM-038) en `ocupacion.ts`

**Elección**: la capacidad de un día calendario son los minutos de sus ventanas abiertas, recortadas al día:

```ts
export const ventanasDelDia = (filas, fecha): Array<{ desde: number; hasta: number }> => {
  // [0, fin(C-1) - 1440) si C-1 cruza la medianoche; [apertura(C), min(fin(C), 1440)) si C abre.
};
```

- `horarioDelDia` local de `ocupacion.ts` (`:96-116`) y sus constantes en horas enteras desaparecen; también el comentario "REGLA DUPLICADA ... (N.º 13)" (`:97-98`).
- `minutosOfrecidosDelDia` (`:122-134`): misma estructura (`null` inactiva, 0 antes del día de creación), y el resto pasa a `suma(hasta - desde)` de `ventanasDelDia`. Con 08:30 a 22:30: 840 (hoy 780 por truncar la hora). Con el viernes de 18:00 a 01:00: viernes 360, sábado 60 más su propio horario.
- **`minutosEnHorario` repartido por día calendario (ADM-038).** `minutosDelTurnoEnHorario` (`:140-155`) se reemplaza por un reparto en dos partes, en minutos desde la medianoche del día calendario `C` del `startTime`: la parte `[inicio, min(fin, 1440))` se solapa con `ventanasDelDia(C)` y suma en `C`; la parte `[1440, fin)`, si existe, se corre −1440 y se solapa con `ventanasDelDia(C+1)` (que incluye la madrugada de la fila de `C`) y suma en `C+1`. Cada parte cuenta 0 si su día tiene capacidad 0 o es anterior a la creación de la cancha (la regla de `minutosOfrecidosDelDia`, sin cambio). Así ningún día supera el 100 % (su capacidad termina a las 24:00 y su madrugada viene del día anterior) y no se pierden minutos. `turnos`, `minutosReservados`, `estados`, `porHora` y `porDiaSemana` siguen yendo solo al día en que empieza el turno (decisión 6, ADM-037); la diferencia entre `minutosEnHorario` y `minutosReservados` del período la documenta la observación 28 de `administracion`.
- **Consecuencias en `ocupacion.ts` y `obtenerOcupacion`:**
  - La consulta de turnos (`admin.service.ts:247-257`, hoy `startTime` de `startDate 00:00` a `endDate 23:59:59.999`) baja el límite inferior al **día anterior** al período (`gte` del día `startDate − 1` a las 00:00): una reserva que empieza ese día y cruza la medianoche aporta su parte de madrugada al primer día del período. Se toma el día entero (y no solo desde las 20:00, que alcanzaría con el máximo de 240 minutos) porque las reservas anteriores al cambio pueden tener cualquier duración.
  - `agruparOcupacion` (`:157-281`) deja de descartar sin más los turnos fuera del período (hoy `:195-199`): un turno que empieza el día anterior al período **no** suma en `turnos`, `minutosReservados`, `estados`, `porHora`, `porDiaSemana` ni en `turnos` y `minutosReservados` de `porCancha`; solo aporta la parte posterior a las 24:00 a `minutosEnHorario` del primer día y de su cancha. Un turno cancelado no aporta nada (como hoy, `contarEstado`). La parte posterior a las 24:00 de un turno que empieza el último día del período cae fuera y se descarta.
  - `porCancha.minutosEnHorario` suma las dos partes que caen dentro del período, así que sigue sin superar `minutosOfrecidos` de la cancha.
  - Que la suma de un día no pase de 100 % depende de que dos reservas no ocupadas no se superpongan en la misma cancha; lo garantiza la restricción `EXCLUDE` (ya existente) entre reservas no canceladas.
  - Pruebas nuevas en `ocupacion.test.ts` (RED): el escenario "Turno que cruza la medianoche" de ADM-038 (viernes de 19:00 a 01:00 con 120: 60 y 60); un turno del día anterior al período que cruza a su primer día (solo `minutosEnHorario`); un turno del último día que cruza fuera del período (la parte de afuera se descarta). En `ocupacionRutas.test.ts`, una prueba con base del límite inferior de la consulta.
- Es capacidad de ventana, no suma de turnos: una ventana cuyo último tramo no alcanza para un turno (10:00 a 12:00 con turnos de 90) cuenta sus 120 minutos. Un día abierto sin ningún turno (10:00 a 10:45 con 60) ya no puede crearse con el `PUT` (D10); si existiera por datos cargados por fuera (semilla o SQL), cuenta sus 45 minutos (observación 14 de `canchas`).
- `CanchaParaOcupacion.schedules` (`ocupacion.ts:22`) pasa a `ReadonlyArray<FilaHorario>`: el `select` de `obtenerOcupacion` (`admin.service.ts:265`) suma `slotDurationMinutes`, y el ayudante `horario(...)` de `ocupacion.test.ts:42` también (un solo lugar).
- La prueba "un horario que cierra antes de abrir (22:00 a 02:00) ofrece 0" (`ocupacion.test.ts:256-260`) **se reescribe** primero (RED): el sábado ofrece 120 y el domingo suma 120 de madrugada.

**Alternativas descartadas**: capacidad como suma de duraciones de los turnos generados (100 % alcanzable siempre, pero cambia ADM-038, que habla de minutos del horario); descartar la parte de un turno posterior a las 24:00 (más simple, sin tocar la consulta, pero pierde minutos y contradice ADM-038, que reparte por día calendario).

### D9. `PUT /api/v1/admin/courts/:id/horarios`: contrato y DTO (CAN-020)

**Elección**: ruta `router.put("/courts/:id/horarios", controller.reemplazarHorarios)` en `admin.routes.ts` (detrás de `soloDueno`, `:9`, que da 401 y 403); DTO en `admin.dto.ts`; servicio en `AdminService` (patrón de `updateCourt`, `admin.service.ts:58-72`); controlador fino con `idCanchaSchema.parse(req.params)` (`courts/court.dto.ts:4-6`, ya usado por `updateCourt`, `admin.controller.ts:42`) y `horariosSchema.parse(req.body)`.

```ts
// admin.dto.ts (Zod 4.4.3, `backend/package.json:31`). Mensajes exactos: CAN-020.
const MENSAJE_SIETE_DIAS = "Se debe enviar el horario de los 7 días de la semana, uno por día.";
const MENSAJE_FORMATO_HORA = "La hora debe tener el formato HH:MM.";
const MENSAJE_HORA_MULTIPLO = "La hora debe ser múltiplo de 15 minutos.";
const MENSAJE_DURACION = "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.";
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

// El mensaje como primer argumento del tipo (`z.number("...")`) es el patrón ya usado en
// `porcentajeSenaSchema` (`admin.dto.ts:80-81`): cubre el campo ausente o de otro tipo.
const horaSchema = z
  .string(MENSAJE_FORMATO_HORA)
  .regex(FORMATO_HORA, MENSAJE_FORMATO_HORA)
  .refine((texto) => !FORMATO_HORA.test(texto) || minutosDeTexto(texto) % GRANULARIDAD_MINUTOS === 0,
    MENSAJE_HORA_MULTIPLO);

const duracionSchema = z
  .number(MENSAJE_DURACION)
  .int(MENSAJE_DURACION)
  .min(DURACION_MINIMA_MINUTOS, MENSAJE_DURACION)
  .max(DURACION_MAXIMA_MINUTOS, MENSAJE_DURACION)
  .refine((d) => d % GRANULARIDAD_MINUTOS === 0, MENSAJE_DURACION);

const diaSchema = z.object({
  dayOfWeek: z.number(MENSAJE_SIETE_DIAS).int(MENSAJE_SIETE_DIAS).min(0, MENSAJE_SIETE_DIAS).max(6, MENSAJE_SIETE_DIAS),
  openTime: horaSchema,
  closeTime: horaSchema,
  slotDurationMinutes: duracionSchema, // también en los días cerrados (CAN-020)
});

/** Un día con forma válida: horas `HH:MM` múltiplos de 15 y duración permitida (sin depender de Zod). */
const diaCompleto = (dia: z.infer<typeof diaSchema>): boolean =>
  horaSchema.safeParse(dia.openTime).success && horaSchema.safeParse(dia.closeTime).success &&
  duracionSchema.safeParse(dia.slotDurationMinutes).success;

export const horariosSchema = z
  .object({ schedules: z.array(diaSchema, MENSAJE_SIETE_DIAS).length(7, MENSAJE_SIETE_DIAS) })
  .superRefine(({ schedules }, contexto) => {
    if (schedules.length !== 7 || new Set(schedules.map((d) => d.dayOfWeek)).size !== 7) {
      contexto.addIssue({ code: "custom", message: MENSAJE_SIETE_DIAS, path: ["schedules"] });
      return;
    }
    // Las reglas de la semana solo se evalúan sobre 7 días bien formados: si alguno no lo está,
    // su error ya está informado y no se suman errores derivados de un valor inválido.
    if (!schedules.every(diaCompleto)) return;
    for (const error of validarSemana(schedules.map(aDiaDeLaSemana))) {   // D10, reglas en el módulo
      contexto.addIssue({ code: "custom", message: error.mensaje,
        path: ["schedules", error.indice, error.campo] });
    }
  });
export type HorariosDTO = z.infer<typeof horariosSchema>;
```

- Sin `any`. **Sin verificar con documentación** (Context7 no disponible): si en Zod 4.4 el `superRefine` del objeto corre cuando un elemento ya falló un `regex` o un `refine` (comprobaciones "continuables"). El diseño no depende de la respuesta: el `superRefine` repite la comprobación de forma (`length`, `dayOfWeek` sin repetir y `diaCompleto`) antes de usar los valores, así que nunca calcula minutos de una hora mal formada ni duplica errores. El RED de T2b1 lo cubre con un cuerpo de 7 días donde uno tiene la hora `"8:00"` y otro la superposición: se espera solo el error de formato o ambos, nunca un error derivado (decidir en el RED cuál de los dos comportamientos se observa y fijarlo en la prueba).
- El "cierre a menos de 24 horas" es estructural: dos horas `HH:MM` distintas dentro de un mismo día siempre están a menos de 24 horas; iguales es día cerrado (CAN-020, párrafo "Un cierre menor que la apertura NO es un error").
- El `path` de los errores sigue el formato `errors[].field` de CAN-003 (`errorHandler.ts:19-22` une el `path` con puntos): `schedules.N.closeTime` para la superposición y `schedules.N.slotDurationMinutes` para la ventana corta, con `N` el **índice del elemento en el cuerpo** (no el `dayOfWeek`). El `detail` de un `ZodError` es siempre el genérico "Los datos enviados no cumplen con el formato requerido." (`errorHandler.ts:17`); los mensajes de CAN-020 viajan en `errors[].message`.

### D10. Reglas de la semana: ventana más corta que el turno y cierre contra la apertura del día siguiente

**Elección** (pura, en `horarios.ts`, usada por el DTO; la copia del frontend la usa el editor, D13 y D16):

```ts
export interface DiaDeLaSemana { dayOfWeek: number; apertura: number; cierre: number; duracion: number } // minutos
export interface ErrorDeSemana { indice: number; campo: "closeTime" | "slotDurationMinutes"; mensaje: string }

export const MENSAJE_VENTANA_CORTA = "La ventana de apertura es más corta que la duración del turno.";
export const MENSAJE_SUPERPOSICION = "El cierre no puede pasar de la apertura del día siguiente.";

/** Precondición (la asegura el DTO): exactamente 7 días, un `dayOfWeek` de 0 a 6 cada uno. */
export const validarSemana = (dias: ReadonlyArray<DiaDeLaSemana>): ErrorDeSemana[] =>
  dias.flatMap((dia, indice) => {
    if (dia.apertura === dia.cierre) return [];                       // día cerrado: ninguna regla
    const cruza = dia.cierre < dia.apertura;
    const ventana = (cruza ? dia.cierre + MINUTOS_POR_DIA : dia.cierre) - dia.apertura;
    const errores: ErrorDeSemana[] = [];
    // Decisión del usuario (2026-12-15): un día abierto debe admitir al menos un turno completo.
    if (ventana < dia.duracion) {
      errores.push({ indice, campo: "slotDurationMinutes", mensaje: MENSAJE_VENTANA_CORTA });
    }
    if (cruza) {
      // Se compara contra el propio cuerpo: el `PUT` trae los 7 días, no se aplica el horario por defecto.
      const siguiente = dias.find((d) => d.dayOfWeek === (dia.dayOfWeek + 1) % 7);
      const siguienteCerrado = siguiente === undefined || siguiente.apertura === siguiente.cierre;
      if (!siguienteCerrado && dia.cierre > siguiente.apertura) {
        errores.push({ indice, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION });
      }
    }
    return errores;
  });
```

- **Ventana más corta que el turno** (decisión nueva del usuario, CAN-020): la ventana de un día abierto es el cierre menos la apertura, con el cierre corrido 1440 minutos si cruza la medianoche. Si es menor que `slotDurationMinutes`, 400 con "La ventana de apertura es más corta que la duración del turno." en `schedules.N.slotDurationMinutes`. Una ventana igual a la duración es válida (un turno). Ejemplos: 10:00 a 10:45 con 60 (45 < 60) rechazado; 10:00 a 11:00 con 60 válido; 23:30 a 00:15 con 60 (1455 − 1410 = 45) rechazado; 23:30 a 00:30 con 60 (60) válido; 08:00 a 00:00 con 240 (960) válido. Los días cerrados no se miden (su duración sí se valida por forma, CAN-020).
- **Superposición con el día siguiente**: solo para un día que cruza la medianoche, contra la apertura del día siguiente **del propio cuerpo** (el `PUT` exige los 7 días, así que no hay "día sin fila" y no se aplica el horario por defecto de 08:00). Si el día siguiente está cerrado, no hay restricción. Un cierre igual a la apertura siguiente es válido (escenario de CAN-020). El sábado (6) mira al domingo (0). La rama `siguiente === undefined` solo existe para que la función sea total; con la precondición del DTO no ocurre.
- El horario por defecto de 08:00 a 23:00 sigue rigiendo solo donde faltan filas **fuera** del `PUT` (canchas que nunca se editaron, o filas borradas por SQL); como esas filas no se validan, la superposición posible allí la resuelve la precedencia determinista de `filaAplicable` (D2: la madrugada gana).
- Un mismo día puede devolver los dos errores (por ejemplo, 23:30 a 03:00 con 240 y el día siguiente abierto desde las 02:00).
- Con estas reglas la madrugada de C-1 y los turnos de C nunca se superponen y todo día abierto ofrece al menos un turno, con datos creados por el `PUT`; `filaAplicable` (D2) nunca tiene dos candidatas en ese caso.
- Pruebas unitarias (RED en T2b1): las de la superposición de CAN-020 (incluidos sábado a domingo y día siguiente cerrado) y las cinco de la ventana de arriba, más un día con los dos errores.

### D11. Servicio del `PUT`: transacción, bloqueo y aviso (CAN-020, CAN-021)

**Elección**:

```ts
// admin.service.ts
async reemplazarHorarios(idNegocio: string, idCancha: string, dto: HorariosDTO): Promise<RespuestaHorarios> {
  // 404 igual para ajena o inexistente, antes de tomar el bloqueo (NEG-010). Una inactiva es válida.
  await buscarCanchaPropia(idNegocio, idCancha);
  const filas: FilaHorario[] = dto.schedules
    .map((d) => ({ dayOfWeek: d.dayOfWeek, openTime: horaDeMinutos(minutosDeTexto(d.openTime)),
                   closeTime: horaDeMinutos(minutosDeTexto(d.closeTime)), slotDurationMinutes: d.slotDurationMinutes }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  return conBloqueoDeCancha(idCancha, async (transaccion) => {
    await transaccion.courtSchedule.deleteMany({ where: { courtId: idCancha } });
    await transaccion.courtSchedule.createMany({ data: filas.map((f) => ({ courtId: idCancha, ...f })) });
    const ahora = new Date();
    const futuras = await transaccion.booking.findMany({
      where: { courtId: idCancha, negocioId: idNegocio, ...filtroReservaFutura(ahora) },
      select: { startTime: true, endTime: true },
    });
    return {
      schedules: filas.map(vistaDeFila),                  // HH:MM, ordenadas por dayOfWeek
      reservasFueraDelHorario: futuras.filter((r) => !validarTurno(filas, r.startTime, r.endTime).valido).length,
    };
  });
}
```

- **Atomicidad**: `conBloqueoDeCancha` (`bloqueoCancha.ts:18-31`) ya es una transacción interactiva con `maxWait` 5 s, `timeout` 10 s y `lock_timeout` 5 s. Si `createMany` falla, el `deleteMany` se revierte y quedan las 7 filas anteriores (escenario "Falla a mitad del reemplazo"). No se escribe otra envoltura de transacción.
- **Bloqueo de la cancha** (pregunta abierta 2 de la propuesta): **sí**, con la misma clave `pg_advisory_xact_lock(hashtext(idCancha))` que las altas de reservas. Efecto: una reserva cuya transacción ya tiene el bloqueo termina antes del reemplazo y entra en el conteo; una que llega después espera y se crea sobre el horario nuevo con la validación que ya hizo contra el anterior (la validación va antes y fuera de la transacción, D4). Ese caso residual queda igual que una reserva conservada: se ve en la grilla y no rompe ninguna invariante. Cerrarlo del todo exigiría revalidar el horario dentro de la transacción en las tres vías; no se hace (costo en las tres vías para una carrera de milisegundos sin daño).
- `convertirReservaSolapada` en el `catch` de `conBloqueoDeCancha` no aplica a estas escrituras (no tocan `bookings`): deja pasar cualquier otro error.
- **Aviso** (pregunta abierta 1): misma regla estricta que la validación (`validarTurno` con las filas nuevas, incluida la madrugada), sobre las reservas futuras de CAN-016: `filtroReservaFutura` (`filtrosReserva.ts:53-57`: `PENDING` no vencida o `CONFIRMED`, `startTime` posterior a `horaDelNegocio(ahora)`), filtradas por cancha y por negocio. Es el mismo filtro que `reservasFuturas` del panel (`admin.service.ts:90`). Se cuenta en memoria: una cancha tiene pocas reservas futuras.
- El conteo se hace con las `filas` en memoria (no se releen): son exactamente las escritas.
- **Respuesta 200**: `{ schedules: VistaHorario[7], reservasFueraDelHorario: number }`.
- Las reservas no se tocan (CAN-017, decisión 4).

**Alternativas descartadas**: `upsert` por día (7 consultas y el mismo resultado, sin necesidad: la fila no tiene historia); transacción por lotes (`prisma.$transaction([...])`, no permite contar en la misma transacción después de escribir con el bloqueo tomado); bloqueo por negocio (serializaría todas las canchas sin motivo).

### D12. `schedules` en `GET /admin/complexes` (ADM-046)

**Elección**: `listarComplejos` (`admin.service.ts:75-105`) agrega a `courts.include` `schedules: { select: { dayOfWeek, openTime, closeTime, slotDurationMinutes }, orderBy: { dayOfWeek: "asc" } }` y convierte cada fila a la vista del contrato:

```ts
export interface VistaHorario { dayOfWeek: number; openTime: string; closeTime: string; slotDurationMinutes: number } // HH:MM
export type CanchaDelPanel = Court & { reservasFuturas: number; schedules: VistaHorario[] }; // hoy `admin.service.ts:34`
```

- **Filas guardadas, no la semana efectiva (ADM-046, alineado con la spec):** se devuelven de 0 a 7 filas, en `HH:MM`, ordenadas por `dayOfWeek`. La marca de "sin fila = defecto" es la **ausencia** del `dayOfWeek` en la lista (una cancha sin filas trae `schedules: []`); el servidor no inventa filas y no hay un campo adicional. El frontend aplica la misma regla con `HORARIO_POR_DEFECTO` de su copia (D13): la grilla genera los turnos de 08:00 a 23:00 con 60 para el día ausente y el editor muestra ese día abierto de 08:00 a 23:00 con 60 (ADM-047). Una fila con `openTime` igual a `closeTime` es un día cerrado, distinto de la ausencia.
- Alternativa descartada: devolver la semana efectiva de 7 días (con el defecto completado por el servidor). El panel no podría distinguir "nunca se editó" de "se guardó igual al defecto", y la regla del defecto quedaría aplicada en dos capas para el mismo dato.
- `vistaDeFila` (de `horarios.ts`) es la misma que usa la respuesta del `PUT`: un solo formato `HH:MM`.
- Las respuestas de `POST /admin/courts` y `PATCH /admin/courts/:id` no cambian (no traen `schedules`); el frontend conserva los anteriores (D13).

### D13. Frontend: copia mínima de la regla y tipos

**Elección**: `frontend/src/utils/horarios.ts`, con la cabecera "Copia de `backend/src/modules/courts/horarios.ts` (CAN-022): si cambia una, cambia la otra", igual que `frontend/src/utils/horaNegocio.ts`. Solo lo que el frontend necesita:

- `HORARIO_POR_DEFECTO`, `GRANULARIDAD_MINUTOS`, `DURACIONES_PERMITIDAS` (15 a 240 de a 15), `minutosDeTexto`, `textoDeMinutos`;
- `turnosDelDia(schedules: VistaHorario[], fecha): Array<{ inicio: string; fin: string; minutoDeInicio: number }>` (`inicio` y `fin` en ISO con rótulo UTC, el `fin` puede ser del día siguiente);
- `cruzaLaMedianoche(openTime, closeTime)`;
- `validarSemana` con `MENSAJE_VENTANA_CORTA` y `MENSAJE_SUPERPOSICION` (D10), para que el editor no envíe una semana que el servidor rechazaría (ADM-047). Es una segunda copia de la regla de la semana (el DTO usa la del módulo del backend); el servidor sigue siendo la autoridad y valida igual.

Tipos (`frontend/src/types/index.ts`): `VistaHorario` (mismos campos que el backend), `CanchaAdmin` suma `schedules: VistaHorario[]`, `RespuestaHorarios { schedules: VistaHorario[]; reservasFueraDelHorario: number }`, `DisponibilidadCancha` (respuesta de CAN-005) y `TurnoDisponible { startTime: string; endTime: string; isAvailable: boolean }`.

Consecuencias en `utils/canchasPanel.ts`: `reemplazarCancha` (`:82-103`) conserva `schedules` igual que conserva `reservasFuturas` (la respuesta del `PATCH` no los trae); `handleCreateCourt` (`AdminDashboard.tsx:819-828`) agrega la cancha nueva con `schedules: []` (sin filas = defecto, que es exactamente lo que tiene en la base). Función nueva `reemplazarHorarios(complejos, idCancha, schedules)` para aplicar la respuesta del `PUT`.

**Alternativas descartadas**: que el dueño consulte la disponibilidad pública por cada cancha (necesita el `slug`, responde 404 para inactivas, que la grilla muestra, y son N pedidos por día); un endpoint nuevo de turnos del panel (más superficie para lo mismo que ya da `schedules`); que `listarComplejos` mande los turnos ya generados (depende de la fecha elegida en la grilla).

Riesgo aceptado: dos copias de la generación. Mitigación: comentario cruzado, guion que compara la grilla del dueño con la disponibilidad del mismo día (G2) y pruebas de la copia cuando exista `calidad-ci` (N.º 18).

### D14. Grilla del dueño (ADM-012): filas por unión y estado de cada celda

**Elección**: utilidad pura nueva `frontend/src/utils/grillaDelDia.ts`:

```ts
export type CeldaDeLaGrilla<R> =
  | { tipo: "reserva"; reserva: R }                 // una reserva empieza en esta fila: tarjeta
  | { tipo: "enCurso"; reserva: R }                 // la cubre una reserva que empezó antes
  | { tipo: "libre"; turno: { inicio: string; fin: string } }
  | { tipo: "fueraDeHorario" }
  | { tipo: "noDisponible" };                       // cancha inactiva sin reserva en la fila

/** Minutos de inicio (0..1439) de todas las filas, sin repetir y en orden ascendente (00:00 primero). */
export const filasDeLaGrilla = (turnosPorCancha: ReadonlyMap<string, TurnoDelDia[]>,
                                reservas: ReadonlyArray<ReservaDeLaGrilla>): number[];

export const celdaDeLaGrilla = <R extends ReservaDeLaGrilla>(fila: number, cancha: { id: string; isActive: boolean },
                                turnos: TurnoDelDia[], reservas: ReadonlyArray<R>): CeldaDeLaGrilla<R>;
```

- **Filas** = unión de los inicios de los turnos de las columnas del día (activas e inactivas con reservas, `columnasDeLaGrilla`, `canchasPanel.ts:65-75`) y de los inicios de las reservas del día (`/bookings/admin/daily` ya excluye canceladas y vencidas, `booking.service.ts:306-327`). La grilla del día C llega hasta las 24:00; sus turnos de madrugada aparecen arriba de todo porque `turnosDelDia` incluye la madrugada de C-1.
- **Precedencia de la celda** (una por fila y cancha): reserva que empieza en la fila, luego reserva que la cubre (`inicio < fila < fin`, comparando con minutos corridos del día: un fin del día siguiente cuenta como más de 1440), luego cancha inactiva ("No disponible", como hoy, `AdminDashboard.tsx:1241`), luego turno que empieza en la fila ("Libre"), y si no, "Fuera de horario".
- Reemplaza `getBookingForSlot` (`AdminDashboard.tsx:941-969`) y el arreglo fijo `timeSlots` (`:461-477`). La celda "reserva" sigue usando `TarjetaReservaGrilla` sin cambios.
- **Textos de las celdas (exactos, ADM-012):** la tarjeta de la reserva (`TarjetaReservaGrilla`, sin cambios), "En curso", "No disponible", "Libre" y "Fuera de horario". Grilla sin filas: "No hay turnos para este día." en lugar de la tabla.
- **Alto fijo (ADM-044)**: "En curso" y "Fuera de horario" son marcadores del mismo alto que "Libre" (`style={{ height: ALTO_TARJETA_GRILLA }}`, `overflow-hidden`, `canchasPanel.ts:27-28`), con estilo atenuado distinto y texto siempre visible (no solo color): "En curso" con borde punteado y fondo `bg-slate-950/60`, y "Fuera de horario" con fondo rayado (`bg-[repeating-linear-gradient(...)]`) o liso más oscuro. Ninguna celda puede medir otra cosa: todas las filas siguen midiendo 113 px.
- "En curso" y "Fuera de horario" no repiten la tarjeta, no ofrecen acciones ni abren el detalle (ADM-012): la reserva se abre desde su fila de inicio. Sin texto adicional (ni `title`) fuera de los de la spec.
- Texto de la columna de horas: `HH:MM hs`, igual que hoy.
- Reservas que empezaron el día anterior y siguen después de las 00:00 no están en la agenda del día C (`startTime` en C, decisión 6), así que sus filas de C se verían "Libre" o "Fuera de horario". Solo ocurre con reservas que cruzan la medianoche y no se crea un turno encima (la restricción `EXCLUDE` responde 409). Aceptado; lo documenta la observación 26 de `administracion`.
- Con 15 minutos de granularidad y duraciones mezcladas, la grilla puede tener hasta 96 filas; el scroll vertical ya existe (ADM-044, observación 27).

**Turno manual** (modal de `AdminDashboard.tsx:1697-1757`):

- El selector "Horario" ofrece solo los turnos de la cancha elegida para la fecha (`turnosDelDia(cancha.schedules, selectedDate)`), cada uno rotulado con su hora de inicio (`HH:MM hs`, ADM-012).
- `manualTime` guarda el `inicio` ISO; el turno efectivo se deriva en cada render (como `canchaManual`, `:405-408`): el elegido si sigue en la lista de la cancha, si no el primero. Sin efecto que corrija estado.
- `handleCreateManualBooking` (`:764-802`) envía `startTime` y `endTime` del turno elegido; desaparece el cálculo "inicio más una hora" (`:772-776`). El rechazo "El turno está fuera del horario de la cancha." se muestra en el modal con el manejo de error actual.
- Sin turnos para esa cancha ese día: el selector queda vacío y deshabilitado con "La cancha no tiene turnos este día." y "Confirmar Turno" deshabilitado (texto agregado a ADM-012 en la pasada de alineación).

**Alternativas descartadas**: combinar filas con `rowSpan` para reservas largas (rompe el alto fijo y el `sticky` de ADM-044); una columna de tiempo continua a 15 minutos fijos (96 filas siempre, aunque el negocio use turnos de 60); repetir la tarjeta en cada fila que la reserva cubre (duplica acciones y confunde el foco).

### D15. Grilla del jugador e invitado (`BookingsPage.tsx`)

**Elección**:

- La carga (`BookingsPage.tsx:176-197`) pide `GET /negocios/:slug/courts/:id/availability?date=` por cancha (misma forma de `Promise.all` y la misma bandera `isMounted`) y guarda `Record<idCancha, TurnoDisponible[]>`. El fallo de una cancha deja su lista vacía, como hoy (`:187-189`).
- Desaparecen `timeSlots` (`:219-235`) e `isSlotOccupied` (`:242-245`). Cada tarjeta de cancha dibuja sus propios turnos en el orden del servidor (ascendente; los de madrugada primero). Botón: `HH:MM` (con `getUTCHours` y `getUTCMinutes` del `startTime`, regla de `AGENTS.md`); deshabilitado si `!isAvailable` o `estadoTemporalDelTurno(new Date(startTime), ahoraNegocio) !== "ABIERTO"` (`:249-254`, sin cambio de la regla).
- `SlotItem` (`:36-44`) cambia `time` por `startTime` y `endTime` (ISO del servidor). `handleReservarConCuenta` y `handleReservaInvitado` envían esos valores; desaparece "inicio más una hora" (`:282-286` y `:340-344`).
- Rótulos de los turnos deshabilitados sin cambio de regla (RES-020): "Ocupado", "Pasado" y "Cerrado".
- El modal muestra "de HH:MM a HH:MM hs" (el fin puede ser del día siguiente; se muestra solo la hora). RES-020 no fija ese texto; es el único rótulo de esta pantalla que no sale de la spec.
- Una cancha sin turnos ese día muestra "Esta cancha no ofrece turnos este día." en su tarjeta, sin grilla (texto exacto de RES-020).
- No se toca la lista blanca pública ni las rutas: la de disponibilidad ya es pública (`negocio.routes.ts:20`).

### D16. Editor de horarios (pestaña "Canchas")

**Elección**: `frontend/src/components/EditorHorarios.tsx`, abierto con un botón "Horarios" junto a "Editar" en la tarjeta de cada cancha (`AdminDashboard.tsx:1382-1390`), dentro de `VentanaDialogo` (base existente: Esc, foco, fondo inerte).

```tsx
interface EditorHorariosProps {
  cancha: { id: string; name: string; schedules: VistaHorario[] };
  onGuardado: (respuesta: RespuestaHorarios) => void; // el contenedor aplica reemplazarHorarios
  onCerrar: () => void;
}
```

- **Requisito**: ADM-047 (ADM-046 es solo la lectura de `schedules`).
- **Estado**: una copia local de los 7 días al abrir (`useState` inicializado una vez desde `schedules`, completando con el defecto, abierto, los días ausentes; un día con `openTime` igual a `closeTime` se muestra cerrado; se monta solo al abrir, así que no necesita sincronizar). Los días se muestran de lunes a domingo (`dayOfWeek` 1 a 6 y luego 0). Cada día: casilla "Cerrado", apertura, cierre y duración.
- **Control de hora: `<select>` con las 96 horas de 00:00 a 23:45** (pregunta abierta 3). Razones: solo admite valores válidos (múltiplos de 15) sin mensajes de error de formato; muestra 24 horas siempre; teclado y lector de pantalla nativos. `<input type="time" step="900">` se descartó porque, según conocimiento general sin verificar con documentación, el `step` solo marca el valor como inválido y no limita el selector de los navegadores, y el formato de 12 o 24 horas depende de la configuración regional del navegador. Duración: `<select>` con 15, 30, ..., 240 ("15 min", ..., "4 h").
- **Día cerrado**: la casilla deshabilita los tres selectores y envía `openTime` igual a `closeTime` (`"00:00"` y `"00:00"`) con la duración que tenía (CAN-020 la valida igual). Al destildar, vuelve a los valores previos del día o al defecto.
- **Nota del cruce** (texto exacto de ADM-047): si `closeTime` < `openTime`, debajo del día, "cierra al día siguiente a las HH:MM" con la hora de cierre elegida, también con `00:00` ("cierra al día siguiente a las 00:00"; sin caso especial). No es un error ni bloquea el guardado.
- **Validación previa (ADM-047)**: al pulsar guardar, el editor pasa los 7 días por `validarSemana` de su copia (D13). Si hay errores, no envía el pedido y muestra junto a cada día su mensaje: "El cierre no puede pasar de la apertura del día siguiente." o "La ventana de apertura es más corta que la duración del turno.". Los controles ya impiden horas y duraciones fuera de rango.
- **Guardar**: un `PUT` con los 7 días, también si no se modificó ninguno (ADM-047); deshabilitado mientras guarda. 200: llama a `onGuardado` (el contenedor aplica `reemplazarHorarios`, conservando `reservasFuturas` y el resto de la cancha) y muestra en el mismo editor, con `role="status"`, el aviso de ADM-047 según `reservasFueraDelHorario`: 0 → "Horario guardado."; 1 → "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios."; N mayor que 1 → "Horario guardado. N reservas futuras quedan fuera del nuevo horario: se conservan sin cambios.". Error: muestra `mensajeDeError(error, "No se pudo guardar el horario.")` (`frontend/src/utils/mensajeDeError.ts:13-28`: `detail` o `message` seguido de los mensajes de `errors`, que es donde viajan los de CAN-020), conserva lo escrito y no cambia la lista; si un `field` es `schedules.N.<campo>`, resalta el día del elemento `N` del cuerpo enviado.
- **Cerrar sin guardar**: no envía nada ni cambia datos (ADM-047).
- El editor hace su propio `PUT` (como `TableroEstadisticas` hace su propia carga); el contenedor solo guarda qué cancha está abierta y aplica la respuesta. Sin `setState` síncrono en efectos.

**Alternativas descartadas**: selector propio con búsqueda (código y accesibilidad a mano); editar día por día con un `PUT` por día (rompe la atomicidad de la semana y la regla del día siguiente); no validar en el cliente y mostrar solo el 400 del servidor (más simple, sin copia de la regla, pero ADM-047 pide no enviar el pedido); no enviar nada si no hubo cambios (ahorra un pedido, pero obliga a comparar estados y una cancha sin filas nunca guardaría el defecto como filas explícitas).

### D17. Punto de enganche para el N.º 15 (`bloqueo-de-turnos`)

**Elección**: tres enganches explícitos, sin código especulativo:

1. **Validación**: el paso 4 de `validarTurnoReservable` (D4) queda señalado con un comentario. El bloqueo será un paso más que consulta si el turno se superpone con un `BLOCKED`, antes de la regla temporal.
2. **Ocupación de la disponibilidad**: `marcarDisponibilidad(turnos, ocupados)` (D7) recibe intervalos sin estado. Si el N.º 15 modela el bloqueo como `Booking` con estado `BLOCKED`, `filtroOcupaTurno` (`filtrosReserva.ts:16-19`, que excluye solo `CANCELLED` y `EXPIRED`) ya lo incluiría como ocupado sin tocar la disponibilidad.
3. **Grilla del dueño**: `CeldaDeLaGrilla` (D14) es una unión discriminada; el bloqueo agrega una variante.

El módulo `horarios.ts` no sabe de reservas ni de bloqueos: no cambia en el N.º 15.

### D18. Tramos, orden, archivos y verificación

| Tramo | Contenido | Archivos | Depende de | Specs | Líneas aprox. |
|---|---|---|---|---|---|
| T1a | `horarios.ts`: constantes, conversiones, `horarioDelDia`, `filaAplicable`, `validarTurno`, `vistaDeFila`; pruebas unitarias obligatorias (TDD estricto) | `courts/horarios.ts`, `tests/horarios.test.ts` | — | CAN-022 | ~280-340 |
| T1b1 | Horas de las pruebas existentes dentro del defecto (verde antes y después; recuento de D5) | `anticipacionReserva.test.ts`, `reservaCuentaSegunPolitica.test.ts`, `validacionReservas.test.ts` (8 lugares) | — | — | ~30-60 |
| T1b2 | Paso "dentro del horario" en `validarTurnoReservable`, mensaje, `schedules` en el `include`; pruebas nuevas por vía (jugador, invitado, dueño); `include` esperado de `reservaCuentaSegunPolitica.test.ts:138` | `booking.service.ts`, `validacionReservas.test.ts`, `reservaCuentaSegunPolitica.test.ts` y una prueba con base de las tres vías | T1a, T1b1 | RES-004 | ~150-220 |
| T2a | `turnosDelDia`, `ventanasDelDia` (TDD); disponibilidad y ocupación sobre el módulo, con el reparto de `minutosEnHorario` por día y el límite inferior de la consulta (D8); textos del tablero y comentarios | `horarios.ts`, `horarios.test.ts`, `court.service.ts`, `ocupacion.ts`, `admin.service.ts` (consulta y `select`), `disponibilidad.test.ts`, `ocupacion.test.ts`, `ocupacionRutas.test.ts`, `GraficosDelTablero.tsx:30`, `TarjetasDelTablero.tsx:40` | T1a | CAN-005, ADM-038 | ~340-420 |
| T2b | `validarSemana` con las dos reglas (TDD), DTO, servicio, controlador, ruta, `schedules` en `listarComplejos`; pruebas unitarias del DTO y con base del endpoint (incluida la verificación de `@db.Time` de D3) | `horarios.ts`, `admin.dto.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.routes.ts`, `tests/horariosDto.test.ts`, `tests/horariosCanchaRutas.test.ts`, `tests/archivosConBase.ts` | T1a | CAN-020, CAN-021, ADM-046 | ~400-500 |
| T3 | Grilla del dueño: `utils/horarios.ts`, `utils/grillaDelDia.ts`, tipos, `reemplazarCancha`, alta con `schedules: []`, celdas nuevas y turno manual | `frontend/src/utils/horarios.ts`, `utils/grillaDelDia.ts`, `utils/canchasPanel.ts`, `types/index.ts`, `pages/AdminDashboard.tsx` | T2b | ADM-012, ADM-044 | ~320-400 |
| T4 | `BookingsPage.tsx` con la disponibilidad real | `pages/BookingsPage.tsx`, `types/index.ts` | T2a | RES-020, CAN-005 | ~150-230 |
| T5 | Editor de horarios, validación previa con la copia de `validarSemana` y aviso | `components/EditorHorarios.tsx`, `utils/horarios.ts` (`validarSemana`), `utils/canchasPanel.ts` (`reemplazarHorarios`), `pages/AdminDashboard.tsx` | T2b, T3 | ADM-047, CAN-020, CAN-021 | ~300-380 |
| Cierre | Verificación final, glosario, skill `dominio-reservas` (línea 11), archivo | documentos | todos | — | solo documentos |
| Total | | | | | ~1.970-2.550 |

- **Particiones previstas si al medir antes del commit pasan de 400**: T2b en **T2b1** (`validarSemana`, DTO y sus pruebas unitarias; sin ruta) y **T2b2** (servicio, controlador, ruta, `listarComplejos` y pruebas con base). T2a en **T2a1** (`turnosDelDia` y disponibilidad) y **T2a2** (`ventanasDelDia`, ocupación y textos). T3 en **T3a** (utilidades y tipos, con `reemplazarCancha` y el alta para que compile) y **T3b** (cableado de la grilla y del turno manual). T1a en pruebas y funciones de validación primero y conversiones de texto después si hiciera falta. T2b es el más probable de partir (la regla de la ventana corta lo agranda); T2a puede rondar las 400 por el reparto de `minutosEnHorario`. T1b1 quedó chico tras el recuento (D5): puede ir en el mismo commit que T1b2 si la suma no pasa de 400, manteniendo el ajuste de datos verde antes de agregar la validación.
- **Orden y por qué**: T1a, T1b1, T1b2, T2a, T2b, T3, T4, T5. T1b1 antes que T1b2 para que el ajuste de datos de prueba quede aislado y verde. T4 puede ir antes que T3 (solo depende de T2a). El editor va último: hasta T5 ninguna cancha real tiene horario distinto del defecto, así que las grillas viejas (que calculan "inicio más una hora") siguen siendo correctas en cada commit intermedio.
- **Verificación por tramo** (desde `backend/`: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba` con la semilla recargada, `npx.cmd tsc --noEmit`; desde `frontend/`: `npm.cmd run lint` y `npm.cmd run build`):

| Tramo | RED observado antes del código | Cierre |
|---|---|---|
| T1a | Las 7 pruebas obligatorias de la propuesta más alineación, duración distinta, fin pasado el cierre, segundos no nulos, `filas` indefinido, y la madrugada regida por C-1 y no por C | `test:unit`, `tsc` |
| T1b1 | No aplica (solo datos): suite completa verde antes y después | `test:unit`, `npm test` |
| T1b2 | 400 con "El turno está fuera del horario de la cancha." para día cerrado, desalineado, otra duración y fin pasado el cierre, en las tres vías; dueño también rechazado; madrugada válida; cancha ajena sigue con "La cancha no existe."; cancha inactiva fuera de horario sigue con "La cancha no está disponible." | `test:unit`, `npm test`, `tsc` |
| T2a | Escenarios de CAN-005 y CAN-022 de generación; ocupación 08:30 (840), 22:00 a 02:00 (120 + 120) y reparto de `minutosEnHorario` de ADM-038 (60 y 60), con los turnos del día anterior y posterior al período (D8) | `test:unit`, `npm test`, `tsc`; `curl` a la disponibilidad con filas cargadas por SQL |
| T2b | Escenarios de CAN-020 (incluida la ventana más corta que el turno, con y sin cruce de la medianoche) y CAN-021 (incluidos 404 ajena ≡ inexistente con cuerpos iguales, falla a mitad con el horario intacto, frontera de la hora del negocio, madrugada) y D3. 401 y 403 no cuentan como RED (pasan antes de que exista la ruta, por `router.use`, hallazgo de `politica-cobro`) | `test:unit`, `npm test`, `tsc` |
| T3, T4, T5 | Sin pruebas automáticas (frontend hasta `calidad-ci`) | lint, build y guiones G1 a G4 |

- **Falla a mitad del reemplazo** (escenario de CAN-020): se prueba con base simulando el error en `createMany` (por ejemplo, un `dayOfWeek` repetido forzado que viola `@@unique([courtId, dayOfWeek])` llamando al servicio directo, saltando el DTO) y comprobando que las 7 filas anteriores siguen.

## Flujo de datos

```
Jugador / invitado                      Backend                                     Dueño
──────────────────                      ───────                                     ─────
BookingsPage ─ GET /negocios/:slug/courts/:id/availability?date ─▶ getCourtAvailability
                                          court + schedules (7) ─▶ turnosDelDia(C-1 madrugada + C)
                                          reservas con startTime en C ─▶ marcarDisponibilidad
  ◀─ slots [{startTime, endTime real, isAvailable}] (ascendente)
POST /bookings | /negocios/:slug/bookings ─┐                       POST /bookings/admin/create ◀─ modal manual
                                           ▼                                                   (turno de turnosDelDia)
                              validarTurnoReservable
                                1 inicio < fin  2 cancha del negocio y activa
                                3 validarTurno(schedules, start, end) ─▶ filaAplicable (C o C-1)  ── 400
                                4 (N.º 15) bloqueo  5 anticipación
                              conBloqueoDeCancha ─▶ booking.create

Editor (VentanaDialogo) ─ validarSemana (copia) ── error junto al día, sin pedido
                       ─ PUT /admin/courts/:id/horarios ─▶ horariosSchema (formato, 15, 7 días, validarSemana: ventana y superposición) ── 400
                                                            buscarCanchaPropia ── 404 ajena ≡ inexistente
                                                            conBloqueoDeCancha: deleteMany + createMany
                                                              futuras (filtroReservaFutura) ─▶ validarTurno ─▶ conteo
  ◀─ { schedules (HH:MM), reservasFueraDelHorario } ─▶ reemplazarHorarios(complejos)

GET /admin/complexes ─▶ courts[].schedules (HH:MM) ─▶ utils/horarios.turnosDelDia (copia)
                                                    ─▶ grillaDelDia: filas = unión(turnos, reservas del día)
                                                       celdas: reserva | en curso | no disponible | libre | fuera de horario
GET /admin/ocupacion ─▶ obtenerOcupacion (turnos desde el día anterior al período)
                         ─▶ ventanasDelDia (minutos, madrugada de C-1 en C)
                         ─▶ minutosEnHorario repartido: parte antes de 24:00 en C, resto en C+1
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/src/modules/courts/horarios.ts` | Crear | T1a, T2a, T2b | Módulo único de CAN-022 (D1, D2, D4, D6, D8, D10) |
| `backend/tests/horarios.test.ts` | Crear | T1a, T2a, T2b | Pruebas unitarias del módulo |
| `backend/tests/anticipacionReserva.test.ts`, `reservaCuentaSegunPolitica.test.ts`, `validacionReservas.test.ts` | Modificar | T1b1 | Horas de turno dentro del defecto, 8 lugares (D5) |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | T1b2 | `schedules` en el `include`, paso 3, mensaje, comentario del paso 4 |
| `backend/tests/validacionReservas.test.ts`, `reservaCuentaSegunPolitica.test.ts` | Modificar | T1b2 | Casos de RES-004 en las tres vías; `include` esperado con `schedules` (`:138`) |
| `backend/src/modules/public/reservaInvitado.service.ts` | Sin cambio | — | Usa `validarTurnoReservable` |
| `backend/src/modules/courts/court.service.ts` | Modificar | T2a | Disponibilidad con `turnosDelDia`; sin defecto propio |
| `backend/src/modules/admin/ocupacion.ts` | Modificar | T2a | Capacidad con `ventanasDelDia`; `minutosEnHorario` repartido por día; turnos del día anterior al período solo para `minutosEnHorario` (D8); sin defecto propio |
| `backend/tests/disponibilidad.test.ts`, `backend/tests/ocupacion.test.ts`, `backend/tests/ocupacionRutas.test.ts` | Modificar | T2a | Filas con `slotDurationMinutes`; caso 22:00 a 02:00 reescrito; reparto por día y límite inferior de la consulta (D8) |
| `frontend/src/components/GraficosDelTablero.tsx:30`, `TarjetasDelTablero.tsx:40` | Modificar | T2a | Rótulo "08:00 a 23:00" reescrito sin fijar el horario (indicación de archivo de `administracion`, por ejemplo "el horario de cada cancha, o 08:00 a 23:00 si no tiene") |
| `backend/src/modules/admin/admin.dto.ts` | Modificar | T2b | `horariosSchema`, `HorariosDTO` |
| `backend/src/modules/admin/admin.service.ts` | Modificar | T2a, T2b | Consulta (día anterior al período) y `select` de ocupación (T2a); `reemplazarHorarios` y `schedules` en `listarComplejos` (T2b) |
| `backend/src/modules/admin/admin.controller.ts` | Modificar | T2b | `reemplazarHorarios` (solo HTTP) |
| `backend/src/modules/admin/admin.routes.ts` | Modificar | T2b | `PUT /courts/:id/horarios` |
| `backend/tests/horariosDto.test.ts`, `backend/tests/horariosCanchaRutas.test.ts` | Crear | T2b | DTO (unitaria) y endpoint (con base; se registra en `archivosConBase.ts`) |
| `backend/src/modules/negocios/pertenencia.ts`, `bookings/bloqueoCancha.ts`, `bookings/filtrosReserva.ts` | Sin cambio | — | Se reutilizan |
| `backend/prisma/schema.prisma` | Sin cambio | — | El modelo alcanza |
| `frontend/src/utils/horarios.ts` | Crear | T3, T5 | Copia mínima de la generación (T3) y de `validarSemana` para el editor (T5) (D13) |
| `frontend/src/utils/grillaDelDia.ts` | Crear | T3 | Filas por unión y estado de la celda (D14) |
| `frontend/src/utils/canchasPanel.ts` | Modificar | T3, T5 | `reemplazarCancha` conserva `schedules` (T3); `reemplazarHorarios` (T5) |
| `frontend/src/types/index.ts` | Modificar | T3, T4 | `VistaHorario`, `schedules` en `CanchaAdmin`, `RespuestaHorarios` (T3); `DisponibilidadCancha`, `TurnoDisponible` (T4) |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T3, T5 | Grilla y turno manual (T3); botón "Horarios" y editor (T5) |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | T4 | Turnos reales de la disponibilidad |
| `frontend/src/components/EditorHorarios.tsx` | Crear | T5 | Editor de los 7 días, validación previa y aviso (ADM-047) |
| `frontend/src/components/VentanaDialogo.tsx`, `TarjetaReservaGrilla.tsx` | Sin cambio | — | Se reutilizan |
| `.claude/skills/dominio-reservas/SKILL.md`, glosario | Modificar | Cierre | Horario por cancha, cruce de la medianoche |

## Interfaces y contratos

`PUT /api/v1/admin/courts/:id/horarios` (CAN-020, CAN-021), solo `DUENO`, negocio del token:

| Caso | Respuesta |
|---|---|
| 7 días válidos | 200 `{ schedules: [{ dayOfWeek, openTime: "HH:MM", closeTime: "HH:MM", slotDurationMinutes }] (0..6), reservasFueraDelHorario }` |
| Formato, múltiplos de 15, duración, 7 días, ventana más corta que el turno o superposición con el día siguiente | 400 con el `detail` genérico de validación y `errors[]` con el campo y el mensaje de CAN-020; nada cambia |
| `id` no UUID | 400 con el campo `id` |
| Cancha ajena o inexistente | 404 "Cancha no encontrada" (mismo cuerpo) |
| Sin token / otro rol | 401 / 403 |

`GET /api/v1/admin/complexes`: cada cancha suma `schedules: VistaHorario[]` (filas guardadas, 0 a 7, por `dayOfWeek`; día ausente = defecto, ADM-046). `GET /api/v1/negocios/:slug/courts/:id/availability`: misma forma, slots de CAN-005. Creación de reservas (las tres vías): nuevo 400 "El turno está fuera del horario de la cancha." (texto exacto de RES-004).

Tipos del backend en D1, D9, D10 y D12; del frontend en D13, D14 y D16. Sin `any`.

## Estrategia de pruebas

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unitaria (`horarios.test.ts`) | Pruebas obligatorias de la propuesta: madrugada válida (viernes 18:00 a 01:00, sábado 00:00 a 01:00), rechazo a la 01:00, sábado que abre a las 18:00 con madrugada del viernes, cierre `00:00`, día cerrado, alineación con 90, sin filas = defecto. Además: segundos no nulos, `filas` indefinido, apertura 08:30, 15 minutos, 10:00 a 10:45 sin turnos (fila cargada por fuera del `PUT`), 18:30 a 02:30 con 90, coherencia `turnosDelDia` ⇔ `validarTurno`, ventanas por día, `validarSemana` (superposición: sábado → domingo, día siguiente cerrado, igual a la apertura; ventana corta: 10:00 a 10:45 y 23:30 a 00:15 con 60 rechazadas, 10:00 a 11:00 y 23:30 a 00:30 con 60 válidas; día cerrado sin medir; un día con los dos errores) | `npm.cmd run test:unit`, RED antes de cada función |
| Unitaria (`validacionReservas.test.ts`) | Paso 3 en las tres vías con `schedules` simulado; orden respecto de "cancha no existe" y de la anticipación | `test:unit` |
| Unitaria (`horariosDto.test.ts`) | Todos los 400 de CAN-020 y el `path` del error | `test:unit` |
| Con base (`horariosCanchaRutas.test.ts`) | 200, reemplazo de 7 filas, día cerrado como fila, atomicidad, 404 ajena ≡ inexistente, inactiva válida, aviso con estados, frontera de hora, madrugada y aislamiento por cancha; `@db.Time` con minutos (D3) | `npm.cmd test` contra `reservas_prueba` |
| Con base (existentes) | `ocupacionRutas.test.ts`, `listadoAdmin*`, `concurrenciaReservas.test.ts`, `negociosPorSlug.test.ts` y el resto, en verde | `npm.cmd test` |
| Frontend | Sin pruebas automáticas hasta `calidad-ci` | lint, build y guiones |

### Guiones en el navegador

Backend en 3100 contra `reservas_prueba` y `vite preview` en 4173 compilado con `VITE_API_URL=http://localhost:3100/api/v1` (volver a compilar sin ella al terminar). Datos por SQL: tres canchas de un negocio de prueba con turnos de 60, 90 y 45 minutos (una con apertura 08:30), una con viernes de 18:00 a 01:00 y sábado de 18:00 a 23:00, una sin filas, una inactiva con reservas, reservas fuera del horario y de otra duración, y una reserva el sábado de 00:00 a 01:00. Horas en `court_schedules` como `'18:00'::time`.

- **G1 (T3, grilla del dueño)**: filas = unión, en orden ascendente con 00:00 primero el sábado; tarjeta en la fila de inicio, "En curso" en las filas cubiertas, "Fuera de horario" donde la cancha no ofrece inicio, "No disponible" en la inactiva; todas las filas a 113 px (medido); la reserva fuera del horario sigue visible; turno manual con los turnos reales de la cancha y `endTime` real (red: cuerpo del `POST`), incluido uno de 23:00 a 00:30.
- **G2 (T4, grilla del jugador y del invitado)**: turnos de cada cancha iguales a la disponibilidad del servidor y a los "Libre" de la grilla del dueño del mismo día (control de la copia de D13); reservar como jugador y como invitado un turno de 90 minutos y el de 00:00 a 01:00 del sábado (cuerpo del `POST` con el `endTime` del servidor); "Pasado" y "Cerrado" como hoy.
- **G3 (T5, editor)**: abrir, teclado y foco (base `VentanaDialogo`); días de lunes a domingo, días sin fila con 08:00 a 23:00 y 60; guardar un horario con cruce y ver la nota "cierra al día siguiente a las 01:00"; superposición con el día siguiente y ventana más corta que el turno: mensaje junto al día y ningún `PUT` en la red; un 400 forzado del servidor (por ejemplo, con el cuerpo editado en la red) muestra sus mensajes de `errors`; día cerrado; aviso con 0, 1 y N reservas fuera (textos de ADM-047); cerrar sin guardar no envía nada; la grilla y la disponibilidad reflejan el horario nuevo sin recargar la página (grilla) y al recargar (jugador).
- **G4 (cierre, madrugada de punta a punta)**: viernes de 18:00 a 01:00; la reserva del sábado de 00:00 a 01:00 aparece primera en la grilla del sábado, en "Todas las Reservas" del sábado, en las estadísticas del sábado y en la ocupación del sábado (capacidad con los 60 minutos de madrugada); un pedido a la 01:00 responde 400.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El único límite de seguridad es el multi-tenant del endpoint nuevo: `buscarCanchaPropia(idNegocio, id)` con el negocio del token antes de escribir (404 igual para ajena o inexistente), escritura y conteo filtrados por `courtId` (ya propio) y `negocioId`, y `soloDueno` en el router (D9, D11; pruebas de T2b).

## Migración y despliegue

Sin migración de esquema ni de datos: las canchas reales no tienen filas en `court_schedules` y siguen con el defecto. Cada tramo es un commit del usuario en `desarrollo`.

**Reversa** (orden inverso, `git revert`):

- T5: desaparece el editor; los horarios ya guardados siguen rigiendo. Para volver al defecto: `DELETE FROM court_schedules WHERE court_id = '<id>'`.
- T4 y T3: las grillas vuelven a 08:00 a 22:00 fijas con "inicio más una hora" (correcto solo con el defecto: borrar antes los horarios guardados, o revertir también hasta T1b2 si hay canchas con horario propio).
- T2b: desaparecen el `PUT` y `schedules` del listado. T2a: disponibilidad y ocupación vuelven a horas enteras.
- T1b2: la validación vuelve a no mirar el horario. T1b1 y T1a no necesitan revertirse (datos de prueba y un módulo sin consumidores).

## Riesgos

| Riesgo | Mitigación |
|---|---|
| `@db.Time` pierde minutos o depende de la zona (sin verificar con documentación) | Prueba con base de D3 en T2b con 08:30, 18:45 y lectura `::text`; si falla, se corrige la conversión en el módulo (un solo lugar) |
| "Sin fila" deja de ser el defecto y se cierran las canchas reales | Prueba obligatoria en T1a; T2a y T2b con una cancha sin filas en las pruebas con base; G2 con cancha sin filas |
| Ajuste de pruebas existentes más grande que lo estimado | Recuento de D5 (8 lugares en 3 archivos); la suite completa con la validación activa en T1b2 detecta cualquier caso no contado |
| Copia de la generación o de `validarSemana` en el frontend desalineada | Comentario cruzado, G2 compara grilla del dueño con la disponibilidad, G3 fuerza un 400 del servidor; pruebas en `calidad-ci` |
| Reparto de `minutosEnHorario` mal hecho en los bordes del período | Pruebas de D8 con turnos del día anterior y del último día que cruzan la medianoche; prueba con base del límite inferior de la consulta |
| Reserva validada con el horario anterior y creada después del `PUT` | Bloqueo de cancha en el `PUT` (D11); el caso residual equivale a una reserva conservada |
| Reserva que cruza la medianoche no se ve como "En curso" en la grilla del día siguiente ni ocupa su turno de madrugada en la disponibilidad | Consecuencia de CAN-006 y de la decisión 6; `EXCLUDE` evita la doble reserva (409); documentado |
| Grilla con muchas filas (granularidad 15 y duraciones mezcladas) | Scroll vertical existente; G1 con 60, 90 y 45 |
| T2b por encima de 400 líneas | Partición T2b1 y T2b2 prevista |

## Preguntas abiertas

- [x] Definición de "fuera del nuevo horario" (pregunta 1 de la propuesta): misma regla de `validarTurno`, sobre las futuras de CAN-016 (D11; coincide con CAN-021).
- [x] Bloqueo de la cancha en el `PUT` (pregunta 2): sí, reutilizando `conBloqueoDeCancha` (D11).
- [x] Control de hora del editor (pregunta 3): `<select>` de 96 horas (D16).
- [x] Superposición madrugada y apertura siguiente (pregunta 4): resuelta por el usuario; regla en `validarSemana` (D10).
- [x] Ventana más corta que la duración del turno: se rechaza con 400 (decisión del usuario del 2026-12-15; D10, CAN-020).
- [x] `schedules` del panel: filas guardadas en `HH:MM`, día ausente = defecto (D12, ADM-046).
- [ ] Verificar en la implementación (sin Context7 en ninguna pasada): minutos, zona y fecha base de `@db.Time` en Prisma 5.22 (D3, prueba de T2b) y si `superRefine` de Zod 4.4 corre con elementos inválidos (D9, RED de T2b1; el diseño no depende de la respuesta).

No hay preguntas abiertas que requieran al usuario.
