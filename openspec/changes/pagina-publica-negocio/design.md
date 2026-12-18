# Diseño: pagina-publica-negocio (N.º 16)

Fuente: `proposal.md` (decisiones firmes 1 a 4 y supuestos a a j), `exploration.md` de esta carpeta y las tres delta specs (`specs/negocios`, `specs/administracion` y `specs/reservas`), que son el contrato. Base leída: `desarrollo` en `c27cf2e` (árbol con solo `openspec/changes/pagina-publica-negocio/` sin trackear). Cada afirmación sobre el código cita la ruta y la línea leídas; lo que no se verificó se marca "suposición" o "sin verificar". Las delta specs fijan rutas, campos, mensajes y textos visibles; este diseño los usa tal cual. Ante una diferencia de texto gana la spec; en la mecánica técnica gana este diseño. Lo que el diseño pide cambiar en las specs está en "Desvíos y contradicciones".

Context7 no estuvo disponible para este agente (las herramientas de Context7 no figuran entre las de la sesión). Lo que depende de documentación externa se marca "sin verificar" y figura en "No verificado", con lo que hay que comprobar antes de aplicar cada tramo.

## Enfoque técnico

1. **El slug vigente sigue en `negocios.slug`** (`backend/prisma/schema.prisma:142`, `@unique`) y nada de lo que hoy lo lee cambia. Las direcciones anteriores son una tabla nueva, `negocio_direcciones_anteriores`, que solo leen el resolutor, la verificación de disponibilidad y `GET /admin/negocio` (D1).
2. **Unicidad cruzada por serialización**: un `UNIQUE` no cruza tablas, así que toda escritura de slugs (alta y cambio) toma un único bloqueo asesor de transacción global, `pg_advisory_xact_lock(5, 0)`, y relee el estado dentro de él; la carrera residual contra escritores sin bloqueo termina en `P2002`, traducido a 409 (D2, D3).
3. **El resolutor busca con una sola consulta** el negocio activo cuyo slug vigente o alguna dirección anterior coincide; el negocio resuelto lleva su slug vigente, por lo que `GET /negocios/:slug` devuelve el vigente sin tocar el controlador (D4).
4. **Edición del dueño** en `GET` y `PATCH /api/v1/admin/negocio`, montadas en `admin.routes.ts` detrás de `soloDueno` (`admin.routes.ts:9`), con controlador y servicio del módulo `negocios` (D5 a D8).
5. **Frontend con un contexto del negocio** (`NegocioProvider`, definición y hook separados como `AuthContext`), utilidades puras en `frontend/src/utils/` para la precedencia del nombre, el destino de "Turnos Disponibles", las opciones de la barra y el filtro de "Mis reservas", y el último negocio visitado en `localStorage` (D10 a D16).
6. **Menú disclosure propio** sin librerías, con los manejadores de `Esc`, `pointerdown` y cambio de punto de corte registrados en `document` solo mientras está abierto; el `Esc` del menú se consume en fase de captura y así tiene prioridad sobre el del modo "Bloquear turnos" (D17, D18).
7. **Una migración aditiva** y ninguna dependencia nueva.

## Decisiones de arquitectura

### D1. Tabla `negocio_direcciones_anteriores` y su migración

**Elección**: un modelo nuevo y una migración generada con `prisma migrate dev --create-only --name direcciones_anteriores`, renombrada a `backend/prisma/migrations/<AAAAMMDD>120000_direcciones_anteriores/` con la fecha del día en que se aplique T1a (hora `120000` como los precedentes `20261217120000_estado_bloqueado` y `20261217120100_bloqueo_de_turnos`; debe ordenar después de esta última). La bitácora del 2026-12-17 registra que `--create-only` aplica antes las pendientes y crea la carpeta con la hora actual: se renombra antes de `migrate deploy`.

```prisma
// schema.prisma, después de Negocio (línea 155)
// Direcciones anteriores (alias) del slug de un negocio (NEG-025). La unicidad frente a negocios.slug no la
// expresa la base: la garantiza el bloqueo de modules/negocios/direcciones.ts (NEG-027).
model DireccionAnteriorNegocio {
  id        String   @id @default(uuid()) @db.Uuid
  negocioId String   @map("negocio_id") @db.Uuid
  slug      String   @unique @db.VarChar(40)
  // Instante real en que el slug dejó de ser el vigente. Lo fija la aplicación después de tomar el bloqueo.
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz()

  negocio Negocio @relation(fields: [negocioId], references: [id], onDelete: Cascade)

  @@index([negocioId, createdAt])
  @@map("negocio_direcciones_anteriores")
}

// En Negocio (schema.prisma:147-152) se agrega la relación inversa:
//   direccionesAnteriores DireccionAnteriorNegocio[]
```

SQL esperado (lo genera Prisma; se revisa a mano):

```sql
-- Direcciones anteriores del slug de cada negocio (cambio pagina-publica-negocio, NEG-025).
-- Aditiva: no crea filas ni toca negocios, complejos, canchas ni reservas.
CREATE TABLE "negocio_direcciones_anteriores" (
    "id" UUID NOT NULL,
    "negocio_id" UUID NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "negocio_direcciones_anteriores_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "negocio_direcciones_anteriores_slug_key" ON "negocio_direcciones_anteriores"("slug");
CREATE INDEX "negocio_direcciones_anteriores_negocio_id_created_at_idx"
  ON "negocio_direcciones_anteriores"("negocio_id", "created_at");
ALTER TABLE "negocio_direcciones_anteriores" ADD CONSTRAINT "negocio_direcciones_anteriores_negocio_id_fkey"
  FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

- `UNIQUE (slug)` rechaza una dirección anterior repetida y la de dos negocios (NEG-025, escenario "Dirección anterior repetida en la base"); la FK rechaza la de un negocio inexistente.
- `ON DELETE CASCADE`: las direcciones son del negocio y nada las referencia. Mantiene en funcionamiento `borrarNegocioDePrueba` (`backend/tests/ayudantes/negociosDePrueba.ts:60-67`), que borra el negocio al final; con `RESTRICT` habría que tocar el ayudante. Precedente: `conexiones_mercadopago` y `estados_oauth_mercadopago` (`20261130120000_conexion_mercadopago/migration.sql:47,50`). No existe operación para borrar un negocio (NEG-007), así que la cascada no libera direcciones en producción y NEG-028 se cumple.
- Índice `(negocio_id, created_at)`: la lectura del dueño y el descarte del más antiguo ordenan por esas columnas.
- `createdAt` se escribe siempre explícito desde la aplicación (`new Date()` tomado después del bloqueo, D3): el valor por defecto de la base es el inicio de la transacción, y dos transacciones que esperaron el bloqueo podrían quedar con instantes invertidos.

**Alternativas descartadas**:

- Un CHECK con el formato de NEG-002 en la columna: `negocios.slug` tampoco lo tiene (`20261125120000_negocios/migration.sql:7-18`) y el valor solo llega desde un slug vigente ya validado; agregaría una regla duplicada que habría que mantener junto a `slug.ts:1-4`.
- Un disparador (`trigger`) que rechace en la base el slug presente en la otra tabla: con `READ COMMITTED` dos transacciones concurrentes no ven sus filas sin confirmar y el disparador no cierra la carrera sin un bloqueo; además esconde la regla en SQL. El bloqueo de D2 resuelve la carrera y el disparador no agrega garantía.
- Una sola tabla de slugs (vigentes y anteriores) con una columna "vigente": cambia el modelo que leen el resolutor, las vistas (`vistaJugador.ts:65`, `vistaPublica.ts`) y el alta; contradice la decisión firme 1 (el vigente sigue en `Negocio.slug`).

**Reversa manual** (documentada en "Migración y despliegue"): `DROP TABLE "negocio_direcciones_anteriores";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '<carpeta>';`, o una migración nueva que borre la tabla.

### D2. Serialización de los slugs: bloqueo asesor global en el espacio 5

**Elección**: un ayudante nuevo en `backend/src/modules/negocios/direcciones.ts`:

```ts
const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 10000 };

/**
 * Serializa toda escritura de slugs (alta de negocio y cambio de slug, NEG-027). Clave global: el primer
 * entero (5) separa este espacio de los de bloqueoCancha.ts (2 y 4) y de la conexión de Mercado Pago (3);
 * el segundo (0) es la única clave del espacio. Las lecturas que deciden van después del bloqueo.
 */
export const conBloqueoDeSlugs = async <T>(
  operacion: (transaccion: Prisma.TransactionClient) => Promise<T>,
): Promise<T> =>
  prisma.$transaction(async (transaccion) => {
    await transaccion.$executeRaw`SET LOCAL lock_timeout = '5s'`;
    await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(5, 0)`;
    return operacion(transaccion);
  }, OPCIONES_DE_TRANSACCION);
```

- Patrón del proyecto: `conBloqueoDeCancha` (`backend/src/modules/bookings/bloqueoCancha.ts:18-31`, `lock_timeout` de 5 s y las mismas opciones de transacción, línea 10) y `conBloqueoDeConexion` (`backend/src/modules/mercadopago/conexionMercadoPago.service.ts:425-435`, espacio 3). Espacios de dos enteros en uso: 2 y 4 (`bloqueoCancha.ts:75,77`, documentados en `:60-61`) y 3 (`conexionMercadoPago.service.ts:431-432`); el de la cancha usa la forma de un solo entero (`bloqueoCancha.ts:25`), que en PostgreSQL no se superpone con la de dos enteros (comportamiento conocido de las funciones de bloqueo asesor; sin verificar contra la documentación en esta fase). **El 5 es el primer espacio libre** y la clave literal queda visible en el SQL, como pide el comentario de `bloqueoCancha.ts:73`.
- **Por qué global y no por slug**: hay tres hechos que exigen releer más de un slug bajo el mismo bloqueo. (1) Un cambio de `a` a `b` escribe `b` en `negocios` y `a` en direcciones; otro negocio que pida `a` debe ver una de las dos filas, y dos consultas separadas con `READ COMMITTED` pueden ver la tabla de direcciones antes de la confirmación y `negocios` después (NEG-027, "Un negocio toma el alias de otro mientras este lo cambia"). (2) Dos cambios del mismo negocio (`a` a `b` y `a` a `c`) deben aplicarse en serie y ambos responder 200 (NEG-027, último escenario): sin un bloqueo que cubra al negocio, los dos leen `a` y el segundo choca contra el `UNIQUE` del alias. (3) El tope de 5 descarta y libera direcciones dentro de la misma transacción. Un bloqueo por slug pedido no cubre (2) y combinar claves por slug y por negocio exige un orden fijo para no caer en interbloqueos. Los cambios de slug y las altas son operaciones de baja frecuencia (dueño y `SUPER_ADMIN`, sin interfaz de plataforma), así que la contención es despreciable.
- Con `READ COMMITTED` (el nivel por defecto) cada sentencia toma una instantánea nueva: lo leído después de obtener el bloqueo incluye todo lo que confirmó el poseedor anterior, que lo libera al confirmar.
- Si el bloqueo no se obtiene en 5 s, PostgreSQL responde `lock_not_available` y la ruta responde 500: igual que hoy en las otras dos operaciones con bloqueo (riesgo aceptado).

**Alternativas descartadas**: `SERIALIZABLE` con reintentos (agrega un bucle de reintento y errores de serialización a traducir, sin precedente en el proyecto); bloqueo de filas con `SELECT ... FOR UPDATE` sobre `negocios` (no cubre el slug libre, que no tiene fila que bloquear); un bloqueo por `hashtext(slug)` (no cubre los casos 2 y 3).

### D3. Orden de las validaciones, disponibilidad y traducción de `P2002`

**Disponibilidad** (en `direcciones.ts`, una sola consulta dentro del bloqueo):

```ts
/** Un slug está ocupado si es el vigente o una dirección anterior de otro negocio, activo o inactivo (NEG-004, NEG-028). */
export const slugOcupadoPorOtro = async (
  transaccion: Prisma.TransactionClient,
  slug: string,
  idNegocioPropio: string | null,
): Promise<boolean> =>
  (await transaccion.negocio.findFirst({
    where: {
      OR: [{ slug }, { direccionesAnteriores: { some: { slug } } }],
      ...(idNegocioPropio === null ? {} : { NOT: { id: idNegocioPropio } }),
    },
    select: { id: true },
  })) !== null;
```

- Una sola consulta y una sola instantánea para las dos tablas; no filtra por `activo` porque la dirección de un negocio inactivo sigue reservada (NEG-028).

**Alta (`crearConDueno`, `negocio.service.ts:29-74`)**, en este orden: Zod (400, `negocio.controller.ts:15`), `hashPassword` fuera de la transacción (como hoy, línea 30, para no retener el bloqueo), `conBloqueoDeSlugs`, `slugOcupadoPorOtro(tx, slug, null)` (si está ocupado, `ConflictError("El slug ya está en uso.")`), creación del negocio y del dueño (líneas 34-56). El `catch` de `P2002` (líneas 60-73) se conserva: `violaUnicidadDe(error, "slug")` (`core/errors/unicidad.ts:4-11`) también reconoce el índice `negocio_direcciones_anteriores_slug_key`, cuyo destino contiene `slug`. El mensaje del alta no cambia (ver "Desvíos y contradicciones", punto 2).

**Cambio de slug (`editarDelDueno`, D6)**: Zod (400) antes de abrir la transacción; dentro del bloqueo, relectura del negocio del token y de sus direcciones; si el slug pedido es el vigente, no se toca el slug; si es una dirección anterior propia, se reactiva sin consultar a otros; si no, `slugOcupadoPorOtro(tx, slug, idNegocio)` y, si está ocupado, `ConflictError("Esa dirección ya está en uso.")` antes de escribir (así tampoco cambia el nombre enviado en el mismo pedido, ADM-053). Toda la operación va en un `try/catch` que traduce un `P2002` cuyo destino contenga `slug` al mismo 409; cualquier otro error se propaga (500).

**Por qué la verificación explícita además de `P2002`**: el `UNIQUE` de `negocios.slug` no ve las direcciones anteriores y el de direcciones no ve los vigentes; sin la consulta, un slug que es alias de otro negocio quedaría como vigente. El `P2002` solo cubre escritores que no toman el bloqueo (hoy, únicamente la semilla y los ayudantes de prueba, `negociosDePrueba.ts:23`).

### D4. Resolutor con direcciones anteriores

**Elección**: `NegocioService.resolverPorSlug` (`negocio.service.ts:21-26`) pasa a:

```ts
// Solo un negocio activo es visible por slug, vigente o anterior (NEG-005, NEG-006). Una sola consulta:
// durante un cambio de slug una de las dos filas siempre es visible.
async resolverPorSlug(slug: string): Promise<NegocioPublico | null> {
  return prisma.negocio.findFirst({
    where: { activo: true, OR: [{ slug }, { direccionesAnteriores: { some: { slug } } }] },
    select: { id: true, nombre: true, slug: true, politicaCobro: true },
  });
}
```

- `crearResolverNegocio` (`core/middlewares/negocio.ts:43-65`) no cambia: sigue respondiendo 404 "Negocio no encontrado." sin consultar la base ante un slug mal formado o reservado (línea 49), y el mismo 404 si no hay negocio (línea 55). Rige para las seis rutas públicas por slug (`negocio.routes.ts:17-23`): consulta, catálogo, cancha, disponibilidad (dos rutas) y reserva de invitado.
- El `select` devuelve `slug` de la fila de `negocios`, es decir el vigente: `NegocioController.obtener` (`negocio.controller.ts:24-32`) responde `{ nombre, slug, politicaCobro }` con el slug vigente sin cambios (NEG-006). La respuesta no agrega campos.
- Una consulta con `OR` en lugar de dos consultas seguidas: con dos instantáneas, una reactivación concurrente (borra la dirección `x` y escribe `x` como vigente) podría no verse en ninguna de las dos y dar un 404 pasajero.
- `backend/tests/resolutorNegocio.test.ts:46` espera hoy `where` igual a `{ slug, activo: true }`: se actualiza en el RED de T1a.

### D5. Rutas, controlador y capas del dueño

**Elección**:

- `backend/src/modules/admin/admin.routes.ts`: después de la política de cobro (líneas 17-18), `router.get("/negocio", negocioController.obtenerDelDueno)` y `router.patch("/negocio", negocioController.editarDelDueno)`, con `const negocioController = new NegocioController()`. `router.use(soloDueno)` (línea 9) da 401 sin token o con token inválido y 403 con "No tienes los permisos necesarios para realizar esta acción" a `JUGADOR` y `SUPER_ADMIN` antes de llegar al controlador (ADM-054, NEG-008); `asignarNegocioDelDueno` fija `req.idNegocio` desde el token (`core/middlewares/negocio.ts:9-20`).
- `NegocioController` (`negocio.controller.ts`) suma dos métodos, solo HTTP: `obtenerDelDueno` lee `obtenerIdNegocio(req)` (`core/middlewares/negocio.ts:30-36`) y responde 200; `editarDelDueno` valida con `edicionNegocioSchema.parse(req.body)` y responde 200 con el resultado del servicio. Ninguno lee un id de `req.params`, `req.query` ni `req.body` (ADM-054, "Solo el propio negocio").
- `NegocioService` suma `obtenerDelDueno(idNegocio)` y `editarDelDueno(idNegocio, dto)`; toda la lógica de slugs vive en `direcciones.ts` y en el servicio (D2, D3, D6). Errores con `ConflictError` y `NotFoundError` de `core/errors/AppError.ts`; el `errorHandler` (`core/middlewares/errorHandler.ts:28-37`) arma el cuerpo con `detail`.
- `PATCH /admin/negocio/<id>` no existe: Express responde su 404 por defecto, que ADM-054 acepta ("o la ruta responde 404").

**Por qué en `negocios` y no en `AdminService`**: la regla del slug (formato, reservados, alias, bloqueo) ya vive en `modules/negocios` (`slug.ts`, `negocio.dto.ts`, `negocio.service.ts`); la política de cobro está en `AdminService` (`admin.service.ts:203-228`) porque no tiene reglas propias. El enrutamiento sigue en `admin.routes.ts`, donde están todas las rutas del dueño bajo `/api/v1/admin` (`app.ts:42`).

**Alternativa descartada**: un router nuevo montado en `/api/v1/admin/negocio`: duplicaría la cadena `soloDueno` y separaría una ruta del dueño del resto.

### D6. Servicio de edición: alias, reactivación y tope dentro de la transacción

**Elección** (`NegocioService.editarDelDueno`, todo dentro de `conBloqueoDeSlugs`):

1. `ahora = new Date()` (después del bloqueo) y relectura: `tx.negocio.findUnique({ where: { id }, select: { nombre, slug, direccionesAnteriores: { select: { slug }, orderBy: [{ createdAt: "asc" }, { slug: "asc" }] } } })`. Si no existe, `NotFoundError("Negocio no encontrado.")` (mismo texto que `admin.service.ts:40`; caso imposible con un token válido).
2. `cambiaSlug = dto.slug !== undefined && dto.slug !== negocio.slug`. Si no cambia el slug (no vino o es el vigente), solo `tx.negocio.update({ data: { nombre } })` cuando vino el nombre (NEG-026, "Mismo slug" y "Solo el nombre").
3. Si cambia y `dto.slug` está entre las direcciones anteriores propias (**reactivación**): `tx.direccionAnteriorNegocio.delete({ where: { slug: dto.slug } })`, luego `tx.negocio.update({ data: { slug: dto.slug, nombre? } })`, luego `tx.direccionAnteriorNegocio.create({ data: { negocioId, slug: negocio.slug, createdAt: ahora } })`. La cantidad no cambia y no se descarta ninguna (NEG-026, "Reactivar con el tope lleno"). El orden importa: se borra la dirección antes de escribirla como vigente y se escribe el vigente anterior como dirección después de liberarlo en `negocios`.
4. Si cambia y no es propia: `slugOcupadoPorOtro` (D3; 409 si está ocupado), `tx.negocio.update(...)`, `create` de la dirección con el vigente anterior y `createdAt: ahora`; después, si el negocio quedó con más de `TOPE_DIRECCIONES_ANTERIORES = 5` (constante en `direcciones.ts`), borra las excedentes más antiguas: `findMany` ordenado por `createdAt` y `slug` ascendentes y `deleteMany({ where: { id: { in: excedentes } } })`. La descartada deja de resolver y queda libre (NEG-026).
5. Respuesta (misma forma que el GET, D7), armada con una relectura final dentro de la transacción.

- El desempate por `slug` solo da determinismo si dos direcciones comparten el mismo milisegundo, lo que exige dos transacciones serializadas en el mismo milisegundo para el mismo negocio (improbable).
- "Falla a mitad del cambio" (NEG-026): cualquier error dentro de `$transaction` revierte todo; la prueba lo fuerza con un estado inconsistente cargado por SQL (D19).

**Alternativas descartadas**: descartar antes de insertar cuando ya hay 5 (equivalente, pero el "después" tolera un estado previo con más de 5 cargado a mano); rechazar el sexto cambio con 409 (descartado por el usuario en el supuesto d).

### D7. DTO, respuesta y errores de `GET` y `PATCH /admin/negocio`

**Elección** en `backend/src/modules/negocios/negocio.dto.ts`:

```ts
// Se extrae de altaNegocioSchema (líneas 30-34) para reutilizar la misma regla en la edición.
export const nombreNegocioSchema = z
  .string()
  .trim()
  .min(2, "El nombre debe tener al menos 2 caracteres")
  .max(150, "El nombre debe tener como máximo 150 caracteres");

const MENSAJE_SIN_CAMPOS = "Envíe el nombre, la dirección o ambos";

// Edición parcial del dueño (ADM-053). z.object descarta las claves desconocidas (activo, politicaCobro, ids).
export const edicionNegocioSchema = z
  .object({ nombre: nombreNegocioSchema.optional(), slug: slugSchema.optional() })
  .superRefine((datos, ctx) => {
    if (datos.nombre === undefined && datos.slug === undefined) {
      ctx.addIssue({ code: "custom", path: ["nombre"], message: MENSAJE_SIN_CAMPOS });
      ctx.addIssue({ code: "custom", path: ["slug"], message: MENSAJE_SIN_CAMPOS });
    }
  });

export type EdicionNegocioDTO = z.infer<typeof edicionNegocioSchema>;
```

- `altaNegocioSchema.negocio.nombre` pasa a `nombreNegocioSchema` (mismo comportamiento; lo cubren las pruebas de `slugNegocio.test.ts:99` y siguientes).
- `slugSchema` (`negocio.dto.ts:10-26`) se reutiliza sin cambios: formato, largo de 3 a 40 y reservados (NEG-002, NEG-003). No normaliza: mayúsculas y espacios se rechazan (ADM-053).
- El cuerpo vacío o solo con campos ajenos da 400 con un error por `nombre` y otro por `slug` (ADM-053 nombra los dos campos). El `errorHandler` produce `errors[].field` con `issue.path.join(".")` (`errorHandler.ts:19-22`).
- Las pruebas afirman la presencia del campo en `errors`, no la cantidad exacta de errores: la CI usa Zod 4.6.7 y el entorno local 4.4.3, y su informe de errores anidados difiere (bitácora, lección del 2026-12-18).

**Respuesta** (`GET` 200 y `PATCH` 200):

```ts
export interface NegocioDelDueno {
  nombre: string;
  slug: string;
  /** Slugs anteriores vigentes, de la más antigua a la más reciente (ADM-052). */
  direccionesAnteriores: string[];
}
```

Sin `id`, `activo`, política, datos del dueño ni estado de Mercado Pago (ADM-052). Errores: 400 de Zod; 409 `detail` "Esa dirección ya está en uso." (ConflictError, un solo mensaje para vigente y alias ajenos, activo o inactivo); 401 y 403 de `soloDueno`.

**Alternativa descartada**: un error del objeto con `path: []` (campo vacío): el frontend no podría ubicarlo junto a un campo y la spec nombra `nombre` y `slug`.

### D8. Verificación de "Con pago en línea" (pedida por la propuesta) y regla recomendada

**Hechos verificados**:

- La API admite `PENDING` a `CONFIRMED` por `PATCH /bookings/admin/:id/status` (`booking.service.ts:46-47`, `updateBookingStatus` en `:360-409`); la transición solo cambia `status` (`:388-391`) y no toca `paymentMethod` ni los pagos.
- **El panel no ofrece esa transición**: el único envío de `CONFIRMED` es "Desmarcar jugado" sobre una `COMPLETED` (`AdminDashboard.tsx:1476-1482`, con `jugado` nulo para `PENDING` en `:1467-1473`); las otras llamadas al cambio de estado son la cancelación (`:1013-1023`, `:1484-1486`). Solo un dueño con su token y una herramienta HTTP puede confirmar a mano una `PENDING`.
- El webhook, al acreditar un pago válido, pasa `PENDING` a `CONFIRMED` **y fija `paymentMethod` en `MERCADOPAGO`** (`payment.service.ts:586-596`); sobre una `CONFIRMED` también lo fija (`:597-603`); la reactivación de una `EXPIRED` pagada, igual (`:706-714`). Sobre una `COMPLETED` registra el pago sin tocar `paymentMethod` (`:613-616`).
- La reserva del jugador nace sin `paymentMethod` explícito: queda el valor por defecto `CASH` (`booking.service.ts:192`, `schema.prisma:264`), con `depositAmount` según la política (`:194`). Las cargas del dueño nacen `CONFIRMED` con `depositAmount` nulo (`:533-546`).
- "Mis reservas" solo lista reservas con `userId` del jugador (`booking.service.ts:205-216`): las de invitado (sin cuenta) nunca aparecen, así que el caso "invitado con seña" no aplica a este filtro. Las cargas manuales del dueño aparecen en su propia lista (mismo `userId`), con `depositAmount` nulo.
- La vista del jugador ya expone `status`, `depositAmount` y `paymentMethod` (`vistaJugador.ts:24-42`, `:58-61`).

**Casos con `CONFIRMED` o `COMPLETED`, `depositAmount` no nulo y sin pago acreditado**: solo la confirmación manual por la API (más su paso a `COMPLETED` por "Marcar como jugado"). Con el criterio de la decisión 2 esas reservas se mostrarían como "Con pago en línea" aunque nadie pagó.

**Regla recomendada (más segura, con datos que ya llegan)**: `status` en `CONFIRMED` o `COMPLETED`, `depositAmount !== null` **y `paymentMethod === "MERCADOPAGO"`**. Excluye la confirmación manual (queda `CASH`). Su único falso negativo es un pago que llega cuando la reserva ya está `COMPLETED` (`payment.service.ts:613-616`), lo que exige haberla confirmado antes a mano: el mismo caso excluido. No toca la vista del jugador ni RES-001.

**Estado: RESUELTO el 2026-12-18.** El usuario aceptó la regla recomendada (exigir además `paymentMethod === "MERCADOPAGO"`) y la delta de `reservas` ya la recoge (RES-046, su tabla, el escenario "Confirmación sin pago acreditado" y la observación). Antes era un ajuste del criterio de la decisión firme 2 que contradecía el texto de RES-046 ("Estado `CONFIRMED` o `COMPLETED` con `depositAmount` no nulo") y su escenario "Con pago en línea" (ver "Desvíos y contradicciones", punto 1). La función pura de D15 aísla la condición en un solo lugar (`tienePagoEnLinea`), así que adoptar cualquiera de las dos reglas cambia una línea.

**Alternativa descartada**: un campo derivado "pagada" en la vista del jugador (exige tocar RES-001 y PAG-032, fuera del alcance por la decisión 2).

### D9. Frontend: tipos y acceso a la API

- `frontend/src/types/index.ts`: `NegocioVisible = Pick<NegocioPublico, "nombre" | "slug">` (junto a `NegocioPublico`, líneas 50-54) y `NegocioDelDueno extends NegocioVisible { direccionesAnteriores: string[] }`.
- `frontend/src/api/negocios.ts` (nuevo): `consultarNegocioPublico(slug)` (`GET /negocios/:slug` con `encodeURIComponent`, como `BookingsPage.tsx:179`), `consultarNegocioDelDueno()` (`GET /admin/negocio`) y `editarNegocioDelDueno(cambios)` (`PATCH /admin/negocio`), sobre el cliente `api` (`frontend/src/api/axios.ts`), que agrega el token y renueva la sesión ante un 401.

### D10. `NegocioProvider`: estado, fuentes y sin `setState` síncrono en efectos

**Elección**: tres archivos, como `AuthContext.tsx`, `authContextDef.ts` y `useAuth.ts` (regla `react-refresh`: un archivo de componente solo exporta componentes):

- `frontend/src/context/negocioContextDef.ts`: `NegocioContext = createContext<NegocioContextType | undefined>(undefined)` y la interfaz.
- `frontend/src/context/useNegocio.ts`: hook que lanza si falta el proveedor (como `useAuth.ts:4-10`).
- `frontend/src/context/NegocioContext.tsx`: `NegocioProvider`.

```ts
export interface NegocioContextType {
  /** Lo que muestra la barra; `null` = marca "ReservaCanchas" (NEG-029). */
  negocioMostrado: NegocioVisible | null;
  /** Destino de "Turnos Disponibles", del logo y de `/`; `null` mientras no se puede decidir (NEG-032). */
  destinoTurnos: string | null;
  negocioDelDueno: EstadoNegocioDelDueno; // { estado: "inactivo" | "cargando" | "error" } | { estado: "listo"; datos: NegocioDelDueno }
  recargarNegocioDelDueno: () => void;
  actualizarNegocioDelDueno: (datos: NegocioDelDueno) => void;
  /** Cada página informa su negocio para su ruta; `null` = inexistente o inactivo. */
  informarNegocioDeLaPantalla: (ruta: string, negocio: NegocioVisible | null) => void;
}
```

Montaje (`App.tsx:13-49`): `AuthProvider` > `BrowserRouter` > `NegocioProvider` > el `div` con `Navbar` y `Routes`. El proveedor necesita `useAuth` y `useLocation`, así que va dentro de los dos.

Estado interno, siempre "dato con su clave" para derivar en el render y no reiniciar estado dentro de un efecto (AGENTS.md, "Efectos secundarios"):

| Estado | Forma | Derivación |
|---|---|---|
| Negocio de la pantalla | `{ ruta, negocio } \| null` | vale solo si `ruta === location.pathname` |
| Slug recordado | `string \| null`, inicial `leerUltimoNegocio()` (D11) | — |
| Verificación del recordado | `{ slug, resultado: NegocioVisible \| "errorDeRed" } \| null` | "verificando" si `slug !== slugRecordado` |
| Negocio del dueño | `{ idUsuario, version, resultado: NegocioDelDueno \| "error" } \| null` y `version` | "cargando" si `idUsuario !== user.id` o `version` distinta; "inactivo" si el rol no es `DUENO` |

Efectos (todos actualizan estado solo en la continuación de una promesa, con la bandera `vivo` del patrón de `SeccionPoliticaCobro.tsx:68-95`):

- **Verificación del recordado** (dependencias: `slugRecordado` y la verificación): si hay slug y no está verificado, `consultarNegocioPublico`. Con 200: guarda el slug de la respuesta (puede ser el vigente de un alias), fija la verificación con ese slug y actualiza `slugRecordado` (NEG-030, "Slug recordado que pasó a ser alias"). Con 404: `olvidarUltimoNegocio()` y `slugRecordado = null` (NEG-030, "Negocio recordado que ya no existe"). Con otro error: `"errorDeRed"` (se conserva el slug; no se olvida por una caída de red).
- **Negocio del dueño** (dependencias: `user?.id`, `user?.role`, `version`): solo con rol `DUENO`, `consultarNegocioDelDueno`. `recargarNegocioDelDueno` incrementa `version`; `actualizarNegocioDelDueno` fija el resultado con la clave vigente (ADM-055: la barra cambia sin recargar).
- **Título del documento** (dependencia: el nombre mostrado): `document.title = tituloDelDocumento(negocioMostrado)` (D14). Escribe en el DOM, no llama a `setState`.

`informarNegocioDeLaPantalla` es estable (`useCallback` sin dependencias, actualizaciones funcionales) y no actualiza si la ruta y el negocio no cambiaron, porque `BookingsPage` informa en cada carga (su efecto se repite con cada fecha, `BookingsPage.tsx:229`). Con un negocio no nulo guarda el slug en `localStorage`, fija `slugRecordado` y la verificación (no repite la consulta).

Cerrar sesión no toca nada de esto: el negocio del dueño queda ignorado porque la clave es el `user.id` (D12) y el recordado sigue (NEG-030).

**Alternativas descartadas**: que la `Navbar` lea `:slug` (está fuera de `<Routes>`, `App.tsx:18`); agregar el negocio al `user` del login (cambia `autenticacion`, fuera del alcance); un estado global externo (no hay librería y no hace falta).

### D11. Último negocio visitado en el navegador

**Elección**: `frontend/src/utils/ultimoNegocio.ts` con `leerUltimoNegocio(): string | null`, `guardarUltimoNegocio(slug)` y `olvidarUltimoNegocio()`, sobre la clave `localStorage` **`ultimoNegocio`** con el slug como texto plano. Cada función atrapa la excepción de `localStorage` (modo privado o almacenamiento bloqueado) y se comporta como "sin negocio recordado".

- Se guarda solo el slug y el nombre se vuelve a pedir (supuesto i, NEG-030): un nombre guardado quedaría desactualizado.
- `limpiarSesion` borra solo `token`, `refreshToken` y `user` (`frontend/src/api/sesion.ts:23`, `:63`): cerrar sesión no lo olvida, sin cambios en `sesion.ts` (NEG-030, "Cerrar sesión").
- Se actualiza solo desde `informarNegocioDeLaPantalla` con un negocio existente (`/:slug` y `/reserva/:codigo`) y se olvida solo con un 404 de su verificación. La página de un negocio inexistente informa `null` y no lo toca (NEG-030).
- Validación al leer: si el texto no cumple el formato de slug (3 a 40 caracteres de `[a-z0-9-]`), se trata como ausente (protege contra un valor alterado a mano; el servidor igual respondería 404).

**Alternativa descartada**: guardar `{ slug, nombre }` en JSON para mostrar algo antes de la verificación: muestra un nombre posiblemente viejo, lo que NEG-029 prohíbe ("ninguna pantalla muestra el anterior").

### D12. Cómo fija cada pantalla su negocio (precedencia de NEG-029)

Utilidad pura `frontend/src/utils/negocioActual.ts`:

```ts
export type Pantalla =
  | { tipo: "negocio"; slug: string }   // /:slug
  | { tipo: "reserva" }                 // /reserva/:codigo
  | { tipo: "panel" }                   // /admin
  | { tipo: "otra" };                   // /, /login, /registro, /mis-reservas y el resto

export const pantallaDeRuta = (pathname: string): Pantalla => { /* ... */ };

export const negocioAMostrar = (entrada: {
  pantalla: Pantalla;
  rol: Rol | null;
  negocioDeLaPantalla: NegocioVisible | null | undefined; // undefined = la página todavía no informó
  negocioDelDueno: NegocioVisible | null;                 // solo con estado "listo"
  recordado: NegocioVisible | null;                       // solo verificado
}): NegocioVisible | null => { /* ... */ };
```

`pantallaDeRuta` replica las rutas fijas de `App.tsx:21-43` ("login", "registro", "mis-reservas", "admin" y el prefijo "reserva/"); un único segmento que no es fijo es `negocio`. Debe mantenerse junto a `App.tsx` (comentario en ambos).

| Pantalla | Regla | Fuente del nombre |
|---|---|---|
| `/:slug` | El de la página para cualquier rol; `null` informado = marca | `BookingsPage` informa `nombre` y `slug` de `GET /negocios/:slug`. Mientras no informó: el recordado si su slug es el de la URL; si no, la marca |
| `/reserva/:codigo` | El de la reserva | `ReservaInvitadoPage`: la vista trae solo `negocio.slug` (`types/index.ts:304`); un efecto propio, con dependencia en ese slug, llama a `consultarNegocioPublico` e informa `{ nombre, slug }` (o `null` ante 404) para `location.pathname` |
| `/admin` | El del dueño | `negocioDelDueno` (`GET /admin/negocio`); mientras carga, la marca |
| Demás | `DUENO`: el suyo; `SUPER_ADMIN`: marca; visitante y `JUGADOR`: recordado verificado o marca | Contexto |

- La ruta informada por `BookingsPage` es `/${slugVigente}` (D13): durante el instante en que la URL todavía es la dirección anterior, la barra muestra la marca o el recordado.
- En `/:slug` de un negocio inexistente la barra muestra la marca para cualquier rol (NEG-029, "Página de un negocio inexistente"); se aceptó el default de la fase de specs.
- La página del negocio muestra el nombre en su contenido: una línea con el nombre sobre el título "Turnos Disponibles" (`BookingsPage.tsx:398-405`). Cambio mínimo: el título y el texto de ayuda se conservan.

### D13. `BookingsPage`: nombre, redirección desde una dirección anterior e informe al contexto

**Elección**, dentro de `loadData` (`BookingsPage.tsx:171-222`), después del `await` de la línea 178:

- El estado `politica` (línea 144) pasa a `negocio: NegocioPublico | null`; la política se deriva (`negocio?.politicaCobro ?? null`), sin cambiar `ACCION_SEGUN_POLITICA` ni su uso.
- Si `negocioRes.data.slug !== slug`: `navigate(\`/${encodeURIComponent(negocioRes.data.slug)}\`, { replace: true })` y retorno temprano; el efecto vuelve a correr con el slug vigente (`[slug, selectedDate, refreshKey]`, línea 229). `useNavigate` ya está importado (líneas 11, 138). La API no responde 301 (NEG-031). Con la URL vigente no navega.
- Con la URL vigente: `informarNegocioDeLaPantalla(\`/${slug}\`, { nombre, slug })`.
- En el 404 (líneas 211-213): `informarNegocioDeLaPantalla(location.pathname, null)` (marca; el recordado no cambia). La URL de una dirección descartada sigue igual (NEG-031, "Dirección descartada").
- El efecto suma `informarNegocioDeLaPantalla` a sus dependencias (estable, D10). La navegación y el informe ocurren en la continuación del `await`: no hay `setState` síncrono en el cuerpo del efecto.

**Alternativa descartada**: redirigir desde el contexto o desde un componente aparte: la página ya pide el negocio y es la única que conoce la URL con la que se abrió.

### D14. Raíz `/`, "Turnos Disponibles" y `<title>`

**Destino (NEG-032)**, en `negocioActual.ts`:

```ts
export const destinoDeTurnos = (entrada: {
  rol: Rol | null;
  negocioDelDueno: EstadoNegocioDelDueno;
  recordado: EstadoRecordado; // "sin" | "verificando" | { verificado } | { errorDeRed, slug }
}): string | null => { /* ... */ };
```

- `DUENO`: con su negocio cargado, `/${slug}`; mientras carga, `null`; si la consulta falló, sigue con la regla de los demás.
- Los demás (incluido el `SUPER_ADMIN`, que NEG-032 no excluye): verificado, `/${slug}`; error de red, `/${slugGuardado}`; verificando, `null`; sin recordado, `/principal`.
- La `Navbar` usa `destinoTurnos ?? "/"` en el logo y en "Turnos Disponibles" (hoy fijos en `/`, `Navbar.tsx:30` y `:40`).
- `App.tsx:21` pasa a `<Route path="/" element={<RaizDelSitio />} />`: `frontend/src/components/RaizDelSitio.tsx` muestra el indicador de carga de `ProtectedRoute.tsx:19-23` mientras el destino es `null` y luego `<Navigate to={destino} replace />`. Con el destino `null`, `/` espera la verificación del recordado o el negocio del dueño, así un recordado muerto nunca lleva a "Negocio no encontrado" desde la raíz.
- El comodín `*` (`App.tsx:43`) sigue redirigiendo a `/`.

**Título (NEG-033)**: `tituloDelDocumento(negocio) = negocio ? \`${negocio.nombre} · Reservas\` : "ReservaCanchas"`, aplicado por el efecto del proveedor (D10) con `document.title`. `frontend/index.html:7` pasa de `sports-booking-client` a `ReservaCanchas` (título antes de que cargue React).

**Alternativa descartada para el título**: renderizar `<title>` dentro de un componente (React 19 lo eleva al `<head>`). Sin verificar con Context7 si el `<title>` estático de `index.html` queda antes del elevado; si así fuera, `document.title` seguiría devolviendo el estático (el navegador toma el primer `<title>`). El efecto con `document.title` no depende de ese detalle y no viola la regla del proyecto (no hay `setState`). Si Context7 confirma el comportamiento, se puede migrar en el N.º 17 sin tocar las specs.

### D15. Filtro de "Mis reservas" (utilidad pura)

**Elección**: `frontend/src/utils/filtroMisReservas.ts` (el nombre `filtroReservas.ts` ya es del dueño, exploración, "Mis reservas"):

```ts
export type FiltroEstado = "TODAS" | "CONFIRMADAS" | "PENDIENTES" | "CANCELADAS" | "CON_PAGO_EN_LINEA";

export const OPCIONES_FILTRO_ESTADO: ReadonlyArray<{ valor: FiltroEstado; rotulo: string }> = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "CONFIRMADAS", rotulo: "Confirmadas" },
  { valor: "PENDIENTES", rotulo: "Pendientes" },
  { valor: "CANCELADAS", rotulo: "Canceladas" },
  { valor: "CON_PAGO_EN_LINEA", rotulo: "Con pago en línea" },
];

type ReservaFiltrable = Pick<VistaReservaJugador, "status" | "depositAmount" | "paymentMethod" | "startTime">;

/** Única condición de cobro (D8). */
export const tienePagoEnLinea = (r: ReservaFiltrable): boolean => /* D8 */;
export const cumpleFiltroEstado = (r: ReservaFiltrable, filtro: FiltroEstado): boolean => /* RES-046 */;
/** Día de la reserva: primeros 10 caracteres de startTime, hora del negocio con rótulo UTC (AGENTS.md). */
export const diaDeLaReserva = (startTime: string): string => startTime.slice(0, 10);
export const filtrarMisReservas = <T extends ReservaFiltrable>(reservas: T[], filtro: FiltroEstado, dia: string | null): T[] => /* Y lógico */;
/** "YYYY-MM-DD" a "DD/MM/AAAA" por partición del texto, sin Date. */
export const diaParaMostrar = (dia: string): string => /* ... */;
/** Mensajes de RES-048 para una combinación sin resultados. */
export const mensajeSinResultados = (filtro: FiltroEstado, dia: string | null): string => /* ... */;
```

- Composición de RES-046: "Confirmadas" = `CONFIRMED` o `COMPLETED`; "Pendientes" = `PENDING`; "Canceladas" = `CANCELLED` o `EXPIRED`. El estado es el efectivo que informa el servidor al cargar (`vistaJugador.ts:60`), el mismo que ya usa el rótulo de cada tarjeta (`MyBookingsPage.tsx:207-209`): una `PENDING` que vence con la página abierta sigue en "Pendientes" hasta recargar, como su rótulo hoy (comportamiento vigente, sin cambio).
- Mensajes: "No hay reservas «<rótulo>» para el <DD/MM/AAAA>.", "No hay reservas «<rótulo>»." y "No hay reservas para el <DD/MM/AAAA>." (RES-048).
- La página filtra en el render sobre el estado `bookings`: cancelar (que hoy actualiza `status` en `:91-95`) reaplica el filtro solo (RES-021).

### D16. `MyBookingsPage`: controles, estados vacíos y error de carga

**Elección** (`frontend/src/pages/MyBookingsPage.tsx`):

- Estado nuevo: `filtro: FiltroEstado` ("TODAS"), `dia: string` ("") y `cargaFallida: boolean`. El filtro no se guarda en la URL ni en el navegador (RES-046, RES-047).
- Selector: grupo de botones con `role="group"`, `aria-label="Filtrar por estado"` y `aria-pressed`, como `FiltroReservas.tsx:47`; cada botón con `min-h-11` y envoltura en varias líneas (`flex-wrap`) para 320 px.
- Día: `CampoFecha` con `valor={dia}` y la propiedad nueva `permitirVacio` (D16a); "Quitar fecha" visible solo con una fecha.
- Hoy el error de carga y el de cancelar comparten `errorMessage` (`:47`, `:64`, `:98-104`) y, con la carga fallida, la lista vacía muestra además "Aún no tenés turnos reservados." (`:166-169`). Con `cargaFallida` la página muestra solo el aviso "No se pudieron cargar tus reservas." (RES-048). Casos: sin reservas y sin error, el mensaje vigente sin filtros; con reservas y ninguna que cumpla, `mensajeSinResultados` con los filtros visibles.
- Las tarjetas, sus acciones (pagar, cancelar) y sus rótulos no cambian (`:172-288`).

**D16a. `CampoFecha` con fecha vacía**: hoy ignora el valor vacío para conservar la última fecha (`CampoFecha.tsx:47-51`, corrección de la grilla del panel), lo que contradice "Un campo de fecha vaciado a mano equivale a quitarla" (RES-047). Se agrega `permitirVacio?: boolean` (por defecto falso): con verdadero, emite `""`. Los usos actuales (`BookingsPage.tsx:410-414` y el panel) no cambian. Consecuencia aceptada: escribir una fecha a medias con el teclado también emite `""` y quita el filtro de día hasta completarla.

### D17. `Navbar` responsive y opciones por rol

**Opciones (ADM-057)**, utilidad pura `frontend/src/utils/opcionesNavegacion.ts`:

```ts
export type OpcionNavegacion = "turnos" | "misReservas" | "panel" | "usuario" | "cerrarSesion" | "crearCuenta" | "iniciarSesion";
export const opcionesDeNavegacion = (rol: Rol | null): OpcionNavegacion[] =>
  rol === null ? ["turnos", "crearCuenta", "iniciarSesion"]
  : rol === "SUPER_ADMIN" ? ["turnos", "cerrarSesion"]
  : rol === "DUENO" ? ["turnos", "misReservas", "panel", "usuario", "cerrarSesion"]
  : ["turnos", "misReservas", "usuario", "cerrarSesion"];
```

- La barra en línea (desde `md`) y el panel del menú recorren la misma lista. Cambio visible en escritorio: el `SUPER_ADMIN` deja de ver "Mis Reservas" (`Navbar.tsx:46`) y su nombre (`:66-69`), como pide ADM-057.
- Posición de "Panel Canchero" para el `DUENO`: entre "Mis Reservas" y el nombre, como hoy en escritorio (`Navbar.tsx:46-63`); ADM-057 no fija la posición (ver "Desvíos", punto 4).

**Estructura**: una fila `flex items-center justify-between gap-3 min-h-16`: a la izquierda el enlace con el nombre (`min-w-0 flex-1`, el texto con `truncate`, ícono `Calendar` con `shrink-0`; hoy `Navbar.tsx:29-35`), a la derecha la barra en línea (`hidden md:flex`) y el botón del menú (`md:hidden`, `shrink-0`, `min-h-11 min-w-11`). Sin `flex-wrap` (hoy `Navbar.tsx:27`): una sola línea a 320, 360 y 412 px con nombres largos (ADM-056).

**Panel**: `<div id="menu-navegacion" hidden={!abierto} className="md:hidden">` debajo de la fila, con una lista de enlaces y botones de `min-h-11` (44 px), sin `role="menu"`. El atributo `hidden` va en la raíz sin clase de `display`, para que una utilidad de Tailwind no lo pise; la disposición en columna va en un contenedor interno. Sin animación del panel (ADM-056 solo exige que cualquier animación sea `motion-safe`); las transiciones de color de las opciones nuevas usan `motion-safe:transition-colors`.

**Iconos**: `Menu` y `X` de `lucide-react` (ya instalado, `frontend/package.json:15`; `X` ya se usa en `BookingsPage.tsx:9`). Verificar `Menu` contra los tipos instalados al aplicar, como se hizo con `ChartColumn` (bitácora del 2026-12-14).

### D18. Comportamiento del menú disclosure y prioridad del `Esc`

**Estado abierto derivado de la ubicación**: `const [abiertoEn, setAbiertoEn] = useState<string | null>(null); const abierto = abiertoEn === location.key;`. Abrir guarda `location.key`; cualquier navegación (enlace, "Atrás", redirección) cambia la clave y el panel queda cerrado sin efecto ni `setState` (ADM-056, "Cambio de ruta por otra causa"). Elegir una opción también llama a `setAbiertoEn(null)` en su `onClick`, para el caso de elegir la ruta actual. "Cerrar sesión" cierra el panel y ejecuta el `handleLogout` vigente (`Navbar.tsx:14-19`, con `startTransition`).

**Un efecto con dependencia en `abierto`**, que solo registra manejadores (los `setState` ocurren dentro de ellos, como el patrón de `AdminDashboard.tsx:460-474`) y mueve el foco (DOM):

| Evento | Registro | Acción |
|---|---|---|
| Al abrir | — | `primerElementoRef.current?.focus()` (ADM-056) |
| `keydown` `Escape` | `document`, **fase de captura** | `evento.stopPropagation()`, cerrar y `botonRef.current?.focus()` |
| `pointerdown` | `document`, fase de captura | si el destino no está dentro del panel ni del botón, cerrar sin mover el foco |
| `change` de `matchMedia("(min-width: 48rem)")` | el objeto de la consulta | si pasa a coincidir (desde `md`), cerrar (ADM-056, "Cambio de tamaño") |

- **Prioridad sobre el modo "Bloquear turnos" (ADM-058)**: el manejador del panel (`AdminDashboard.tsx:460-474`) escucha `keydown` en `document` en fase de burbuja. Detener la propagación en la fase de captura de `document` impide que el evento llegue al destino y que vuelva a `document` en la burbuja: con el menú abierto, `Esc` cierra solo el menú y la selección y el modo quedan intactos; con el menú cerrado el manejador del menú no existe y el modo se comporta como antes. No se toca `AdminDashboard.tsx`. Funciona también si el foco salió del panel con `Tab` (el menú no atrapa el foco, ADM-056). No llama a `preventDefault`, así que no interfiere con el cierre nativo de un `<dialog>`.
- **`pointerdown` y no `click`**: cierra en el inicio del toque, también en pantallas táctiles (Pointer Events), antes de que un desplazamiento lo convierta en otro gesto. No detiene la propagación: el toque afuera sigue actuando sobre lo que toca (riesgo menor anotado).
- `48rem` es el punto de corte `md` de Tailwind 4 (768 px con la fuente base de 16 px); usar rem mantiene la coincidencia con la clase `md:` (sin verificar con Context7; el proyecto usa Tailwind 4.3, `frontend/package.json:32`).
- Botón: `type="button"`, `aria-label="Abrir menú"` o "Cerrar menú" según el estado, `aria-expanded={abierto}`, `aria-controls="menu-navegacion"`. `Enter` y `Espacio` los da el botón nativo.
- Orden de `Tab`: el panel va en el DOM inmediatamente después del botón y sus opciones siguen el orden de `opcionesDeNavegacion`.

**Alternativas descartadas**: que `AdminDashboard` consulte un atributo del menú en el DOM, como ya hace con `dialog[open]` (`AdminDashboard.tsx:464`): acopla el panel con la barra; un `onKeyDown` de React en el panel con `stopPropagation`: no actúa si el foco salió del panel; `role="menu"` con flechas: no corresponde a una navegación (ADM-056).

### D19. Sección "Datos del negocio" (T4)

**Elección**: `frontend/src/components/SeccionDatosNegocio.tsx`, montada en `AdminDashboard.tsx` dentro del bloque de la pestaña "Canchas" (`:1231-1236`), antes de `SeccionPoliticaCobro`, con el mismo envoltorio `mb-10` y el mismo estilo de tarjeta (`SeccionPoliticaCobro.tsx:158`).

- **Datos**: lee `negocioDelDueno` del contexto (una sola consulta compartida con la barra); "cargando" muestra "Cargando datos del negocio..."; "error", el mensaje y un botón "Reintentar" (`recargarNegocioDelDueno`).
- **Borrador**: `borrador: { nombre: string; slug: string } | null` (`null` = sin edición: los campos muestran los datos del contexto). Al guardar con éxito vuelve a `null` y los campos reflejan lo guardado (nombre recortado incluido) sin copiar props a estado dentro de un efecto.
- **Cambios**: el nombre cambia si `nombre.trim() !== vigente.nombre`; el slug, si `slug !== vigente.slug` (sin normalizar, como el backend). "Guardar" deshabilitado sin cambios o mientras guarda. El `PATCH` lleva solo los campos cambiados (ADM-055).
- **Vista previa**: `${window.location.origin}/${slug}`.
- **Avisos** (utilidad pura en el mismo archivo de utilidades del panel, `frontend/src/utils/datosNegocio.ts`): `avisosDeDireccion(vigente, escrita, anteriores)` devuelve el aviso del alias "La dirección anterior /<vigente> seguirá funcionando y llevará a la nueva.", o, si la escrita es una dirección anterior propia, "La dirección /<escrita> vuelve a ser la vigente y /<vigente> pasa a ser una dirección anterior."; más "La dirección /<más antigua> dejará de funcionar." solo si hay 5 anteriores y no es una reactivación. Sin aviso si la dirección no cambia o está vacía.
- **Errores**: 400, cada `errors[]` con `field` `nombre` o `slug` junto a "Nombre" o "Dirección" (con `role="alert"`); 409, "Esa dirección ya está en uso." junto a "Dirección"; otro, `mensajeDeError(err, "No se pudieron guardar los datos del negocio.")` (`frontend/src/utils/mensajeDeError.ts:13-31`, que usa `detail` o `message`). Se conserva lo escrito y no se llama a `actualizarNegocioDelDueno`.
- **Éxito**: "Datos del negocio actualizados.", `actualizarNegocioDelDueno(res.data)` (barra, título y lista de direcciones sin recargar).
- Sin diálogo de confirmación al cambiar la dirección: el aviso es visible antes de guardar (default de las specs, aceptado: ADM-055 pide "avisar antes de guardar", no confirmar).

**Alternativa descartada**: que la sección haga su propio `GET /admin/negocio`: dos fuentes del mismo dato que pueden divergir (la barra mostraría un nombre distinto del formulario).

### D20. Defaults de la fase de specs: aceptados

| Default | Decisión | Motivo |
|---|---|---|
| `direccionesAnteriores` en el `GET` | Aceptado (D7) | La sección necesita la más antigua para el aviso del tope y la lista para detectar la reactivación |
| `DUENO`: su negocio para "Turnos Disponibles"; los demás, el último visitado y si no hay, `/principal` | Aceptado (D14) | NEG-032 y supuesto j |
| Cerrar sesión no borra el último negocio | Aceptado (D11) | NEG-030; sin cambios en `sesion.ts` |
| En `/:slug` manda el negocio de la página para todos los roles | Aceptado (D12) | Supuesto i; evita mostrar el negocio propio sobre una grilla ajena |
| `SUPER_ADMIN` ve la marca | Aceptado (D12, D17) | NEG-009 y decisión 3 |
| Página de un negocio inexistente muestra "ReservaCanchas" | Aceptado (D12, D13) | NEG-029 regla 1 |
| Sin diálogo al cambiar la dirección | Aceptado (D19) | ADM-055 solo pide el aviso visible |

### D21. Tramos, tamaño, orden y verificación

Comandos (desde `backend/`: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`, `npx.cmd prisma migrate deploy` sobre `reservas_prueba`, semilla recargada y `npm.cmd test` con `DATABASE_URL_PRUEBA` definida; desde `frontend/`: `npm.cmd run lint` y `npm.cmd run build`). Las pruebas con base nuevas se agregan a `backend/tests/clasificacion/archivosConBase.ts` (`vitest.config.ts:3-6`).

| Tramo | Contenido | Archivos | Depende de | Specs | Líneas estimadas |
|---|---|---|---|---|---|
| T1a | Migración y modelo (D1), `conBloqueoDeSlugs` y `slugOcupadoPorOtro` (D2, D3), alta con bloqueo y alias ajenos (D3), resolutor (D4) | `schema.prisma`, migración, `negocios/direcciones.ts`, `negocio.service.ts`, `tests/migracionDireccionesAnteriores.test.ts`, `tests/resolutorNegocio.test.ts`, `tests/negociosPorSlug.test.ts`, `tests/altaNegocio.test.ts`, `archivosConBase.ts` | — | NEG-004, NEG-005, NEG-006, NEG-007 (alta), NEG-025 (base), NEG-028 | ~350-450 (real probable 450-700) |
| T1b | DTO (D7), `GET` y `PATCH /admin/negocio` (D5, D6), concurrencia | `negocio.dto.ts`, `negocio.service.ts`, `negocio.controller.ts`, `direcciones.ts`, `admin/admin.routes.ts`, `tests/slugNegocio.test.ts`, `tests/edicionNegocio.test.ts`, `tests/concurrenciaSlugs.test.ts`, `archivosConBase.ts` | T1a | ADM-052 a ADM-054, NEG-008, NEG-025 (cruce), NEG-026, NEG-027, NEG-028 (cambio) | ~450-600 (real probable 600-900) |
| T2a | Tipos y API (D9), contexto (D10), recordado (D11), precedencia (D12), `BookingsPage` y `ReservaInvitadoPage` (D13), raíz y título (D14); la `Navbar` muestra el nombre y usa el destino, todavía sin menú | `types/index.ts`, `api/negocios.ts`, `context/negocioContextDef.ts`, `context/useNegocio.ts`, `context/NegocioContext.tsx`, `utils/ultimoNegocio.ts`, `utils/negocioActual.ts`, `components/RaizDelSitio.tsx`, `App.tsx`, `index.html`, `pages/BookingsPage.tsx`, `pages/ReservaInvitadoPage.tsx`, `components/Navbar.tsx` | T1a | NEG-029 a NEG-033, ADM-009 (nombre) | ~380-480 |
| T2b | Menú responsive, opciones por rol y prioridad del `Esc` (D17, D18) | `utils/opcionesNavegacion.ts`, `components/Navbar.tsx` | T2a | ADM-009, ADM-056 a ADM-058 | ~250-330 |
| T4 | Sección "Datos del negocio" (D19) | `components/SeccionDatosNegocio.tsx`, `utils/datosNegocio.ts`, `pages/AdminDashboard.tsx` | T1b, T2a | ADM-010, ADM-055, NEG-033 (escenario del panel) | ~280-360 |
| T3 | Filtro de "Mis reservas" (D15, D16) | `utils/filtroMisReservas.ts`, `components/CampoFecha.tsx`, `pages/MyBookingsPage.tsx` | — | RES-021, RES-046 a RES-048 | ~250-330 |
| Cierre | Guiones G1 a G5, verificación final, glosario, skill `dominio-reservas`, fusión de specs con el puente de formato y archivo | documentos | todos | — | solo documentos |
| Total | | | | | ~1.960-2.550 (real probable mayor por T1a y T1b) |

- **Partición respecto de la propuesta**: T1 se parte en T1a (modelo, resolución y alta, sin rutas nuevas) y T1b (edición del dueño); T2 en T2a (contexto y nombre) y T2b (menú). T1a se puede verificar solo: las direcciones anteriores de sus pruebas se cargan por SQL.
- **Dónde es probable `size:exception`**: T1b es el más pesado (las pruebas con base de ADM-053, NEG-026 y NEG-027 suman unas 40 combinaciones). Corte previsto si pasa de 400 al medir: T1b1 (DTO, `GET` y `PATCH` del nombre y del slug sin reactivación ni tope, con 400, 409, 403 y aislamiento) y T1b2 (reactivación, tope, falla a mitad y concurrencia). T1a también puede pasar de 400 por `negociosPorSlug` y `altaNegocio`. No se decide aquí: si al medir antes del commit pasa de 400, detenerse y consultar al usuario (corte o `size:exception`), como en el N.º 15.
- **Orden**: T1a, T1b, T2a, T2b, T4, T3 (T3 es independiente y puede adelantarse). T2a necesita T1a solo para que una dirección anterior resuelva al probar la redirección; T4 necesita las rutas de T1b y el contexto de T2a.
- **TDD estricto en el backend** (RED observado antes del código):

| Tramo | RED |
|---|---|
| T1a | `migrate deploy` limpio sobre `reservas_prueba` (comprobación, no RED); migración: dirección repetida y de negocio inexistente rechazadas, borrado del negocio en cascada, `principal` sin direcciones y columnas de `negocios` sin cambios; resolutor unitario con `OR` (falla la expectativa de `resolutorNegocio.test.ts:46`); con base: catálogo, disponibilidad y reserva de invitado por una dirección anterior dentro del negocio, `GET /negocios/<anterior>` con el slug vigente y sin campo de direcciones, dirección de un negocio inactivo con el mismo 404 y cuerpo que un slug inexistente; alta con la dirección anterior de otro negocio (activo e inactivo) → 409 sin negocio ni dueño |
| T1b | DTO: cuerpo vacío y solo `activo` → `nombre` y `slug`; nombre de 1 carácter, solo espacios y 151 → `nombre`; 2 y 150 con espacios → válido y recortado; slugs "Cancha Norte", "ab", "-norte", "norte--2", 41 caracteres, "admin" y "mis-reservas" → `slug`; claves ajenas descartadas. Con base: todos los escenarios de ADM-052 a ADM-054 y de NEG-026 a NEG-028 (cambio), NEG-008 (403), NEG-025 ("Un slug no es vigente de uno y anterior de otro"). 401 y 403 no cuentan como RED (los da `soloDueno` antes de que exista la ruta, hallazgo de `politica-cobro`) |

- **Frontend sin pruebas automáticas** (hasta `calidad-ci`): lint y build por tramo y los guiones de abajo. Las utilidades puras (`negocioActual.ts`, `opcionesNavegacion.ts`, `ultimoNegocio.ts`, `filtroMisReservas.ts`, `datosNegocio.ts`) quedan listas para `calidad-ci` (N.º 23).

## Flujo de datos

```
Backend
───────
GET /negocios/:slug ─▶ crearResolverNegocio ─▶ esSlugValido (404 sin base)
                       ─▶ resolverPorSlug: negocio activo con slug = X  OR  dirección anterior = X
                       ◀── { nombre, slug vigente, politicaCobro }   (404 genérico si no hay)

PATCH /admin/negocio ─▶ soloDueno (401/403, negocio del token) ─▶ edicionNegocioSchema (400)
   ─▶ conBloqueoDeSlugs: lock(5, 0) ─▶ relee negocio y direcciones
        ├─ slug = vigente o ausente ─▶ solo nombre
        ├─ slug = dirección propia ─▶ borra dirección ─▶ vigente = slug ─▶ dirección = vigente anterior
        └─ slug nuevo ─▶ slugOcupadoPorOtro (409) ─▶ vigente = slug ─▶ dirección = vigente anterior ─▶ tope 5
   ◀── { nombre, slug, direccionesAnteriores }   (P2002 ─▶ 409)

POST /plataforma/negocios ─▶ Zod ─▶ hash ─▶ conBloqueoDeSlugs ─▶ slugOcupadoPorOtro (409) ─▶ negocio + dueño

Frontend
────────
BookingsPage (/:slug) ─▶ GET /negocios/:slug ─▶ slug distinto ─▶ navigate(/vigente, replace)
                                             └▶ informar(/slug, {nombre, slug}) ─▶ localStorage "ultimoNegocio"
ReservaInvitadoPage ─▶ vista.negocio.slug ─▶ GET /negocios/:slug ─▶ informar(pathname, {nombre, slug})
NegocioProvider ─▶ recordado: GET /negocios/:slug (404 ─▶ olvidar)
                ─▶ DUENO: GET /admin/negocio
                ─▶ negocioAMostrar(pantalla, rol, ...) ─▶ Navbar (nombre) y document.title
                ─▶ destinoDeTurnos(...) ─▶ logo, "Turnos Disponibles", RaizDelSitio (/)
SeccionDatosNegocio ─▶ PATCH /admin/negocio ─▶ actualizarNegocioDelDueno ─▶ Navbar y título
MyBookingsPage ─▶ GET /bookings/my-bookings (una vez) ─▶ filtrarMisReservas(filtro, día) en el render
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/prisma/schema.prisma` | Modificar | T1a | Modelo `DireccionAnteriorNegocio` y relación en `Negocio` (D1) |
| `backend/prisma/migrations/<AAAAMMDD>120000_direcciones_anteriores/migration.sql` | Crear | T1a | Tabla, índices y FK (D1) |
| `backend/src/modules/negocios/direcciones.ts` | Crear | T1a, T1b | `conBloqueoDeSlugs`, `slugOcupadoPorOtro`, `TOPE_DIRECCIONES_ANTERIORES` y el descarte (D2, D3, D6) |
| `backend/src/modules/negocios/negocio.service.ts` | Modificar | T1a, T1b | `resolverPorSlug` con `OR` (D4); `crearConDueno` con bloqueo (D3); `obtenerDelDueno` y `editarDelDueno` (D6) |
| `backend/src/modules/negocios/negocio.dto.ts` | Modificar | T1b | `nombreNegocioSchema`, `edicionNegocioSchema`, `EdicionNegocioDTO` (D7) |
| `backend/src/modules/negocios/negocio.controller.ts` | Modificar | T1b | `obtenerDelDueno` y `editarDelDueno`, solo HTTP (D5) |
| `backend/src/modules/admin/admin.routes.ts` | Modificar | T1b | `GET` y `PATCH /negocio` (D5) |
| `backend/src/core/middlewares/negocio.ts`, `negocios/slug.ts`, `negocios/negocio.routes.ts`, `core/errors/unicidad.ts`, `core/types/express.d.ts` | Sin cambio | — | Se reutilizan (D4, D3) |
| `backend/tests/migracionDireccionesAnteriores.test.ts` | Crear | T1a | Prueba de migración (con base) |
| `backend/tests/resolutorNegocio.test.ts` | Modificar | T1a | `where` con `OR` y alias (unitaria) |
| `backend/tests/negociosPorSlug.test.ts`, `altaNegocio.test.ts` | Modificar | T1a | Escenarios de alias (con base) |
| `backend/tests/slugNegocio.test.ts` | Modificar | T1b | `edicionNegocioSchema` (unitaria) |
| `backend/tests/edicionNegocio.test.ts`, `concurrenciaSlugs.test.ts` | Crear | T1b | Rutas del dueño y concurrencia (con base) |
| `backend/tests/clasificacion/archivosConBase.ts` | Modificar | T1a, T1b | Registrar las pruebas con base nuevas |
| `frontend/src/types/index.ts` | Modificar | T2a | `NegocioVisible`, `NegocioDelDueno` (D9) |
| `frontend/src/api/negocios.ts` | Crear | T2a, T4 | Consultas y edición (D9) |
| `frontend/src/context/negocioContextDef.ts`, `useNegocio.ts`, `NegocioContext.tsx` | Crear | T2a | Contexto (D10) |
| `frontend/src/utils/ultimoNegocio.ts`, `negocioActual.ts` | Crear | T2a | Recordado, precedencia, destino y título (D11, D12, D14) |
| `frontend/src/components/RaizDelSitio.tsx` | Crear | T2a | Redirección de `/` (D14) |
| `frontend/src/App.tsx` | Modificar | T2a | `NegocioProvider` y `/` (D10, D14) |
| `frontend/index.html` | Modificar | T2a | `<title>ReservaCanchas</title>` (D14) |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | T2a | Nombre, redirección e informe (D13) |
| `frontend/src/pages/ReservaInvitadoPage.tsx` | Modificar | T2a | Nombre de la reserva e informe (D12) |
| `frontend/src/components/Navbar.tsx` | Modificar | T2a, T2b | Nombre y destino (T2a); fila única, menú y opciones (T2b) (D17, D18) |
| `frontend/src/utils/opcionesNavegacion.ts` | Crear | T2b | Opciones por rol (D17) |
| `frontend/src/components/SeccionDatosNegocio.tsx`, `frontend/src/utils/datosNegocio.ts` | Crear | T4 | Sección y avisos (D19) |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T4 | Montaje encima de la política (`:1231-1236`); el `Esc` del modo no cambia (D18) |
| `frontend/src/utils/filtroMisReservas.ts` | Crear | T3 | Filtro (D15) |
| `frontend/src/components/CampoFecha.tsx` | Modificar | T3 | `permitirVacio` (D16a) |
| `frontend/src/pages/MyBookingsPage.tsx` | Modificar | T3 | Controles, vacíos y `cargaFallida` (D16) |
| `frontend/src/api/sesion.ts`, `context/AuthContext.tsx`, `components/ProtectedRoute.tsx`, `components/VentanaDialogo.tsx`, `components/SeccionPoliticaCobro.tsx` | Sin cambio | — | Se reutilizan |
| Glosario y `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Cierre | "Dirección anterior", "último negocio visitado", "Con pago en línea" |

## Interfaces y contratos

| Ruta | Acceso | Respuesta |
|---|---|---|
| `GET /api/v1/negocios/:slug` | Pública | 200 `{ nombre, slug (vigente), politicaCobro }`, también por una dirección anterior de un negocio activo; 404 "Negocio no encontrado." en los demás casos (sin cambio de forma) |
| Catálogo, cancha, disponibilidad y `POST /negocios/:slug/bookings` | Pública | Igual que hoy; una dirección anterior resuelve al mismo negocio |
| `GET /api/v1/admin/negocio` | `DUENO` (negocio del token) | 200 `NegocioDelDueno`; 401; 403 |
| `PATCH /api/v1/admin/negocio` | `DUENO` | Cuerpo `{ nombre?, slug? }` (al menos uno); 200 `NegocioDelDueno`; 400 `errors[]` por `nombre` y `slug`; 409 "Esa dirección ya está en uso."; 401; 403 |
| `POST /api/v1/plataforma/negocios` | `SUPER_ADMIN` | Igual que hoy; además 409 "El slug ya está en uso." si el slug es la dirección anterior de otro negocio |

Frontend: `NegocioContextType` (D10), `Pantalla`, `negocioAMostrar`, `destinoDeTurnos`, `tituloDelDocumento` (D12, D14), `opcionesDeNavegacion` (D17), `FiltroEstado` y funciones de D15, `avisosDeDireccion` (D19); clave `localStorage` `ultimoNegocio` (D11). Sin `any`.

## Estrategia de pruebas

| Capa | Archivo | Qué se prueba | Cómo |
|---|---|---|---|
| Unitaria | `resolutorNegocio.test.ts` | D4: `where` con `OR`, alias resuelto con slug vigente, 404 sin consulta para mal formado y reservado (ya existe) | `test:unit` |
| Unitaria | `slugNegocio.test.ts` | D7: `edicionNegocioSchema` (tabla de RED de T1b) | `test:unit` |
| Con base | `migracionDireccionesAnteriores.test.ts` (patrón de `migracionBloqueoTurnos.test.ts:1-60`: SQL directo y `describe.skipIf(!DATABASE_URL_PRUEBA)`) | NEG-025: "Negocios existentes sin direcciones anteriores", "Dirección anterior repetida en la base", "Dirección anterior de un negocio inexistente"; cascada al borrar el negocio | `npm.cmd test` |
| Con base | `negociosPorSlug.test.ts` | NEG-005 ("Dirección anterior de un negocio activo", "... inactivo"), NEG-006 ("Consulta por una dirección anterior", "Nombre cambiado"), NEG-028 ("Alias de un negocio inactivo") | `npm.cmd test`; direcciones cargadas con Prisma o SQL |
| Con base | `altaNegocio.test.ts` | NEG-004 ("Slug que es dirección anterior de otro negocio"), NEG-007 (mismo escenario), NEG-028 (alta sobre la dirección de un inactivo) | `npm.cmd test` |
| Con base | `edicionNegocio.test.ts` | ADM-052 (3 escenarios), ADM-053 (14), ADM-054 (4), NEG-008 ("SUPER_ADMIN y la edición del negocio"), NEG-025 ("Un slug no es vigente de uno y anterior de otro"), NEG-026 (8; "Falla a mitad del cambio" con una dirección del vigente de A cargada por SQL a nombre de B: el `create` del alias falla con `P2002` y A queda intacto en slug, nombre y direcciones), NEG-028 (cambio a la dirección de un inactivo) | `npm.cmd test` con tokens de `ayudantes/tokens.ts:12-17` y negocios de `negociosDePrueba.ts` |
| Con base | `concurrenciaSlugs.test.ts` (patrón de `concurrenciaReservas.test.ts` y `altaNegocio.test.ts:146-154`, `Promise.all`) | NEG-027: los cuatro escenarios (dos negocios al mismo slug; alta y cambio; tomar el alias de otro mientras cambia; dos cambios del mismo negocio, ambos 200 y direcciones sin duplicar) | `npm.cmd test` |
| Con base (existentes) | Toda la suite | Sin regresiones | `npm.cmd test` con `DATABASE_URL_PRUEBA` (con solo `DATABASE_URL` parece verde sin serlo, bitácora) |
| Frontend | — | Sin pruebas automáticas | lint, build y guiones |

### Guiones en el navegador

Backend en 3101 contra `reservas_prueba` y `vite preview` compilado con `VITE_API_URL` terminado en `/api/v1` (bitácora), recompilando sin ella al terminar. Datos: dos negocios con canchas (`principal` y otro, por ejemplo `g16-norte`), un dueño por negocio, un jugador, un `SUPER_ADMIN`, un negocio inactivo con una dirección anterior, reservas del jugador en varios estados (incluidas una `CONFIRMED` con `depositAmount` y `paymentMethod` `MERCADOPAGO`, una `CONFIRMED` con `depositAmount` y `CASH`, una `COMPLETED`, una `PENDING` vigente, una vencida y una cancelada) en dos días distintos, cargadas por SQL.

- **G1 (T2a, nombre, recordado y destino)**: nombre en `/:slug`, `/reserva/:codigo`, `/login`, `/registro`, `/mis-reservas` y `/admin` para visitante, jugador, dueño y `SUPER_ADMIN`; dueño en la página de otro negocio; negocio inexistente con marca; recordado tras visitar y tras cerrar sesión (clave `ultimoNegocio` en las herramientas del navegador); recordado borrado por SQL → marca y clave olvidada; `document.title` en cada caso; "Turnos Disponibles", logo y `/` con dos negocios, con dueño y sin recordado (`/principal`).
- **G2 (T2b, menú)**: a 320, 360 y 412 px (`emulate` de chrome-devtools; `resize_page` no baja de 500 px, bitácora) con un nombre de 150 caracteres: una sola línea, sin desplazamiento horizontal (`document.documentElement.scrollWidth <= innerWidth`), botón visible; altura de botón y opciones ≥ 44 px medida con `getBoundingClientRect`; teclado: `Enter` y `Espacio` abren, foco en la primera opción, `Tab` y `Shift+Tab` en orden, `Esc` cierra y devuelve el foco; clic afuera; elegir la ruta actual y otra; "Atrás" con el panel abierto; 400 → 900 → 400 px; opciones exactas por rol (incluido el `SUPER_ADMIN` en escritorio sin "Mis Reservas"); `prefers-reduced-motion` emulado.
- **G3 (T1b y T4, edición)**: sección solo en "Canchas" y encima de la política; "Guardar" deshabilitado sin cambios; cambio de nombre (barra y título sin recargar); aviso del alias, de la reactivación y del tope con 5 direcciones cargadas por SQL; 400 por "Cancha Norte", 409 por un slug vivo y por la dirección de otro negocio con el nombre sin guardar; 500 forzado (backend detenido) con lo escrito conservado; redirección con `replace` desde la dirección anterior (el historial no vuelve a ella); volver a un slug propio; sexto cambio y `/d1` con "Negocio no encontrado".
- **G4 (T3, filtros y regresión)**: cada filtro, "Con pago en línea" (según la regla que confirme el usuario, D8), día, combinación, "Quitar fecha", fecha vaciada a mano, los tres mensajes de RES-048, error de carga forzado, cancelar con "Pendientes" activo, ningún pedido de red al filtrar (panel de red); regresión de la "Grilla del Día" y del modo "Bloquear turnos": con el menú abierto por debajo de `md` y turnos seleccionados, `Esc` cierra solo el menú y el segundo `Esc` cancela la selección (ADM-058).
- **G5 (cierre, teléfono real)**: menú táctil, cierre al tocar afuera, barra de una línea con el nombre, redirección desde una dirección anterior y filtros de "Mis reservas" con el `CampoFecha` táctil.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El límite de seguridad es el multi-tenant: el negocio de las rutas del dueño sale siempre del token (`asignarNegocioDelDueno`, `core/middlewares/negocio.ts:9-20`), el DTO descarta claves ajenas, `soloDueno` da 403 a `JUGADOR` y `SUPER_ADMIN`, la respuesta pública no expone direcciones anteriores, la dirección de un negocio inactivo da el mismo 404 y sigue reservada (evita la suplantación de enlaces viejos), y el 409 no revela si el slug es vigente o anterior. Cubierto por `edicionNegocio.test.ts`, `negociosPorSlug.test.ts` y `altaNegocio.test.ts`. Riesgo de acaparamiento acotado por el tope de 5 (supuesto d).

## Migración y despliegue

Una migración aditiva (D1): crea una tabla vacía y no reescribe filas; `migrate deploy` sobre `reservas_prueba` en T1a y en la CI (`.github/workflows/ci.yml`). Luego `prisma generate` (si da `EPERM` por la DLL abierta, cerrar los procesos de Node, bitácora del 2026-12-17). Recordatorio de la bitácora: la base de desarrollo (5433) también necesita `migrate deploy` o el cliente de Prisma fallará al pedir la relación nueva.

**Reversa** (orden inverso, `git revert` por tramo):

- T3: "Mis reservas" vuelve sin filtros y `CampoFecha` sin `permitirVacio`; sin datos.
- T4: desaparece la sección; los endpoints quedan sin interfaz.
- T2b: la barra vuelve a la versión de T2a (nombre sin menú). T2a: vuelven la barra fija, `/` a `/principal` y el título técnico; la clave `ultimoNegocio` queda sin uso en los navegadores (inofensiva).
- T1b: desaparecen las rutas del dueño. **Antes**, si algún negocio cambió su slug, decidir si se conserva el vigente (las direcciones anteriores dejan de resolver tras revertir T1a) o se restaura el anterior a mano (`UPDATE "negocios" SET "slug" = '<anterior>' WHERE "id" = '<id>'`, comprobando que esté libre).
- T1a: el resolutor y el alta vuelven a la versión anterior; luego `DROP TABLE "negocio_direcciones_anteriores";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '<carpeta>';`, o una migración nueva que borre la tabla. No toca otras tablas.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Un escritor de slugs sin el bloqueo (semilla, script futuro) rompe la unicidad cruzada | Comentario en el modelo y en `direcciones.ts`; `P2002` a 409 en las rutas; la semilla solo crea `principal` |
| Espera del bloqueo de más de 5 s → 500 | Operaciones raras y breves; mismo criterio que la cancha y la conexión |
| Orden por `createdAt` con instantes iguales | `createdAt` explícito tras el bloqueo y desempate por `slug` (D6) |
| "Con pago en línea" marca una confirmación manual sin pago | Regla recomendada con `paymentMethod` (D8), pendiente de confirmación del usuario |
| `Esc` del menú contra el del modo | Captura en `document` con `stopPropagation` (D18); G4 |
| El toque afuera que cierra el menú también actúa sobre la grilla | No se detiene la propagación (ADM-056 no lo pide); se observa en G4 y G5 y, si molesta, se decide entonces |
| Nombre o slug recordados desactualizados | Solo se guarda el slug y se verifica al montar (D11); 404 lo olvida |
| Destino `null` deja `/` esperando si la red no responde | El indicador de carga se ve; tras el error de red se usa el slug guardado (D14) |
| `pantallaDeRuta` desalineada con las rutas de `App.tsx` | Comentario cruzado en ambos archivos; G1 recorre todas las rutas |
| Frontend sin pruebas automáticas | Utilidades puras separadas del DOM; lint, build y G1 a G5 |
| Tamaño de T1a y T1b | Cortes previstos en D21 |
| Componentes nuevos con `slate-*` fijos | Esperado: el N.º 17 los migra a tokens |

## Desvíos y contradicciones

Ninguno se resolvió por cuenta propia. Resolución del orquestador (2026-12-18, pasada de alineación de las deltas): el punto 1 lo decidió el usuario (se exige `MERCADOPAGO`); en el punto 2 el alta CONSERVA su mensaje "El slug ya está en uso." y NEG-027 pasa a decir que cada operación responde 409 con su propio mensaje; los puntos 3 y 4 se aplicaron como aclaración de texto en las deltas; los puntos 5 a 7 no requieren cambio de spec. Queda como observación conocida que RES-003 y PAG-032 llaman "legado" a `paymentMethod` y no lo usan para saber si una reserva se pagó: el filtro de "Mis reservas" lo usa solo como criterio de presentación (la delta de `reservas` lo aclara en su observación) y no se modifica RES-003 ni PAG-032.

1. **RES-046, criterio de "Con pago en línea" (cambia una spec y requiere confirmación del usuario).** El código permite que una reserva `CONFIRMED` con `depositAmount` exista sin pago (confirmación manual por la API, `booking.service.ts:46-47,388-391`), aunque el panel no ofrece esa transición (`AdminDashboard.tsx:1467-1482`). La regla recomendada agrega `paymentMethod === "MERCADOPAGO"`, que el webhook fija al acreditar (`payment.service.ts:586-603,706-714`) y que la vista del jugador ya expone (`vistaJugador.ts:34,61`): no toca RES-001 ni la vista. Ajusta la decisión firme 2, así que la decide el usuario. Si se acepta: en RES-046, la fila "Con pago en línea" pasa a "Estado `CONFIRMED` o `COMPLETED` con `depositAmount` no nulo y `paymentMethod` `MERCADOPAGO` (el pago en línea se acreditó)"; el escenario "Con pago en línea" agrega `paymentMethod` `MERCADOPAGO` a las dos reservas que se ven y una `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `CASH` que no se ve; la definición de la introducción de la delta de `reservas` (línea 9) y la observación de las "Indicaciones para el archivo" (línea 232) se actualizan (la confirmación manual queda excluida). Si no se acepta, el diseño implementa el criterio vigente cambiando solo `tienePagoEnLinea` (D15) y la observación queda como límite conocido.
2. **NEG-027, mensaje del 409 del alta que pierde la carrera.** NEG-027 exige que la operación perdedora responda "Esa dirección ya está en uso." (mensaje de ADM-053), también cuando pierde el alta. El alta responde hoy "El slug ya está en uso." (`negocio.service.ts:8,66`), lo fija `altaNegocio.test.ts:124` y lo documentó el diseño de `multi-tenant-negocios` (`archive/2026-11-25-multi-tenant-negocios/design.md:452`). El diseño conserva el mensaje del alta (contrato de la ruta de plataforma; tampoco revela si el slug es vigente o anterior). Corrección propuesta en NEG-027: "La operación que pierde la carrera DEBE responder 409 con el mensaje de su operación (ADM-053 para el cambio de slug; el de NEG-007 para el alta) y NO DEBE responder 500 ni dejar cambios parciales". Alternativa, si el orquestador prefiere el mensaje único: cambiar el del alta y la aserción de `altaNegocio.test.ts:124` dentro de T1a.
3. **Tramos de las tablas de las deltas.** Las deltas asignan "T1" y "T2"; el diseño los parte en T1a y T1b y en T2a y T2b (D21). En `negocios`: NEG-004 a NEG-008 y NEG-025 a NEG-028 pasan a "T1a y T1b"; NEG-029 a NEG-033 a "T2a". En `administracion`: ADM-052 a ADM-054 a "T1b"; ADM-009 y ADM-056 a ADM-058 a "T2b" (ADM-009 también T2a por el nombre). Solo cambia la columna "Tramo"; ningún requisito.
4. **ADM-057, posición de "Panel Canchero".** "lo del `JUGADOR` y, además, 'Panel Canchero'" no fija la posición. El diseño la ubica entre "Mis Reservas" y el nombre, como hoy en escritorio (`Navbar.tsx:46-63`). Aclaración sugerida: "`DUENO`: 'Turnos Disponibles', 'Mis Reservas', 'Panel Canchero', su nombre y apellido y 'Cerrar sesión'".
5. **ADM-053, mensaje del cuerpo sin campos.** La spec no fija el texto; el diseño usa "Envíe el nombre, la dirección o ambos" en los dos campos (D7). Sin cambio de spec necesario; se informa para que la fase de tareas no invente otro.
6. **RES-047 y `CampoFecha`.** No cambia la spec: el diseño agrega `permitirVacio` (D16a) porque el componente hoy ignora el valor vacío (`CampoFecha.tsx:47-51`). Se informa porque modifica un componente compartido que la propuesta lista como "se reutiliza".
7. **Observaciones previas, sin acción en este cambio**: ADM-009 dice que el rol se compara "sin distinguir mayúsculas" y `ProtectedRoute.tsx:30` compara estrictamente (diferencia anterior a este cambio); el 404 de las rutas por slug dice "Negocio no encontrado." con punto (`core/middlewares/negocio.ts:38`) y la spec sin punto (diferencia ya aceptada en NEG-005).

## No verificado (Context7 no disponible)

Verificar antes de aplicar el tramo indicado:

- **T1a**: que en PostgreSQL las claves de `pg_advisory_xact_lock(bigint)` y `pg_advisory_xact_lock(int, int)` no se superponen (el espacio 5 no choca con la clave de un entero de la cancha); que Prisma 5.22 traduce `direccionesAnteriores: { some: { slug } }` dentro de un `OR` a una subconsulta `EXISTS` en una sola sentencia; que el `meta.target` de `P2002` para el índice nuevo contiene `slug` (lo cubre la prueba de "Falla a mitad del cambio").
- **T1b**: Zod 4.4.3 y 4.6.7: `superRefine` del objeto corre cuando los dos campos opcionales faltan, `ctx.addIssue({ code: "custom", path, message })`, y que `.trim()` antes de `.min()` mide el texto recortado (el alta ya depende de esto).
- **T2a**: `<title>` en React 19 frente al `<title>` estático de `index.html` (D14 lo evita con `document.title`); `useLocation().key` de React Router 7.18 cambia en cada navegación, incluida una a la misma ruta.
- **T2b**: patrón disclosure de WAI-ARIA para navegación (sin `role="menu"`, `aria-controls` sobre un elemento con `hidden`); `pointerdown` en Safari de iOS y Chrome de Android con Pointer Events; que `[hidden]` gana sobre las utilidades de `display` en el preflight de Tailwind 4.3 (D17 lo evita sin clase de `display` en la raíz); punto de corte `md` = `48rem` en Tailwind 4.3; ícono `Menu` en `lucide-react` 1.34.
- **T3**: `showPicker()` de `CampoFecha` en un teléfono (pendiente heredado) y la emisión de `""` al borrar el campo en Chromium y Safari.
- Navegadores: Firefox no está instalado (pendiente heredado); lector de pantalla real sin verificar.

## Preguntas abiertas

- [x] Punto 1 de "Desvíos y contradicciones": regla de "Con pago en línea" (decidido por el usuario: se exige `MERCADOPAGO`; RES-046 ajustada).
- [x] Punto 2: mensaje del 409 del alta que pierde la carrera (el alta conserva su mensaje; NEG-027 corregida).
- [x] Puntos 3 y 4: columna "Tramo" de las deltas y posición de "Panel Canchero" en ADM-057 (aplicados en las deltas).
- [x] Nombre y columnas de la tabla, mecanismo de serialización y número de espacio (D1, D2).
- [x] `GET /admin/negocio` devuelve las direcciones anteriores (D7, D20).
- [x] Clave de `localStorage` y qué guarda (D11).
- [x] Cómo informa cada página su negocio (D10, D12, D13).
- [x] Si el panel ofrece `PENDING` a `CONFIRMED` sin pago: no (D8).
