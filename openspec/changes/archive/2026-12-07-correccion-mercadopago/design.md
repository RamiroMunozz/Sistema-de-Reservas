# Diseño: correccion-mercadopago

Base: `desarrollo` en `96d2d2a`. Entradas: `proposal.md`, `exploration.md` y las delta specs de este cambio (`specs/negocios/spec.md`: NEG-015, NEG-017, NEG-019 y NEG-020; `specs/pagos/spec.md`: PAG-017, PAG-028 y la observación 18). Las decisiones (c), (d) y (e) de la propuesta no se reabren.

`B/` es `backend/src`, `T/` es `backend/tests`. Referencias verificadas por lectura en `96d2d2a`, sin ejecutar pruebas.

## Enfoque técnico

- **(a) Carrera entre `desconectar` y el callback.** El callback deja de consumir el `state` al llegar: solo lo valida (existe y no venció). El consumo pasa a `guardarConexion`, dentro del bloqueo `(3, hashtext(idNegocio))` que ya comparten la desconexión y la renovación (`B/modules/mercadopago/conexionMercadoPago.service.ts:408-418`). Si el `state` ya no existe, no se guarda nada. Los caminos que terminan en `error` descartan el `state` en un único punto de `procesarCallback`.
- **(b) Tope de `state`.** `iniciarConexion` borra, después de crear el nuevo, los `state` del negocio que quedan más allá del quinto. Se borra una lista explícita de ids leídos, nunca "todo lo que no esté entre los 5", para no borrar el `state` de un inicio simultáneo.
- **(c) 404 en el webhook.** Un bloque aislado en `consultarPagoDelNegocio` traduce un 404 del SDK a "no registrar nada" (200) con advertencia. Se implementa solo con la verificación manual confirmada, y se puede quitar sin tocar el resto.
- **(d)** Solo specs (ya escritas). **(e)** Fuera del cambio; nota en la hoja de ruta.

Sin migración, sin rutas nuevas y sin cambios en controladores ni en el frontend. Se mantienen las reglas del proyecto: cero `any`, lógica en servicios, UTC estricto, todo en español, y cada borrado de `state` filtra por negocio.

## Decisiones de arquitectura

### D1: `guardarConexion` recibe el id del `state` como parámetro obligatorio

**Elección**: firma nueva `guardarConexion(idNegocio: string, tokens: TokensMercadoPago, ahora: Date, idEstado: string): Promise<void>`. El parámetro es obligatorio. Dentro del bloqueo, después de releer `negocio.activo` y antes de leer la conexión previa y hacer el `upsert`:

```ts
const consumido = await transaccion.estadoOAuthMercadoPago.deleteMany({
  where: { id: idEstado, negocioId: idNegocio },
});

if (consumido.count === 0) {
  throw new StateNoDisponibleError();
}
```

**Alternativas consideradas**:
- Parámetro opcional (`idEstado?: string`, sin consumo si falta). No obliga a tocar las pruebas que llaman directamente a `guardarConexion`, pero deja un camino de guardado que no se serializa con la desconexión. Un llamador futuro que lo omita reabre la carrera sin que el compilador avise.
- Un método nuevo (`guardarConexionDelCallback`) que envuelva al actual. Deja dos métodos públicos para la misma escritura y el original sigue sin consumo.
- Devolver un resultado discriminado (`"guardada" | "state_no_disponible"`) en lugar de lanzar. Sigue el patrón de `ResultadoDeRenovacion`, pero el único llamador ya traduce cualquier error a `"error"` con un `try/catch`, y el negocio inactivo dentro del bloqueo ya se resuelve lanzando (`:195-197`).

**Motivo**: el único llamador de producción es `procesarCallback` (`B/modules/mercadopago/oauthMercadoPago.service.ts:106`). Con un parámetro obligatorio, el compilador hace cumplir la invariante "toda conexión que se guarda consume un `state` bajo el bloqueo". El costo son las llamadas directas de las pruebas: 9 en `T/conexionMercadoPago.test.ts`, 10 en `T/aislamientoMercadoPago.test.ts` y 1 en `T/concurrenciaRenovacionMercadoPago.test.ts` (ver D7).

El orden dentro del bloqueo (negocio activo, consumo, conexión previa, `upsert`) conserva el orden que ya fija la prueba S1 (`T/conexionMercadoPago.test.ts:783-797`). Si el negocio está inactivo, el 403 deshace la transacción entera y el `state` lo descarta `procesarCallback` (D4).

### D2: Dentro del bloqueo se exige que el `state` exista, no que siga vigente

**Elección**: el borrado bajo el bloqueo filtra solo por `id` y `negocioId`, sin `venceEn`. La vigencia se controla una sola vez, al llegar el callback.

**Alternativas consideradas**: filtrar también por `venceEn > ahora` dentro del bloqueo, como hace hoy `consumirState` (`oauthMercadoPago.service.ts:129-131`).

**Motivo**:
- Entre la validación y el guardado pasa el canje del `code`, de hasta 8 s. Un `state` usado en el último tramo de sus 10 minutos puede vencer en esa ventana. Con el filtro de vigencia, el callback fallaría después de que Mercado Pago ya aceptó el `code`, que es de un solo uso, y el dueño tendría que empezar de nuevo sin haber hecho nada mal.
- El vencimiento protege contra el uso tardío de una URL de autorización. Ese riesgo ya se cubre al llegar (400 sin llamar a Mercado Pago). La ventana extra queda acotada por el plazo del canje y el `code` no se puede repetir.
- Lo que importa dentro del bloqueo es la existencia: es lo que lee la desconexión (`:249`) y lo que desempata dos callbacks.
- La delta de NEG-017 ya lo fija (escenario "`state` que vence durante el canje").

Caso límite aceptado: la purga de vencidos de `iniciarConexion` es global (`oauthMercadoPago.service.ts:51`). Si un `state` vence durante el canje y en esos segundos el dueño de cualquier negocio inicia una conexión, la purga lo borra y el callback termina en `error`. El dueño vuelve a iniciar. Para que pase, deben coincidir un `state` usado en sus últimos 8 s y otro inicio en esa misma ventana (ver "Preguntas abiertas").

### D3: Error propio `StateNoDisponibleError`, que se traduce a `error` con una advertencia

**Elección**: clase nueva en `B/modules/mercadopago/errores.ts`, que extiende `Error` (no `AppError`) y tiene un mensaje fijo sin datos. `procesarCallback` la distingue del resto de las fallas del guardado:

- `StateNoDisponibleError`: `console.warn` con el id del negocio y el motivo, sin el `code` ni el `state`. Es el resultado esperable de una desconexión o de un callback simultáneo, no una falla.
- Cualquier otro error: `console.error` con `describirError`, como hoy (`:107-111`).

En los dos casos devuelve `"error"`.

**Alternativas consideradas**: `AppError` con un código HTTP (409). No llega nunca a una respuesta: el callback siempre redirige. Un código HTTP sugeriría una salida que no existe. Si por un defecto escapara, un `Error` común termina en el 500 genérico, que tampoco expone detalle.

**Motivo**: el mensaje del registro distingue "desconectaste mientras volvías de Mercado Pago" de "falló la base", sin otra estructura.

Texto propuesto: `[MERCADOPAGO] La autorización del negocio ${idNegocio} no se guardó: el state ya no está disponible (desconexión o uso simultáneo).`

### D4: `procesarCallback` valida al llegar y descarta el `state` en un solo punto ante cualquier salida en `error`

**Elección**: se reestructura en tres pasos privados.

```ts
async procesarCallback(consulta: ConsultaCallback): Promise<ResultadoCallback> {
  if (!TOKEN_VALIDO.test(consulta.state)) {
    throw new AppError(MENSAJE_STATE_INVALIDO, 400);
  }

  const state = await this.validarState(consulta.state); // 400 si no existe o venció
  let resultado: ResultadoCallback = "error";

  try {
    resultado = await this.completarAutorizacion(state, consulta);
  } finally {
    // Un solo uso (NEG-016): toda salida que no conectó descarta el state, también ante una excepción.
    if (resultado === "error") {
      await this.descartarState(state);
    }
  }

  return resultado;
}
```

- `validarState(state): Promise<StateValidado>` hace `findUnique` por hash (sin cambio, `:119-122`). Si no hay fila, responde 400. Si la fila venció, la borra con `deleteMany({ where: { id, negocioId } })` y responde 400. No la consume si está vigente.
- `completarAutorizacion` es el cuerpo actual de `:75-114`: sin `code` o con `error`, negocio inactivo, canje y guardado. Ahora llama a `guardarConexion(state.negocioId, tokens, new Date(), state.id)` y aplica D3.
- `descartarState({ id, negocioId })` hace `deleteMany({ where: { id, negocioId } })` como mejor esfuerzo. Si falla, registra `console.error` con `describirError` y no lanza, para no tapar la excepción original dentro del `finally`. Con el `state` ya consumido (éxito o D3), es un borrado de 0 filas sin efecto.

Desaparece `consumirState` (`:118-143`). Se actualiza el comentario de la clase (`:22-26`): "se consume con un borrado condicional" pasa a "se valida al llegar y se consume al guardar, bajo el bloqueo del negocio".

**Alternativas consideradas**: borrar el `state` en cada rama de error (cuatro llamadas). Es más fácil olvidar una rama, y no cubre las salidas por excepción (por ejemplo, una falla de base en la relectura del negocio, `:82-85`). Hoy esas salidas sí consumen el `state`, porque se consume al llegar.

**Motivo**: con un solo punto, la regla "un `state` válido se consume en toda salida" es fácil de verificar y no depende de la rama. También cubre el negocio inactivo dentro del bloqueo (403 de `guardarConexion`), cuya transacción se deshace y no deja el `state` consumido.

Consecuencia que se acepta: con dos callbacks del mismo `state` y `code` distintos (el dueño autorizó dos veces con la misma URL), si uno falla en el canje y descarta el `state` antes de que el otro tome el bloqueo, el segundo también termina en `error`. Cumple el "un solo uso" y el dueño vuelve a iniciar. Lo mismo vale con el `code` repetido (el mismo pedido dos veces): si Mercado Pago rechaza el segundo canje antes de que el primero guarde, ninguno conecta (NEG-017).

### D5: Tope de `state` por lista explícita de sobrantes, después de crear el nuevo

**Elección**: constante `MAXIMO_DE_STATES_POR_NEGOCIO = 5` en `oauthMercadoPago.service.ts`, junto a `VIGENCIA_DEL_STATE_MS` (`:17`). Después del `create` (`:52-58`):

```ts
// Se borran solo filas leídas más allá del quinto: un state creado por un inicio simultáneo,
// después de esta lectura, nunca entra en la lista (NEG-015).
const sobrantes = await prisma.estadoOAuthMercadoPago.findMany({
  where: { negocioId: idNegocio },
  orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  skip: MAXIMO_DE_STATES_POR_NEGOCIO,
  select: { id: true },
});

if (sobrantes.length > 0) {
  await prisma.estadoOAuthMercadoPago.deleteMany({
    where: { negocioId: idNegocio, id: { in: sobrantes.map(({ id }) => id) } },
  });
}
```

Se mantiene la purga de vencidos de todos los negocios (`:51`), antes del `create`.

**Alternativas consideradas**:
- `deleteMany` con `id: { notIn: <los 5 más nuevos leídos> }`. Tiene un defecto real con dos inicios simultáneos: si A lee sus 5 y después B crea el suyo, el borrado de A elimina el `state` recién creado de B. El dueño de B recibiría una URL cuyo `state` ya no existe y un 400 al volver.
- Recortar antes de crear (conservar 4 y crear el quinto). El resultado es el mismo, pero el número 4 en el código oculta el tope real.
- Una sola sentencia SQL con subconsulta (`DELETE ... WHERE id IN (SELECT ... OFFSET 5)`). Es atómica, pero suma SQL crudo con nombres de tablas y columnas para una cota que tolera un exceso momentáneo.
- Serializar el inicio con el bloqueo `(3, negocio)`. Acopla el inicio con la renovación y el guardado sin necesidad (la propuesta lo descarta).
- Una transacción para `create` y recorte. Con `READ COMMITTED` no evita el exceso momentáneo y suma código.

**Motivo**:
- Con la lista explícita, una ejecución solo borra filas que vio fuera del tope. Dos inicios simultáneos pueden dejar 6 filas un instante, y el siguiente inicio lo corrige, como acepta la propuesta. Nunca borran el `state` que el otro acaba de entregar.
- Si el recorte falla después del `create`, el pedido responde 500, queda una fila de más que nadie conoce en claro (la URL no se entregó), y vence en 10 minutos o la borra el siguiente inicio.
- `negocioId` no tiene índice (`backend/prisma/schema.prisma:164-175`, solo `@@index([venceEn])`). Con el tope y la purga, la tabla queda en unas 5 filas vigentes por negocio y la búsqueda sin índice es trivial. No hace falta migración.

Desempate: `createdAt` es `now()` de la base (`schema.prisma:169`), distinto entre transacciones. El `id` (UUID) solo desempata filas con el mismo instante y hace el orden determinista. No refleja el orden de creación, pero dos inicios del mismo negocio en el mismo microsegundo no tienen consecuencia práctica.

### D6: El 404 del webhook es un bloque aislado en `consultarPagoDelNegocio`, removible sin tocar el resto

**Elección**: en `B/modules/payments/payment.service.ts`:

- Constante junto a `ID_PAGO_VALIDO` (`:43`): `const ESTADO_PAGO_NO_ENCONTRADO = 404;`, con un comentario que cita PAG-017 y la verificación manual.
- Importar `estadoHttpDeMercadoPago` desde `../../core/integraciones/mercadoPago.js` (`:16-21`).
- En el `catch` de `consultarPagoDelNegocio` (`:308-327`), dentro de la rama que no es `SinConexionMercadoPagoError`, **después** del `if (error instanceof AppError)` (`:311-313`) y **antes** del `console.error` y el 502 genérico (`:317-320`):

```ts
// PAG-017: un 404 de la consulta inicial es permanente (pago inexistente o de otra cuenta):
// 200 con aviso, sin reintentos. Regla sujeta a la verificación manual de T2; quitarla es
// borrar este bloque, la constante y su describe de pruebas.
if (estadoHttpDeMercadoPago(error) === ESTADO_PAGO_NO_ENCONTRADO) {
  console.warn(
    `[PAGO] Mercado Pago no encontró el pago ${idPago} con la cuenta conectada del negocio ${idNegocio}: requiere revisión manual.`,
  );
  return undefined;
}
```

- Se actualizan dos comentarios: el de `processWebhook` (`:261`, hoy dice solo "Negocio sin conexión vigente") y el JSDoc de `consultarPagoDelNegocio` (`:295-300`), para incluir el 404.
- `releerMonto` (`:605-620`) **no** cambia: un 404 ahí sigue en 502.

**Alternativas consideradas**:
- Clasificar el 404 dentro de `ejecutar` (`conexionMercadoPago.service.ts:140-155`). Ese método es genérico: también lo usan los cobros y los reembolsos, donde un 404 no significa lo mismo.
- Responder 200 ante todo 4xx. Descartado en la propuesta: un 400 o un 401 transitorios perderían pagos legítimos.
- Una función clasificadora compartida (`clasificarErrorDeConsulta`). Suma una abstracción para un solo uso y hace más difícil quitar la regla.

**Motivo**:
- Un 404 solo llega a ese punto desde `obtenerPago`. `ejecutar` solo intercepta el 401 (`:149`). Los errores de la renovación se traducen antes a `AppError` (502) o a `SinConexionMercadoPagoError` (`:304-313`). `estadoHttpDeMercadoPago` (`B/core/integraciones/mercadoPago.ts:85-91`) lee `status`, que `AppError` no tiene (tiene `statusCode`), así que el orden con la rama de `AppError` no cambia el resultado. Se deja después por claridad.
- Un 404 que llega en el reintento tras un 401 renovado también responde 200, que es coherente: el pago no existe para esa cuenta.
- El mensaje no incluye el objeto de error ni `describirError`. La regla del proyecto (`.claude/skills/dominio-reservas/SKILL.md:50`) se cumple igual porque el texto es fijo, con solo los dos ids.

**Reversa de la regla, si la verificación sale mal después de implementarla**: borrar el bloque, la constante, la importación (si queda sin uso) y el `describe("pago no encontrado (PAG-017)")` de `T/webhookPago.test.ts`, y revertir el texto de PAG-017 y del escenario 404 de PAG-028. Ningún otro código depende de la regla.

### D7: Las pruebas con base guardan la conexión con un `state` real creado por un ayudante

**Elección**: ayudante nuevo `crearStateDePrueba(idNegocio: string): Promise<string>` en `T/ayudantes/negociosDePrueba.ts`, que ya es un ayudante del proyecto `db` con `prisma` (`:4-6`). Inserta una fila con `hashEstado` aleatorio (SHA-256 de `randomBytes`), el negocio y `venceEn` a 10 minutos, y devuelve el `id`. No hace falta limpieza propia: la relación tiene `onDelete: Cascade` (`schema.prisma:171`) y `borrarNegocioDePrueba` borra el negocio (`negociosDePrueba.ts:32`).

- `T/aislamientoMercadoPago.test.ts`: un ayudante local `guardar(idNegocio, tokens)`, que hace `conexion.guardarConexion(idNegocio, tokens, new Date(), await crearStateDePrueba(idNegocio))`, reemplaza las 10 llamadas (`:170`, `:180`, `:195`, `:196`, `:216`, `:228`, `:229`, `:250`, `:254` y `:270`).
- `T/concurrenciaRenovacionMercadoPago.test.ts:51-60`: el cuarto argumento con `await crearStateDePrueba(negocio.id)`.
- `T/conexionMercadoPago.test.ts` (unit, Prisma simulado): constante `ID_ESTADO = randomUUID()` como cuarto argumento en las 9 llamadas (`:708`, `:736`, `:751`, `:763`, `:775`, `:778`, `:789`, `:808` y `:823`). En el `beforeEach` del `describe("guardarConexion ...")` (`:699-705`), `borrarStates` devuelve `{ count: 1 }` y registra el evento `"consumirState"`. El `beforeEach` general (`:162`) deja `{ count: 0 }`, que es lo que usa `desconectar`.

**Alternativas consideradas**: insertar la fila con `iniciarConexion` y leer su id. Exige las variables de la aplicación y arma una URL que no se usa. El ayudante es más directo.

**Motivo**: es el menor cambio que conserva lo que cada prueba observa. En las pruebas de `guardarConexion` el `state` no es el tema, así que basta un id válido y existente.

## Flujo de datos

### Callback (después del cambio)

```
GET /mercadopago/callback?state&code
  │
  ├─ formato inválido ............................ 400 (sin base ni Mercado Pago)
  ├─ validarState: findUnique(hash)
  │     ├─ no existe ............................. 400
  │     └─ vencido ..... deleteMany(id, negocio) . 400
  │
  ├─ completarAutorizacion  (try)
  │     ├─ error o sin code ...................... "error"
  │     ├─ negocio inactivo ...................... "error"
  │     ├─ canjearCodigo (hasta 8 s) ── falla .... "error"
  │     └─ guardarConexion(negocio, tokens, ahora, idEstado)
  │           $transaction
  │             SET LOCAL lock_timeout = '5s'
  │             pg_advisory_xact_lock(3, hashtext(negocio))
  │             negocio activo? ── no ── 403 ─────────────── "error"
  │             deleteMany(id, negocio) ── count 0 ── StateNoDisponibleError ── "error" (warn)
  │             findUnique(conexión previa)
  │             upsert CONECTADA
  │           commit ......................................... "conectado"
  │
  └─ finally: resultado "error" ── descartarState(id, negocio)  (mejor esfuerzo)
```

### Carrera con la desconexión (las dos órdenes posibles bajo el bloqueo 3)

```
callback:  validar ─ canje ──────────────┐
desconectar:          [bloqueo 3: DESCONECTADA + borrar states] ─ commit
callback:                                └─ [bloqueo 3: deleteMany(id) → 0] → no guarda → "error"
resultado: DESCONECTADA, sin tokens

callback:  validar ─ canje ─ [bloqueo 3: consume + upsert CONECTADA] ─ commit
desconectar:                                       [bloqueo 3 (espera): DESCONECTADA] ─ commit
resultado: DESCONECTADA, sin tokens
```

### Inicio de la conexión

```
POST /negocio/mercadopago/conectar
  negocio activo? → verificarAplicacionConfigurada → generar state → armar URL
  deleteMany(venceEn < ahora)                       (todos los negocios, sin cambio)
  create(hash, negocio, venceEn)
  findMany(negocio, createdAt desc, id desc, skip 5) → sobrantes
  sobrantes ≠ ∅ → deleteMany(negocio, id in sobrantes)
  200 { urlAutorizacion }
```

### Webhook, consulta inicial del pago

```
ejecutar(negocio, obtenerPago)
  ├─ ok ............................... collector_id, referencia, registro (sin cambio)
  ├─ SinConexionMercadoPagoError ...... warn + 200 (sin cambio)
  ├─ AppError ......................... se propaga (502 / 503) (sin cambio)
  ├─ status 404 ....................... warn "revisión manual" + 200     ← nuevo (D6)
  └─ otro (5xx, red, 401 tras renovar, 403) ... console.error + 502 (sin cambio)
releerMonto: cualquier error, también 404 ... 502 (sin cambio)
```

## Cambios de archivos

### T1a. Consumo del `state` al guardar ((a))

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/modules/mercadopago/errores.ts` | Modificar | `StateNoDisponibleError` (D3) |
| `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` | Modificar | `guardarConexion` con `idEstado` y consumo bajo el bloqueo (D1, D2); JSDoc |
| `backend/src/modules/mercadopago/oauthMercadoPago.service.ts` | Modificar | `validarState`, `completarAutorizacion`, `descartarState` y `procesarCallback` con `finally` (D4); se elimina `consumirState`; comentario de la clase |
| `backend/tests/oauthMercadoPago.test.ts` | Modificar | Pruebas de `procesarCallback` reescritas y nuevas (ver "Estrategia de pruebas") |
| `backend/tests/conexionMercadoPago.test.ts` | Modificar | Cuarto argumento, `beforeEach` del `describe` y dos casos nuevos |
| `backend/tests/rutasMercadoPagoDueno.test.ts` | Modificar | "un state reutilizado" (`:423-431`) pasa a `buscarEstado` nulo |
| `backend/tests/aislamientoMercadoPago.test.ts` | Modificar | Ayudante `guardar`, prueba de la carrera y reescritura de los callbacks simultáneos (`:97-118`) |
| `backend/tests/concurrenciaRenovacionMercadoPago.test.ts` | Modificar | Cuarto argumento en `nuevoNegocioConectado` (`:51-60`) |
| `backend/tests/ayudantes/negociosDePrueba.ts` | Modificar | `crearStateDePrueba` (D7) |
| `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Línea 48: la clave `(3, ...)` serializa la renovación, el guardado de la conexión (con el consumo del `state`) y la desconexión |

### T1b. Tope de `state` ((b))

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/modules/mercadopago/oauthMercadoPago.service.ts` | Modificar | `MAXIMO_DE_STATES_POR_NEGOCIO` y recorte de sobrantes (D5) |
| `backend/tests/oauthMercadoPago.test.ts` | Modificar | Simulado `findMany` (`buscarEstados`) en el `vi.mock` de Prisma (`:26-35`); casos del tope |
| `backend/tests/aislamientoMercadoPago.test.ts` | Modificar | Prueba con base del sexto inicio y del aislamiento entre negocios |

### T2. Webhook ((c)) y documentación

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/modules/payments/payment.service.ts` | Modificar (condicionado) | Bloque del 404, constante, importación y comentarios (D6) |
| `backend/tests/webhookPago.test.ts` | Modificar (condicionado) | `describe("pago no encontrado (PAG-017)")` y caracterizaciones |
| `docs/producto/hoja-de-ruta.md` | Modificar | Fila de `despliegue`: rotación de `MERCADOPAGO_CLAVE_CIFRADO` y el significado del prefijo `v1` |
| `openspec/changes/correccion-mercadopago/specs/pagos/spec.md`, `.../negocios/spec.md` | Modificar | Quitar las notas "pendiente de verificación manual" y ajustar PAG-017, PAG-028 y NEG-020 según el resultado |

No hay migraciones, archivos de producción nuevos ni cambios en `mercadoPago.routes.ts` o los controladores.

## Interfaces y contratos

No cambian contratos HTTP. Tipos nuevos o modificados:

```ts
// backend/src/modules/mercadopago/errores.ts
/** El state del callback ya no existe al guardar: lo borró una desconexión o el tope, o lo consumió otro callback (NEG-017, NEG-019). */
export class StateNoDisponibleError extends Error {
  constructor() {
    super("El state de la autorización ya no está disponible.");
    this.name = "StateNoDisponibleError";
  }
}

// backend/src/modules/mercadopago/conexionMercadoPago.service.ts
async guardarConexion(
  idNegocio: string,
  tokens: TokensMercadoPago,
  ahora: Date,
  idEstado: string,
): Promise<void>;

// backend/src/modules/mercadopago/oauthMercadoPago.service.ts (privado)
interface StateValidado {
  id: string;
  negocioId: string;
}
const MAXIMO_DE_STATES_POR_NEGOCIO = 5;

// backend/src/modules/payments/payment.service.ts (privado del módulo)
const ESTADO_PAGO_NO_ENCONTRADO = 404;

// backend/tests/ayudantes/negociosDePrueba.ts
export const crearStateDePrueba: (idNegocio: string) => Promise<string>;
```

## Estrategia de pruebas

TDD estricto en el backend (configuración del proyecto). Para iterar: `npm.cmd run test:unit` desde `backend/`. Para las pruebas `db`: `npm.cmd test` contra `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea, después de `prisma migrate deploy` y `prisma db seed`, nunca con la URL de `backend/.env`. Si el clasificador de permisos bloquea las pruebas `db` de los agentes, las corre el usuario.

Para las caracterizaciones sin RED honesto se registra en `apply-progress` "caracterización, sin RED; no vacuidad comprobada con <alteración>". La alteración se revierte antes del commit, igual que en `correccion-pruebas-sesion`.

### T1a

**`T/oauthMercadoPago.test.ts` (unit)**

| Caso | Tipo | RED esperado con el código actual |
|---|---|---|
| Éxito: `guardarConexion` recibe `(ID_NEGOCIO, TOKENS, AHORA, ID_ESTADO)` y `borrarEstados` no se llama (reemplaza `:277-283` y `:328-338`) | RED | Hoy se llama con 3 argumentos y se borra al llegar |
| "el negocio sale de la fila del state" (`:311-326`): cuarto argumento | Ajuste | Falla por la aridad |
| `state` inexistente o ya consumido al llegar: `findUnique` nulo, 400, sin canje ni guardado. Reemplaza "ya usado" (`:299-309`), que hoy simula `count: 0` | Ajuste | La semántica del borrado al llegar desaparece |
| `state` vencido: 400 y `borrarEstados` con `{ where: { id, negocioId } }` (`:285-297`) | RED | Hoy borra con `{ where: { id } }` |
| `it.each` de salidas en `error` (autorización rechazada, sin `code`, negocio inactivo, canje fallido, guardado fallido): `"error"` y un único `borrarEstados({ where: { id: ID_ESTADO, negocioId: ID_NEGOCIO } })` **después** del canje cuando lo hubo (`invocationCallOrder`). Reemplaza las aserciones de `:340-405` | RED | Hoy el borrado es `{ id, venceEn }` y ocurre antes del canje |
| `guardarConexion` rechaza con `StateNoDisponibleError`: `"error"`, `console.warn` con el negocio y sin `code` ni `state`, y `console.error` no llamado | RED | Hoy registra `console.error` |
| La relectura del negocio lanza (falla de base): la excepción se propaga y el `state` igual se descarta (`finally`) | RED | Hoy se consume al llegar, sin borrado posterior |
| "ni el code ni los tokens llegan al log" (`:407-422`), sin cambios | Regresión | — |

**`T/conexionMercadoPago.test.ts` (unit)**

| Caso | Tipo | RED |
|---|---|---|
| Consume el `state` bajo el bloqueo, después de releer el negocio y antes del `upsert`, con `where` exactamente `{ id: ID_ESTADO, negocioId: ID_NEGOCIO }` (sin `venceEn`, D2) | RED | Hoy no hay consumo |
| Con `count: 0` lanza `StateNoDisponibleError`, no hace `upsert`, no registra cambio de cuenta y no hay `commit` (el evento no aparece) | RED | Hoy hace el `upsert` |
| Casos existentes de `:707-830` con el cuarto argumento | Ajuste | — |

**`T/rutasMercadoPagoDueno.test.ts` (unit)**: "un state reutilizado responde 400" (`:423-431`) pasa a `buscarEstado.mockResolvedValue(null)`. Con el código nuevo, `count: 0` al llegar ya no significa "reutilizado" y el caso terminaría en un 302 a `error`. Los demás casos del callback siguen valiendo: el mismo simulado `borrarEstados` sirve al cliente y a la transacción (`:37`, `:45`) y devuelve `{ count: 1 }` (`:356`).

**`T/aislamientoMercadoPago.test.ts` (db)**

1. **Carrera con la desconexión** (NEG-019, "Desconexión durante un callback en curso"):
   - Negocio con una conexión previa `CONECTADA` (con `guardar`) y un `state` nuevo (`iniciar`).
   - `canjearCodigo` avisa con una promesa `canjeEnCurso` y espera otra, `soltarCanje`, antes de devolver los tokens. El orden queda fijado por señales, no por tiempos.
   - Se lanza `procesarCallback` sin esperarlo, se espera `canjeEnCurso`, se llama a `desconectar` (que termina), se suelta el canje y se espera el callback.
   - Aserciones: resultado `"error"`; la fila queda `DESCONECTADA` con los tokens y `venceEn` nulos; no quedan `state` del negocio; el registro no contiene el `code` ni tokens.
   - **RED honesto**: hoy el resultado es `"conectado"` y la fila vuelve a `CONECTADA`.
   - Para no colgarse si el canje nunca se llama, la espera de `canjeEnCurso` va en un `Promise.race` con un plazo de 5 s que falla con un mensaje claro.
2. **Dos callbacks simultáneos con canjes que prosperan** (NEG-017, reemplaza `:97-118`):
   - `canjearCodigo` cuenta las llamadas y espera una barrera que se abre con la segunda llamada o a los 2 s (`Promise.race`). Devuelve cuentas distintas por `code` (`"701"` para `codigo-1` y `"702"` para `codigo-2`).
   - Aserciones: los dos se cumplen, uno `"conectado"` y otro `"error"`; `canjearCodigo` se llamó 2 veces; queda una sola fila de conexión y ningún `state`; ningún `console.warn` contiene "cambió de cuenta". Sin esa advertencia, hubo un solo `upsert`.
   - **RED honesto**: hoy el segundo se rechaza con 400 en `consumirState`, la barrera se abre por plazo y la aserción "los dos se cumplen" falla.
3. "un state ya usado responde 400" (`:120-133`) y "el state de A conecta A" (`:147-165`) siguen sin cambios y pasan como regresión.

Comandos del tramo: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` y `npm.cmd test` contra la base descartable.

### T1b

**Unit (`T/oauthMercadoPago.test.ts`)**: se agrega `findMany: buscarEstados` al simulado de `estadoOAuthMercadoPago` (`:29-33`), que devuelve `[]` por defecto.

| Caso | Tipo | RED |
|---|---|---|
| Lee los sobrantes con `{ where: { negocioId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: 5, select: { id: true } }` **después** del `create` | RED | Hoy no se llama |
| Con sobrantes `[a, b]` borra `{ where: { negocioId: ID_NEGOCIO, id: { in: [a, b] } } }` | RED | Hoy no se borra |
| Sin sobrantes no hay un segundo `deleteMany`: solo la purga de vencidos (`:175-182` sigue valiendo) | RED débil (pasa hoy) | No vacuidad: llamar siempre al `deleteMany` con la lista vacía hace fallar el caso |
| Negocio inactivo, aplicación sin configurar y URL que falla: `buscarEstados` no se llama (se agrega a `:134-173` y `:221-228`) | Regresión | — |

**Db (`T/aislamientoMercadoPago.test.ts`)**: "el sexto inicio deja los 5 más nuevos y no toca otro negocio" (NEG-015):

1. B inicia 3 veces.
2. A inicia 6 veces, guardando los `state` en orden.
3. A tiene exactamente 5 filas, cuyos hashes son los de los inicios 2 a 6.
4. B sigue con sus 3.
5. `procesarCallback` con el primer `state` de A responde 400 sin llamar a `canjearCodigo` (escenario "`state` descartado por el tope").

**RED honesto**: hoy A tiene 6 filas.

### T2

Paso previo obligatorio: la verificación manual de la propuesta ("Verificación manual previa"). El resultado se registra en `apply-progress` sin tokens. Sin un 404 o un 200 en el paso 1, no se escribe código de (c) y se vuelve al usuario.

**Unit (`T/webhookPago.test.ts`)**: `describe("pago no encontrado (PAG-017)")` nuevo, separado de `describe("errores del webhook (PAG-017)")` (`:879`) para poder quitarlo entero.

| Caso | Tipo | RED / no vacuidad |
|---|---|---|
| `obtenerPago` rechaza con `MPNotFoundError({ status: 404, ... })` más un encabezado con token: 200 `{ received: true }`; `obtenerPago` una sola vez; sin `buscarReserva`, `crearPago` ni `actualizarReservas`; `console.warn` con "revisión manual", `ID_PAGO` e `ID_NEGOCIO` y sin el token; `console.error` no llamado | RED | Hoy responde 502 |
| `it.each` de 401 (dos veces: el ayudante reintenta una vez, `conexionMercadoPagoFalsa.ts:98-108`), 403 (`MPForbiddenError`) y 500: 502 sin detalle | Caracterización | Cambiar la condición a `>= 400 && < 500` hace fallar 401 y 403 |
| Relectura del monto con 404 (primer `obtenerPago` aprobado y el segundo con 404): 502 y sin `crearPago` | Caracterización | Aplicar la regla del 404 en `releerMonto` hace fallar el caso |

Para `MPNotFoundError` y `MPForbiddenError` no hace falta simulado nuevo: el `vi.mock("mercadopago")` del archivo conserva las exportaciones originales (`:49-58`), como ya hace `T/conexionMercadoPago.test.ts:2-8` y `:639`.

Comandos: `npx.cmd tsc --noEmit` y `npm.cmd run test:unit`. Antes de archivar: `npm.cmd test` completo contra `reservas_prueba` y la CI en verde.

### Resultado de la verificación manual y qué se hace en T2

| Paso 1 | Código (c) | Specs |
|---|---|---|
| 404 | D6 completo | Se quitan las notas de pendiente; PAG-028 deja el 404 como salida real |
| 200 con el pago | D6 completo (vale para pagos inexistentes) | PAG-028: la salida real es el `collector_id` distinto; el escenario del 404 queda como el de un pago inexistente |
| 401, 403 u otro | No se implementa | Se vuelve al usuario con la evidencia; (d) se escribe con el comportamiento observado |
| No se pudo hacer | No se implementa | Solo las partes de (d) que no dependen de ella; (c) queda pendiente |

## Matriz de amenazas

N/A: no hay enrutamiento nuevo, subprocesos, comandos de consola, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos. Las rutas existentes (`/negocio/mercadopago/conectar`, `/mercadopago/callback` y `/payments/webhook`) no cambian de forma, autenticación ni validación.

Los aspectos de seguridad propios del cambio son ninguno de esos límites y están cubiertos por las decisiones:

- Un solo uso del `state`: D1, D2 y D4.
- Aislamiento por negocio en cada borrado: D1, D4 y D5.
- Ningún token, `code` ni `state` en los registros: D3 y D6, con las pruebas existentes de `T/oauthMercadoPago.test.ts:407-422` y `T/webhookPago.test.ts:894-910`.

## Migración y despliegue

No requiere migración. Tres commits en `desarrollo`, sin PR, cada uno con su revisión: T1a, T1b y T2. Los hace el usuario.

- Revertir T1a vuelve al consumo al llegar y reaparece la carrera. Los `state` guardados siguen sirviendo, porque el esquema no cambia.
- Revertir T1b quita el tope; las filas de más vencen solas.
- Revertir T2 vuelve al 502 ante un 404; no hay datos que deshacer.
- Orden de reversa inverso al de los commits.

Los artefactos de planificación (propuesta, specs, diseño y tareas) son documentación y conviene commitearlos aparte, sin código (ver "Preguntas abiertas").

## Pronóstico de líneas (autoradas, adiciones más eliminaciones)

| Tramo | Contenido | Estimación |
|---|---|---|
| T1a | Producción 80-100 (servicio OAuth 60-75, `guardarConexion` 10-15, error 8-10); unit OAuth 70-95; unit conexión 40-55; rutas 4-8; ayudante y llamadas con base 30-40; carrera 35-45; simultáneos 30-40; `concurrencia` 2-4; skill 2-4 | 295-390 |
| T1b | Producción 15-22; unit 40-55; con base 25-35 | 80-112 |
| T2 | Producción 12-18; unit 45-65; hoja de ruta 4-8; ajuste de las notas de las specs 10-25 | 70-115 |
| Total | | 445-617 |

Las delta specs ya escritas (unas 370 líneas entre `negocios` y `pagos`) no están en la tabla: se proponen como commit de documentación aparte, igual que el resto de la planificación.

La propuesta estimaba T1 en 140-220 líneas. La estimación sube porque:

- el cambio de firma alcanza 20 llamadas directas;
- `rutasMercadoPagoDueno.test.ts` también cambia;
- el caso de los callbacks simultáneos se reescribe con una barrera;
- cada línea modificada cuenta dos veces.

Con T1 en un solo commit, la estimación alta (unos 500) pasa el presupuesto de 400. Por eso se separa en T1a y T1b, cada uno con sus pruebas (TDD) en el mismo commit. Si T1a pasa de unas 380 líneas en el apply, la prueba de la carrera y la reescritura de los simultáneos (65-85) pueden ir en un commit propio inmediatamente después. Las pruebas unitarias ya dan el RED del consumo al guardar.

## Preguntas abiertas

- [ ] **Corte de T1 en T1a y T1b** (tres commits en total en lugar de dos). La estimación de T1 junto (375-500) pasa las 400 líneas. Recomendado: sí. Alternativa: un solo T1 con `size:exception`.
- [x] **Caso límite de D2** (aceptado por el usuario y reflejado en NEG-017): un `state` que vence durante el canje lo puede borrar la purga global de vencidos si otro dueño inicia una conexión en esos segundos, y el callback termina en `error`. Recomendado: aceptarlo (el dueño vuelve a iniciar). Alternativa: purgar solo los vencidos hace más de un minuto (2 a 4 líneas más y una precisión en NEG-015, que hoy dice "descartar los `state` vencidos").
- [ ] **Commit de los artefactos de planificación** (`proposal.md`, `exploration.md`, `specs/`, `design.md` y `tasks.md`) aparte, como documentación, fuera del presupuesto de los tramos de código. Recomendado: sí, como se hizo con `correccion-pruebas-sesion`.
- [ ] Verificación manual de (c): la hace el usuario antes de T2 y no bloquea T1a ni T1b.
