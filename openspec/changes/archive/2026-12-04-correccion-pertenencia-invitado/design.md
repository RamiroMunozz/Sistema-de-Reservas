# Diseño: correccion-pertenencia-invitado

Base: `desarrollo` en `14bc286`. Fuentes: `proposal.md` y `exploration.md` de este cambio, y lectura del código el 2026-12-04. Las delta specs se escriben en paralelo; los IDs de requisito citados salen de la propuesta.

`B/` es `backend/src`, `F/` es `frontend/src` y `T/` es `backend/tests`.

## Enfoque técnico

Cuatro tramos, en orden, cada uno con su commit y su revisión: U1, U2, U3 y U4. No hay migración.

- **U1. Respuestas con lista blanca.** Se reutilizan los dos armadores de vista que ya existen: `armarVistaJugador` (se amplía con `court` y `negocio`) y `armarVistaAdmin`. Cada consulta pide sus relaciones con una constante `include` exportada junto al armador, como ya hace `incluirParaVistaAdmin`.
- **U2. Pertenencia.** Se aplica el patrón de `pertenencia.ts`: buscar por id y por dueño en el mismo `where`, nunca leer y comparar después. Para el jugador, el "dueño" es `userId`. Las dos `update` del panel suman el negocio a su `where` y traducen el "no encontrado" de Prisma (P2025) a 404.
- **U3. Página del invitado.** El servidor calcula `segundosRestantes` y agrega el slug del negocio a la vista pública. El cliente arma la cuenta regresiva desde el momento en que recibe la respuesta. La consulta por token usa un limitador propio, y el sondeo se pausa con la pestaña oculta.
- **U4. Panel y specs.** Cambios solo de frontend y de texto de specs.

Reglas que se mantienen: cero `any`, controladores delgados (ningún controlador cambia), UTC estricto y nada de `setState` síncrono en el cuerpo de un `useEffect`.

## Decisiones de arquitectura

### D1. Una sola vista del jugador para crear, listar y cancelar (U1)

**Elección:** `armarVistaJugador` pasa a recibir la reserva con `court` (`name`, `sport`) y `negocio` (`nombre`, `slug`). Las tres operaciones del jugador piden las relaciones con la misma constante `incluirParaVistaJugador`:

- crear (`POST /bookings`),
- listar (`GET /bookings/my-bookings`),
- cancelar (`PATCH /bookings/:id/cancel`), en su relectura final `findUniqueOrThrow`.

`totalPrice` se deja como hoy: un `Decimal` de Prisma, que sale como texto en el JSON. `MyBookingsPage` ya acepta `string | number`.

**Alternativas descartadas:**
- Dos vistas (una corta para cancelar y otra ampliada para listar). Duplica tipos sin beneficio: la cancelación del jugador también puede mostrar cancha y negocio.
- Pasar `totalPrice` a número, como la vista del dueño. Es un cambio de contrato que no pide ningún requisito; se deja para cuando el frontend tenga pruebas.

**Razón:** una sola lista blanca para el jugador. Si mañana se agrega un campo a `Booking`, no sale por ninguna de las tres rutas sin que alguien lo agregue a mano.

### D2. La creación del dueño devuelve la vista del dueño (U1)

**Elección:** `createAdminBooking` crea con `include: incluirParaVistaAdmin` y devuelve `armarVistaAdmin(reserva, new Date())`. Así `totalPrice` y `depositAmount` salen como número, con `payments: []`, `depositStatus` y `refundDue` derivados (RES-016).

**Alternativa descartada:** un `select` propio para esta ruta. Sería una tercera forma de la reserva del dueño; el panel ya entiende `VistaReservaAdmin`.

**Razón:** la misma forma que `GET /bookings/admin/all` y que el cambio de estado.

### D3. Reserva ajena del jugador: buscar por id y usuario, 404 (U2)

**Elección:**

- `cancelBooking`: las dos lecturas pasan a `findFirst({ where: { id: bookingId, userId } })`. Son la de afuera, que obtiene `courtId` para el bloqueo, y la de adentro, bajo el bloqueo. Si no hay fila, `NotFoundError("Reserva no encontrada.")`.
- `createPaymentPreference`: `findFirst({ where: { id: bookingId, userId: idUsuario }, include: { court: true, user: true } })`. Si no hay fila, `NotFoundError("Reserva no encontrada")`. El texto queda sin punto final, como hoy, para que la inexistente no cambie.
- Una reserva de invitado tiene `userId` nulo: nunca coincide con un usuario y responde 404.
- Se borran las ramas `ForbiddenError` y sus importaciones en `booking.service.ts` y `payment.service.ts`.
- El orden de validación de la preferencia queda así: 404 (inexistente o ajena), 409 (no pagable) y 503 (sin conexión).

**Alternativas descartadas:**
- Leer por id y comparar `userId` después, devolviendo 404 en vez de 403. Da el mismo código, pero contradice la regla de `pertenencia.ts` ("nunca se lee y se compara después") y deja la lectura de una fila ajena.
- Un ayudante `buscarReservaDelUsuario` en `pertenencia.ts`. Solo hay dos usos y cada uno necesita su `select` o `include` y su texto. No compensa.

**Razón:** "ajeno igual a inexistente" (AGENTS.md), decisión 2.

### D4. Las `update` del panel filtran por negocio y traducen P2025 a 404 (U2)

**Elección:**

```ts
// admin.service.ts
prisma.court.update({ where: { id, complex: { negocioId: idNegocio } }, data: dto });
prisma.complex.update({
  where: { id, negocioId: idNegocio },
  data: { depositPercent: dto.depositPercent },
  select: { id: true, depositPercent: true },
});
```

- Prisma 5 acepta filtros que no son únicos (también de relación) en el `where` de `update`. Se verificó en el cliente generado: `CourtWhereUniqueInput` incluye `complex` y `ComplexWhereUniqueInput` incluye `negocioId`.
- Si ninguna fila cumple, Prisma lanza `PrismaClientKnownRequestError` con código `P2025`.
- Un ayudante nuevo en `B/modules/negocios/pertenencia.ts` traduce ese error a `NotFoundError` con el texto de la operación ("Cancha no encontrada" o "Complejo no encontrado").
- Se conservan las lecturas previas `buscarCanchaPropia` y `buscarComplejoPropio`. Siguen dando el 404 normal y validan el `complexId` nuevo. El `where` con negocio es la defensa en profundidad pedida por S3; cubre una carrera o un cambio futuro que quite la lectura previa.

**Alternativas descartadas:**
- `updateMany` con `count === 0`. No devuelve la fila y obliga a leer otra vez.
- Quitar las lecturas previas. Cambia el texto del 404 de la cancha y las pruebas actuales, sin ganancia.
- Traducir P2025 en el `errorHandler` global. Ocultaría errores de programación en otras rutas como 404.

**Razón:** NEG-010 no cambia; se corrige su implementación.

### D5. El detalle público de cancha usa el `select` del listado (U2)

**Elección:** una constante `SELECCION_COMPLEJO_PUBLICO = { id: true, name: true, address: true, phone: true } satisfies Prisma.ComplexSelect` en `court.service.ts`. La usan `getAllCourts` y `getCourtById` (`include: { complex: { select: SELECCION_COMPLEJO_PUBLICO }, schedules: … }`). Ya no salen `negocioId`, `depositPercent` ni `createdAt` del complejo (CAN-004, decisión 5).

**Razón:** una sola definición de lo que el público ve del complejo.

### D6. Se borra `resolverNegocioFijo` (U2)

**Elección:** se borra la función de `B/core/middlewares/negocio.ts` y su prueba en `T/resolutorNegocio.test.ts`. La fábrica `crearResolverNegocio` queda con un solo uso; se conserva para no tocar `resolverNegocio`.

### D7. Limitador propio de la consulta por token (U3)

**Elección:**

| Limitador | Rutas | Variable | Valor por defecto |
|---|---|---|---|
| `limitadorLecturaPublica` (nuevo) | `GET /public/bookings/:token` | `LIMITE_LECTURA_PUBLICA_MAXIMO` | `120` |
| `limitadorConsultaPublica` (sin cambios) | `PATCH …/cancel` y `POST …/payment` | `LIMITE_CONSULTA_PUBLICA_MAXIMO` | `60` |

- Los dos usan la ventana `LIMITE_CREACION_PUBLICA_VENTANA_MS` (15 minutos) y la misma fábrica `crearLimitador`.
- Cada limitador de `express-rate-limit` tiene su propio almacén en memoria. Por eso, agotar el cupo de lectura no consume el de pagar y cancelar.
- `docs/operacion/variables-entorno.md` lo actualiza el agente: la variable nueva, la fila de `LIMITE_CONSULTA_PUBLICA_MAXIMO` ("cancelación y reintento de pago") y la ruta vieja `POST /api/v1/public/bookings` de `LIMITE_CREACION_PUBLICA_MAXIMO`, que pasa a `POST /api/v1/negocios/:slug/bookings`.
- Los `.env.example` los edita el usuario a mano.

**Alternativas descartadas:**
- Renombrar el limitador actual (por ejemplo a `limitadorAccionPublica`) y reusar `LIMITE_CONSULTA_PUBLICA_MAXIMO` para la lectura. Le cambiaría el significado a una variable que alguien pudo haber fijado en su `.env`.
- Un valor fijo, sin variable. La propuesta pide que sea configurable y todos los limitadores públicos lo son.

**Razón:** decisión 6. El nombre "consulta" queda con un sentido histórico (acciones por token). Lo aclaran un comentario en el código y la documentación.

### D8. `segundosRestantes` y slug en la vista pública (U3)

**Elección:** `armarVistaPublica(reserva, ahora, sobrescribir)` agrega dos campos:

- `segundosRestantes: number | null`. Se calcula con el estado final, o sea después de aplicar `sobrescribir`:
  - si el estado es `PENDING` y hay `expiresAt`: `Math.max(0, Math.floor((expiresAt.getTime() - ahora.getTime()) / 1000))`;
  - en cualquier otro caso: `null` (confirmada, cancelada, vencida, o la PENDING vencida que `estadoEfectivo` ya informa como `EXPIRED`).
- `negocio: { slug: string }`.

`expiresAt` sigue en la respuesta por compatibilidad (RES-028). `expiresAt` es un instante real y `ahora` es `new Date()` del servidor, así que la resta no mezcla hora del negocio con instantes.

Las dos lecturas del servicio usan la misma constante: `buscarPorToken` y la relectura de `cancelar` bajo el bloqueo. Hoy repiten el `include` a mano.

```ts
const INCLUIR_PARA_VISTA_PUBLICA = {
  court: { select: { name: true, sport: true } },
  negocio: { select: { slug: true } },
  payments: SELECCION_DE_PAGOS,
} satisfies Prisma.BookingInclude;
```

**Alternativas descartadas:**
- Desfase con la cabecera `Date` (opción B de la exploración). Habría que exponerla por CORS, y solo tiene precisión de segundos.
- Redondear hacia arriba. `floor` nunca muestra más tiempo del que queda.
- Devolver el slug como campo suelto (`slugNegocio`). `negocio: { slug }` sigue la forma de `court` y de `my-bookings`.

**Razón:** decisiones 7 y 8. Es una función pura con `ahora` como parámetro, así que se prueba en `unit` sin temporizadores falsos.

### D9. Cuenta regresiva del cliente sin el reloj absoluto del navegador (U3)

**Elección:** en `ReservaInvitadoPage.tsx`:

- Un estado nuevo, `recibidaEn: number`, con el `Date.now()` del momento en que llegó la vista.
- Un ayudante local `guardarVista(datos)` hace `setVista(datos)`, `setRecibidaEn(Date.now())` y `setAhora(Date.now())`. Se llama solo después de un `await`: en la consulta del efecto y en la respuesta de la cancelación. Ningún `setState` queda síncrono en el cuerpo de un efecto.
- `expiraEn = vista.status === "PENDING" && vista.segundosRestantes !== null ? recibidaEn + vista.segundosRestantes * 1000 : null`.
- El intervalo de un segundo que renueva `ahora` y el cálculo de `vencidaEnPantalla` quedan igual.

`recibidaEn` y `ahora` salen del mismo reloj local. Si ese reloj está adelantado o atrasado, el desfase se cancela en la resta. Cada sondeo vuelve a anclar el plazo.

**Alternativa descartada:** `performance.now()`. Es monótono, pero en algunos navegadores no avanza mientras el equipo está suspendido, y la cuenta mostraría más tiempo del real. Con `Date.now()`, el único caso malo es cambiar la hora del equipo a mitad de la cuenta, y el próximo sondeo lo corrige.

**Razón:** decisión 7 (W4) y la regla de hooks del proyecto.

### D10. Sondeo en pausa con la pestaña oculta (U3)

**Elección:** el efecto del sondeo (activo solo con `estaPendiente`) hace tres cosas:

- El intervalo de 20 s no consulta si `document.visibilityState === "hidden"`.
- Registra un `visibilitychange` que, al volver a `visible`, dispara una consulta inmediata con `setRecarga`.
- La limpieza del efecto quita el intervalo y el listener.

Los `setRecarga` ocurren en callbacks (intervalo y evento), no en el cuerpo del efecto. El comentario de `INTERVALO_DE_CONSULTA_MS` pasa a citar el límite nuevo: 45 consultas cada 15 minutos con la pestaña visible, frente a 120.

**Alternativa descartada:** alargar el intervalo (opción B de W3). Confirma el pago más tarde y no separa los cupos.

### D11. "Reservar de nuevo" lleva al negocio de la reserva (U3)

**Elección:** el `Link` del estado `CANCELLED` pasa a `to={`/${vista.negocio.slug}`}`. El enlace "Ver turnos disponibles" de la reserva no encontrada sigue en `/`, porque en ese caso no hay slug. Si el negocio quedó inactivo, `/<slug>` muestra la página de negocio no encontrado. Se acepta.

### D12. Panel (U4)

**Elección**, todo en `F/pages/AdminDashboard.tsx`:

- **Estado en "Todas las Reservas".**
  - Una constante nueva `CLASES_ESTADO: Record<BookingStatus, string>`: `PENDING` ámbar, `CONFIRMED` verde, `CANCELLED` rojo, `COMPLETED` y `EXPIRED` gris.
  - El rótulo es `ETIQUETAS_ESTADO[b.status]`.
  - Se quita el ternario `isCancelled`/`isExpired` del rótulo.
- **Rótulos de reembolso de la reserva:** `REQUIRED` pasa a "Reembolso obligatorio" y `AT_DISCRETION` a "Seña sin reembolsar" (ADM-017). Los rótulos por pago (`ETIQUETAS_REEMBOLSO`) no cambian.
- **"Cancelar" solo cuando se puede.** Una función `sePuedeCancelar(status)` devuelve verdadero para `PENDING` y `CONFIRMED`, igual que `TRANSICIONES_PERMITIDAS` del backend. La usan el botón del historial (hoy `!isCancelled && !isExpired`) y el de la grilla (hoy siempre visible).
- **Cancelar desde el historial:**
  - Antes del pedido se guarda `estabaConfirmada` con el estado actual de la reserva en `allBookings`.
  - La respuesta se tipa: `api.patch<AdminBooking>(…)`.
  - La fila se reemplaza con `{ ...b, ...res.data }`, igual que `handleRefundPayment`. Así llegan los pagos, `refundDue` y `depositStatus` reales.
  - `confirmedCount` baja solo si `estabaConfirmada`; `cancelledCount` sube siempre.
- **`F/pages/BookingsPage.tsx:237`:** el comentario dice "crea la reserva de invitado y lleva a su página, donde se paga la seña".

### D13. Correcciones de specs (U3 y U4)

RES-030 viaja con U3, porque cambia junto con el limitador. RES-020, ADM-011, CAN-014 y PAG-024 van en U4. Son deltas de texto sin código. Las observaciones y la sección "Fuera de alcance" obsoletas se editan a mano al archivar (propuesta).

## Flujo de datos

Página del invitado (U3):

```
Navegador                         Backend
---------                         -------
efecto(codigo, recarga) ── GET /public/bookings/:token ──> limitadorLecturaPublica (120/15 min)
                                                            └─> ReservaInvitadoService.consultar
                                                                 └─> buscarPorToken (INCLUIR_PARA_VISTA_PUBLICA)
                                                                 └─> armarVistaPublica(reserva, ahora)
                                                                      ├─ segundosRestantes = floor((expiresAt - ahora)/1000)
                                                                      └─ negocio.slug
guardarVista(datos) <──────────── 200 vista pública
  recibidaEn = Date.now()
  expiraEn = recibidaEn + segundosRestantes*1000
intervalo 1 s ──> ahora = Date.now() ──> cuenta = expiraEn - ahora
intervalo 20 s ──> si visible: recarga+1     visibilitychange(visible) ──> recarga+1

PATCH …/cancel y POST …/payment ──> limitadorConsultaPublica (60/15 min, cupo aparte)
```

Pertenencia del jugador (U2):

```
PATCH /bookings/:id/cancel
  findFirst({ id, userId }) ──(null)──> 404 "Reserva no encontrada."
       │ courtId
  conBloqueoDeCancha ─> liberarReservasVencidas ─> findFirst({ id, userId }) ─> validar estado ─> cancelar
       └─> findUniqueOrThrow({ id }, incluirParaVistaJugador) ─> armarVistaJugador
```

## Cambios de archivos

| Tramo | Archivo | Acción | Descripción |
|---|---|---|---|
| U1 | `B/modules/bookings/vistaJugador.ts` | Modificar | `incluirParaVistaJugador`, `ReservaParaVistaJugador` y vista con `court` y `negocio` |
| U1 | `B/modules/bookings/booking.service.ts` | Modificar | `createBooking`, `getUserBookings` y la relectura de `cancelBooking` usan la vista del jugador; `createAdminBooking` usa la del dueño |
| U1 | `T/ayudantes/reservasDePrueba.ts` | Crear | Fila de reserva completa para los mocks (con `court`, `negocio`, `user` y `payments`) |
| U1 | `T/respuestasListaBlanca.test.ts` | Modificar | Casos nuevos de crear, `my-bookings` y `admin/create`; mock con `court.findFirst`, `booking.create` y `booking.findMany` |
| U1 | `T/validacionReservas.test.ts`, `T/anticipacionReserva.test.ts`, `T/liberarAlCrearReserva.test.ts` | Modificar | El mock de `booking.create` devuelve la fila completa del ayudante |
| U1 | `T/aislamientoReservasPagos.test.ts` (db) | Modificar | `body.negocioId` pasa a `body.negocio.slug` |
| U2 | `B/modules/bookings/booking.service.ts` | Modificar | `cancelBooking` busca por id y `userId`; sin `ForbiddenError` |
| U2 | `B/modules/payments/payment.service.ts` | Modificar | `createPaymentPreference` busca por id y `userId`; sin `ForbiddenError` |
| U2 | `B/modules/negocios/pertenencia.ts` | Modificar | Ayudante `traducirNoEncontrado` |
| U2 | `B/modules/admin/admin.service.ts` | Modificar | `where` con negocio en las dos `update`, envueltas en el ayudante |
| U2 | `B/modules/courts/court.service.ts` | Modificar | `SELECCION_COMPLEJO_PUBLICO` en el listado y el detalle |
| U2 | `B/core/middlewares/negocio.ts` | Modificar | Se borra `resolverNegocioFijo` |
| U2 | `T/preferenciaPago.test.ts`, `T/validacionReservas.test.ts`, `T/cancelacionBajoBloqueo.test.ts` | Modificar | 403 pasa a 404; mocks que respetan el `where` |
| U2 | `T/depositPercent.test.ts`, `T/validacionCanchas.test.ts` | Modificar | `where` con negocio; casos de P2025 |
| U2 | `T/detalleCanchaPublico.test.ts` | Crear | El detalle no expone `negocioId` ni `depositPercent` |
| U2 | `T/resolutorNegocio.test.ts` | Modificar | Se borra el caso de `resolverNegocioFijo` |
| U3 | `B/core/middlewares/limitadorPublico.ts` | Modificar | `limitadorLecturaPublica` |
| U3 | `B/modules/public/public.routes.ts` | Modificar | El GET usa el limitador de lectura |
| U3 | `B/modules/public/vistaPublica.ts` | Modificar | `segundosRestantes` y `negocio.slug` |
| U3 | `B/modules/public/reservaInvitado.service.ts` | Modificar | `INCLUIR_PARA_VISTA_PUBLICA` en las dos lecturas |
| U3 | `T/vistaPublica.test.ts` | Crear | Pruebas puras de `armarVistaPublica` |
| U3 | `T/limitadorPublico.test.ts`, `T/rutasPublicasToken.test.ts` | Modificar | Limitador de lectura; campos y fixture con `negocio` |
| U3 | `F/types/index.ts` | Modificar | `VistaPublicaReserva` con `segundosRestantes` y `negocio` |
| U3 | `F/pages/ReservaInvitadoPage.tsx` | Modificar | D9, D10 y D11 |
| U3 | `docs/operacion/variables-entorno.md` | Modificar | Variable nueva y filas corregidas |
| U3 | `openspec/changes/correccion-pertenencia-invitado/specs/reservas/spec.md` | Delta | RES-028, RES-030 y RES-034 (las escribe la fase de specs) |
| U4 | `F/pages/AdminDashboard.tsx` | Modificar | D12 |
| U4 | `F/pages/BookingsPage.tsx` | Modificar | Comentario de la línea 237 |
| U4 | Deltas de `reservas`, `administracion`, `canchas` y `pagos` | Delta | RES-020, ADM-011, ADM-013, ADM-014, CAN-014 y PAG-024 |

Ningún controlador ni archivo de rutas del dueño cambia.

## Interfaces y contratos

### Vista del jugador (U1)

```ts
// B/modules/bookings/vistaJugador.ts
import type { Booking, Prisma } from "@prisma/client";

export const incluirParaVistaJugador = {
  court: { select: { name: true, sport: true } },
  negocio: { select: { nombre: true, slug: true } },
} satisfies Prisma.BookingInclude;

export type ReservaParaVistaJugador = Prisma.BookingGetPayload<{
  include: typeof incluirParaVistaJugador;
}>;

export type VistaReservaJugador = Pick<
  Booking,
  | "id" | "userId" | "courtId" | "startTime" | "endTime" | "totalPrice"
  | "status" | "paymentMethod" | "createdAt" | "updatedAt"
> & {
  court: ReservaParaVistaJugador["court"];     // { name, sport }
  negocio: ReservaParaVistaJugador["negocio"]; // { nombre, slug }
};

export const armarVistaJugador = (reserva: ReservaParaVistaJugador): VistaReservaJugador => ({
  // mapeo campo por campo; court y negocio se copian como objetos nuevos
});
```

Nunca salen: `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel`, `guest*`, `expiresAt` ni `depositAmount`.

### Vista del dueño (U1)

`POST /bookings/admin/create` devuelve `VistaReservaAdmin` (`B/modules/bookings/vistaAdmin.ts`, sin cambios de tipo).

### Traducción de P2025 (U2)

```ts
// B/modules/negocios/pertenencia.ts
import { Prisma } from "@prisma/client";

/** Ejecuta una escritura filtrada por negocio; si ninguna fila cumple el where, responde 404. */
export async function traducirNoEncontrado<T>(operacion: () => Promise<T>, mensaje: string): Promise<T> {
  try {
    return await operacion();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new NotFoundError(mensaje);
    }
    throw error;
  }
}
```

### Limitador (U3)

```ts
// B/core/middlewares/limitadorPublico.ts
/** Límite propio de GET /public/bookings/:token: el sondeo no consume el cupo de pagar y cancelar. */
export const limitadorLecturaPublica = crearLimitador(
  leerEnteroPositivo("LIMITE_LECTURA_PUBLICA_MAXIMO", 120),
);
```

### Vista pública (U3)

```ts
// B/modules/public/vistaPublica.ts (y su copia en F/types/index.ts)
export interface VistaPublicaReserva {
  // … campos actuales …
  /** Segundos enteros hasta el vencimiento; null salvo una PENDING vigente. */
  segundosRestantes: number | null;
  negocio: { slug: string };
}

// ReservaParaVistaPublica agrega: negocio: { slug: string }
```

## Estrategia de pruebas

Todas las pruebas nuevas o ajustadas del backend van al proyecto `unit`, salvo las dos marcadas "(db)", que ya pertenecen a `db`. TDD estricto: primero se observa el RED, después el GREEN. En cada tramo:

- `cd backend && npm run test:unit`, también con una `DATABASE_URL` inalcanzable, para confirmar la clasificación;
- `npx tsc --noEmit`;
- desde U3, `cd frontend && npm run lint && npm run build`.

Las pruebas `db` las corre el usuario con `!`, solo contra `reservas_prueba` (puerto 5434).

| Tramo | Qué se prueba | Cómo |
|---|---|---|
| U1 | Crear, `my-bookings` y cancelar devuelven exactamente las claves de la vista del jugador, con `court` y `negocio`, sin `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel` (RES-001, RES-010) | `respuestasListaBlanca.test.ts` con supertest; RED: hoy salen los campos privados |
| U1 | `admin/create` devuelve la vista del dueño, con `totalPrice` numérico y `payments: []` (RES-016) | Mismo archivo; RED: hoy `totalPrice` es texto y sale `negocioId` |
| U1 | Pruebas que se rompen por el mapeo | `validacionReservas`, `anticipacionReserva` y `liberarAlCrearReserva`: el mock de `booking.create` devuelve `filaDeReservaDePrueba()` del ayudante nuevo (hoy devuelven `{ id, status }`, y el armador fallaría al leer `court`) |
| U1 (db) | La reserva cae en el negocio de la cancha | `aislamientoReservasPagos.test.ts:511-512`: `body.negocio.slug` en vez de `body.negocioId` |
| U2 | Cancelar una reserva ajena o de invitado da el mismo 404 y el mismo `detail` que una inexistente, sin cancelar nada; las dos lecturas llevan `{ id, userId }` (RES-011) | `validacionReservas.test.ts:439-450` y `cancelacionBajoBloqueo.test.ts:251-261`. El mock pasa a respetar el `where` (devuelve la fila solo si `where.userId` coincide), y se verifica el `where` con `toHaveBeenCalledWith` |
| U2 | Preferencia de una reserva ajena: 404 igual que inexistente, antes del 409 y del 503, sin llamar a Mercado Pago (PAG-001, PAG-003) | `preferenciaPago.test.ts:131-144` y `:364-377`; el mock de Prisma agrega `findFirst` y respeta el `where` |
| U2 | `update` de cancha y de seña con negocio en el `where`; un P2025 responde 404 con el texto de la operación | `validacionCanchas.test.ts:159,179,221` y `depositPercent.test.ts:121-125`: el `where` esperado suma `complex: { negocioId }` o `negocioId`. Caso nuevo en cada archivo: el mock rechaza con `new Prisma.PrismaClientKnownRequestError("…", { code: "P2025", clientVersion: "5" })` y la respuesta es 404 |
| U2 | Detalle público sin `negocioId` ni `depositPercent` (CAN-004) | `detalleCanchaPublico.test.ts` nuevo: mock de `court.findFirst` que devuelve el complejo completo solo si no hay `select`; se verifica el `include` pedido y las claves de `body.complex` |
| U2 | `resolverNegocioFijo` borrado | Sin RED (es una eliminación): se borra su caso, y `tsc` y la búsqueda del nombre confirman que no queda ningún uso |
| U3 | `segundosRestantes`: PENDING a 10 min da 600; a 599,5 s da 599; PENDING vencida da `EXPIRED` y `null`; `CONFIRMED` da `null`; con `sobrescribir.status = CANCELLED` da `null`; `negocio.slug` presente (RES-028) | `vistaPublica.test.ts` nuevo, puro, con `ahora` fijo |
| U3 | El GET usa el limitador de lectura y las acciones el de consulta (RES-030) | `rutasPublicasToken.test.ts`: `vi.stubEnv("LIMITE_LECTURA_PUBLICA_MAXIMO", "8888")`; el GET trae `8888` en `ratelimit-policy`, y PATCH y POST traen `7777`. El caso de la línea 664 se divide en dos. El fixture `reserva()` agrega `negocio: { slug: "principal" }` y `CAMPOS_PUBLICOS` suma `negocio` y `segundosRestantes` |
| U3 | Valor por defecto 120, la variable, y cupos independientes (agotar la lectura no da 429 a la consulta) | `limitadorPublico.test.ts`: tres casos con `cargarLimitadores` |
| U3 | Cuenta regresiva con el reloj desfasado, pausa con la pestaña oculta y "Reservar de nuevo" | Manual en el navegador: adelantar el reloj del sistema o simularlo desde DevTools, cambiar de pestaña y mirar la red, y cancelar una reserva de un negocio que no sea `principal` |
| U4 | Panel | Manual: estados en español con sus colores; rótulos de ADM-017; sin "Cancelar" en `COMPLETED` (historial y grilla); al cancelar desde el historial se ven los pagos sin recargar, y las métricas solo bajan las confirmadas si correspondía |

Antes de archivar: `npm test` completo contra `reservas_prueba`.

## Matriz de amenazas

N/A. El cambio no toca el enrutamiento de comandos, el shell, subprocesos, la automatización de VCS o PR, la clasificación de ejecutables ni la integración de procesos. Los riesgos de seguridad que sí aplican (exposición de campos, enumeración por 403 o 404 y cupos por IP) se cubren con las pruebas de la tabla anterior.

## Migración y despliegue

- No requiere migración.
- Variable nueva opcional: `LIMITE_LECTURA_PUBLICA_MAXIMO`, con `120` por defecto. Sin definirla, el sistema funciona igual. Revertir el tramo no exige tocar el `.env`.
- Contrato de la API: las respuestas pierden campos y dos rutas pasan de 403 a 404. En el frontend no hay consumidores de lo que se quita, salvo `negocioId`, que solo leía una prueba `db`.
- Reversa por tramo con `git revert`, en orden inverso (U4, U3, U2, U1).

## Preguntas abiertas

Ninguna bloquea. Para confirmar en la fase de specs:

- [ ] El texto del 404 difiere entre cancelar ("Reserva no encontrada.") y la preferencia ("Reserva no encontrada"). Se conserva cada uno para que la inexistente no cambie; la delta puede citarlos tal cual.
- [ ] El nombre `LIMITE_LECTURA_PUBLICA_MAXIMO`: si la delta de RES-030 prefiere otro, se cambia antes del apply de U3.
