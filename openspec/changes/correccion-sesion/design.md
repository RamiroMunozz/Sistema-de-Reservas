# Diseño: correccion-sesion

## Enfoque técnico

El cambio corrige cinco puntos de la sesión persistente sin tocar el esquema de la base:

- **Servidor (U1 y U2).** Se modifica `rotar` en `backend/src/modules/auth/sesion.service.ts`:
  - la anulación de "respuesta perdida" ignora los reemplazos recientes;
  - se agrega un cupo de renovaciones por sesión;
  - la purga borra también los tokens nunca usados, contando desde su creación; los usados siguen contando desde su primer uso. Ningún token con un reemplazo dentro de la ventana del cupo se borra.
  Las reglas con números (umbrales, ventana y cupo) son funciones puras en `reglaRotacion.ts`.
- **Servidor (U3).** `crearSesion` serializa por usuario y cierra la sesión de actividad más vieja cuando se supera el máximo de 10. La regla pura vive en un archivo nuevo, `limiteSesiones.ts`.
- **Cliente (U4).** `Navbar.tsx` cierra la sesión y navega dentro de un mismo `startTransition`. `leerSesion` pasa a llamarse `restaurarSesionODescartar`.

Sigue la propuesta aprobada y el diseño archivado de `sesion-persistente` (D3, D4 y D6). Respeta `AGENTS.md`: Prisma solo en servicios, sin `any` y fechas en UTC con el reloj inyectable del servicio.

## Decisiones de arquitectura

### D1. La anulación de "respuesta perdida" filtra por antigüedad

**Elección:** la decisión `respuesta_perdida` de `decidirRotacion` no cambia. Cambia el `updateMany` que anula los reemplazos:

```ts
where: {
  padreId: token.id,
  usadoEn: null,
  invalidadoEn: null,
  createdAt: { lt: limiteAnulacionRespuestaPerdida(ahora) }, // ahora - 60 s
}
```

Un reemplazo creado hace exactamente 60 s **no** se anula: la regla dice "hace más de 60 s", por eso se usa `lt`.

`rotar` pasa a escribir `createdAt: ahora` en el token nuevo, y `crearSesion` hace lo mismo en la sesión y en su primer token. Así el filtro usa el mismo reloj que las pruebas, y no `now()` de la base.

**Alternativas descartadas:**
- Candado del cliente sobre `localStorage`, `BroadcastChannel` o "la última respuesta pisa": fuera de alcance por decisión del usuario, y el frontend no tiene pruebas.
- Anular solo si el reemplazo es de otra "ronda" (comparar con `usadoEn` del padre): depende de que `usadoEn` no cambie, y el plazo por antigüedad es más simple de explicar y de probar.

**Razón:** en la carrera de la advertencia 1, la segunda renovación anulaba el reemplazo que la primera acababa de emitir. Con el filtro, ese reemplazo tiene menos de 60 s y sigue válido. Es la misma tolerancia que ya da la gracia de AUT-018: pueden quedar hermanos válidos sin usar, que la purga borra a los 30 días (D3).

**Recorrido de la carrera con la corrección:**

| Momento | Pedido | Decisión | Efecto |
|---|---|---|---|
| `u` | T0 | `normal` | T0 usado, nace T1 (la respuesta se pierde) |
| `u + 5 min` | A con T0 | `respuesta_perdida` | Anula T1 (5 min), nace T2 |
| `u + 5 min` | B con T0 | `respuesta_perdida` | T2 tiene 0 s: no se anula; nace T3 |
| después | A con T2 | `normal` | 200; T3 queda huérfano y válido hasta la purga |

Riesgo residual: si B llega al servidor más de 60 s después que A, T2 se anula igual. Con el corte del cliente a 10 s y `lock_timeout` de 5 s, no es un caso realista.

### D2. Cupo de 30 renovaciones cada 15 minutos por sesión

**Elección:**
- Se evalúa dentro de `rotar`, con la sesión ya bloqueada (`FOR UPDATE`), **solo cuando la decisión es `emitir`** y **antes de cualquier escritura**.
- Se cuentan los tokens de la sesión con `padreId` no nulo y `createdAt > ahora - 15 min`. El filtro de `padreId` deja afuera el token del ingreso, que no es una renovación. Así se permiten 30 renovaciones y la número 31 responde 429.
- Si el conteo llega a 30, la transacción devuelve `{ tipo: "limitada", idSesion }` sin escribir nada: el token no se marca usado, no nace otro y `venceEn` no cambia. Después de confirmar, `renovar` registra `console.warn` con el id de la sesión (nunca el token) y lanza `new AppError("Demasiados intentos. Probá de nuevo más tarde.", 429)`. Es el mismo texto que ya usa `limitadorRenovacion.ts`.
- La revocación tiene prioridad: `rechazar` y `revocar` se resuelven antes, así que una sesión revocada o un reúso responden 401 aunque el cupo esté lleno.
- Cuentan todas las emisiones: `normal`, `gracia` y `respuesta_perdida`. Lo que se limita es el crecimiento de filas.

**Alternativas descartadas:**
- Limitador por IP en memoria: descartado por el usuario.
- Columna contador en la sesión: exige migración y una ventana deslizante en SQL, sin ganancia frente a contar filas que ya existen.
- Contar todas las filas de la ventana y usar 31 como tope: el resultado cambiaría según si el ingreso cayó o no dentro de la ventana.

**Razón:** la cuenta persiste en la base, no afecta a otros usuarios ni a otras sesiones, y el bloqueo de la sesión ya garantiza que dos renovaciones no cuenten a la vez.

**Efecto lateral aceptado:** `limitadorRenovacion.ts` usa `skipSuccessfulRequests`, así que cada 429 del cupo suma también un fallo al limitador por IP. En el uso normal no se llega al cupo, y el cliente no reintenta en bucle (AUT-024 conserva la sesión ante un 429).

**La cuenta no pierde filas (R3-001, cerrado en U2d):** la purga de D3 no borra un token con un reemplazo creado dentro de la ventana, así que `padreId` (`ON DELETE SET NULL`) nunca queda nulo en un reemplazo que todavía cuenta. El argumento no depende del recorrido:

1. La única operación que borra tokens de una sesión que sigue en uso es la purga (`crearSesion` borra sesiones enteras, revocadas o vencidas).
2. La purga no borra una fila creada dentro de la ventana: una nunca usada es demasiado nueva para el plazo de 30 días, y una usada se usó después de crearse.
3. La purga solo borra un padre si ningún hijo cumple `createdAt > ahora - 15 min`. Los que pierden el padre ya no cumplen esa condición, y tampoco la cumplen en una renovación posterior, porque `ahora` solo avanza (se lee con la sesión ya bloqueada).
4. El conteo y la purga usan el mismo `inicioVentana`: un reemplazo creado hace exactamente 15 minutos no cuenta y no retiene a su padre.

Por lo tanto, toda renovación exitosa de la ventana conserva su fila con `padreId`, también con varios padres escalonados. El supuesto es el mismo que el de la ventana: el reloj del servicio no retrocede.

Medición contra la base descartable (2026-12-04), renovaciones exitosas dentro de 15 minutos con un cupo de 30:

| Recorrido | Pasos | Antes de U2d | Con U2d |
|---|---|---|---|
| Respuestas perdidas repetidas | El padre se usa el día 0 y de nuevo el día 20. El día 40 se presenta 29 veces y después se renueva en cadena desde uno de esos reemplazos | 59 | 30 |
| En el límite de los 30 días | El padre se usa el día 0, se presenta 29 veces un minuto antes del día 30 y un minuto después se renueva en cadena desde uno de esos reemplazos | 59 | 30 |
| Padres escalonados | Tres hermanos usados con 5 minutos de diferencia suman 29 reemplazos un minuto antes del día 30; se renueva en cadena 1, 6 y 11 minutos después del día 30 | 40 | 30 |

### D3. Purga: usados desde su uso, nunca usados desde su creación, salvo los que tienen un reemplazo reciente

**Elección:** el `deleteMany` de `rotar` borra con un solo límite de 30 días (`limitePurga`):

```ts
where: {
  sesionId: token.sesionId,
  hijos: { none: { sesionId: token.sesionId, createdAt: { gt: inicioVentana } } }, // el cupo (D2)
  OR: [
    { usadoEn: { lt: limite } },                  // usados: desde su primer uso
    { usadoEn: null, createdAt: { lt: limite } }, // nunca usados: desde su creación
  ],
}
```

Corre en la misma transacción, después de crear el reemplazo y solo en las emisiones. `inicioVentana` es el mismo valor que usa el conteo del cupo.

**Razón:** los tokens usados conservan la retención que tenían antes del cambio, así que la detección de reúso (AUT-020) no se debilita. Lo que se agrega es el borrado de los nunca usados (hermanos de la gracia, huérfanos de D1 e invalidados), que nunca tienen hijos. Un token usado que ya cumplió el plazo se retiene, además, mientras tenga un reemplazo dentro de la ventana, y se borra en la primera renovación posterior a eso. Mientras se conserva, AUT-019 y AUT-020 se le aplican como a cualquier otro.

**El presentado no necesita una exclusión propia:** su reemplazo se crea antes de la purga con `createdAt: ahora`, así que el filtro de hijos lo conserva siempre, también en "respuesta perdida" con un primer uso de más de 30 días (comprobado: al quitar el filtro de hijos fallan esa prueba y las del cupo).

**`sesionId` dentro del filtro de hijos:** no cambia el resultado (un reemplazo pertenece a la sesión de su padre). Prisma genera `id NOT IN (SELECT padre_id ...)` sin correlación; sin `sesionId`, la subconsulta recorrería los tokens de todas las sesiones. Con él usa `tokens_refresco_sesion_id_idx` (comprobado con `EXPLAIN` sobre 100.000 filas en la base descartable).

**Alternativas descartadas:**
- Contar la retención de todos los tokens desde su creación (versión aplicada en el tramo 2). Borraba tokens usados hace poco, con lo que su reúso dejaba de revocar la sesión (R1-001), y dejaba nulo el `padreId` de reemplazos recientes en el flujo normal (R3-001).
- Excluir solo el presentado (versión de U2c). Una renovación desde un reemplazo borraba al padre ya vencido y sus reemplazos recientes dejaban de contar.
- Marcar la renovación en una columna propia, en lugar de usar `padreId`: exige migración.

**Riesgo aceptado (ya registrado en la exploración):** un token invalidado que se borró ya no se encuentra. Si alguien lo presenta, recibe 401 sin revocar la sesión.

### D4. Máximo de 10 sesiones activas por usuario

**Elección:** `crearSesion(tx, usuarioId)` hace, en este orden:

1. `SET LOCAL lock_timeout = '5s'`.
2. `SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE`: serializa los ingresos del mismo usuario.
3. Borra las sesiones revocadas o vencidas del usuario (como hoy).
4. `SELECT id FROM sesiones_usuario WHERE usuario_id = $1 FOR UPDATE`: espera a que terminen las renovaciones y cierres en curso de sus sesiones.
5. Relee las sesiones activas (`revocadaEn` nula y `venceEn > ahora`), ordenadas por `venceEn`, `createdAt` e `id` ascendentes.
6. `elegirSesionesACerrar(activas, MAXIMO_SESIONES_ACTIVAS)` devuelve las que sobran para que, con la nueva, queden 10. Se revocan con `updateMany({ where: { id: { in }, revocadaEn: null }, data: { revocadaEn: ahora } })`.
7. Crea la sesión y su primer token con `createdAt: ahora`.

El ingreso nunca se rechaza por este motivo. El registro usa el mismo camino: el usuario recién creado tiene cero sesiones.

**"Menos usada" sin columna nueva:** cada emisión fija `venceEn = ahora + 30 días`, y la sesión nueva nace con `venceEn = creación + 30 días`. Entonces `venceEn - 30 días` es exactamente la última renovación o, si nunca renovó, la creación. Ordenar por `venceEn` ascendente es ordenar por actividad más vieja. Si cambiara `VIGENCIA_SESION_MS`, el orden se mezclaría por un tiempo; se anota en el código.

**Cerrar = revocar, no borrar.** Mantiene el mismo significado que el cierre de AUT-022 y que una revocación. La fila revocada se borra en el próximo ingreso (paso 3), así que las filas siguen acotadas.

**Por qué `FOR NO KEY UPDATE` y no `FOR UPDATE`:** las tablas que apuntan a `users` (reservas, sesiones) toman `FOR KEY SHARE` al insertar. `FOR UPDATE` las haría esperar; `FOR NO KEY UPDATE` no choca con `FOR KEY SHARE` y sí con otro `FOR NO KEY UPDATE`, que es lo que hace falta.

**Alternativas descartadas:**
- `pg_advisory_xact_lock(4, hashtext(usuarioId))`: funciona, pero abre otro espacio de claves y D4 del diseño archivado ya prefirió bloquear la fila cuando existe.
- Sin el paso 4: un ingreso podría cerrar una sesión que se acaba de renovar, porque la eligió con datos de antes de la renovación.
- Sin el paso 2 (solo el paso 4): con cero sesiones previas no hay filas que bloquear, y dos ingresos simultáneos podrían dejar 11.
- Columna `ultimaActividad` o índice nuevo: no hace falta (ver "Migración").
- Rechazar el ingreso número 11: descartado por el usuario.

### D5. Orden de bloqueos y ausencia de interbloqueos

| Operación | Qué bloquea, en orden |
|---|---|
| Ingreso y registro (`crearSesion`) | fila de `users` (`NO KEY UPDATE`) → filas de `sesiones_usuario` del usuario |
| Renovación (`rotar`) | una fila de `sesiones_usuario` (`FOR UPDATE`) |
| Cierre (`cerrar`) | una fila de `sesiones_usuario` (el `UPDATE`) |
| Borrar un usuario | fila de `users` → sus sesiones (cascada) |
| Reserva con cuenta | `KEY SHARE` sobre `users` al insertar (compatible con `NO KEY UPDATE`) |

Ninguna operación toma una sesión y después el usuario, y solo el ingreso toma varias sesiones, siempre con el usuario ya bloqueado. Por eso no hay ciclo posible.

La renovación lee al usuario con un `SELECT` común, sin bloqueo. Actualizar `venceEn` no toca la clave foránea, así que no pide `KEY SHARE` sobre `users`.

Como el ingreso ahora puede esperar bloqueos hasta 5 s, `login` y `register` pasan a usar `OPCIONES_DE_TRANSACCION` (`maxWait: 5000`, `timeout: 10000`), que se exporta desde `sesion.service.ts`. Con el valor por defecto de Prisma (5 s), la transacción podría cortarse con P2028 antes que el `lock_timeout`.

Esta tabla se copia a `.claude/skills/dominio-reservas/SKILL.md`, junto al orden de bloqueos de Mercado Pago.

### D6. Cierre voluntario con `startTransition` en `Navbar`

**Elección:**

```tsx
import { startTransition } from "react";

const handleLogout = () => {
  startTransition(() => {
    logout();
    navigate("/login");
  });
};
```

`logout()` llama a `setSesion(null)` y dispara `sesion-cambiada` de forma síncrona, así que las dos actualizaciones de estado quedan en la misma transición que la navegación. React pinta una sola vez: sin sesión y ya en `/login`. `ProtectedRoute` no llega a redirigir con `state.from`, y `LoginPage` vuelve a `/`.

**Verificación:** manual, en el navegador. Ingresar en `/mis-reservas`, cerrar sesión, volver a ingresar y comprobar que se llega a `/`.

**Alternativa ya aprobada, solo si la verificación falla:** una marca de cierre voluntario en `AuthContext`.
- `logout()` la enciende y `login()` la apaga.
- `ProtectedRoute` redirige a `/login` sin `state.from` cuando la marca está encendida.
- Se guarda en un `useRef` o en el mismo estado de la sesión, nunca con `setState` en el cuerpo de un `useEffect`.

**Otras pestañas:** sin cambios. Se enteran por el evento `storage`, `ProtectedRoute` las manda a `/login` con `state.from` y, al ingresar, vuelven a donde estaban.

**Alternativas descartadas:** `useTransitions={false}` en el router (cambia toda la navegación); que `LoginPage` ignore `from` (no distingue el cierre voluntario).

### D7. Renombre y comentario del cliente

- `leerSesion` pasa a `restaurarSesionODescartar` en `frontend/src/api/sesion.ts` y en su único uso, `AuthContext.tsx` (inicializador de `useState`). Es un renombre mecánico.
- El comentario sobre `conCandado` (`sesion.ts`, línea 159 aprox.) se reemplaza por:

```ts
// El candado ordena las renovaciones entre pestañas. Sin Web Locks (fuera de HTTPS y de
// localhost), dos pestañas pueden renovar con el mismo token: el servidor lo tolera con la
// gracia de 60 s y, tras una respuesta perdida, sin anular los reemplazos recientes (AUT-019).
```

## Flujo de datos

```
POST /auth/refresh -> SesionService.renovar
  $transaction (lock_timeout 5 s):
    token por hash -> FOR UPDATE sesión -> se relee
    decidirRotacion
      rechazar ---------------------------------> rechazada -> 401
      revocar  -> revocadaEn -------------------> revocada  -> 401 (+ warn)
      emitir   -> contar renovaciones de la ventana
                  >= 30 --------------------------> limitada -> 429 (+ warn), sin efectos
                  <  30 -> [respuesta_perdida] anular hijos sin usar de más de 60 s
                        -> marcar usado (si es el primer uso)
                        -> crear hijo (createdAt = ahora)
                        -> extender venceEn
                        -> purgar usados hace más de 30 días y nunca usados creados hace más de 30 días,
                           salvo los que tienen un reemplazo de la ventana (incluye el presentado)
                        -> emitida -> 200

POST /auth/login | /auth/register -> AuthService -> $transaction(OPCIONES) -> crearSesion
  lock_timeout 5 s
  -> FOR NO KEY UPDATE usuario
  -> borrar sesiones revocadas o vencidas
  -> FOR UPDATE sesiones del usuario -> releer activas (orden por venceEn)
  -> revocar las sobrantes -> crear sesión y primer token (createdAt = ahora)

Navbar (cierre) -> startTransition { logout(); navigate("/login") } -> /login sin from -> ingreso -> /
```

## Cambios de archivos

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/modules/auth/reglaRotacion.ts` | Modificar | Constantes `VENTANA_CUPO_MS` (15 min), `CUPO_RENOVACIONES` (30) y `RETENCION_TOKENS_MS` (30 días); funciones `limiteAnulacionRespuestaPerdida`, `inicioVentanaCupo`, `superaCupo` y `limitePurga` |
| `backend/src/modules/auth/limiteSesiones.ts` | Crear | `MAXIMO_SESIONES_ACTIVAS = 10` y `elegirSesionesACerrar` (pura) |
| `backend/src/modules/auth/sesion.service.ts` | Modificar | `rotar`: cupo, anulación filtrada, `createdAt: ahora`, purga nueva y resultado `limitada`; `renovar`: 429; `crearSesion`: bloqueos, máximo y `createdAt: ahora`; exporta `OPCIONES_DE_TRANSACCION` |
| `backend/src/modules/auth/auth.service.ts` | Modificar | `login` y `register` pasan `OPCIONES_DE_TRANSACCION` a `$transaction` |
| `backend/tests/reglaRotacion.test.ts` | Modificar | `unit`: límites de 60 s, ventana, cupo 29/30 y purga |
| `backend/tests/limiteSesiones.test.ts` | Crear | `unit`: `elegirSesionesACerrar` con 9, 10 y 12 sesiones y desempates |
| `backend/tests/rutasSesion.test.ts` | Modificar | `unit`: `renovar` lanza 429 y la ruta responde 429 con el detalle |
| `backend/tests/authRoles.test.ts` | Modificar | El mock de Prisma suma `$executeRaw`, `$queryRaw`, `sesionUsuario.findMany` y `updateMany`, que ahora usa `crearSesion` |
| `backend/tests/sesionPersistente.test.ts` | Modificar | `db`: escenarios de D1 a D4 con el reloj inyectado |
| `backend/tests/concurrenciaRenovacionSesion.test.ts` | Modificar | `db`: carrera de D1 en paralelo, ingresos simultáneos, ingreso y renovación a la vez |
| `frontend/src/components/Navbar.tsx` | Modificar | `startTransition` en `handleLogout` |
| `frontend/src/api/sesion.ts` | Modificar | Renombre y comentario |
| `frontend/src/context/AuthContext.tsx` | Modificar | Renombre (y la marca de D6 solo si hace falta) |
| `frontend/src/components/ProtectedRoute.tsx` | Modificar (solo si hace falta) | Leer la marca de D6 |
| `openspec/changes/correccion-sesion/specs/autenticacion/spec.md` | Crear | Delta spec (fase `sdd-spec`) |
| `.claude/skills/dominio-reservas/SKILL.md` | Modificar | Máximo de sesiones y orden de bloqueos de la sesión |

No se crean ni modifican migraciones.

## Interfaces y contratos

```ts
// backend/src/modules/auth/reglaRotacion.ts (agregados)
export const VENTANA_CUPO_MS = 15 * 60 * 1000;
export const CUPO_RENOVACIONES = 30;
export const RETENCION_TOKENS_MS = 30 * 24 * 60 * 60 * 1000;

/** Los reemplazos sin usar creados antes de este instante se anulan en "respuesta perdida". */
export function limiteAnulacionRespuestaPerdida(ahora: Date): Date; // ahora - GRACIA_ROTACION_MS
/** Cuentan para el cupo las renovaciones creadas después de este instante. */
export function inicioVentanaCupo(ahora: Date): Date;                // ahora - VENTANA_CUPO_MS
export function superaCupo(renovacionesEnVentana: number): boolean;  // >= CUPO_RENOVACIONES
/** Se purgan los tokens usados antes de este instante y los nunca usados creados antes de él,
 *  salvo los que tienen un reemplazo creado dentro de la ventana del cupo. */
export function limitePurga(ahora: Date): Date;                      // ahora - RETENCION_TOKENS_MS
```

```ts
// backend/src/modules/auth/limiteSesiones.ts
export const MAXIMO_SESIONES_ACTIVAS = 10;

export interface SesionActiva { id: string; venceEn: Date; createdAt: Date }

/**
 * Devuelve los ids a cerrar para que, al sumar una sesión nueva, queden `maximo`.
 * Cierra primero la de actividad más vieja (menor `venceEn`; desempata `createdAt` y después `id`).
 * No depende del orden de entrada.
 */
export function elegirSesionesACerrar(activas: readonly SesionActiva[], maximo: number): string[];
```

```ts
// backend/src/modules/auth/sesion.service.ts (cambios)
export const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 10000 };

type ResultadoRenovacion =
  | { tipo: "emitida"; sesion: SesionEmitida }
  | { tipo: "revocada"; idSesion: string }
  | { tipo: "limitada"; idSesion: string }   // nuevo: 429 sin efectos
  | { tipo: "rechazada" };
```

Respuestas HTTP: solo se agrega `POST /auth/refresh` → 429 `{ detail: "Demasiados intentos. Probá de nuevo más tarde." }` por el cupo de la sesión. El ingreso y el registro no cambian su respuesta.

## Estrategia de pruebas

TDD estricto en el backend: RED observado antes de cada GREEN. `npm run test:unit` para iterar; `npm test` solo contra `reservas_prueba` recién sembrada. El frontend no tiene pruebas.

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unit | `limiteAnulacionRespuestaPerdida`, `inicioVentanaCupo`, `limitePurga` (valores exactos); `superaCupo(29)` falso y `superaCupo(30)` verdadero | `reglaRotacion.test.ts` |
| Unit | `elegirSesionesACerrar`: 9 activas → ninguna; 10 → la de menor `venceEn`; 12 → las 3 más viejas; empate de `venceEn` resuelto por `createdAt` y después `id`; entrada desordenada | `limiteSesiones.test.ts` |
| Unit | La ruta responde 429 con el detalle cuando `renovar` lanza el error del cupo; el ingreso y el registro siguen iguales con el mock nuevo | `rutasSesion.test.ts`, `authRoles.test.ts` |
| DB (U1) | Respuesta perdida y, a los 5 min, dos renovaciones seguidas con T0: T1 queda anulado y renovar con T2 y con T3 responde 200, sin revocar la sesión. **RED esperado hoy:** la segunda anula T2 y renovar con T2 revoca la sesión. Un reemplazo de exactamente 60 s no se anula; uno de 60 s + 1 ms sí | `sesionPersistente.test.ts`, reloj inyectado |
| DB (U1) | La misma carrera en paralelo (`Promise.all`): la sesión sigue vigente y los dos tokens recibidos sirven | `concurrenciaRenovacionSesion.test.ts` |
| DB (U2) | 30 renovaciones en la ventana dan 200 y la 31 da 429 sin efectos (token sin `usadoEn` nuevo, sin fila nueva, `venceEn` igual, sesión sin revocar); al pasar 15 min vuelve a dar 200; otra sesión del mismo usuario no se ve afectada; con el cupo lleno, un reúso responde 401 y revoca | `sesionPersistente.test.ts` |
| DB (U2) | Purga: un hermano nunca usado creado hace más de 30 días se borra al rotar; un token usado se borra a los 30 días de su primer uso, no de su creación; un token creado hace más de 30 días y usado hace poco se conserva y su reúso revoca; el presentado, que acaba de recibir un reemplazo, se conserva aunque se haya usado hace más de 30 días (caso "respuesta perdida" repetido) | `sesionPersistente.test.ts` |
| DB (U2) | Purga y cupo: con un padre creado hace 31 días y usado recién, 29 reemplazos y una renovación desde uno de ellos, la siguiente responde 429 y los 29 conservan su `padreId`; los tres recorridos de D2 quedan en 30; un padre usado hace 31 días se conserva con un reemplazo de 15 min menos 1 ms y se borra con uno de 15 min, 15 min y 1 ms o una hora | `sesionPersistente.test.ts` |
| DB (U3) | Con 10 sesiones activas, la 11 se crea y queda revocada la de actividad más vieja (una sesión vieja pero renovada hace poco sobrevive); las revocadas y vencidas no cuentan; ingreso por HTTP responde 200 | `sesionPersistente.test.ts` |
| DB (U3) | Con 9 sesiones, 3 ingresos en paralelo dejan exactamente 10 activas; un ingreso y la renovación de la sesión más vieja en paralelo terminan sin error de bloqueo | `concurrenciaRenovacionSesion.test.ts` |
| Regresión | Pagos, webhook, reserva de invitado y OAuth de Mercado Pago | `npm test` completo |
| Frontend | Cierre voluntario y nuevo ingreso → `/`; otra pestaña conserva `from`; renombre | `npm run lint`, `npm run build` y prueba manual en el navegador |

## Matriz de amenazas

No aplica (`N/A`): no hay enrutamiento de agentes, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos.

Amenazas propias de la sesión que cambian:

| Amenaza | Respuesta |
|---|---|
| Crecimiento sin límite de filas por renovaciones | Cupo por sesión (D2) y purga a los 30 días, también de los nunca usados (D3) |
| Crecimiento sin límite de sesiones por ingresos | Máximo de 10 activas (D4); las revocadas se borran en el próximo ingreso |
| Pérdida de sesión legítima sin Web Locks | Anulación solo de reemplazos de más de 60 s (D1) |
| Interbloqueos nuevos por el bloqueo del usuario | Orden fijo usuario → sesión (D5) y `lock_timeout` de 5 s |
| Un atacante con muchos ingresos cierra las sesiones del usuario | Necesita la contraseña; con ella ya podía cerrarlas. Riesgo aceptado |

## Migración y despliegue

**No se requiere migración.**

- **Conteo del cupo:** usa `tokens_refresco_sesion_id_idx` y filtra por `created_at`. Con el cupo y la purga, una sesión tiene en el peor caso de abuso, en una cota holgada, los tokens creados en los últimos 60 días (unas 172.800 filas a 30 cada 15 min, porque un token puede usarse cerca del día 30 y retenerse 30 más; los padres retenidos por tener un reemplazo reciente agregan como mucho 30), y unas 3.000 en el uso normal (una renovación cada 15 min). Esa cuenta solo la paga la sesión que abusa, bajo su propio bloqueo. Un índice compuesto `(sesion_id, created_at)` queda como mejora futura si se mide lentitud.
- **Máximo de sesiones:** usa `sesiones_usuario_usuario_id_idx`; un usuario tiene pocas filas.
- **Datos existentes:** los tokens creados antes del cambio tienen `createdAt` de la base, que es el mismo reloj real. La primera rotación de cada sesión puede borrar muchos tokens viejos sin usar; es esperado.
- **Usuarios con más de 10 sesiones al desplegar:** se recortan en su próximo ingreso. No hace falta un script.
- **Reversa:** `git revert` por unidad (ver la propuesta). No hay datos que restaurar.

Entrega en las unidades de la propuesta (U1 a U4), un commit del usuario por unidad en `desarrollo`, sin PR. U1 y U2 tocan `rotar` y van seguidas.

## Preguntas abiertas

Ninguna bloquea el diseño. Hay que alinear con la delta spec, que se escribe en paralelo:

- [ ] Límites exactos: el reemplazo de exactamente 60 s no se anula; la ventana del cupo cuenta los tokens con `createdAt > ahora - 15 min`; la purga borra los usados con `usadoEn < ahora - 30 días` y los nunca usados con `createdAt < ahora - 30 días`, salvo los que tienen un reemplazo con `createdAt > ahora - 15 min`.
- [x] Camino residual del cupo (D2, R3-001): aprobada su corrección en este cambio (U2d, 2026-12-04), sin migración.
- [ ] El cupo cuenta solo renovaciones (el token del ingreso no cuenta) y el 429 usa el detalle "Demasiados intentos. Probá de nuevo más tarde.".
- [ ] Cerrar la sesión sobrante es revocarla (no borrarla), y "actividad más vieja" se ordena por `venceEn`.
- [ ] El 429 del cupo también suma un fallo al limitador por IP de AUT-023.
