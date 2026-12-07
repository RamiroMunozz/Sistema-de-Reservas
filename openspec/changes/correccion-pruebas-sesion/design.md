# Diseño: correccion-pruebas-sesion

Base: `desarrollo` en `99ca62d`. Entradas: `proposal.md` y `exploration.md` de este cambio. Las delta specs (`autenticacion` AUT-023, `negocios` NEG-002/003, `reservas` RES-034) se escriben en paralelo: este diseño parte de la propuesta y señala lo que el texto de las deltas debe respetar.

`B/` es `backend/src`, `T/` es `backend/tests`, `F/` es `frontend/src`, `S/` es `openspec/specs`.

## Enfoque técnico

El cambio casi no toca código de producción: un borrado de una línea en `B/modules/auth/sesion.service.ts`, un ajuste del sondeo en `F/pages/ReservaInvitadoPage.tsx` y los `package-lock.json`. El resto son pruebas de caracterización, texto de specs y una nota de la skill `dominio-reservas`.

Como la mayoría de las pruebas observan comportamiento que ya existe, pasan en verde desde la primera corrida y no tienen RED honesto. Para cada una, el diseño fija una **prueba de no vacuidad**: una alteración temporal y local (del código o del dato de la prueba) que debe hacerla fallar, que se ejecuta una vez, se registra en `apply-progress` como "caracterización, sin RED; no vacuidad comprobada con <alteración>" y se revierte antes del commit. Ninguna alteración queda en el diff.

Cuatro tramos, un commit y una revisión cada uno, en `desarrollo` y sin PR: T1 (sesión), T2 (pruebas faltantes, con corte previsto en T2a y T2b), T3 (página del invitado) y T4 (dependencias de desarrollo). Las reglas del proyecto siguen vigentes: cero `any`, controladores delgados, UTC estricto y todo en español.

## Decisiones de arquitectura

### D1: La prueba de `lock_timeout` vive en `concurrenciaRenovacionSesion.test.ts` y retiene la fila hasta observar el rechazo

**Elección**: un `describe` anidado en `T/concurrenciaRenovacionSesion.test.ts` (ya está en `ARCHIVOS_CON_BASE` y con `describe.skipIf(!URL_BASE_DE_PRUEBA)`). Una transacción retenedora toma la fila y espera una promesa `soltar` que la prueba resuelve **después** de observar el rechazo de la operación, no tras un plazo fijo. La retenedora usa `{ maxWait: 5000, timeout: 20_000 }`; cada caso tiene un plazo propio de 20 s (tercer argumento de `it`), porque el `testTimeout` del proyecto es de 10 s.

**Alternativas consideradas**: retener con un `setTimeout` de 6 o 7 s (depende de la carga del equipo: si la retenedora suelta antes de los 5 s, la operación termina bien y la prueba falla de forma intermitente); un archivo `db` nuevo (más andamiaje y otra entrada en `ARCHIVOS_CON_BASE` sin ganancia).

**Motivo**: la única espera real es el propio `lock_timeout` de 5 s. El orden queda fijado por señales (`tomado`, `soltar`) y no por tiempos, igual que las pruebas existentes de 300 ms del mismo archivo.

### D2: `crearSesion` se prueba reteniendo una fila de `sesiones_usuario`, no la del usuario

**Elección**: para `crearSesion`, la retenedora toma `FOR UPDATE` una sesión activa del usuario. `crearSesion` toma el bloqueo del usuario, **borra** una sesión revocada preparada antes y queda esperando en el `SELECT ... FOR UPDATE` de las sesiones hasta el 55P03. Para `rotar` (vía `renovar`), la retenedora toma `FOR UPDATE` la fila de la sesión del token.

**Alternativas consideradas**: retener la fila de `users` con `FOR NO KEY UPDATE`, como decía la propuesta. Se descarta como caso principal: la espera ocurre en la primera sentencia, antes de cualquier escritura, así que "sin efectos" se cumple de manera trivial. Agregarla como tercer caso suma 5 s de corrida sin observar nada nuevo.

**Motivo**: con la sesión retenida, el rechazo llega después de una escritura (`deleteMany` de la sesión revocada). Que la sesión revocada siga existiendo después del rechazo prueba que la transacción se deshizo entera, que es lo que importa de "sin efectos".

### D3: El rechazo por `lock_timeout` se caracteriza a nivel de servicio, por el SQLSTATE del mensaje

**Elección**: se asevera que la promesa se rechaza con un `Error` cuyo `message` contiene `55P03`, que **no** es `AppError` (no está traducido) y que la espera duró al menos 4 000 ms (cota inferior solamente). No se asevera ningún código HTTP.

**Alternativas consideradas**: aseverar `code === "P2010"` y `meta.code === "55P03"` (forma del error de Prisma 5.22 para `$queryRaw`, no verificada en este repositorio); probar por HTTP con `supertest` y aseverar 500 (código no verificado; la propuesta y la decisión 7 lo dejan fuera).

**Motivo**: `T/migracionNegocios.test.ts` ya caracteriza errores de SQL crudo por el SQLSTATE en el mensaje (`23514`), con Prisma 5.22. Se sigue ese patrón. En la primera corrida se registra la forma observada (`name`, `code` y `meta` si existen) en `apply-progress`; si el mensaje no trae `55P03`, se ajusta la aserción a lo observado y se documenta, sin cambiar el código de producción. La cota inferior de 4 000 ms distingue la espera del `lock_timeout` de un rechazo inmediato (un `NOWAIT` daría el mismo 55P03); no hay cota superior porque dependería de la carga.

### D4: Los dos casos de AUT-023 se prueban en `rutasSesion.test.ts` con el servicio simulado

**Elección**: los casos nuevos van en el `describe` "límite de renovaciones fallidas (AUT-023, AUT-010)" de `T/rutasSesion.test.ts`, que ya monta una aplicación nueva por caso (`vi.resetModules()`), con `renovar` y `crearSesion` simulados y Prisma simulado. El caso "Contadores separados" **reemplaza** al actual, que usa un cuerpo inválido (400); el del 429 del cupo es nuevo.

**Alternativas consideradas**: conservar el caso del 400 y agregar el de 200 (más líneas; el 400 no observa el escenario de la spec, solo que el limitador no corta antes de la validación); probar el 429 del cupo contra la base con 30 renovaciones reales (lento y ya cubierto en su parte de servicio por `concurrenciaRenovacionSesion`).

**Motivo**: el contador del limitador vive en el middleware; el servicio simulado permite controlar el código de respuesta exacto sin base.

### D5: La prueba de la semilla observa la base sembrada y nunca importa `prisma/seed.ts`

**Elección**: archivo nuevo `T/contenidoSemilla.test.ts`, en el proyecto `db` (se agrega a `ARCHIVOS_CON_BASE` en orden alfabético) y con `describe.skipIf(!URL_BASE_DE_PRUEBA)`. Solo lee. No importa `backend/prisma/seed.ts` ni ejecuta `prisma db seed`.

**Alternativas consideradas**: ejecutar la semilla dentro de la suite (descartado por la decisión 4: `seed.ts` borra todas las tablas y su `main()` corre al importarse); un `describe` dentro de `migracionNegocios.test.ts` (mezcla migración y semilla, que son requisitos distintos, NEG-011 y NEG-012).

**Motivo**: la base descartable y la CI se siembran antes de `test:db`. Importar `seed.ts`, aunque sea por un tipo, ejecutaría `main()` y vaciaría la base: el archivo nuevo lleva un comentario que lo prohíbe.

### D6: El cambio de `depositPercent` se prueba con una reserva de invitado insertada en la base

**Elección**: en `T/aislamientoAdmin.test.ts`, una reserva de invitado (`guestPhone`, sin `userId`) con `depositAmount` guardado en la cancha `idCanchaA`, un `PATCH /api/v1/admin/complexes/:id/deposit-percent` del dueño A a otro porcentaje y la relectura de la reserva.

**Alternativas consideradas**: crear la reserva por `POST /negocios/:slug/bookings` en `negociosPorSlug.test.ts`, que ya simula Mercado Pago (también probaría el cálculo inicial, pero suma el token del dueño, la búsqueda del complejo y unas 15 líneas más; el cálculo al crear ya lo cubren `T/sena.test.ts` y `T/reservaInvitadoCrear.test.ts`).

**Motivo**: la regla de PAG-022 que falta es "un cambio posterior NO DEBE modificar el `depositAmount` de las reservas ya creadas". Lo que se debe observar es que el `PATCH` no reescribe reservas; el origen del monto no cambia esa observación.

### D7: Sondeo del invitado con separación mínima por `useRef` del momento del último envío

**Elección**: `ultimaConsultaRef = useRef(0)`, que se actualiza con `Date.now()` dentro de `consultar`, **antes** del `await api.get(...)` (en el momento del envío, no de la respuesta). `consultarSiEstaVisible` (intervalo y `visibilitychange`) no incrementa `recarga` si pasaron menos de `SEPARACION_MINIMA_MS = 10_000` desde ese momento. Los botones "Actualizar estado" y "Reintentar" TAMBIÉN respetan la separación (decisión aprobada del usuario): un ayudante único decide si la consulta manual se puede enviar y el botón se deshabilita (con estado o temporizador propios, sin `setState` síncrono en el cuerpo de un efecto) o el clic se ignora hasta pasados los 10 s; la elección técnica se fija en la tarea 3.3. La carga inicial y la recarga de la página siguen exentas.

**Alternativas consideradas**: reiniciar el intervalo en cada consulta (agregar `recarga` a las dependencias del efecto de sondeo: separa el intervalo pero no el regreso a la pestaña, que es la causa de R3-001); un estado con el momento de la última consulta (obliga a `setState` dentro del efecto de carga y vuelve a renderizar en cada consulta); dejar exento el botón manual (alternativa original, descartada por decisión del usuario: los botones también respetan la separación, a costa de estado y temporizador propios).

**Motivo**: una referencia no dispara renders ni toca las reglas de hooks: se escribe en un efecto y se lee en manejadores, nunca durante el render. Medir desde el envío es lo que cuenta el limitador por IP y evita que una respuesta lenta permita dos envíos seguidos.

### D8: `npm audit fix` sin `--force`, con lista blanca de archivos cambiados

**Elección**: en `backend/` y `frontend/`, por separado: `npm audit` antes y después, `npm audit fix` sin `--force` y revisión de `git status`. Solo se aceptan cambios en `package-lock.json`; un cambio en `package.json` se acepta solo si sube un rango dentro de la misma versión mayor; cualquier otro archivo modificado (por ejemplo, por el `postinstall` del backend, que ejecuta `prisma skills sync`) se descarta con `git restore` antes del commit.

**Alternativas consideradas**: `npm audit fix --force` (fuera de alcance: cambios de versión mayor); actualizar a mano cada dependencia transitiva con `overrides` (más líneas autoradas y mantenimiento).

**Motivo**: el commit se apoya en la salida de `npm audit` al momento del apply; las CVE de la exploración no se confirmaron en la fuente oficial.

## Flujo de datos

### T1, espera que supera `lock_timeout`

```
prueba ──► retenedora: $transaction { SELECT ... FOR UPDATE ; avisarTomado() ; await liberado }
  │
  ├─ await tomado
  ├─ t0 = Date.now()
  ├─ operación (crearSesion o renovar) ──► SET LOCAL lock_timeout = '5s'
  │                                       └─► SELECT ... FOR UPDATE  (espera 5 s) ──► 55P03, ROLLBACK
  ├─ error capturado ; transcurrido = Date.now() - t0
  ├─ finally: soltar() ; await retención      (siempre, aunque falle una aserción)
  ├─ aserciones: mensaje con 55P03, no AppError, transcurrido >= 4000, sin efectos
  └─ operación de nuevo, ya sin retención ──► éxito
```

### T3, consultas de la página del invitado

```
montaje / recarga ──► efecto de carga ──► consultar():
                                           ultimaConsultaRef = Date.now()
                                           GET /public/bookings/:codigo

intervalo (20 s) ─┐
visibilitychange ─┴─► consultarSiEstaVisible():
                        oculta ............................ no hace nada
                        Date.now() - ref < 10 s ........... no hace nada
                        si no ............................. setRecarga(+1) ──► efecto de carga

"Actualizar estado" / "Reintentar" ──► misma guarda de 10 s (botón deshabilitado o clic ignorado) ──► setRecarga(+1) ──► efecto de carga
cancelar ──► PATCH .../cancel ──► guardarVista ──► CANCELLED ──► el efecto de sondeo se limpia
```

## Cambios de archivos

### T1. Sesión

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/modules/auth/sesion.service.ts` | Modificar | Borrar la línea 69 (`orderBy` de `findMany`): `elegirSesionesACerrar` ya ordena (`limiteSesiones.ts`) |
| `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Línea 64: el ingreso toma varias sesiones y el borrado de un usuario toma todas las suyas (cascada); las dos operaciones bloquean antes al usuario, así que ninguna toma una sesión y después el usuario |
| `backend/tests/concurrenciaRenovacionSesion.test.ts` | Modificar | `describe` anidado con dos casos de espera mayor a `lock_timeout` (D1 a D3) y un ayudante `retenerFila` |
| `backend/tests/rutasSesion.test.ts` | Modificar | Reemplazar "Contadores separados" por un ingreso correcto con 200; caso nuevo del 429 del cupo (D4) |
| `openspec/changes/correccion-pruebas-sesion/specs/autenticacion/spec.md` | Crear (fase de specs) | AUT-023 MODIFICADO con el escenario del 429 del cupo |

### T2. Pruebas faltantes

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/tests/aislamientoReservasPagos.test.ts` | Modificar | Barrido con dos negocios; rótulos NEG |
| `backend/tests/contenidoSemilla.test.ts` | Crear | Observación de la base sembrada (NEG-012) |
| `backend/tests/clasificacion/archivosConBase.ts` | Modificar | Agregar `tests/contenidoSemilla.test.ts` |
| `backend/tests/migracionNegocios.test.ts` | Modificar | INSERT directo con slug repetido (NEG-004); rótulos NEG |
| `backend/tests/metricasAdmin.test.ts` | Modificar | `COMPLETED` en el conteo y en la recaudación (ADM-005, ADM-006); rótulo NEG |
| `backend/tests/aislamientoAdmin.test.ts` | Modificar | `depositPercent` posterior sin efecto (PAG-022); rótulo NEG |
| `backend/tests/reservaInvitadoCrear.test.ts` | Modificar | anticipacion S5: `expect(crearReserva).not.toHaveBeenCalled()` |
| `backend/tests/negociosPorSlug.test.ts` | Modificar | Cancha inactiva de un negocio activo fuera del listado (CAN-001); rótulos NEG |
| `backend/tests/altaNegocio.test.ts`, `backend/tests/cancelacionBajoBloqueo.test.ts`, `backend/tests/validacionReservas.test.ts` | Modificar | Solo rótulos NEG |
| `openspec/changes/correccion-pruebas-sesion/specs/negocios/spec.md` | Crear (fase de specs) | NEG-002 y NEG-003: el campo del error es `negocio.slug` |

### T3. Página del invitado

| Archivo | Acción | Descripción |
|---|---|---|
| `frontend/src/pages/ReservaInvitadoPage.tsx` | Modificar | `useRef` de la última consulta, constante `SEPARACION_MINIMA_MS` y guarda en `consultarSiEstaVisible` (D7); comentarios actualizados |
| `openspec/changes/correccion-pruebas-sesion/specs/reservas/spec.md` | Crear (fase de specs) | RES-034 MODIFICADO |

### T4. Dependencias de desarrollo

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/package-lock.json`, `frontend/package-lock.json` | Modificar (generado) | Salida de `npm audit fix` sin `--force` |

### Al archivar (sin delta)

| Archivo | Acción | Descripción |
|---|---|---|
| `openspec/specs/reservas/spec.md` | Modificar | Observación 4 marcada como resuelta |
| `openspec/specs/pagos/spec.md` | Modificar | Observaciones 2 y 3 marcadas como resueltas |

No hay migraciones ni archivos de producción del backend nuevos.

## Diseño por tramo

### T1. Sesión

#### T1.1 `orderBy` duplicado

- Borrar `orderBy: [{ venceEn: "asc" }, { createdAt: "asc" }, { id: "asc" }],` de `crearSesion`. Ninguna prueba lo fija (no aparece en `backend/tests`).
- Refactor sin RED. Cobertura: `T/limiteSesiones.test.ts` ("no depende del orden de entrada ni lo modifica", desempates por creación e id) y los casos AUT-030 con base de `concurrenciaRenovacionSesion.test.ts` (eligen la sesión más vieja con datos reales).
- No vacuidad de esa cobertura: ya está demostrada por el caso de entrada invertida de `limiteSesiones.test.ts`; no hace falta otra alteración.

#### T1.2 Nota de orden de bloqueos

Texto propuesto para la línea 64 de `.claude/skills/dominio-reservas/SKILL.md`:

> Ninguna operación toma una sesión y después el usuario. Dos operaciones toman varias sesiones: el ingreso (las del usuario, con `FOR UPDATE`) y el borrado de un usuario (todas las suyas, por la cascada); las dos bloquean antes la fila del usuario.

Sin prueba (documentación).

#### T1.3 Espera mayor a `lock_timeout`

Ayudante local del `describe` anidado (sin `any`; `Prisma.TransactionClient` como tipo del cliente):

```ts
interface Retencion {
  soltar: () => Promise<void>;
}

// Toma el bloqueo en otra transacción y lo conserva hasta que la prueba lo suelte.
const retenerFila = async (
  bloquear: (transaccion: Prisma.TransactionClient) => Promise<unknown>,
): Promise<Retencion> => { /* tomado / liberado con promesas; Promise.race con la retención
                                para no colgarse si `bloquear` falla */ };
```

Constantes nuevas: `ESPERA_MINIMA_POR_LOCK_TIMEOUT_MS = 4_000`, `PLAZO_DE_LA_PRUEBA_MS = 20_000` y las opciones de la retenedora `{ maxWait: 5000, timeout: 20_000 }`.

**Caso A, `crearSesion`** ("un ingreso que espera más que lock_timeout se rechaza sin efectos y funciona al soltar la fila"):

1. Usuario nuevo con una sesión activa (`abrirSesionDe`) y una sesión revocada (otra `abrirSesionDe` y `update` de `revocadaEn`).
2. Retener `FOR UPDATE` la fila de la sesión activa.
3. `abrirSesionDe(usuarioId)` con `catch` del error; medir el tiempo.
4. `finally`: `soltar()`.
5. Aserciones: `message` contiene `55P03`; no es `AppError`; transcurrido de al menos 4 000 ms; la sesión revocada **sigue existiendo** (el `deleteMany` se deshizo); la cantidad de sesiones del usuario no cambió (dos).
6. `abrirSesionDe(usuarioId)` de nuevo: se resuelve; la revocada ya no existe y hay dos activas.

**Caso B, `rotar`** ("una renovación que espera más que lock_timeout se rechaza sin efectos y funciona al soltar la fila"):

1. `abrirSesion()`; `leerToken` para obtener el `sesionId` y el `venceEn` previo.
2. Retener `FOR UPDATE` la fila de esa sesión.
3. `servicio.renovar(inicial)` con `catch`; medir el tiempo.
4. `finally`: `soltar()`.
5. Aserciones: `55P03` en el mensaje; no es `AppError` ni `UnauthorizedError`; al menos 4 000 ms; `usadoEn` del token sigue en `null`; no hay tokens hijos (`padreId` = id del token); la sesión no está revocada y su `venceEn` no cambió.
6. `servicio.renovar(inicial)` de nuevo: se resuelve con un `refreshToken`.

**No vacuidad**: alterar a mano la retenedora para que bloquee otra fila (por ejemplo, la sesión revocada en A, o un `sesionId` de otra sesión en B): la operación termina bien en el paso 3 y la prueba falla en la aserción del error. Se revierte.

Se caracteriza el comportamiento actual: la respuesta HTTP no se asevera ni cambia. Si en la primera corrida el rechazo no fuera 55P03 (por ejemplo, P2028 por el plazo de la transacción), se registra y se consulta antes de seguir, porque significaría que el diseño de `OPCIONES_DE_TRANSACCION` no se comporta como dice su comentario.

Costo: unos 10 a 11 s más en `npm test`.

#### T1.4 AUT-023, contadores separados

Reemplaza el caso "con el límite agotado el inicio de sesión sigue disponible":

1. `vi.stubEnv("JWT_SECRET", ...)`, `buscarUsuario` con un usuario cuyo `passwordHash` es `hashPassword(CONTRASENA)` y `crearSesion` resuelto, igual que en "el inicio de sesión responde 200 con refreshToken" (líneas 246 a 261). Para no duplicar, se puede subir la preparación a un ayudante del archivo (`prepararIngresoCorrecto()`).
2. `agotarLimite()` (30 respuestas 401 de renovación).
3. `POST /api/v1/auth/login` con las credenciales correctas: 200 y `crearSesion` llamado una vez.

**No vacuidad**: en `B/modules/auth/auth.routes.ts`, cambiar a mano `limitadorAutenticacion` por `limitadorRenovacion` en `/login`: el ingreso responde 429 y la prueba falla. Se revierte.

#### T1.5 AUT-023, el 429 del cupo cuenta como intento fallido

Caso nuevo "las respuestas 429 del cupo por sesión cuentan como fallos y la siguiente la corta el limitador":

1. En el `beforeEach` (después de `vi.resetModules()`), importar también `AppError` del módulo recién cargado. Es necesario: el manejador de errores compara por clase y, tras `resetModules`, una instancia de la clase anterior no sería la misma.
2. `renovar.mockRejectedValue(new AppError("Demasiados intentos. Probá de nuevo más tarde.", 429))`.
3. 30 renovaciones: cada una responde 429 con ese `detail`.
4. La 31: responde 429 con el mismo `detail` y **`renovar` fue llamado exactamente 30 veces**. Como los textos del servicio y del limitador son idénticos, la cantidad de llamadas es lo único que distingue quién cortó la 31.

**No vacuidad**: agregar a mano en `B/core/middlewares/limitadorRenovacion.ts` `requestWasSuccessful: (_req, res) => res.statusCode < 400 || res.statusCode === 429`: los 429 dejan de contar, la 31 llega al servicio y `renovar` se llama 31 veces. Se revierte.

La delta de AUT-023 (fase de specs) agrega el escenario: "Dadas 30 renovaciones rechazadas con 429 por el cupo por sesión en la ventana, cuando se envía una más, entonces responde 429 sin llegar al servicio".

### T2. Pruebas faltantes

#### T2.1 Barrido con dos negocios (NEG-010, escenario "Barrido de plataforma")

En `T/aislamientoReservasPagos.test.ts`, `describe` nuevo "barrido de vencidas (NEG-010, RES-027)":

1. Insertar con `prisma.booking.create` tres reservas de invitado (`guestPhone`, sin `userId`) en un día sin otras reservas (por ejemplo `2033-06-01`): `PENDING` con `expiresAt` un minuto en el pasado en `idCanchaA` y en `idCanchaB`, y una `PENDING` de control con `expiresAt` 15 minutos en el futuro en `idCanchaA`, en otra hora.
2. Precondición: las tres están `PENDING`.
3. `await ejecutarBarridoDeVencidas()` (importado de `B/modules/bookings/barridoVencidas.ts`).
4. Aserciones por id: las vencidas de A y de B están `EXPIRED`; la de control sigue `PENDING`.

El barrido es global: también pasa a `EXPIRED` cualquier `PENDING` vencida que haya en la base descartable. Es su comportamiento real; la prueba no asevera totales. Los archivos de prueba corren en serie, así que no compite con otro archivo. La limpieza la hace `borrarNegocioDePrueba` (borra todas las reservas del negocio).

**No vacuidad**: agregar a mano `negocioId: negocioA.id` al `where` de `ejecutarBarridoDeVencidas`: la de B queda `PENDING` y la prueba falla. La de control cubre la alteración opuesta (quitar el filtro de `expiresAt`). Se revierte.

#### T2.2 Contenido de la semilla (NEG-012)

`T/contenidoSemilla.test.ts` (D5), con un `it` por afirmación de NEG-012:

- Existe el negocio `principal` y está activo. Si no existe, el mensaje de falla dice "La base no está sembrada: ejecutá `prisma db seed` contra la base descartable antes de la corrida" (`expect(valor, mensaje)` de Vitest).
- `admin@sportsbooking.com` es `DUENO` con `negocioId` igual al id de `principal`.
- `jugador@example.com` es `JUGADOR` sin negocio.
- `plataforma@sportsbooking.com` es `SUPER_ADMIN` sin negocio.
- "Complejo Deportivo Central" pertenece a `principal` y contiene las tres canchas sembradas (por nombre), cada una con horarios para los días 0 a 6.

Las aserciones son de identidad y de relación, nunca de totales: otras pruebas pueden agregar datos a `principal` y el orden de los archivos no está garantizado. No se comparan contraseñas. El archivo no importa `prisma/seed.ts` (comentario explícito).

**No vacuidad**: cambiar a mano una expectativa de relación (por ejemplo, el rol esperado del dueño a `JUGADOR`, o el slug buscado a `principal-x`): la prueba falla con el mensaje correspondiente. Se revierte. Además, `controlClasificacion.test.ts` falla si el archivo no está en `ARCHIVOS_CON_BASE`.

#### T2.3 Slug repetido por INSERT directo (NEG-004, escenario "Unicidad en la base")

En `T/migracionNegocios.test.ts`, mismo patrón que los casos de restricciones del archivo:

1. `INSERT INTO "negocios" ("id", "nombre", "slug") VALUES (<uuid>, 'Repetido', 'principal')` con `$executeRaw`, capturando el error (el id va a `idsNegocios` por si se insertara).
2. Aserciones: es un `Error`; el mensaje contiene `23505` y `negocios_slug_key` (a confirmar en la primera corrida; si el mensaje no trae el nombre del índice, se conserva solo `23505` y se registra); sigue habiendo exactamente una fila con slug `principal`.

**No vacuidad**: cambiar a mano el slug del INSERT por uno libre: se inserta y la prueba falla. Esto también prueba que la sentencia es válida (el rechazo no viene de un error de sintaxis o de columnas). Se revierte. Aseverar el SQLSTATE, y no solo "lanza", es lo que impide una prueba vacía.

#### T2.4 Rótulos NEG desfasados (decisión 3)

Rótulos de requisitos de `S/negocios/spec.md` vigente: NEG-001 modelo, NEG-002 formato, NEG-003 reservados, NEG-004 unicidad, NEG-005 resolución y 404, NEG-006 consulta pública, NEG-007 alta por `SUPER_ADMIN`, NEG-008 alcance del `SUPER_ADMIN`, NEG-009 un dueño por negocio, NEG-010 aislamiento (incluye el barrido y la cuenta global del jugador), NEG-011 migración y `principal`, NEG-012 semilla. La coherencia del negocio de la reserva es RES-036.

Propuesta inicial, que el apply confirma una por una leyendo el contenido de cada prueba:

| Ubicación | Rótulo actual | Propuesta |
|---|---|---|
| `migracionNegocios.test.ts:118` | NEG-012 | NEG-011 |
| `migracionNegocios.test.ts:141` | NEG-012 | NEG-011 (o NEG-001, "complejo sin negocio") |
| `migracionNegocios.test.ts:153`, `:159`, `:224` | NEG-007 | RES-036 |
| `metricasAdmin.test.ts:48` | NEG-007 | NEG-010 |
| `aislamientoAdmin.test.ts:15` | NEG-007 | NEG-010 |
| `aislamientoReservasPagos.test.ts:45` | NEG-007, NEG-009 | NEG-010 |
| `aislamientoReservasPagos.test.ts:536` | NEG-009 | NEG-010 (cuenta global del jugador) |
| `altaNegocio.test.ts:9-10` | NEG-002 a NEG-006, NEG-008, NEG-010, NEG-011 | Según los casos del archivo; previsiblemente NEG-002 a NEG-004 y NEG-007 a NEG-009 |
| `cancelacionBajoBloqueo.test.ts:340` | NEG-007 | NEG-010 |
| `validacionReservas.test.ts:607` | NEG-007, NEG-009 | NEG-010 y RES-036 |
| `negociosPorSlug.test.ts:37` | NEG-003 a NEG-006, NEG-009 | Según los casos; previsiblemente NEG-005, NEG-006 y NEG-010 |
| `negociosPorSlug.test.ts:121` | NEG-005 | NEG-006 (consulta pública) y NEG-005 |

Ya correctos y sin cambio: los NEG-010 de `aislamientoAdmin.test.ts:276`, `depositPercent.test.ts:193` y `validacionCanchas.test.ts:256`, el NEG-001 de `migracionNegocios.test.ts:125` y los NEG-013 a NEG-023 de Mercado Pago (el apply los recorre igual). Sin prueba de no vacuidad: es solo texto. Verificación: `rg "NEG-0(0[1-9]|1[0-2])" backend/tests` y lectura de cada resultado contra la spec.

#### T2.5 Métricas con `COMPLETED` (ADM-005, ADM-006)

En `T/metricasAdmin.test.ts` (unit, Prisma simulado), dentro de "recaudación con pagos":

- Ampliar el tipo del ayudante `reserva` para admitir `"COMPLETED"`.
- Caso "Conteo por estado" de ADM-005: 2 `CONFIRMED`, 1 `CANCELLED` y 1 `COMPLETED`: `totalBookings` 4, `confirmedCount` 2, `cancelledCount` 1.
- Caso "Reserva completada" de ADM-006: una `COMPLETED` con cuenta de 25000 y una `COMPLETED` de invitado con un pago válido de 90 y ninguna `CONFIRMED`: `totalRevenueARS` 0 y `confirmedCount` 0.

**No vacuidad**: las `COMPLETED` llevan importes distintos de cero (precio y pago), así que sumarlas cambiaría el resultado. Alteración: cambiar a mano en `B/modules/admin/admin.service.ts` el filtro `b.status === "CONFIRMED"` por `b.status !== "CANCELLED"`: ambos casos fallan. Se revierte.

#### T2.6 `depositPercent` posterior sin efecto (PAG-022, "Cambio posterior")

En `T/aislamientoAdmin.test.ts` (D6), dentro de "seña del complejo (ADM-015)":

1. Insertar una reserva de invitado `CONFIRMED` en `idCanchaA` el `FECHA_RESERVA` a las 12:00 (no se superpone con la de las 10:00), `totalPrice` 1000 y `depositAmount` 400.
2. Leer el porcentaje actual con `GET` (la prueba vecina lo deja en 45; no se supone el valor).
3. `PATCH` a un porcentaje distinto del actual (por ejemplo 70): 200, y un `GET` posterior devuelve 70 (prueba que el cambio sí ocurrió).
4. Releer la reserva: `depositAmount` sigue en 400 y `totalPrice` en 1000 (comparar como `Prisma.Decimal` o con `toString()`).

La limpieza la hace `borrarNegocioDePrueba` (la reserva no tiene `userId`).

**No vacuidad**: agregar a mano en el servicio del porcentaje un `booking.updateMany` que recalcule `depositAmount` de las reservas del complejo: la prueba falla. Se revierte. El paso 3 descarta la otra forma de vacuidad (que el `PATCH` no hubiera cambiado nada).

#### T2.7 anticipacion S5

En `T/reservaInvitadoCrear.test.ts:623-630` ("en un negocio sin conexión, un turno a 30 minutos responde 400 y no 503"), agregar `expect(crearReserva).not.toHaveBeenCalled()`. El apply confirma que el `beforeEach` del archivo reinicia `crearReserva`; si no, la aserción dependería del orden.

**No vacuidad**: el caso vecino "crea la reserva de un turno a 60 minutos exactos" demuestra que el mismo simulacro registra la creación. Alteración: pedir a 60 minutos en este caso: la aserción falla. Se revierte.

#### T2.8 Cancha inactiva fuera del listado público (CAN-001)

En `T/negociosPorSlug.test.ts`:

- `crearCancha` recibe un tercer parámetro opcional `activa = true` que pasa a `isActive`.
- En el `beforeAll`, crear una cancha inactiva del negocio A (activo): `idCanchaInactivaA`.
- Caso nuevo "una cancha inactiva de un negocio activo no aparece en el listado (CAN-001)": precondición leída de la base (`isActive` falso y negocio A activo); el listado de A contiene `idCanchaA` y no contiene `idCanchaInactivaA`.

El caso existente "lista solo las canchas del negocio del slug" (`toEqual([idCanchaA])`) sigue valiendo y pasa a cubrir también este dato. Las pruebas de disponibilidad y de creación usan ids explícitos y no se ven afectadas.

**No vacuidad**: crear a mano la cancha con `activa = true`: el caso nuevo y el existente fallan. Se revierte.

#### T2.9 NEG-002 y NEG-003

Solo delta de specs (fase de specs): los escenarios dicen que `errors` indica el campo `negocio.slug`. Ya lo prueba `T/altaNegocio.test.ts:100`; no hay prueba nueva.

### T3. Página del invitado (R3-001)

Cambios en `F/pages/ReservaInvitadoPage.tsx`:

- `import React, { useCallback, useEffect, useRef, useState } from "react";`
- Constante junto a `INTERVALO_DE_CONSULTA_MS`:
  ```ts
  // Separación mínima entre consultas automáticas: con la pestaña visible son a lo sumo 90 cada
  // 15 minutos, aunque se cambie de pestaña muchas veces (RES-030, RES-034).
  const SEPARACION_MINIMA_MS = 10_000;
  ```
- `const ultimaConsultaRef = useRef(0);` junto a los demás estados.
- En `consultar`, antes del `await api.get(...)`: `ultimaConsultaRef.current = Date.now();`.
- En `consultarSiEstaVisible`, después de la guarda de visibilidad:
  ```ts
  if (Date.now() - ultimaConsultaRef.current < SEPARACION_MINIMA_MS) return;
  ```
- Actualizar el comentario del efecto de sondeo: al volver a verse consulta solo si pasaron 10 s desde la última consulta.

Reglas de hooks: no hay `setState` nuevo; el único `setState` del sondeo (`setRecarga`) sigue dentro de un manejador (intervalo y evento), nunca en el cuerpo del efecto. La referencia se escribe dentro de un efecto y se lee en un manejador, nunca durante el render (cumple `react-hooks/refs` de `eslint-plugin-react-hooks` 7). `Date.now()` solo se llama en manejadores y efectos, no en el render. El efecto de sondeo conserva sus dependencias (`[estaPendiente]`): la referencia es estable.

Interacciones:

| Situación | Comportamiento |
|---|---|
| Carga inicial | El efecto de carga consulta siempre y fija la referencia. En desarrollo, `React.StrictMode` (`F/main.tsx`) ejecuta el efecto dos veces: dos GET al montar, como hoy |
| Intervalo (20 s) | Consulta si la pestaña está visible y pasaron 10 s o más; si no, espera al siguiente. La mayor separación posible entre dos consultas automáticas con la pestaña visible queda por debajo de 30 s |
| Vuelta a la pestaña | Consulta solo si pasaron 10 s o más; si no, no consulta y el intervalo sigue su curso. El intervalo nunca se detuvo: con la pestaña oculta solo no consulta |
| "Actualizar estado" | Respeta los 10 s: dentro de la separación no consulta (botón deshabilitado o clic ignorado); pasada la separación consulta de inmediato y fija la referencia, así que la consulta automática siguiente también respeta los 10 s |
| "Reintentar" (error de carga) | Igual que "Actualizar estado" (mismo ayudante) |
| Cancelación | Usa `PATCH .../cancel` (otro límite, `limitadorConsultaPublica`) y no toca la referencia. Con éxito, la reserva queda `CANCELLED`, `estaPendiente` pasa a falso y el efecto de sondeo se limpia. Con error, sigue `PENDING` y el sondeo continúa igual |
| Pago | Navega a Mercado Pago; sin efecto sobre el sondeo |

Lo que la delta de RES-034 debe respetar (fase de specs): la separación de 10 s rige para las consultas automáticas (periódicas y al volver a ser visible) y también para "Actualizar estado" y "Reintentar"; solo la carga inicial y la recarga quedan exentas. El escenario "La pestaña vuelve a estar visible" pasa a: si pasaron al menos 10 s desde la última consulta, consulta de inmediato y reanuda las periódicas; si pasaron menos, no consulta en ese momento y las periódicas siguen.

**Verificación manual en el navegador** (backend y frontend levantados, base de desarrollo, DevTools en la pestaña Network filtrada por `public/bookings`):

1. Crear una reserva de invitado y abrir `/reserva/<codigo>` con la reserva `PENDING`.
2. Anotar la hora de cada GET. Con la pestaña visible y sin tocar nada durante unos 60 s: hay un GET cada 20 s aproximadamente.
3. Cambiar de pestaña y volver diez veces en menos de 10 s: ningún GET nuevo dentro de los 10 s posteriores al último.
4. Ocultar la pestaña más de 10 s y volver: un GET inmediato al volver.
5. Pulsar "Actualizar estado" dos veces seguidas: un solo GET (el segundo clic no envía nada dentro de los 10 s), y el siguiente GET automático llega al menos 10 s después del último; repetir con "Reintentar" tras forzar un error de carga. Recargar la página (F5) dentro de los 10 s consulta de inmediato.
6. Cancelar la reserva: después del `PATCH`, ningún GET automático más.
7. Consola sin errores ni advertencias de React.

Comprobaciones automáticas del tramo: `npm run lint` y `npm run build` en `frontend/`. El frontend no tiene pruebas automáticas hasta `calidad-ci`.

### T4. Dependencias de desarrollo

Procedimiento por carpeta (`backend/`, después `frontend/`); desde los agentes, `npm.cmd`:

1. `npm audit` y `npm audit --omit=dev`: guardar la salida resumida (cantidades por severidad y paquetes).
2. `npm audit fix` (sin `--force`).
3. `git status`: aceptar solo `package-lock.json` y, si aparece, un `package.json` con rangos dentro de la misma versión mayor. Descartar con `git restore` todo lo demás (el `postinstall` del backend ejecuta `prisma skills sync`).
4. `npm audit`: solo quedan vulnerabilidades que exigen `--force`; se listan en el commit y en `apply-progress` como pendientes. `npm audit --omit=dev` sigue en 0.
5. Verificación: backend `npx tsc --noEmit`, `npm run test:unit` y `npm test` contra `reservas_prueba`; frontend `npm run lint` y `npm run build`; CI en verde después del push.

Reversa: antes del commit, `git restore package-lock.json` (y `package.json` si cambió) y `npm ci` en la carpeta. Después del commit, `git revert <commit>` y `npm ci` en las dos carpetas.

## Interfaces y contratos

No hay contratos HTTP, tipos públicos ni esquemas nuevos. Lo único nuevo es local a las pruebas y al componente:

```ts
// backend/tests/concurrenciaRenovacionSesion.test.ts (local al describe)
interface Retencion {
  soltar: () => Promise<void>;
}

// frontend/src/pages/ReservaInvitadoPage.tsx
const SEPARACION_MINIMA_MS = 10_000;
const ultimaConsultaRef = useRef(0); // React.MutableRefObject<number>
```

## Estrategia de pruebas

| Capa | Qué se prueba | Cómo | No vacuidad |
|---|---|---|---|
| db | Espera mayor a `lock_timeout` en `crearSesion` y `rotar` | Retenedora por señales, 55P03, sin efectos, éxito al soltar | Retener otra fila |
| unit | AUT-023 contadores separados | `supertest`, servicio simulado, ingreso correcto 200 | `limitadorRenovacion` en `/login` |
| unit | AUT-023 429 del cupo | 30 respuestas 429 del servicio; la 31 sin llamar al servicio | `requestWasSuccessful` que excluye el 429 |
| unit | Refactor del `orderBy` | Pruebas existentes de `limiteSesiones` y AUT-030 | Ya cubierta por la entrada invertida |
| db | Barrido con dos negocios | `ejecutarBarridoDeVencidas` sobre reservas propias | Filtro por negocio en el barrido |
| db | Semilla | Lectura de la base sembrada | Expectativa alterada |
| db | Slug repetido | `$executeRaw`, SQLSTATE 23505 | Slug libre en el INSERT |
| unit | Métricas con `COMPLETED` | Prisma simulado | Filtro `!== "CANCELLED"` |
| db | `depositPercent` posterior | `PATCH` y relectura | `updateMany` que recalcula |
| unit | anticipacion S5 | `not.toHaveBeenCalled` | Pedir a 60 minutos |
| db | Cancha inactiva | Listado por slug | Cancha activa |
| manual | Página del invitado | Navegador con Network | Pasos 3 y 5 de la guía |

Comandos por tramo: `npm run test:unit` y `npx tsc --noEmit` en el backend; las pruebas `db` con `npm test` (o `npm run test:db`) contra `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea con la URL de esa base, después de `prisma migrate deploy` y `prisma db seed`. Nunca con la `DATABASE_URL` de `backend/.env`, que no se lee. Si el clasificador de permisos bloquea las pruebas `db` de los agentes, las corre el usuario. Control de clasificación: `npm run test:unit` con una `DATABASE_URL` inalcanzable debe pasar (comprueba que `contenidoSemilla.test.ts` no quedó en `unit`).

## Matriz de amenazas

N/A: no hay enrutamiento, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos en el código que cambia. T4 ejecuta `npm audit fix` como paso operativo manual, no como código del sistema; su control es la lista blanca de archivos de D8.

## Migración y despliegue

No requiere migración. Cada tramo es un commit propio en `desarrollo` y se revierte con `git revert`; T4 además con `npm ci`. Las delta specs viven en la carpeta del cambio hasta el archivo.

## Pronóstico de líneas revisado (autoradas, adiciones más eliminaciones)

| Tramo | Contenido | Estimación |
|---|---|---|
| T1 | `orderBy` 1, nota 4-6, `lock_timeout` 80-110, contadores separados 15-25, 429 del cupo 20-30, delta AUT-023 10-15 | 130-185 |
| T2 | Barrido 35-50, semilla 50-70, slug 15-20, rótulos 25-40, `COMPLETED` 25-35, `depositPercent` 30-40, S5 1-2, cancha inactiva 15-25, delta NEG 15-25 | 210-305 |
| T2a (si se corta) | Pruebas `db`: barrido, semilla, slug, `depositPercent` y cancha inactiva | 145-205 |
| T2b (si se corta) | Pruebas `unit` y texto: `COMPLETED`, S5, rótulos y delta NEG | 65-100 |
| T3 | Componente 27-45 (con el límite de los botones), delta RES-034 15-30 | 45-75 |
| T4 | Autoradas cerca de 0; lock generado, sin estimar | 0 |
| Total autorado | | 385-565 |

Cada línea modificada cuenta dos veces (una eliminación y una adición): por eso los rótulos NEG pesan más que la cantidad de líneas tocadas. Ningún tramo supera 400 en la estimación alta; T2 es el de mayor riesgo y su corte en T2a y T2b queda previsto. Si la prueba de `lock_timeout` pasa de unas 120 líneas, va en su propio commit dentro de T1.

## Preguntas abiertas

- [x] Botón "Actualizar estado" exento de la separación de 10 s (D7): RESUELTA. El usuario decidió que "Actualizar estado" y "Reintentar" también respetan los 10 s (deshabilitar el botón o ignorar el clic, a fijar en la tarea 3.3; unas 15 a 25 líneas más); la carga inicial y la recarga siguen exentas. La delta de RES-034 y D7 ya reflejan la decisión.
- [ ] Forma exacta del error de `lock_timeout` y del 23505 bajo Prisma 5.22 (`55P03` y `negocios_slug_key` en el mensaje): se confirma en la primera corrida y se ajusta la aserción a lo observado, sin tocar producción.
- [ ] Rótulos NEG de `altaNegocio.test.ts:9-10` y `negociosPorSlug.test.ts:37`: la tabla da una propuesta; el apply decide leyendo cada caso.
