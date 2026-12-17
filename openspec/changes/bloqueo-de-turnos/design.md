# Diseño: bloqueo-de-turnos (N.º 15)

Fuente: `proposal.md` (decisiones 1 a 3, P1 a P3 y supuestos a a g: no se reabren), `exploration.md` de esta carpeta, las delta specs de `reservas`, `administracion` y `canchas`, y la decisión del usuario del 2026-12-17 sobre "Liberar esta y las siguientes de la serie" (acotada: mismo `serieId`, misma cancha y misma hora de inicio, desde el turno elegido inclusive). Base verificada: `desarrollo` en `086585e`. Cada afirmación sobre el código cita la ruta y la línea leídas. Las delta specs fijan rutas, nombres de campos, mensajes y textos visibles; este diseño los usa tal cual. Ante una diferencia de texto o de nombre gana la spec; en la mecánica técnica gana este diseño. Lo que el diseño pide cambiar en las specs está en "Desvíos y dudas".

Context7 no estuvo disponible para este agente. Lo que depende de documentación externa se marca "sin verificar" y figura en "No verificado" con lo que el orquestador debe comprobar antes de implementar.

## Enfoque técnico

1. **El bloqueo es una fila de `bookings` con estado `BLOCKED`** (supuesto a). La restricción `bookings_sin_solapamiento` (`20261119120100_sin_solapamiento_excluye_vencidas/migration.sql:5-12`, `WHERE status NOT IN ('CANCELLED','EXPIRED')`) y `filtroOcupaTurno` (`backend/src/modules/bookings/filtrosReserva.ts:16-19`) ya lo tratan como ocupado: disponibilidad pública (`court.service.ts:112-125`), agenda del dueño (`booking.service.ts:333-354`), `getOccupiedSlots` (`booking.service.ts:280-305`) y pago tardío (`payment.service.ts:677-685`) quedan bien sin tocarlos.
2. **Exclusión explícita en cada consumidor que cuenta reservas**, con un único filtro nuevo `filtroReservaReal()` en `filtrosReserva.ts` y una prueba con base que recorre todos los consumidores con bloqueos presentes (D5, D6).
3. **Un módulo puro nuevo, `backend/src/modules/bookings/bloqueos.ts`**: fechas del pedido, fin de la repetición y tope de 12 meses, expansión de los turnos seleccionados con `turnosDelDia` (`courts/horarios.ts:158`) y clasificación en libres y omitidos. Sin Prisma; TDD estricto con `test:unit` (D7, D8).
4. **Servicio, DTO, controlador y rutas de bloqueos** en el mismo módulo `bookings`, bajo `/bookings/admin/bloqueos` (D9 a D12). Escritura por cancha con `conBloqueoDeCancha` (`bloqueoCancha.ts:18-31`), recálculo dentro de la transacción y `createMany` con ids generados por la aplicación.
5. **Frontend**: celda y detalle del bloqueo (T4); modo "Bloquear turnos" aislado, con utilidad pura de selección, Pointer Events con captura y desplazamiento automático por `requestAnimationFrame` (T5a); barra flotante con vista previa (T5b). Fuera del modo, la grilla renderiza exactamente el mismo árbol que hoy salvo la celda "Bloqueado" (D14 a D20).
6. **Dos migraciones aditivas** (D1, D2), sin dependencias nuevas.

## Decisiones de arquitectura

### D1. Migración 1: valor `BLOCKED` del enum, sola

**Elección**: `backend/prisma/migrations/20261217120000_estado_bloqueado/migration.sql` con una sola sentencia:

```sql
-- Bloqueo de turnos (N.º 15). Sola: PostgreSQL no permite usar en la misma transacción un valor
-- agregado con ADD VALUE; el CHECK que menciona 'BLOCKED' va en la migración siguiente.
-- IF NOT EXISTS permite reaplicarla tras una reversa (un valor de enum no se puede quitar).
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'BLOCKED';
```

- Precedentes del proyecto: `20261125120100_roles_negocio/migration.sql:8-11` (`ADD VALUE IF NOT EXISTS 'SUPER_ADMIN'` sin usar el literal) y el par `20261119120000_reserva_invitado/migration.sql:5,56-58` con `20261119120100_sin_solapamiento_excluye_vencidas/migration.sql:3-4` (`EXPIRED` agregado en una migración y usado en la siguiente).
- `schema.prisma:35-41` suma `BLOCKED` al enum. Se genera con `prisma migrate dev --create-only --name estado_bloqueado` habiendo cambiado solo el enum, para que Prisma no mezcle las columnas en el mismo archivo.

**Alternativa descartada**: enum y columnas en la misma migración, con el CHECK en la segunda (válido, porque las columnas no usan el literal), pero la propuesta fija "enum sola" y separa mejor la reversa.

### D2. Migración 2: columnas, índice y CHECK de coherencia

**Elección**: `20261217120100_bloqueo_de_turnos/migration.sql`, generada con `--create-only` y completada a mano con las restricciones:

```prisma
// schema.prisma, modelo Booking (después de cobradoEnLugarEn)
// Solo en BLOCKED (bookings_bloqueo_coherente): texto libre del dueño y serie del pedido con repetición.
nota    String? @db.VarChar(200)
serieId String? @map("serie_id") @db.Uuid
...
@@index([serieId, courtId, startTime])
```

```sql
-- AlterTable / CreateIndex: los genera Prisma.
-- Restricción manual (Prisma no la representa): un BLOCKED ocupa el turno a nombre del dueño que lo cargó,
-- sin precio, sin invitado, sin cobro ni vencimiento; nota y serie existen solo en un BLOCKED.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_bloqueo_coherente"
  CHECK (
    ("status" <> 'BLOCKED' AND "nota" IS NULL AND "serie_id" IS NULL)
    OR (
      "status" = 'BLOCKED'
      AND "user_id" IS NOT NULL
      AND "total_price" = 0
      AND "guest_phone" IS NULL AND "guest_first_name" IS NULL
      AND "guest_last_name" IS NULL AND "guest_email" IS NULL
      AND "deposit_amount" IS NULL AND "expires_at" IS NULL
      AND "access_token_hash" IS NULL AND "mp_preference_id" IS NULL
      AND "deposit_paid_at_cancel" IS NULL AND "politica_cobro" IS NULL
      AND "medio_cobro_lugar" IS NULL AND "cobrado_en_lugar_en" IS NULL
    )
  );
```

Convivencia con lo existente (pregunta de diseño 5):

- `bookings_titular_valido` (`20261119120000_reserva_invitado/migration.sql:61-66`: cuenta xor teléfono): el CHECK nuevo exige `user_id` no nulo y `guest_phone` nulo, así que un `BLOCKED` siempre la cumple; no se toca.
- Trigger `bookings_negocio_coherente` (`20261125120000_negocios/migration.sql:75-90`): exige que `negocio_id` sea el del complejo de la cancha. El servicio toma `negocioId` del complejo leído junto con la cancha (D10), nunca del cliente; no se toca.
- `bookings_cobro_en_lugar_coherente` (`20261208163641_politica_cobro/migration.sql:21-23`): implicada (ambas columnas nulas).
- `bookings_horario_valido` y el `EXCLUDE`: se aplican igual a un bloqueo.
- Que `user_id` sea el dueño del mismo negocio no es expresable con un CHECK (cruza tablas): lo garantiza el servicio (usuario y negocio del token).
- `paymentMethod` queda con su valor por defecto `CASH` (`schema.prisma:261`); no se restringe porque no significa nada en un bloqueo y la vista del dueño no lo usa (ADM-012).
- Índice `(serie_id, court_id, start_time)`: sirve a "esta y las siguientes" (D12). Las demás lecturas usan los índices existentes (`schema.prisma:284-288`).
- El comentario de restricciones de `schema.prisma:242-251` suma `bookings_bloqueo_coherente`.

**Alternativas descartadas**: un CHECK por campo (más nombres, el mismo efecto); restringir `user_id` a un `DUENO` con trigger (mayor costo para una garantía que ya da el servicio).

### D3. `TRANSICIONES_PERMITIDAS` y compilación tras el enum

**Elección** (T1, en el mismo commit que las migraciones, porque sin esto el backend no compila):

- `booking.service.ts:46-54` suma `[BookingStatus.BLOCKED]: []`. Efecto: `PATCH /bookings/admin/:id/status` sobre un bloqueo responde 409 "No se puede cambiar una reserva de BLOCKED a <nuevo>." (`booking.service.ts:375-379`), como pide RES-014. `actualizarEstadoSchema` (`booking.dto.ts:33-35`) no incluye `BLOCKED`: pedirlo como destino da 400 (RES-015).
- `payment.service.ts:586-636`: el `switch` termina en `const estadoSinRama: never` (`:629`), que deja de compilar. Se agrega `case BookingStatus.BLOCKED:` con `advertirRevisionManual(..., "el id corresponde a un bloqueo de turno")` y sin registrar pago (D6, punto 7).
- Los cobros en el lugar responden 409 sin cambios (`ESTADOS_COBRABLES_EN_EL_LUGAR`, `booking.service.ts:57-60`, `:433-437`, `:487-491`).

### D4. `filtroReservaReal` y su composición

**Elección**: en `filtrosReserva.ts`:

```ts
/** Reservas de clientes: excluye los bloqueos de turnos (RES-045). Usa la clave NOT para componerse
 *  por expansión con los otros filtros, que ya ocupan `status` y `OR`. */
export const filtroReservaReal = (): Prisma.BookingWhereInput => ({
  NOT: { status: BookingStatus.BLOCKED },
});
```

- `filtroNoVencida` (`:22-25`) y `filtroOcupaTurno` (`:16-19`) ya usan `status` y `OR`: un segundo `status` en el mismo objeto pisaría al primero al expandir. `NOT` es una clave distinta y se compone con `...filtroNoVencida(ahora), ...filtroReservaReal()` sin pérdida. Ningún `where` actual de `bookings` usa `NOT` (verificado con `rg` sobre `backend/src`).
- `filtroReservaFutura` (`:53-57`) ya excluye `BLOCKED` (solo `PENDING` y `CONFIRMED`) y no cambia: topes (`bloqueoCancha.ts:86-91`), `reservasFuturas` (`admin.service.ts:111`) y el conteo de CAN-021 (`admin.service.ts:155-157`).
- Se descartó cambiar `filtroNoVencida` para que excluya `BLOCKED`: el nombre no lo dice y la exclusión quedaría implícita; el filtro explícito y la prueba de consumidores hacen visible cada decisión.

### D5. Consumidores (tabla 2.3 de la exploración, verificada y completada)

| Consumidor | Lugar | Cambio | Tramo |
|---|---|---|---|
| Métricas (ADM-004, ADM-005) | `admin.service.ts:344-349` | `...filtroReservaReal()` en el `where` | T2 |
| Ocupación (ADM-037) | `admin.service.ts:308-320` | `...filtroReservaReal()` en el `where`; además, `agruparOcupacion` descarta un `BLOCKED` antes de `contarEstado` (`ocupacion.ts:80-95`, cuya rama `else` lo contaría como confirmado): defensa en la función pura, con prueba unitaria. La capacidad (`minutosOfrecidosDelDia`) no lee reservas y no cambia | T2 |
| "Mis reservas" (RES-010) | `booking.service.ts:202-213` | `where: { userId, ...filtroReservaReal() }` | T2 |
| Cancelar como jugador (RES-011) | `booking.service.ts:217-220` y `:234-236` | `...filtroReservaReal()` en las dos lecturas: un bloqueo no se encuentra y responde 404 "Reserva no encontrada." sin llamar a Mercado Pago | T2 |
| "Todas las Reservas" (ADM-008) | `booking.service.ts:317-327` | `...filtroReservaReal()` en el `where`, con y sin filtros | T2 |
| Link de pago con cuenta | `payment.service.ts:141-154` | `...filtroReservaReal()`: 404 "Reserva no encontrada" igual que inexistente (ver "Desvíos": RES-045) | T2 |
| Webhook de pago | `payment.service.ts:447-450` y `:523-534` | `...filtroReservaReal()`: un id de bloqueo se trata como "la reserva no existe en el sistema" (aviso de revisión manual, sin fila de pago). Evita además que un `booking_payments` (FK `ON DELETE RESTRICT`, `reserva_invitado/migration.sql:52`) impida liberar el bloqueo | T2 |
| Transiciones (RES-014) | `booking.service.ts:46-54` | `BLOCKED: []` (D3) | T1 |
| Vista del dueño (RES-013, RES-016) | `vistaAdmin.ts:84-117` | suma `nota` y `serieId` (D13) | T2 |
| Aviso de CAN-021 | `admin.service.ts:134-166` | `bloqueosFueraDelHorario` (D13) | T2 |

Ya correctos y sin cambio (verificados): recaudación (`admin.service.ts:243-285`: libro de pagos solo con `politicaCobro` o `medioCobroLugar` no nulos, cobros solo `CONFIRMED` o `COMPLETED`, anteriores solo `CONFIRMED`; un bloqueo tiene ambas nulas y no tiene pagos), `totalRevenueARS` (sale del mismo `findMany` de métricas, ya filtrado), topes y `reservasFuturas` (`filtroReservaFutura`), barrido y vencimiento (`vencimiento.ts:14-21`, `barridoVencidas.ts:16`: solo `PENDING`), vista pública del invitado (`reservaInvitado.service.ts:276-288`: por hash de token, que un bloqueo no tiene), vista del jugador (`vistaJugador.ts:48-66`: lista blanca), cobros en el lugar (409, D3), disponibilidad, agenda y pago tardío (incluyen el bloqueo a propósito).

### D6. Prueba de consumidores (riesgo principal)

**Elección**: `backend/tests/bloqueoConsumidores.test.ts`, con base (`reservas_prueba`, registrada en `tests/archivosConBase.ts`). Arma un negocio con reservas en varios estados; toma la respuesta HTTP de cada consumidor; inserta bloqueos con `prisma.booking.create` (estado `BLOCKED`, `userId` del dueño, `totalPrice` 0, con y sin nota y serie, en la misma fecha y período y en una cancha inactiva); vuelve a pedir y exige igualdad exacta en:

`GET /admin/metrics`, `GET /admin/recaudacion`, `GET /admin/ocupacion` (turnos, estados, `minutosOfrecidos`, `porCancha`), `GET /bookings/admin/all` (sin filtro, `?date=`, `?month=`, `?courtId=`), `GET /bookings/my-bookings` del dueño, `GET /admin/complexes` (`reservasFuturas`) y un pedido público que queda justo bajo el tope de futuras. Y la diferencia esperada en: disponibilidad pública (`isAvailable: false`, sin claves nuevas), agenda del dueño (incluye el bloqueo con `nota` y `serieId`), `PATCH /bookings/:id/cancel` (404), `PATCH /bookings/admin/:id/status` (409), `PUT` y `DELETE /bookings/admin/:id/cobro` (409) y `POST /payments/create-preference/:id` (404).

- Va en T2: el RED es real porque los `BLOCKED` ya se pueden insertar desde T1 (enum y columnas) y los consumidores todavía los cuentan.
- Cubre los escenarios de RES-045, RES-010, RES-011, ADM-004, ADM-005, ADM-037 y CAN-006.

### D7. Fechas del pedido, fin y tope de 12 meses (módulo puro)

**Elección**: en `bloqueos.ts` (T1), todo sobre fechas `YYYY-MM-DD` con aritmética UTC (fechas de calendario del negocio, sin zona):

```ts
export type TipoRepeticion = "NINGUNA" | "SEMANAL" | "DIARIA";
export interface Repeticion { tipo: TipoRepeticion; hasta?: string; cantidad?: number }

export const sumarDias = (fecha: string, dias: number): string;           // Date.UTC, sin zona
/** Mismo día 12 meses después; si no existe en el mes de destino, el último día de ese mes (RES-041). */
export const sumarDoceMeses = (fecha: string): string;
/** Última fecha posible del pedido: `hasta` tal como vino, o la que resulta de `cantidad`. */
export const finDelPedido = (fecha: string, repeticion: Repeticion): string;
/** `fecha` y sus repeticiones hasta `finDelPedido` inclusive (paso 1 o 7; NINGUNA = [fecha]). */
export const fechasDelPedido = (fecha: string, repeticion: Repeticion): string[];
export const pasaDeDoceMeses = (fecha: string, repeticion: Repeticion): boolean; // finDelPedido > sumarDoceMeses(fecha)
```

- Con `cantidad`, el fin es `fecha + (cantidad − 1) × paso` días, calculado sin iterar (una `cantidad` enorme no recorre nada: el DTO rechaza por 12 meses antes de expandir).
- Con `hasta`, se compara `hasta` tal como se envió (escenario "Exactamente 12 meses" de RES-041), aunque la última repetición semanal caiga antes.
- `fechasDelPedido` con `SEMANAL` y `hasta`: `fecha`, `fecha+7`, ... mientras sea menor o igual que `hasta`.

### D8. Expansión y clasificación (módulo puro)

**Elección** (pregunta de diseño 2: equivalencia del turno):

```ts
export interface TurnoPedido { idCancha: string; horaInicio: string }            // "HH:MM"
export type MotivoOmision = "FUERA_DE_HORARIO" | "YA_INICIADO" | "OCUPADO_POR_RESERVA" | "OCUPADO_POR_BLOQUEO";
export interface TurnoCandidato { idCancha: string; fecha: string; horaInicio: string; inicio: Date; fin: Date }
export interface TurnoOmitido { idCancha: string; fecha: string; horaInicio: string; motivo: MotivoOmision }
export interface IntervaloOcupado { startTime: Date; endTime: Date; status: BookingStatus }

/** Turnos equivalentes que existen y los inexistentes (FUERA_DE_HORARIO), por fecha y cancha. */
export const expandirPedido = (
  fechas: ReadonlyArray<string>, turnos: ReadonlyArray<TurnoPedido>,
  horarios: ReadonlyMap<string, FilasDeHorario>,
): { candidatos: TurnoCandidato[]; inexistentes: TurnoOmitido[] };

/** Separa libres de omitidos para UNA cancha. `ahora` es la hora del negocio con rótulo UTC. */
export const clasificarCandidatos = (
  candidatos: ReadonlyArray<TurnoCandidato>, ocupados: ReadonlyArray<IntervaloOcupado>, ahora: Date,
): { libres: TurnoCandidato[]; omitidos: TurnoOmitido[] };

export const ordenarOmitidos = (omitidos: TurnoOmitido[]): TurnoOmitido[]; // fecha, horaInicio, idCancha
export const TOPE_TURNOS_POR_PEDIDO = 200;
```

- **Equivalencia**: el turno equivalente de una cancha en la fecha `F` es el elemento de `turnosDelDia(filas, F)` (`horarios.ts:158`) cuyo inicio, en minutos del día calendario (`getUTCHours() * 60 + getUTCMinutes()`), es igual a `horaInicio`, con su `fin` real de esa fecha aunque la duración difiera de la fecha base (RES-041). Incluye la madrugada que viene de la fila del día anterior: el turno de 00:00 del sábado de un viernes que cierra a la 01:00 existe en el sábado (escenario "Turno de madrugada" de RES-043).
- **Inexistente frente a ocupado**: si no hay turno con ese inicio en `F` (día cerrado, fuera de horario o desalineado), el candidato se informa `FUERA_DE_HORARIO` y no cuenta para el tope; un turno que existe pero se solapa con algo se informa `OCUPADO_*`.
- **Precedencia de motivos** (la spec no la fija entre los tres últimos; ver "Desvíos"): `FUERA_DE_HORARIO`, luego `YA_INICIADO` (`inicio <= ahora`, igual que la liberación de RES-044 y que "turno futuro"), luego `OCUPADO_POR_RESERVA` (solape con cualquier intervalo no `BLOCKED`), luego `OCUPADO_POR_BLOQUEO`.
- **Solape**: `inicio < ocupado.endTime && fin > ocupado.startTime`, la misma regla que el `EXCLUDE` (`tstzrange` semiabierto), así que una reserva de 20:00 a 21:30 ocupa el turno de 21:00 (escenario de RES-042) y los contiguos no.
- **Solape dentro del mismo pedido**: un candidato que se solapa con otro libre anterior de la misma cancha (solo posible con horarios cargados por SQL que se superponen, D10 del N.º 14) se omite como `OCUPADO_POR_BLOQUEO`: evita que `createMany` choque con el `EXCLUDE` y aborte la cancha.
- **Candidatos duplicados** (decisión del 2026-12-17): el cuerpo no puede repetir un par `idCancha` y `horaInicio` (400, D9), pero la expansión podría producir dos veces el mismo turno de una cancha en una fecha (mismo `idCancha`, `fecha` y `horaInicio`, por ejemplo con filas de horario superpuestas cargadas por SQL). `expandirPedido` deduplica por esa terna: el turno cuenta una sola vez para el tope y para `aBloquear` y NO se informa como omitido. Distinto del solape entre turnos con inicios distintos, que sigue el punto anterior.
- **Tope**: los turnos del pedido son `candidatos.length` (existentes, todas las canchas y fechas). Más de 200 es 400 (RES-041).
- Las `PENDING` vencidas no llegan como ocupadas: la lectura usa `filtroOcupaTurno` (vista previa) o corre después de `liberarReservasVencidas` (creación), D10.

### D9. Rutas, DTO y forma de las respuestas (pregunta de diseño 4)

**Elección**: se confirman las rutas y nombres de RES-041 a RES-044. Archivos nuevos en `backend/src/modules/bookings/`: `bloqueo.dto.ts`, `bloqueo.service.ts`, `bloqueo.controller.ts`; las rutas se registran en `booking.routes.ts` **antes** de las que tienen `/admin/:id/...` (`booking.routes.ts:9-15`), todas con `soloDueno`:

```ts
router.post("/admin/bloqueos/vista-previa", soloDueno, bloqueoController.vistaPrevia);
router.post("/admin/bloqueos", soloDueno, bloqueoController.crear);
router.delete("/admin/bloqueos/:id/serie", soloDueno, bloqueoController.liberarSerie);
router.delete("/admin/bloqueos/:id", soloDueno, bloqueoController.liberar);
```

DTO común a vista previa y creación (Zod 4.4.3; mensajes exactos de RES-041; errores en `errors[].field` por `errorHandler.ts`, como en el N.º 14):

```ts
const MENSAJE_PEDIDO = "El pedido de bloqueo no es válido.";
export const pedidoBloqueoSchema = z.object({
  fecha: fechaSchema,                                   // el de booking.dto.ts:8-11, con esFechaExistente
  turnos: z.array(z.object({
    idCancha: uuidSchema("La cancha"),                  // core/validacion/esquemas.ts
    horaInicio: z.string(MENSAJE_PEDIDO).regex(FORMATO_HORA, MENSAJE_PEDIDO)
      .refine((t) => !FORMATO_HORA.test(t) || minutosDeTexto(t) % GRANULARIDAD_MINUTOS === 0,
        "La hora debe ser múltiplo de 15 minutos."),
  }), MENSAJE_PEDIDO).min(1, MENSAJE_PEDIDO),
  nota: z.string(MENSAJE_PEDIDO).optional(),            // se recorta y se mide en el superRefine
  repeticion: z.object({
    tipo: z.enum(["NINGUNA", "SEMANAL", "DIARIA"], MENSAJE_PEDIDO),
    hasta: fechaSchema.optional(),
    cantidad: z.number("La cantidad de repeticiones debe ser un entero mayor que 0.").optional(),
  }).optional(),
}).superRefine((pedido, ctx) => { /* pares repetidos (path turnos), nota recortada > 200 (path nota),
   fin exclusivo (path repeticion), NINGUNA con fin, hasta < fecha, cantidad no entera o < 1,
   pasaDeDoceMeses (path repeticion, "El bloqueo no puede extenderse más de 12 meses.") */ })
  .transform((p) => ({ ...p, nota: normalizarNota(p.nota), repeticion: p.repeticion ?? { tipo: "NINGUNA" } }));
export type PedidoBloqueoDTO = z.output<typeof pedidoBloqueoSchema>;
```

- `normalizarNota`: recorta espacios; vacía o solo espacios = `null` (RES-041). El largo se mide sobre el texto recortado (200 caracteres con espacios alrededor es válido).
- `FORMATO_HORA` y `minutosDeTexto` salen de `courts/horarios.ts` (no se duplica la regla); si `FORMATO_HORA` no está exportado, se exporta desde `admin.dto.ts` o se mueve a `horarios.ts` (decidir al aplicar, sin cambiar su valor).
- Lo que el `superRefine` verifica repite la comprobación de forma antes de usar valores (lección de D9 del N.º 14: el `superRefine` corre tras un fallo de `regex` o `refine` y no tras un error de tipo).
- Identificador de las rutas de liberación: `idReservaSchema` (`booking.dto.ts:29-31`), 400 con el campo `id` después de token y rol (CAN-015).

Respuestas:

```ts
// 200 vista previa (RES-042)
interface VistaPreviaBloqueo { aBloquear: number; omitidos: TurnoOmitido[] }
// 201 si creados.length > 0, si no 200 (RES-043)
interface ResultadoBloqueo {
  serieId: string | null;   // null con NINGUNA o sin creados
  creados: Array<{ id: string; idCancha: string; startTime: string; endTime: string }>; // por startTime, idCancha
  omitidos: TurnoOmitido[];  // orden de RES-042
}
// 200 liberación (RES-044)
interface ResultadoLiberacion { liberados: number }
```

- "Esta y las siguientes" se identifica solo con el id del turno elegido (`DELETE /admin/bloqueos/:id/serie`): el servidor lee su `serieId`, cancha y hora de inicio; el cliente no manda la serie (nada que verificar de más, D12).
- Sin turnos libres: la vista previa responde 200 con `aBloquear` 0, y la creación 200 con `serieId` nulo y `creados` vacío (pregunta de diseño 3: éxito sin creados, no error; confirma la spec).

### D10. Servicio: vista previa y creación

**Elección** (`bloqueo.service.ts`, clase `BloqueoService`):

```ts
async vistaPrevia(idNegocio: string, pedido: PedidoBloqueoDTO): Promise<VistaPreviaBloqueo>
async crear(idNegocio: string, idDueno: string, pedido: PedidoBloqueoDTO): Promise<ResultadoBloqueo>
```

Pasos comunes (fuera de toda transacción):

1. `canchasDelPedido`: `prisma.court.findMany({ where: { id: { in: ids }, complex: { negocioId } }, include: { complex: { select: { negocioId } }, schedules: { select: {...} } } })`. Si falta alguna: 404 "Cancha no encontrada" (`NotFoundError`, el mismo cuerpo para ajena o inexistente, patrón de `pertenencia.ts:29-44` con el negocio en el mismo `where`). Si alguna está inactiva: `AppError("La cancha no está disponible.")` (400). Nada se escribe antes.
2. `fechasDelPedido` y `expandirPedido` con los horarios leídos. Si `candidatos.length > 200`: `AppError("El pedido no puede superar los 200 turnos.")`.

Vista previa (no escribe; ni siquiera `liberarReservasVencidas`):

3. Por cancha, una lectura `booking.findMany({ where: { courtId, ...filtroOcupaTurno(new Date()), startTime: { lt: finMaximo }, endTime: { gt: inicioMinimo } }, select: { startTime, endTime, status } })`, con el rango de los candidatos de esa cancha. `filtroOcupaTurno` ya ignora las `PENDING` vencidas sin escribir (`filtrosReserva.ts:9-19`), así que la vista previa coincide con lo que haría la creación tras liberarlas.
4. `clasificarCandidatos` con `horaDelNegocio(new Date())` (`core/tiempo/horaNegocio.ts`); `aBloquear = libres.length`; `omitidos` = inexistentes más los de cada cancha, ordenados.

Creación:

3. `serieId = repeticion.tipo === "NINGUNA" ? null : randomUUID()` (`node:crypto`).
4. Para cada cancha, en orden de `id` (determinista; un solo bloqueo de cancha a la vez, sin riesgo de deadlock entre canchas), `conBloqueoDeCancha(idCancha, async (tx) => { ... })`:
   - `liberarReservasVencidas(tx, idCancha)` (`vencimiento.ts:9-23`, RES-026).
   - Relee las filas de horario de la cancha y vuelve a expandir **solo esa cancha** (un `PUT` de horarios toma el mismo bloqueo, `admin.service.ts:150`; así no se crea un bloqueo fuera del horario recién guardado). El tope ya se decidió en el paso 2 y no se reevalúa.
   - Lee los ocupados como en la vista previa, con `filtroOcupaTurno` y `ahora = horaDelNegocio(new Date())` tomado bajo el bloqueo.
   - `tx.booking.createMany({ data: libres.map((t) => ({ id: randomUUID(), courtId, negocioId: cancha.complex.negocioId, userId: idDueno, startTime: t.inicio, endTime: t.fin, totalPrice: 0, status: BookingStatus.BLOCKED, nota, serieId })) })`. Ids generados por la aplicación: la respuesta los conoce sin releer y sin depender de `createManyAndReturn`.
   - Devuelve los creados y omitidos de la cancha.
5. Une los resultados, ordena y responde. `serieId` de la respuesta: el generado si hubo al menos un creado, si no `null`.

Carrera entre la vista previa (o la grilla) y la confirmación: resuelta por el recálculo bajo el bloqueo; lo ocupado entre medio aparece en `omitidos` (escenario de RES-043). Dos pedidos concurrentes sobre el mismo turno: el segundo espera el bloqueo de la cancha y ve el primero como `OCUPADO_POR_BLOQUEO`. Todas las escrituras que ocupan turnos ya toman ese bloqueo: `createBooking` (`booking.service.ts:170`), `createAdminBooking` (`:525`), la reserva del invitado (`reservaInvitado.service.ts`, vía `conBloqueoDeCancha`) y la reactivación por pago (`payment.service.ts:467`).

Atomicidad (supuesto d, escenario "Atomicidad por cancha"): cada cancha es una transacción; un error inesperado en la segunda revierte solo la segunda, el error sube y responde 500 por el `errorHandler`; la primera queda escrita.

Solape resuelto por el `EXCLUDE` (decisión del 2026-12-17: gana RES-043, que prohíbe el 409 y el 500 por este camino). Si, pese al bloqueo, el `createMany` violara el `EXCLUDE` (un escritor fuera del bloqueo o datos por SQL), `conBloqueoDeCancha` lo convierte en `ConflictError` (`bloqueoCancha.ts:28-29`) y la transacción de esa cancha se revierte entera. El servicio NO deja subir ese `ConflictError`: reintenta esa cancha **una vez** (nueva transacción, nuevo recálculo, que ya ve lo que ocupó el turno) y el turno rechazado queda informado en `omitidos` como `OCUPADO_POR_RESERVA` u `OCUPADO_POR_BLOQUEO` según lo que lo ocupe en el recálculo; si no se puede determinar, `OCUPADO_POR_RESERVA`. Si el reintento vuelve a recibir un `ConflictError`, no se crea ningún bloqueo de esa cancha (sin parciales), sus turnos libres se informan como omitidos con el motivo que resulte de releer lo que los ocupa (por defecto `OCUPADO_POR_RESERVA`) y el pedido sigue con las demás canchas, con 201 o 200 según haya creados. Solo un error inesperado distinto de `ConflictError` sube como 500, sin bloqueo parcial en esa cancha. Es un camino casi inalcanzable (el bloqueo por cancha serializa a todos los escritores) y se documenta como riesgo.

Tiempos: `conBloqueoDeCancha` usa `maxWait` 5 s, `timeout` 10 s y `lock_timeout` 5 s (`bloqueoCancha.ts:10,24`). Con el tope de 200, cada transacción hace una actualización, dos lecturas y un `INSERT` múltiple: muy por debajo del límite. El pedido completo tarda la suma de las canchas (secuencial); con varias canchas ocupadas por escrituras concurrentes puede acercarse a varios segundos, aceptado.

**Alternativas descartadas**: un solo bloqueo de varias canchas en orden fijo (todo o nada entre canchas; descartado por el supuesto d); `create` por fila con `SAVEPOINT` para atrapar el `EXCLUDE` por turno (200 viajes a la base dentro del bloqueo, sin beneficio con el bloqueo tomado); la vista previa con `liberarReservasVencidas` (escribiría; `filtroOcupaTurno` da el mismo resultado sin escribir).

### D11. Liberación por turno

**Elección**:

```ts
async liberar(idNegocio: string, idDueno: string, idBloqueo: string): Promise<ResultadoLiberacion>
```

1. `buscarBloqueoPropio(idNegocio, idBloqueo)` — función nueva en `negocios/pertenencia.ts`, con el patrón del archivo (`:46-59`): `booking.findFirst({ where: { id, negocioId, status: BookingStatus.BLOCKED } })`, 404 "Bloqueo no encontrado." igual para inexistente, ajeno o no bloqueo.
2. `conBloqueoDeCancha(bloqueo.courtId, tx => ...)`: relee con el mismo `where` (otra sesión pudo liberarlo: 404); si `startTime <= horaDelNegocio(new Date())`, `ConflictError("El turno ya empezó y no se puede liberar.")`; `tx.booking.deleteMany({ where: { id, negocioId, status: BLOCKED } })` (solo borra `BLOCKED` aunque algo cambie entre lectura y borrado).
3. Después del commit: `console.info("[BLOQUEO] El dueño <idDueno> liberó el bloqueo <id> (1).")`, el estilo de etiquetas de los logs del proyecto (`[PAGO]`, `payment.service.ts:719-721`).

Un bloqueo fuera del horario o en una cancha inactiva se libera igual (no se consulta el horario ni `isActive`).

### D12. Liberación de "esta y las siguientes" (decisión acotada del usuario)

**Elección**:

1. y 2. Igual que D11 (búsqueda, bloqueo de cancha, relectura, 409 si ya empezó).
3. Si `serieId` es nulo: borra solo ese bloqueo (`liberados` 1).
4. Si no: `tx.booking.findMany({ where: { negocioId, status: BLOCKED, serieId, courtId, startTime: { gte: elegido.startTime } }, select: { id, startTime } })` (usa el índice de D2), filtra en memoria los de la misma hora de inicio (`getUTCHours()` y `getUTCMinutes()` iguales a los del elegido) y `deleteMany({ where: { id: { in: ids }, negocioId, status: BLOCKED } })`. Incluye al elegido (`gte`); todos los demás son posteriores, por lo tanto futuros (RES-044).
5. Log: `[BLOQUEO] El dueño <id> liberó <n> bloqueos de la serie <serieId> desde <id>.`.

- La hora de inicio se compara en memoria porque Prisma no filtra por la hora del día de un `timestamptz`; la serie de una cancha tiene a lo sumo unas 366 filas por hora de inicio y el `findMany` ya la acota por serie, cancha y fecha.
- Con "Cada semana" todas las fechas de la serie tienen la misma hora de inicio por construcción (D8); la comparación protege el caso de una serie de varias horas en la misma cancha (escenario "Una serie de varias canchas y horas" de RES-044).
- **Specs**: RES-044 ya dice exactamente esto ("el bloqueo indicado y todos los bloqueos del mismo `serieId`, de la misma cancha y de la misma hora de inicio (`HH:MM`) cuyo `startTime` sea posterior al del turno elegido"), y lo mismo la observación 21 y ADM-051 ("de la misma cancha y hora; no las anteriores"). No hace falta corregir requisitos por la decisión del usuario.

### D13. Vista del dueño y aviso de CAN-021

**Elección**:

- `vistaAdmin.ts`: `VistaReservaAdmin` suma `nota: string | null` y `serieId: string | null`, mapeados en `armarVistaAdmin` (`:84-117`) para toda reserva (nulos salvo en un bloqueo, por el CHECK de D2). Para un bloqueo el resto sale solo: `depositStatus` nulo (`depositAmount` nulo, `estadoSena.ts:46-48`), `payments` vacío, `saldoPendiente` 0. `vistaJugador.ts` no cambia (lista blanca).
- `admin.service.ts:47` (`RespuestaHorarios`) suma `bloqueosFueraDelHorario: number`. En `reemplazarHorarios` (`:155-163`), dentro de la misma transacción, una segunda lectura `tx.booking.findMany({ where: { courtId, negocioId, status: BLOCKED, startTime: { gt: horaDelNegocio(new Date()) } }, select: { startTime, endTime } })` contada con la misma regla (`validarTurno(filas, ...)`). Un bloqueo creado por D10 coincide con un turno, así que la regla de CAN-022 aplica sin caso especial.
- `backend/tests/horariosCanchaRutas.test.ts:180` pasa a `toEqual({ schedules: cuerpo, reservasFueraDelHorario: 0, bloqueosFueraDelHorario: 0 })` (indicación de la delta de `canchas`).

### D14. Frontend: tipos y estado `BLOCKED`

**Elección**:

- `frontend/src/types/index.ts:3-8`: `BookingStatus` **no cambia** (lo usan las vistas del jugador y del invitado, que nunca reciben `BLOCKED`, RES-045: `MyBookingsPage.tsx:18,26`, `ReservaInvitadoPage.tsx:44,52`). Se agrega `export type EstadoAgenda = BookingStatus | "BLOCKED";` para las vistas del dueño, y los tipos de la API de bloqueos (`PedidoBloqueo`, `RepeticionBloqueo`, `TurnoOmitido`, `MotivoOmision`, `VistaPreviaBloqueo`, `ResultadoBloqueo`, `ResultadoLiberacion`); `RespuestaHorarios` suma `bloqueosFueraDelHorario`.
- `AdminDashboard.tsx:93-123` (`AdminBooking`): `status: EstadoAgenda`, `nota?: string | null`, `serieId?: string | null`. Los `Record` del panel (`ETIQUETAS_ESTADO` y `CLASES_ESTADO`, `:125-139`) pasan a `Record<EstadoAgenda, string>` con `BLOCKED: "Bloqueado"`: el compilador obliga a decidir cada uso. `sePuedeCancelar` (`:142-143`) devuelve falso para `BLOCKED` sin cambio de código. Las funciones de `utils/cobroPanel.ts` (`:31-45`, `:106`) amplían su parámetro a `EstadoAgenda` y responden "sin cobro" para `BLOCKED` (`muestraCobro` falso).
- El historial ("Todas las Reservas") sigue recibiendo solo reservas (el servidor excluye los bloqueos, D5): el rótulo "Bloqueado" no se ve allí.

**Alternativa descartada**: agregar `BLOCKED` a `BookingStatus` (obligaría a inventar rótulos en las pantallas del jugador y del invitado para un estado que nunca reciben).

### D15. Celda "Bloqueado" en la grilla (ADM-012) y escala de grises

**Elección**:

- `utils/grillaDelDia.ts:15-20`: variante nueva `{ tipo: "bloqueo"; bloqueo: R }`. Precedencia en `celdaDeLaGrilla` (`:65-84`), igual a la reescrita en ADM-012: (1) reserva no bloqueo que empieza en la fila; (2) bloqueo que empieza en la fila; (3) reserva o bloqueo que la cubre ("En curso", la variante existente con el elemento que la cubre); (4) inactiva; (5) libre; (6) fuera de horario. `filasDeLaGrilla` (`:46-59`) ya suma las filas de los bloqueos (`estaVigente` deja pasar `BLOCKED`). `columnasDeLaGrilla` (`canchasPanel.ts:66-75`) ya da columna a la inactiva con un bloqueo ese día.
- Componente nuevo `frontend/src/components/CeldaBloqueoGrilla.tsx`: `<button type="button">` del alto `ALTO_TARJETA_GRILLA` (`canchasPanel.ts:28`), `overflow-hidden`, con: ícono `Lock` (lucide) y el rótulo "Bloqueado"; la nota en una línea con `truncate` y `title` con el texto completo; si hay `serieId`, ícono `Repeat` con `aria-label="Parte de una serie"` y `role="img"`. Nombre accesible del botón: "Bloqueado, <cancha>, HH:MM hs" más la nota.
- **Distinción sin color (escala de grises)**: tres señales que no dependen del color, ninguna compartida con otras celdas: el rótulo "Bloqueado", el ícono de candado y un **borde doble** (`border-4 border-double`). "Fuera de horario" usa rayado diagonal (`AdminDashboard.tsx:1228`), "En curso" y "Libre" borde punteado (`:1226`, `:1229`) y la tarjeta de reserva su propio contenido (nombre, chip y precio). El color (violeta oscuro, `bg-violet-950/40 border-violet-400/60 text-violet-100`) es solo refuerzo. Se mide el contraste del texto en el guion G1.
- Fuera del modo, el botón abre el detalle (D16). Dentro del modo, la celda queda inerte (D17).

### D16. Detalle del bloqueo y liberación (ADM-051)

**Elección**: componente nuevo `frontend/src/components/DetalleBloqueo.tsx` sobre `VentanaDialogo` (`components/VentanaDialogo.tsx:4-17`, título obligatorio; foco, `Esc` y retorno del foco ya resueltos), con título "Detalle del bloqueo de <cancha>".

- Contenido: cancha, fecha, "HH:MM a HH:MM hs" (UTC, `formatearTurnoUTC` existente), nota completa o "Sin nota", "Parte de una serie" si corresponde.
- Acciones solo si el turno es futuro (`startTime` mayor que el ahora del negocio, D18): "Liberar turno" y, con `serieId`, "Liberar esta y las siguientes de la serie". La confirmación es un paso dentro de la misma ventana (texto, "Confirmar" y "Volver"); la de la serie dice "Se liberan este turno y los siguientes de la serie en la misma cancha y a la misma hora. Los anteriores se conservan.". Sin `window.confirm` (no es accesible dentro de un `<dialog>` modal de forma consistente y no permite explicar el alcance).
- Si ya empezó: "Este turno ya empezó y no se puede liberar." sin acciones.
- Envío con el botón deshabilitado; éxito: el contenedor cierra la ventana, recarga la grilla (`setRefreshGridKey`, `AdminDashboard.tsx:1090`) y muestra en el aviso del panel (D20) "Se liberó 1 turno." o "Se liberaron N turnos.". Error: `mensajeDeError` en la ventana, que sigue abierta. 404: el mensaje va al aviso del panel, la ventana se cierra y la grilla se recarga (el bloqueo ya no existe y la ventana se deriva de la agenda, como `reservaDetalle`, `AdminDashboard.tsx:947-949`).
- Estado del contenedor: `idBloqueoDetalle` aparte de `idReservaDetalle`; la ventana se deriva de la agenda en cada render. Al cambiar de fecha o de pestaña se limpia igual que `idReservaDetalle` (`:1071`, `:955`).

### D17. Modo "Bloquear turnos": estado y aislamiento (ADM-048)

**Elección** (pregunta de diseño 1):

- Estado en `AdminDashboard`: `modoBloqueo: boolean` y `seleccion: EstadoSeleccion` (D18). Se desactiva y limpia en el mismo manejador que cambia la fecha (`:1070-1074`), en `irAPestana` (`:954-957`), al pulsar el botón y con `Esc` sin selección. No persiste.
- Botón "Bloquear turnos" junto a "Cargar Turno Manual" (`:1079-1085`), con `aria-pressed`; activo se ve relleno, con el ícono `Lock` y una insignia de texto "Activo" (distinto sin depender del color). Debajo de la barra de herramientas, mientras el modo está activo, la indicación de uso de ADM-048.
- **Aislamiento**: con el modo inactivo, el JSX de la grilla es el actual; los manejadores de puntero, `touch-action`, `data-*` de selección y botones de celda "Libre" solo se montan con `modoBloqueo` verdadero (rama condicional, no clases ocultas). Así la regresión fuera del modo se limita a la celda "Bloqueado".
- **Dentro del modo, solo selección**: el contenido de las celdas que no son "Libre" (tarjetas de reserva, "Bloqueado", "En curso", "Fuera de horario", "No disponible") se envuelve en un contenedor con el atributo `inert` (React 19): no recibe clics ni foco y sale del orden de tabulación, y vuelve al salir del modo. Las celdas "Libre" pasan a ser `<button>` seleccionables (D18).
- `Esc`: un `keydown` en `document` registrado en un efecto solo mientras el modo está activo; el manejador (no el cuerpo del efecto) cambia el estado. Si hay un diálogo abierto (turno manual), no actúa.
- Tras confirmar con éxito: recarga, selección limpia, modo activo (ADM-048).

### D18. Selección: utilidad pura, clic y teclado (ADM-049)

**Elección**: `frontend/src/utils/seleccionGrilla.ts`, sin DOM:

```ts
export interface PuntoDeGrilla { fila: number; columna: number }          // índices en la grilla visible
export interface Rectangulo { filaDesde: number; filaHasta: number; columnaDesde: number; columnaHasta: number }
export type EstadoSeleccion =
  | { fase: "vacia" }
  | { fase: "inicioFijado"; inicio: PuntoDeGrilla; actual: PuntoDeGrilla }   // clic o Enter en el inicio
  | { fase: "arrastrando"; inicio: PuntoDeGrilla; actual: PuntoDeGrilla }
  | { fase: "completa"; rectangulo: Rectangulo };
export interface TurnoSeleccionado { idCancha: string; horaInicio: string }

export const rectanguloEntre = (a: PuntoDeGrilla, b: PuntoDeGrilla): Rectangulo;
/** Celda "Libre" cuyo turno no empezó (inicio > ahora del negocio). */
export const esSeleccionable = (celda: CeldaDeLaGrilla<unknown>, ahora: Date): boolean;
/** "incluida" (Libre seleccionable en el rectángulo), "omitida" (otra celda del rectángulo) o "fuera". */
export const marcaDeCelda = (rect: Rectangulo | null, punto: PuntoDeGrilla, seleccionable: boolean)
  : "incluida" | "omitida" | "fuera";
export const turnosDelRectangulo = (rect: Rectangulo, filas: ReadonlyArray<number>,
  columnas: ReadonlyArray<{ id: string }>, seleccionable: (p: PuntoDeGrilla) => boolean): TurnoSeleccionado[];
export const textoDeCantidad = (n: number): string;   // "1 turno seleccionado" / "N turnos seleccionados"
```

- Las filas son índices sobre `filasDeHorario` (`AdminDashboard.tsx:943`), así que "contiguas en el orden de la grilla" sale solo, también con filas de minutos mezclados. `horaInicio = textoDeMinutos(filas[i])`.
- Máquina de estados: clic, toque sin arrastre o `Enter`/`Espacio` en una celda "Libre": con `vacia` o `completa` pasa a `inicioFijado`; con `inicioFijado` completa (la misma celda da un solo turno). Shift+clic con `inicioFijado` completa. Mover el puntero o el foco con `inicioFijado` actualiza `actual` (el rectángulo se ve antes de completar). Al completar, si `turnosDelRectangulo` está vacío, la selección vuelve a `vacia` y se muestra "No hay turnos libres en la selección." en el aviso del modo.
- Teclado: cada celda "Libre" del modo es un `<button>` nativo con nombre accesible "Libre, <cancha>, HH:MM hs" y `aria-pressed` según esté incluida. Se recorre con `Tab` (sin teclas de flecha en este cambio: ver alternativa). Al completar con teclado, el foco pasa al campo "Nota (opcional)" de la barra; con puntero no se mueve el foco.
- `aria-live="polite"` con `textoDeCantidad`.
- Visual: incluida con `ring-2` y un ícono `Check`; omitida atenuada (`opacity-40`) y con el texto de la celda intacto; las celdas "Libre" ya iniciadas se muestran como hoy ("Libre") pero no son botones (no seleccionables).
- **Ahora del negocio en el cliente** (se implementa en T4, tarea 8.5, porque el detalle del bloqueo lo necesita para decidir si es futuro, D16; T5a1 lo reutiliza): un estado `ahoraNegocio` inicializado de forma perezosa con `horaDelNegocio(new Date())` (`frontend/src/utils/horaNegocio.ts`) y actualizado por un `setInterval` de 30 s registrado en un efecto (el `setState` ocurre en el callback del intervalo, no en el cuerpo del efecto). Lo usan la selección y el detalle del bloqueo. El servidor sigue siendo la autoridad (`YA_INICIADO`).

**Alternativa considerada y no elegida**: rejilla con `tabindex` itinerante y flechas (patrón `grid` de WAI-ARIA): mejor con muchas canchas (un solo punto de tabulación), pero suma más código a T5a. Queda como mejora si G4 muestra que `Tab` resulta impráctico.

### D19. Arrastre: Pointer Events, captura, `touch-action` y desplazamiento automático (ADM-049)

**Elección**:

- Manejadores `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel` y `onLostPointerCapture` en el contenedor con scroll de la grilla (`AdminDashboard.tsx:1119`), solo con el modo activo. Cada celda seleccionable lleva `data-fila` y `data-columna`.
- `pointerdown` sobre una celda seleccionable (botón principal o toque): guarda el punto inicial y el `pointerId`; `currentTarget.setPointerCapture(pointerId)`. Con la captura, `event.target` es el contenedor: la celda bajo el puntero se resuelve con `document.elementFromPoint(clientX, clientY)?.closest("[data-fila]")`.
- `pointermove`: si la celda cambia y es distinta de la inicial, la fase pasa a `arrastrando`; `setState` solo cuando cambia la celda (no en cada evento). `pointerup`: si nunca salió de la celda inicial, se trata como clic (D18); si no, completa el rectángulo y abre la barra. `pointercancel` y `lostpointercapture`: cancelan el arrastre sin completar.
- **`touch-action`**: el navegador decide si una gesticulación táctil desplaza al empezar el toque, así que no se puede "apagar el scroll a mitad del gesto". Por eso, dentro del modo, **solo las celdas "Libre" seleccionables** llevan `touch-action: none` (`touch-none`): un arrastre que empieza sobre ellas selecciona; uno que empieza en la columna del horario, en el encabezado o en celdas no seleccionables desplaza como siempre. Fuera del modo no hay ninguna clase nueva. Ver "Desvíos": la redacción de ADM-049 ("se desactiva solo mientras dura el arrastre") debe ajustarse a esta mecánica.
- **Desplazamiento automático**: en `pointermove` se calcula la distancia del puntero a cada borde del área visible de celdas (rectángulo del contenedor menos el encabezado fijo y la columna del horario, medidos con `getBoundingClientRect`). Dentro de una franja de 48 px la velocidad es `VELOCIDAD_MAXIMA × (1 − distancia / 48)`, con `VELOCIDAD_MAXIMA` de 18 px por cuadro, en los dos ejes; se guarda en un `ref`. Si la velocidad no es cero y no hay un bucle activo, se inicia `requestAnimationFrame`; cada cuadro hace `contenedor.scrollBy(vx, vy)`, vuelve a resolver la celda bajo la última posición conocida del puntero (el contenido se movió debajo) y actualiza la selección si cambió. El bucle se detiene al volver la velocidad a cero, en `pointerup`, `pointercancel`, al salir del modo y en la limpieza de un efecto de desmontaje (`cancelAnimationFrame`). Nunca se inicia fuera de un arrastre.
- Cumplimiento de `eslint-plugin-react-hooks`: todo `setState` ocurre en manejadores de eventos o en el callback de `requestAnimationFrame`; los efectos solo registran y limpian (`keydown`, intervalo, cancelación del cuadro pendiente). Las posiciones y velocidades viven en `ref`s, no en estado.
- Encapsulado en un hook `frontend/src/hooks/useArrastreSeleccion.ts` (o en el componente de la grilla del modo si el proyecto no tiene carpeta `hooks`: decidir al aplicar con `rg`), que recibe el `ref` del contenedor y los callbacks `alCambiarCelda`, `alCompletar` y `alClic`.

### D20. Barra flotante, vista previa y avisos (ADM-050)

**Elección**: componente nuevo `frontend/src/components/BarraBloqueo.tsx`.

- **Ubicación**: `position: fixed`, abajo y centrada, `z-40` (debajo de los diálogos, `z-50`), ancho máximo 48 rem; en pantallas angostas ocupa todo el ancho con `padding-bottom: env(safe-area-inset-bottom)`, controles en columna y la lista de omitidos en un área con `max-h` y scroll propio. `role="region"` con `aria-label="Bloquear turnos seleccionados"`. Mientras está abierta, el panel suma un espaciador inferior de su alto para que el final de la página no quede tapado.
- **Controles**: botón principal "Bloquear N turnos" ("Bloquear 1 turno"), "Nota (opcional)" con `maxLength={200}` y contador "N/200", selector "Repetición" ("No repetir", "Cada semana", "Todos los días"), y con repetición un grupo de radio "Hasta una fecha" (con `CampoFecha`, ADM-034) o "Cantidad de veces" (`type="number"`, `min=1`), y "Cancelar".
- **Vista previa sin `setState` síncrono en efectos**: el estado guarda `{ clave, resultado | error }`, donde `clave` serializa fecha, turnos y repetición (sin la nota). La vista previa se envía SIN `nota` (no la necesita; el DTO común la acepta opcional). "Cargando" se deriva: `vistaPrevia.clave !== claveActual`. Un efecto depende de `claveActual` y, si la repetición está completa, programa el pedido con un `setTimeout` de 300 ms (para no pedir en cada dígito) y `AbortController`; el estado se actualiza solo en el `.then` o `.catch`. Sin repetición no se pide. "Reintentar" fuerza una clave nueva con un contador.
- Mientras carga o con error: confirmar deshabilitado; con `aBloquear` 0: deshabilitado. Textos de omitidos: "dd/mm/aaaa", "HH:MM hs", nombre de la cancha (de `columnas` o de `courts`) y motivo ("Reserva existente", "Bloqueo existente", "Fuera de horario", "Ya empezó"), en una utilidad pura `textoDeOmitido` en `utils/seleccionGrilla.ts` o en un `utils/bloqueos.ts` nuevo.
- **Confirmar**: `POST /bookings/admin/bloqueos` con el botón deshabilitado mientras dura (sin doble envío, también con una bandera en `ref`). Éxito: el resumen ("Se bloquearon X turnos." y, si hubo omitidos, "Se omitieron Y turnos ocupados o fuera de horario:" con la lista) va al **aviso del panel**; la barra se cierra, la selección se limpia, la grilla se recarga y el modo sigue activo. 400 u otro error: `mensajeDeError` en la barra, que conserva lo escrito.
- **Aviso del panel**: una región `role="status"` debajo de la barra de herramientas de la grilla, compartida por el resumen del lote, "No hay turnos libres en la selección." y los avisos de liberación (D16); se limpia al iniciar otra selección, al cambiar de fecha o de pestaña.
- **Editor de horarios** (ADM-047, T5b por la tabla de la delta): `EditorHorarios.tsx:80-86,268` arma el aviso con `reservasFueraDelHorario` y, aparte, `bloqueosFueraDelHorario` con los textos exactos de ADM-047, en una función pura del mismo archivo.

### D21. Tramos, tamaño, orden y verificación

Comandos (desde `backend/`: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba` con la semilla recargada y `DATABASE_URL_PRUEBA` definida, `npx.cmd tsc --noEmit`, `npx.cmd prisma migrate deploy` sobre `reservas_prueba`; desde `frontend/`: `npm.cmd run lint` y `npm.cmd run build`).

| Tramo | Contenido | Archivos | Depende de | Specs | Líneas aprox. |
|---|---|---|---|---|---|
| T1a | Migraciones (D1, D2), `schema.prisma`, `BLOCKED: []` (D3), `case BLOCKED` del webhook (D3), fechas y 12 meses del módulo puro (D7) con sus pruebas | `prisma/schema.prisma`, 2 migraciones, `booking.service.ts`, `payment.service.ts`, `bookings/bloqueos.ts`, `tests/bloqueos.test.ts` | — | RES-014, RES-041 (fechas) | ~230-300 |
| T1b | `expandirPedido`, `clasificarCandidatos`, orden y tope (D8) con pruebas unitarias | `bloqueos.ts`, `tests/bloqueos.test.ts` | T1a | RES-041 a RES-043 (reglas puras) | ~250-330 |
| T2a | `filtroReservaReal` y consumidores (D4, D5), 404 del cancelar, link de pago y webhook, defensa en `agruparOcupacion`, prueba de consumidores (D6) | `filtrosReserva.ts`, `admin.service.ts`, `ocupacion.ts`, `booking.service.ts`, `payment.service.ts`, `tests/bloqueoConsumidores.test.ts`, `tests/ocupacion.test.ts`, `tests/archivosConBase.ts` | T1a | RES-010, RES-011, RES-045, ADM-004, ADM-005, ADM-037, CAN-006 | ~330-420 |
| T2b | Vista del dueño con `nota` y `serieId`, `bloqueosFueraDelHorario` y ajuste de `horariosCanchaRutas.test.ts:180` (D13) | `vistaAdmin.ts`, `admin.service.ts`, pruebas de agenda y de horarios | T1a | RES-013, RES-016, CAN-021 | ~150-220 |
| T3a1 | DTO y sus pruebas unitarias (D9) | `bloqueo.dto.ts`, `tests/bloqueoDto.test.ts` | T1a | RES-041 (400) | ~200-280 |
| T3a2 | Servicio de vista previa y creación, controlador y rutas, pruebas con base (D10) | `bloqueo.service.ts`, `bloqueo.controller.ts`, `booking.routes.ts`, `tests/bloqueoRutas.test.ts`, `archivosConBase.ts` | T1b, T2a, T3a1 | RES-041 (404, 400 de cancha y tope), RES-042, RES-043, RES-007 (escenarios de bloqueo) | ~380-450 |
| T3b | Liberación por turno y por serie, `buscarBloqueoPropio`, log (D11, D12) | `bloqueo.service.ts`, `bloqueo.controller.ts`, `booking.routes.ts`, `negocios/pertenencia.ts`, `tests/bloqueoLiberacion.test.ts` | T3a2 | RES-044 | ~220-300 |
| T4 | Tipos y `Record` (D14), variante de la celda (D15), `CeldaBloqueoGrilla`, `DetalleBloqueo` y liberación (D16), aviso del panel y estado `ahoraNegocio` (D18, tarea 8.5) | `types/index.ts`, `utils/grillaDelDia.ts`, `utils/cobroPanel.ts`, `components/CeldaBloqueoGrilla.tsx`, `components/DetalleBloqueo.tsx`, `pages/AdminDashboard.tsx` | T2b, T3b | ADM-012, ADM-051, RES-022 | ~330-400 |
| T5a1 | Modo, botón, aislamiento con `inert`, utilidad de selección, clic, Shift+clic y teclado, resaltado y `aria-live` (D17, D18) | `utils/seleccionGrilla.ts`, `pages/AdminDashboard.tsx` | T4 | ADM-048, ADM-049 (clic y teclado) | ~300-380 |
| T5a2 | Arrastre con captura, `touch-action` y desplazamiento automático (D19) | `hooks/useArrastreSeleccion.ts` (o equivalente), `pages/AdminDashboard.tsx` | T5a1 | ADM-049 (arrastre) | ~200-280 |
| T5b | Barra flotante, vista previa, confirmación, resumen y aviso del editor de horarios (D20) | `components/BarraBloqueo.tsx`, `utils/seleccionGrilla.ts`, `components/EditorHorarios.tsx`, `pages/AdminDashboard.tsx` | T3a2, T5a1 | ADM-050, ADM-047 | ~350-420 |
| Cierre | Guiones G1 a G5, verificación final, glosario, skill `dominio-reservas`, fusión de specs con el puente de formato y archivo | documentos | todos | — | solo documentos |
| Total | | | | | ~2.940-3.580 |

- **Partición respecto de la propuesta**: T1 se parte en T1a y T1b (migraciones y fechas, luego expansión); T2 en T2a y T2b; T3a en T3a1 y T3a2; T5a en T5a1 y T5a2 (el arrastre es independiente: con T5a1 ya se selecciona por clic y teclado, lo que cumple ADM-049 en accesibilidad). El total supera la propuesta (2.200 a 2.750) por las pruebas con base de D6 y las particiones: riesgo alto para el total, bajo a medio por tramo. T3a2 y T5b son los más probables de pasar de 400; si pasan: T3a2 en vista previa y creación (con la ruta de vista previa primero) y T5b en barra sin repetición y luego repetición con vista previa. T2a (330 a 420 líneas) tiene su corte previsto (decisión del 2026-12-17): separar los filtros de pagos (link de pago y webhook, tarea 3.7, con su parte de la prueba de consumidores) como tramo aparte; regla: si al medir antes del commit pasa de 400, detenerse y consultar al usuario antes de commitear (puede tomar el corte o `size:exception`).
- **Orden y por qué**: T1a, T1b, T2a, T2b, T3a1, T3a2, T3b, T4, T5a1, T5a2, T5b. Las exclusiones (T2a) van antes de las rutas de creación (T3a2), así que ningún commit permite crear bloqueos que se cuenten mal; la liberación (T3b) antes de la celda (T4), que la usa; la celda y el detalle (T4) antes del modo (T5), para que los bloqueos creados se vean y se liberen. T2b puede ir antes que T2a. T4 solo necesita T2b para ver bloqueos (cargados por SQL) y T3b para liberar.
- **Estado intermedio aceptado entre T5a1 y T5b** (decisión del 2026-12-17): la barra flotante llega en T5b, así que entre T5a1 y T5b el modo selecciona (resaltado y anuncio de la cantidad) pero no confirma. Es aceptable porque los commits quedan en `desarrollo`, sin despliegue, y `main` no recibe el cambio hasta completarlo. No se cambia el orden de los tramos; el foco al campo de nota llega con la barra.
- **TDD estricto en el backend** (RED observado antes del código):

| Tramo | RED |
|---|---|
| T1a | `migrate deploy` limpio sobre `reservas_prueba` (no es RED de prueba: comprobación); `sumarDoceMeses` (31/01 a 31/01, 29/02 a 28/02, 31/03 a 31/03), `finDelPedido` con `hasta` y `cantidad` (semanal y diaria), `fechasDelPedido` (semanal con `hasta` que no cae en el día, diaria, ninguna), `pasaDeDoceMeses` (exactamente 12 meses válido, un día más no; `cantidad` 60 semanal inválida); `puedeTransicionar(BLOCKED, X)` falso para todo `X` |
| T1b | Equivalencia por hora de inicio con otra duración; día cerrado y desalineado = `FUERA_DE_HORARIO`; madrugada del sábado regida por el viernes; `YA_INICIADO` con el ahora en el turno y en su inicio exacto; reserva de 90 sobre turno de 60 = ocupado; contiguo libre; reserva y bloqueo a la vez = `OCUPADO_POR_RESERVA`; solo bloqueo = `OCUPADO_POR_BLOQUEO`; solape interno del pedido; candidato duplicado (misma cancha, fecha y hora) cuenta una sola vez y no se omite; orden de omitidos; tope 200 válido y 201 inválido; 208 combinaciones con 26 inexistentes válidas (escenario de RES-041) |
| T2a | La prueba de consumidores de D6 falla en métricas, ocupación, "Mis reservas", "Todas", cancelar (200 en lugar de 404), link de pago y webhook; `agruparOcupacion` con un `BLOCKED` en la entrada (unitaria) |
| T2b | Agenda con `nota` y `serieId` (con valor en el bloqueo, nulos en la reserva); `bloqueosFueraDelHorario` con los escenarios de CAN-021 (pasado, iniciado, otra cancha, madrugada, aparte de las reservas) |
| T3a1 | Todos los 400 de RES-041 con su campo y mensaje, incluida la nota de 200 y 201 y la de solo espacios |
| T3a2 | Escenarios de RES-042 y RES-043 con base: no escribe, pendiente vencida, rectángulo de 2 por 3, semanal con 1 ocupado, entre vista previa y creación, concurrencia de dos pedidos y de pedido contra reserva (sin 409, sin deadlock), todo ocupado = 200, atomicidad por cancha (error inesperado forzado en la segunda cancha con un doble de `conBloqueoDeCancha`, como en la tarea 6.7), solape resuelto por el `EXCLUDE` (el doble rechaza una vez con `ConflictError` y el turno se informa como omitido, sin 500; y rechaza dos veces: nada creado en esa cancha y sin 500), 404 ajena ≡ inexistente con cuerpos iguales, inactiva 400; reservas de jugador, invitado y dueño sobre un bloqueo = 409 (RES-007). 401 y 403 no cuentan como RED (los da `soloDueno` antes de que exista la ruta, hallazgo de `politica-cobro`) |
| T3b | Escenarios de RES-044: por turno, desde el elegido (3 de 4), serie de 2 canchas y 2 horas, sin serie, iniciado y en su inicio exacto = 409, pasados conservados, ajeno, inexistente y reserva = 404 igual, id mal formado = 400, turno reservable después (201), log con `vi.spyOn(console, "info")` |

- **Frontend sin pruebas automáticas** (hasta `calidad-ci`): lint y build por tramo y los guiones de abajo.

## Flujo de datos

```
Dueño (grilla del día)                              Backend
──────────────────────                              ───────
GET /bookings/admin/daily?date ───────────────────▶ getDailyBookingsForAdmin (filtroOcupaTurno: incluye BLOCKED)
  ◀── reservas y bloqueos (vista del dueño + nota, serieId)
celdaDeLaGrilla: reserva | bloqueo | en curso | no disponible | libre | fuera de horario

[Modo] arrastre / clic / teclado ─▶ seleccionGrilla.turnosDelRectangulo ─▶ BarraBloqueo
  con repetición: POST /bookings/admin/bloqueos/vista-previa ─▶ DTO ─▶ canchas del negocio (404/400)
                                         ─▶ fechasDelPedido + expandirPedido (turnosDelDia) ─▶ tope 200
                                         ─▶ por cancha: ocupados (filtroOcupaTurno) ─▶ clasificarCandidatos
     ◀── { aBloquear, omitidos }
  confirmar: POST /bookings/admin/bloqueos ─▶ mismos pasos ─▶ por cancha, conBloqueoDeCancha:
                 liberarReservasVencidas ─▶ relee horario ─▶ ocupados ─▶ clasificar ─▶ createMany (BLOCKED)
     ◀── 201/200 { serieId, creados, omitidos } ─▶ aviso del panel + recarga

Celda "Bloqueado" ─▶ DetalleBloqueo ─▶ DELETE /bookings/admin/bloqueos/:id[/serie]
                 ─▶ buscarBloqueoPropio (id + negocio + BLOCKED; 404) ─▶ conBloqueoDeCancha:
                    relee, 409 si empezó, deleteMany (solo BLOCKED) ─▶ log [BLOQUEO]
     ◀── { liberados } ─▶ aviso + recarga

Jugador / invitado: disponibilidad ─▶ isAvailable false (sin campos nuevos); POST de reserva ─▶ EXCLUDE ─▶ 409
Métricas, ocupación, "Todas", "Mis reservas", cancelar, link de pago, webhook ─▶ filtroReservaReal
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/prisma/schema.prisma` | Modificar | T1a | `BLOCKED`, `nota`, `serieId`, índice, comentario de restricciones |
| `backend/prisma/migrations/20261217120000_estado_bloqueado/migration.sql` | Crear | T1a | `ADD VALUE IF NOT EXISTS 'BLOCKED'` (D1) |
| `backend/prisma/migrations/20261217120100_bloqueo_de_turnos/migration.sql` | Crear | T1a | Columnas, índice y `bookings_bloqueo_coherente` (D2) |
| `backend/src/modules/bookings/bloqueos.ts` | Crear | T1a, T1b | Módulo puro (D7, D8) |
| `backend/tests/bloqueos.test.ts` | Crear | T1a, T1b | Pruebas unitarias del módulo |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | T1a, T2a | `BLOCKED: []`; filtros en "Mis reservas", cancelar y "Todas"; comentario del paso 4 de `validarTurnoReservable` (`:127-128`): el solape con un bloqueo lo resuelve el `EXCLUDE` (409) |
| `backend/src/modules/payments/payment.service.ts` | Modificar | T1a, T2a | `case BLOCKED` (T1a); filtros en link de pago y webhook (T2a) |
| `backend/src/modules/bookings/filtrosReserva.ts` | Modificar | T2a | `filtroReservaReal` |
| `backend/src/modules/admin/admin.service.ts` | Modificar | T2a, T2b | Filtros en métricas y ocupación (T2a); `bloqueosFueraDelHorario` (T2b) |
| `backend/src/modules/admin/ocupacion.ts` | Modificar | T2a | `agruparOcupacion` descarta `BLOCKED` |
| `backend/src/modules/bookings/vistaAdmin.ts` | Modificar | T2b | `nota` y `serieId` |
| `backend/tests/bloqueoConsumidores.test.ts` | Crear | T2a | Prueba de consumidores (D6) |
| `backend/tests/horariosCanchaRutas.test.ts` | Modificar | T2b | `:180` con `bloqueosFueraDelHorario: 0`; escenarios de bloqueos de CAN-021 |
| `backend/src/modules/bookings/bloqueo.dto.ts` | Crear | T3a1 | `pedidoBloqueoSchema` |
| `backend/src/modules/bookings/bloqueo.service.ts` | Crear | T3a2, T3b | Vista previa, creación, liberación |
| `backend/src/modules/bookings/bloqueo.controller.ts` | Crear | T3a2, T3b | Solo HTTP |
| `backend/src/modules/bookings/booking.routes.ts` | Modificar | T3a2, T3b | Cuatro rutas antes de `/admin/:id/...` |
| `backend/src/modules/negocios/pertenencia.ts` | Modificar | T3b | `buscarBloqueoPropio` |
| `backend/tests/bloqueoDto.test.ts`, `bloqueoRutas.test.ts`, `bloqueoLiberacion.test.ts`, `archivosConBase.ts` | Crear / Modificar | T3a1 a T3b | Pruebas |
| `backend/src/modules/courts/horarios.ts`, `bookings/bloqueoCancha.ts`, `courts/court.service.ts`, `bookings/vistaJugador.ts` | Sin cambio | — | Se reutilizan (salvo exportar `FORMATO_HORA` si hiciera falta, D9) |
| `frontend/src/types/index.ts` | Modificar | T4 | `EstadoAgenda`, tipos de bloqueos, `bloqueosFueraDelHorario` |
| `frontend/src/utils/grillaDelDia.ts` | Modificar | T4 | Variante `bloqueo` y precedencia |
| `frontend/src/utils/cobroPanel.ts` | Modificar | T4 | Parámetros con `EstadoAgenda` |
| `frontend/src/components/CeldaBloqueoGrilla.tsx`, `DetalleBloqueo.tsx` | Crear | T4 | Celda y detalle |
| `frontend/src/utils/seleccionGrilla.ts` | Crear | T5a1, T5b | Selección y textos de omitidos |
| `frontend/src/hooks/useArrastreSeleccion.ts` (ruta a confirmar) | Crear | T5a2 | Arrastre y desplazamiento automático |
| `frontend/src/components/BarraBloqueo.tsx` | Crear | T5b | Barra flotante |
| `frontend/src/components/EditorHorarios.tsx` | Modificar | T5b | Aviso con bloqueos |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T4, T5a1, T5a2, T5b | Estado del modo, detalle del bloqueo, aviso del panel, montaje de la barra |
| `frontend/src/components/VentanaDialogo.tsx`, `TarjetaReservaGrilla.tsx`, `DetalleReserva.tsx` | Sin cambio | — | Se reutilizan; la tarjeta y el detalle de la reserva nunca reciben un bloqueo (la celda lo separa) |
| `.claude/skills/dominio-reservas/SKILL.md`, glosario | Modificar | Cierre | Estado `BLOCKED`, serie, liberación |

## Interfaces y contratos

| Ruta (solo `DUENO`, negocio del token) | Respuesta |
|---|---|
| `POST /api/v1/bookings/admin/bloqueos/vista-previa` | 200 `{ aBloquear, omitidos[] }`; 400 de RES-041; 404 "Cancha no encontrada"; 400 "La cancha no está disponible." o "El pedido no puede superar los 200 turnos." |
| `POST /api/v1/bookings/admin/bloqueos` | 201 `{ serieId, creados[], omitidos[] }` con al menos un creado; 200 con `serieId` nulo y `creados` vacío; los mismos 400 y 404; 500 ante un error inesperado (canchas anteriores conservadas) |
| `DELETE /api/v1/bookings/admin/bloqueos/:id` | 200 `{ liberados: 1 }`; 400 campo `id`; 404 "Bloqueo no encontrado."; 409 "El turno ya empezó y no se puede liberar." |
| `DELETE /api/v1/bookings/admin/bloqueos/:id/serie` | 200 `{ liberados: n }`; mismos errores |
| `GET /bookings/admin/daily`, `POST /bookings/admin/create` y demás vistas del dueño | Cada reserva suma `nota` y `serieId` |
| `PUT /admin/courts/:id/horarios` | Suma `bloqueosFueraDelHorario` |
| Sin token / otro rol | 401 / 403 |

Tipos del backend en D7 a D10 y D13; del frontend en D14, D18 y D20. Sin `any`.

## Estrategia de pruebas

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unitaria (`bloqueos.test.ts`) | D7 y D8 (tabla de RED de T1a y T1b) | `test:unit`, RED antes de cada función |
| Unitaria (`bloqueoDto.test.ts`, `ocupacion.test.ts`) | 400 de RES-041; `agruparOcupacion` sin bloqueos | `test:unit` |
| Con base (`bloqueoConsumidores.test.ts`) | D6: igualdad exacta de cada consumidor con y sin bloqueos; 404, 409 y disponibilidad | `npm.cmd test` contra `reservas_prueba` |
| Con base (`bloqueoRutas.test.ts`, `bloqueoLiberacion.test.ts`, `horariosCanchaRutas.test.ts`) | RES-041 a RES-044, RES-007 y CAN-021 | `npm.cmd test` |
| Con base (existentes) | Toda la suite en verde, incluidas las pruebas que simulan Prisma con listas de estados (ajustar solo lo que el compilador o el RED señalen) | `npm.cmd test` |
| Frontend | Sin pruebas automáticas | lint, build y guiones |

### Guiones en el navegador

Backend en 3101 (el 3100 suele estar ocupado, bitácora) contra `reservas_prueba` y `vite preview` compilado con `VITE_API_URL` apuntando a él (volver a compilar sin ella al terminar). Datos: dos o tres canchas con turnos de 60 y 90 minutos, una con viernes de 18:00 a 01:00, una inactiva con un bloqueo, reservas en varios estados, bloqueos sueltos y de una serie (cargados por SQL en G1 y por la interfaz en G3 y G4), y una grilla de 12 canchas para el desplazamiento.

- **G1 (T4, celda y detalle)**: celda "Bloqueado" con nota recortada y `title`, ícono de serie, borde doble; filas de 113 px medidas; "En curso" de un bloqueo de 90 sobre turnos de 60; inactiva con columna; captura en escala de grises (filtro `grayscale` de las herramientas del navegador) distinguiendo bloqueo, reserva, "Libre" y "Fuera de horario"; contraste del texto; detalle con foco, `Esc` y retorno del foco; "Liberar turno" y "esta y las siguientes" con su confirmación, cuerpo de red y avisos; iniciado sin acciones; 404 desde otra pestaña.
- **G2 (T5a1, modo con clic y teclado)**: botón con `aria-pressed` e insignia; indicación de uso; solo teclado: `Tab`, `Enter` en el inicio y en el final, anuncio de la cantidad, foco en la nota; Shift+clic; misma celda dos veces; rectángulo con celdas omitidas atenuadas; "No hay turnos libres en la selección."; `Esc` dos veces; cambio de fecha y de pestaña; tarjetas y bloqueos inertes dentro del modo.
- **G3 (T5a2, arrastre)**: ratón en escritorio y táctil emulado (`emulate` de chrome-devtools a 375 px): el arrastre sobre celdas "Libre" no desplaza; el que empieza en la columna del horario sí; desplazamiento automático en los dos ejes en la grilla de 12 canchas, que se detiene al soltar y al alejarse; sin desplazamiento fuera de un arrastre.
- **G4 (T5b, barra)**: sin repetición (cuerpo del `POST`, resumen, celdas "Bloqueado"); "Cada semana" con cantidad y "Todos los días" con fecha, vista previa con un omitido cargado por SQL, botón deshabilitado mientras carga; falla forzada de la vista previa y "Reintentar"; tope de 200 y de 12 meses con el mensaje del servidor; doble clic sin doble envío; 375 px; aviso del editor de horarios con bloqueos fuera.
- **G5 (cierre, teléfono real y regresión)**: en un teléfono (como G5 de `tarjetas-grilla-filtro-cancha`, `vite dev --host`): arrastre que selecciona sin desplazar, desplazamiento desde la columna del horario, barra alcanzable; regresión fuera del modo de G1 a G4 de `tarjetas-grilla-filtro-cancha` (tarjetas, detalle de la reserva, scroll de dos ejes, encabezados fijos) en escritorio y en el teléfono; jugador e invitado ven el turno ocupado sin nota y reservar responde 409.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El límite de seguridad es el multi-tenant: canchas del pedido buscadas por id y negocio a la vez (404 igual, D10), bloqueos buscados por id, negocio y estado (D11), negocio y usuario siempre del token, borrado restringido a `BLOCKED` del negocio, `soloDueno` en las cuatro rutas, y ninguna vista del jugador o del invitado con `nota`, `serieId` ni `BLOCKED` (listas blancas y D5). Cubierto por las pruebas de T2a, T3a2 y T3b.

## Migración y despliegue

Dos migraciones aditivas (D1, D2): no reescriben filas; las reservas existentes cumplen el CHECK (no son `BLOCKED` y tienen `nota` y `serie_id` nulas). `migrate deploy` sobre `reservas_prueba` en T1a y en la CI (`.github/workflows/ci.yml`). Cada tramo es un commit del usuario en `desarrollo`.

**Reversa** (orden inverso, `git revert`):

- T5b, T5a2, T5a1: desaparecen la barra, el arrastre y el modo; los bloqueos existentes se siguen viendo y liberando (T4). Revertir T5a1 obliga a revertir antes T5b y T5a2.
- T4: antes, liberar o borrar los bloqueos (`DELETE FROM bookings WHERE status = 'BLOCKED'`), porque se verían como reservas de precio 0.
- T3b, T3a2, T3a1: desaparecen las rutas; borrar antes los bloqueos con la misma sentencia.
- T2b, T2a: vuelven los consumidores y las vistas anteriores (seguro solo sin filas `BLOCKED`).
- T1b: módulo sin consumidores. T1a: una migración nueva que quita `bookings_bloqueo_coherente`, el índice y las columnas; el valor `BLOCKED` del enum queda sin uso (PostgreSQL no permite quitarlo sin recrear el tipo) y `IF NOT EXISTS` permite reaplicar.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Un consumidor cuenta un bloqueo | T2a antes de las rutas; `filtroReservaReal` único; prueba de consumidores de igualdad exacta (D6); `Record` exhaustivos en el frontend (D14) |
| `NOT` del filtro pisado por un `where` futuro que también use `NOT` | Comentario en `filtroReservaReal`; la prueba de consumidores lo detecta |
| `ADD VALUE` dentro de la transacción de Prisma 5.22 (sin verificar con documentación) | Migración sola, como los precedentes que ya pasaron `migrate deploy`; comprobación en T1a sobre `reservas_prueba` y en la CI |
| Violación del `EXCLUDE` en `createMany` pese al bloqueo | Solape interno filtrado (D8); un reintento de la cancha y, si el turno sigue rechazado, se informa como omitido (nunca 409 ni 500 por este camino, RES-043; D10); todos los escritores toman el bloqueo de cancha |
| Pedido lento con muchas canchas | Tope de 200; una transacción breve por cancha |
| Conflicto del arrastre con el desplazamiento táctil | `touch-none` solo en celdas "Libre" del modo; desplazamiento desde el horario y el encabezado; G3 y G5 en un teléfono real |
| Desplazamiento automático con saltos o bucles de render | Estado solo cuando cambia la celda; velocidad acotada; un único bucle con `requestAnimationFrame` y limpieza (D19) |
| `Tab` impráctico con muchas celdas | Alternativa con `tabindex` itinerante documentada (D18) |
| Regresión fuera del modo | Rama condicional de JSX (D17); regresión en G5 |
| La barra tapa el final de la grilla en un teléfono | Espaciador inferior, lista de omitidos con scroll propio; G4 y G5 a 375 px |
| Un pago llegando con el id de un bloqueo | Filtro en el webhook: aviso de revisión manual, sin fila de pago (D5), así la liberación nunca choca con la FK |
| Tramos por encima de 400 líneas | Particiones previstas en D21 |

## Desvíos y dudas

Ninguno se resolvió por cuenta propia: el orquestador decide si se corrigen las specs antes de `sdd-tasks`.

> Nota (2026-12-17): los puntos 1 a 6 quedaron resueltos y trasladados a las delta specs (ADM-048, ADM-049, RES-042, RES-041, RES-045 y ADM-051); el punto 7 se verificó sin cambios y el 8 se aplicó en las columnas "Tramo". Para el punto 4, el usuario decidió el rechazo con 400 y un mensaje propio ("El pedido no puede seleccionar más de 200 turnos a la vez."), distinto del de los 200 turnos reales. El resto del diseño no se modificó.

> Nota (2026-12-17, segunda pasada, tras `sdd-tasks`): decisiones del usuario aplicadas. RES-043 prevalece sobre el 500 del reintento del `EXCLUDE` (D10, D21 y riesgos); D14 prevalece sobre la propuesta (`BookingStatus` no cambia; `EstadoAgenda` para las vistas del dueño); estado intermedio sin barra entre T5a1 y T5b aceptado (D21); `ahoraNegocio` en T4 (D18, D21); `FORMATO_HORA` y la ubicación del hook se deciden al aplicar (tareas 5.1 y 10.1); la vista previa se envía sin `nota` (D20, ADM-050); candidatos duplicados contados una vez (D8, RES-042); la prueba de atomicidad usa un doble de `conBloqueoDeCancha` (D21); corte previsto de T2a (D21).

1. **ADM-048, nombre del botón vecino.** La spec dice "junto a 'Nuevo turno manual'"; el botón real dice "Cargar Turno Manual" (`AdminDashboard.tsx:1084`). Corregir en ADM-048 (párrafos primero y tercero) para que diga "Cargar Turno Manual" (o renombrar el botón, que no es parte de este cambio).
2. **ADM-049, `touch-action`.** La spec dice "el desplazamiento táctil de la grilla se desactiva solo mientras dura el arrastre dentro del modo". Técnicamente el navegador decide al empezar el toque si desplaza (D19), así que la mecánica es: dentro del modo, un toque que empieza sobre una celda "Libre" seleccionable selecciona; uno que empieza en otro lugar (columna del horario, encabezado o celdas no seleccionables) desplaza. Propuesta de redacción para ADM-049: "Dentro del modo, un arrastre que empieza sobre una celda 'Libre' seleccionable selecciona y no desplaza la grilla, también en una pantalla táctil; el desplazamiento táctil se conserva al arrastrar desde la columna del horario, el encabezado o celdas que no son seleccionables". El escenario "El arrastre no desplaza la grilla" sigue valiendo; ADM-048 ("el desplazamiento táctil nativo de la grilla DEBE conservarse" fuera del modo) también.
3. **RES-042, precedencia entre `YA_INICIADO` y los `OCUPADO_*`.** La spec solo fija reserva sobre bloqueo. Propuesta: agregar a RES-042 "Si corresponden varios motivos, se informa el primero de este orden: `FUERA_DE_HORARIO`, `YA_INICIADO`, `OCUPADO_POR_RESERVA`, `OCUPADO_POR_BLOQUEO`" (D8).
4. **RES-041, largo máximo de `turnos`.** La spec no limita la cantidad de elementos; un cuerpo con miles de pares obliga a expandir cientos de miles de candidatos antes de rechazar por el tope. Propuesta: 400 si `turnos` tiene más de 200 elementos, con "El pedido no puede superar los 200 turnos." en el campo `turnos`. Contradice levemente el escenario "Los turnos inexistentes no cuentan para el tope" solo para pedidos con más de 200 **pares seleccionados** (imposible en la práctica desde la grilla con menos de 200 celdas "Libre"). Si el orquestador no lo acepta, el diseño funciona igual sin el límite (el límite de cuerpo de Express acota el tamaño).
5. **RES-045, link de pago sobre un bloqueo.** La spec no menciona `POST /payments/create-preference/:id`. Con el diseño responde 404 "Reserva no encontrada" (igual que inexistente, PAG-003) en lugar del 409 "Esta reserva no se puede pagar." que daría hoy. Propuesta: agregar en "Operaciones sobre reservas" de RES-045 "`POST /payments/create-preference/:id` responde 404, igual que para una reserva inexistente" y un escenario. Igual con el webhook (aviso de revisión manual, sin registrar el pago); la delta de `pagos` sigue sin cambios de requisito si se acepta que RES-045 lo cubra.
6. **ADM-051, 404 al liberar.** La spec pide "mostrar su mensaje y recargar la grilla" y, para los demás errores, "conservar la ventana abierta". Tras recargar, el bloqueo ya no existe y la ventana (derivada de la agenda) se cierra: el mensaje se muestra en el aviso del panel (D16). Aclaración sugerida en ADM-051: "si responde 404, DEBE cerrar la ventana, mostrar su mensaje en el aviso de la grilla y recargarla".
7. **Decisión acotada de "esta y las siguientes".** No requiere cambios: RES-044, ADM-051 y la observación 21 ya la describen (D12).
8. **Tramos de la tabla de las deltas.** Las deltas asignan "T2", "T3a" y "T5a"; el diseño los parte (T1a y T1b, T2a y T2b, T3a1 y T3a2, T5a1 y T5a2). Solo cambia la columna "Tramo" de las tablas iniciales de las deltas; ningún requisito.
9. **`pertenencia.ts`.** La propuesta lo lista "sin cambio previsto"; el diseño agrega `buscarBloqueoPropio` (D11) para mantener el patrón de búsqueda por id y negocio en un solo lugar.
10. **`payment.service.ts`.** La propuesta dice que `pagos` no cambia; a nivel de código hay dos cambios (el `case BLOCKED` que exige el compilador y los filtros del link y del webhook, D3 y D5). El comportamiento de las reservas reales no cambia.

## No verificado (Context7 no disponible)

El orquestador debe verificar antes de aplicar el tramo indicado:

- **T1a**: que `prisma migrate deploy` (Prisma 5.22) aplica una migración con `ALTER TYPE ... ADD VALUE` dentro de una transacción y que la siguiente puede usar el literal (los precedentes del proyecto lo sugieren, `roles_negocio` y `sin_solapamiento_excluye_vencidas`, pero no está contrastado con la documentación); y que `prisma migrate dev --create-only` no reordena ni fusiona los cambios del enum con los de columnas.
- **T3a2**: `createMany` de Prisma 5.22 con `id` explícito y `totalPrice: 0` en una columna `Decimal` (debería aceptar número); que `createManyAndReturn` no hace falta (el diseño no lo usa). `crypto.randomUUID` en la versión de Node de la CI.
- **T3a1**: Zod 4.4.3: `z.enum([...], mensaje)` y `z.number(mensaje)` con mensaje como primer argumento (patrón ya usado en `admin.dto.ts`, según D9 del N.º 14) y que el `superRefine` corre con elementos que fallaron un `regex` (confirmado en ejecución en el N.º 14 para la serie 4).
- **T2a**: que Prisma combina `NOT` con `status` y `OR` del mismo objeto como `AND` implícito (comportamiento documentado de los filtros de Prisma, no contrastado para 5.22).
- **T5a1**: atributo `inert` en React 19 (tipado como booleano en `@types/react` 19) y su soporte en los navegadores de prueba (Chromium y Safari de iOS); regla `react-hooks/purity` (si la versión instalada de `eslint-plugin-react-hooks` marca `new Date()` en el render, el diseño ya lo evita con el estado `ahoraNegocio`).
- **T5a2**: Pointer Events: `setPointerCapture` sobre el contenedor con scroll y que `pointermove` siga llegando fuera de él; `document.elementFromPoint` durante la captura; `touch-action: none` en celdas internas de un contenedor con `overflow: auto` (que el toque que empieza en ellas no desplace y el que empieza fuera sí, también en Safari de iOS); `lostpointercapture` al desplazar con `scrollBy`; `scrollBy` dentro de `requestAnimationFrame`.
- **T5b**: `CampoFecha` (ADM-034) dentro de una barra `fixed` en un teléfono (`showPicker()` ya figuraba sin verificar en la bitácora).
- Navegadores: Firefox no está instalado (pendiente heredado); lector de pantalla real sin verificar.

## Preguntas abiertas

- [x] Forma del modo, estados visuales, escala de grises y barra en teléfono (pregunta 1): D15, D17 a D20.
- [x] Equivalencia del turno en fechas repetidas (pregunta 2): D8.
- [x] Respuesta sin turnos libres (pregunta 3): 200 sin creados (D9), confirma la spec.
- [x] Rutas, respuesta y cómo se identifica "esta y las siguientes" (pregunta 4): D9 y D12; solo el id del turno elegido.
- [x] CHECK de coherencia y convivencia con `bookings_titular_valido` y el trigger (pregunta 5): D2.
- [x] Decisiones provisorias de las specs, todas confirmadas: rutas y campos, `hasta` y `cantidad` excluyentes, tope sobre turnos equivalentes existentes, 201 frente a 200, `YA_INICIADO`, cancha inactiva 400, falla parcial por cancha con 500, liberar iniciado 409, borrado físico con log, grilla solo de selección dentro del modo, modo activo tras confirmar, bloqueo fuera de horario liberable, cancha inactiva con bloqueos visible y liberable.
- [ ] Puntos 1 a 6 de "Desvíos y dudas": requieren decisión del orquestador (y del usuario si alguno cambia el producto: el 4 y el 2) antes de `sdd-tasks`.
