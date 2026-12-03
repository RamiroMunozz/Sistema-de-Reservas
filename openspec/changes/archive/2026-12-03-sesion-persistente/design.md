# Diseño: sesión persistente

## Enfoque técnico

Se agrega una sesión de servidor con token de refresco opaco y rotativo. El token de acceso (JWT) sigue igual: 15 minutos, firmado, y `authenticate` lo valida sin consultar la base.

- **Backend:** dos tablas nuevas (`sesiones_usuario` y `tokens_refresco`). Un servicio nuevo, `SesionService`, emite, rota y revoca. La regla de rotación es una función pura (`decidirRotacion`). El servicio aplica su resultado dentro de una transacción que bloquea la fila de la sesión. Hay dos rutas nuevas: `POST /api/v1/auth/refresh` y `POST /api/v1/auth/logout`. Login y registro suman `refreshToken` a su respuesta.
- **Frontend:** un módulo `api/sesion.ts` es el único que toca `localStorage` y la renovación. `api/axios.ts` suma un interceptor de respuestas que renueva y reintenta una vez. `AuthContext` se sincroniza con el evento `storage` (otras pestañas) y con un evento propio (la misma pestaña).

Sigue el diseño previo aprobado por el usuario (`exploration.md`) y la propuesta. Respeta `AGENTS.md`: el controlador solo maneja HTTP, Prisma solo se usa en servicios, sin `any` y fechas en UTC.

## Decisiones de arquitectura

### D1. Dos tablas: sesión y token de refresco

**Elección:** `SesionUsuario` (una por inicio de sesión) y `TokenRefresco` (uno por rotación, con `padreId` hacia el token que lo originó). Se guarda solo el hash SHA-256 del token.
**Alternativas descartadas:**
- Una sola tabla con el token actual de la sesión: no permite distinguir "respuesta perdida" de "reúso", porque se pierde la historia de quién originó a quién.
- JWT de refresco firmado: no se puede revocar sin una lista negra, y rotar `JWT_SECRET` lo invalidaría.
**Razón:** la cadena padre-hijo es lo mínimo que necesita la regla de rotación. La sesión es la unidad que se revoca y que vence.

### D2. Reusar `modules/public/tokenAcceso.ts`

**Elección:** `generarToken()`, `hashearToken()` y `TOKEN_VALIDO` se importan desde `modules/public/tokenAcceso.ts`, sin moverlos. Solo se generaliza su comentario: hoy dice que es el token de la reserva de invitado.
**Alternativa descartada:** moverlos a `core/`. Tocaría la reserva de invitado, que está fuera de alcance.
**Razón:** el formato es el mismo (32 bytes en base64url, 43 caracteres) y ya tiene pruebas. Moverlo queda para cuando un tercer módulo lo necesite.

### D3. La regla de rotación es una función pura

**Elección:** `decidirRotacion(entrada): DecisionRotacion` en `modules/auth/reglaRotacion.ts`. No usa la base ni el reloj: recibe `ahora` como dato.
**Alternativa descartada:** escribir la regla dentro del servicio. Solo se podría probar con la base y sería más difícil cubrir cada caso borde (por ejemplo, exactamente 60 s).
**Razón:** es la parte con más casos y más riesgo. Así se prueba en `unit` con TDD estricto.

Los casos se evalúan en este orden. Gana el primero que se cumple:

| # | Condición | Decisión | Efecto |
|---|---|---|---|
| 1 | La sesión tiene `revocadaEn` | `rechazar` | Ninguno |
| 2 | `sesion.venceEn <= ahora` | `rechazar` | Ninguno |
| 3 | El token tiene `invalidadoEn` | `revocar` | Revoca la sesión entera |
| 4 | El token no se usó (`usadoEn` nulo) | `emitir` (`normal`) | Marca el token usado y crea un hijo |
| 5 | `ahora - usadoEn <= 60 s` | `emitir` (`gracia`) | Crea otro hijo; el token sigue marcado como usado |
| 6 | Algún hijo del token ya se usó | `revocar` | Revoca la sesión entera |
| 7 | Ningún hijo se usó | `emitir` (`respuesta_perdida`) | Invalida los hijos sin usar y crea un hijo nuevo |

Toda decisión `emitir` extiende `sesion.venceEn` a `ahora + 30 días`.

Notas:
- **Caso 3:** un token invalidado nunca lo tiene el cliente legítimo, porque su respuesta se perdió y el cliente recuperó la sesión con el token anterior (caso 7). Si alguien lo presenta, lo obtuvo por otra vía: se trata como robo y se revoca la sesión entera, igual que en el caso 6. La revocación se confirma antes de responder 401 (D4).
- **Caso 5:** la gracia se evalúa antes que el reúso. Dos pestañas que renuevan casi a la vez no cierran la sesión, aunque una ya haya usado su hijo. El hermano que queda sin usar no se invalida: el cliente guarda un solo token y el hermano queda huérfano. Riesgo aceptado.
- **Límite exacto de la gracia:** 60 s cuenta como dentro de la gracia (`<=`).

### D4. La rotación corre en una transacción con `SELECT ... FOR UPDATE` sobre la sesión

**Elección:**
1. Dentro de `prisma.$transaction`, se ejecuta `SET LOCAL lock_timeout = '5s'`, igual que `conexionMercadoPago.service.ts` y `bloqueoCancha.ts`.
2. Se busca el token por hash. Si no existe, el resultado es `rechazar`.
3. Se bloquea la sesión con `SELECT id FROM sesiones_usuario WHERE id = $1 FOR UPDATE` (`$queryRaw`).
4. Después del bloqueo se vuelven a leer el token, la sesión, el usuario y si hay un hijo usado. En READ COMMITTED, esa lectura ve lo último que confirmó cualquier otra transacción.
5. Se decide con `decidirRotacion` y se aplican los efectos.

La transacción devuelve un resultado (`emitida`, `revocada` o `rechazada`) y no lanza errores de negocio. El `UnauthorizedError` se lanza **después** de confirmar. Si se lanzara adentro, la revocación de los casos 3 y 6 se desharía.
**Alternativas descartadas:**
- Bloqueo consultivo (`pg_advisory_xact_lock`): la sesión ya es una fila. Bloquearla es más directo y no consume otro espacio de claves.
- Bloquear la fila del token: dos tokens distintos de la misma sesión (padre e hijo) podrían decidir a la vez y saltearse la detección de reúso.
**Razón:** todas las decisiones dependen del árbol de tokens de una sola sesión. Bloquear la sesión ordena una tras otra todas las renovaciones de esa sesión, y deja sin bloquear a las demás sesiones.

### D5. La renovación relee el rol y el negocio con `armarPayloadJwt`

**Elección:** la transacción lee el usuario de la sesión (`id`, `email`, `firstName`, `lastName`, `role`, `negocioId`). El JWT nuevo se arma con `armarPayloadJwt(usuario)`, igual que en el login. Si el usuario se borró, la cascada ya borró la sesión: el token no existe y la respuesta es 401.
**Decisión ya tomada:** con un negocio inactivo, la renovación se comporta igual que el login, que no revisa si el negocio está activo.
**Razón:** un cambio de rol o la baja del usuario surten efecto en la próxima renovación (a lo sumo 15 minutos), sin consultar la base en cada pedido.

### D6. Vencimiento y limpieza

**Elección:**
- **Vencimiento:** `venceEn = ahora + 30 días` al crear la sesión y en cada rotación aceptada. Se compara con el reloj de la aplicación (`reloj()` inyectable), nunca con `now()` de la base, para no mezclar relojes.
- **Limpieza al iniciar sesión:** el login y el registro borran las sesiones del mismo usuario que estén revocadas o vencidas. Corre en la misma transacción que crea la sesión nueva.
- **Limpieza al rotar:** se borran los tokens **de la misma sesión** con `usadoEn < ahora - 30 días`. Corre dentro de la transacción y con la sesión ya bloqueada. `padreId` usa `ON DELETE SET NULL`, así que los hijos sobreviven.
**Alternativas descartadas:**
- Un trabajo programado de limpieza: hoy no hay ninguno en el backend, y agregarlo excede el alcance.
- No limpiar nada: la tabla crece sin límite.
**Razón:** cuesta poco y queda acotado a un usuario o a una sesión. Si alguien presenta un token borrado, no se encuentra y recibe 401, el mismo resultado que un reúso pero sin revocar. Queda aceptado que las sesiones abandonadas de un usuario que nunca vuelve a entrar se acumulan.

### D7. `logout` recibe el token de refresco y responde siempre 204

**Elección:** `POST /auth/logout` con `{ refreshToken }` en el cuerpo y sin `authenticate`, porque el token de acceso puede estar vencido. Busca el token por hash y revoca su sesión con `updateMany({ where: { id, revocadaEn: null }, data: { revocadaEn: ahora } })`. Responde 204 aunque el token no exista, la sesión ya esté cerrada o el cuerpo no tenga el formato correcto. Con un cuerpo mal formado no consulta la base.
**Alternativa descartada:** responder 400 a un cuerpo mal formado, como hacen las demás rutas. El cierre es de mejor esfuerzo y el cliente no puede hacer nada con un 400.
**Cuerpo ausente, mal formado o JSON inválido (AUT-022):**
- **Cuerpo ausente o con otro `Content-Type`:** `express.json()` deja `req.body` sin definir. El controlador valida con `cierreSesionSchema.safeParse(req.body ?? {})` (no usa `parse`, que lanzaría un error y daría 400). Si la validación falla, responde 204 sin llamar al servicio. Lo mismo vale para una forma incorrecta (sin `refreshToken`, otro tipo o un formato que no cumple `TOKEN_VALIDO`).
- **JSON inválido:** el `express.json()` global de `app.ts` rechaza el cuerpo antes de llegar a la ruta y llama a `next(err)` con un error de `body-parser`. Hoy ese error terminaría en `errorHandler` como 500. Ante un error, Express saltea los routers montados, así que un manejador declarado dentro del router no lo recibe (comprobado en `sdd-apply`). Por eso `auth.routes.ts` exporta `authRoutes = [router, absorberCuerpoInvalidoEnLogout]`: el manejador, con firma `(err, req, res, next)`, queda a continuación del router en el mismo montaje.
  - Si el pedido es el `POST` de `/logout` y el error viene de `body-parser` (tiene una propiedad `type` de texto, por ejemplo `entity.parse.failed`, `entity.too.large` o `charset.unsupported`), responde `204` sin cuerpo.
  - Con cualquier otro error, llama a `next(err)`.
  - Un error de la base dentro de `logout` no tiene `type`, así que sigue llegando a `errorHandler` (500).
- No se toca `app.ts` ni el parser global, y las demás rutas siguen igual ante un JSON inválido.

**Razón:** es idempotente y no permite averiguar si un token existe. El `UPDATE` toma el bloqueo de la fila, así que espera a que termine una rotación en curso. Una rotación que llega después encuentra la sesión revocada (caso 1).

### D8. Limitador propio para `refresh`

**Elección:** `core/middlewares/limitadorRenovacion.ts`, con la misma forma que `limitadorAutenticacion.ts`: 15 minutos, `limit: 30`, `skipSuccessfulRequests: true` y 429 vía `AppError`. Solo se aplica a `/refresh`. `logout` no lleva limitador, porque nunca falla.
**Razón:** AUT-010 no cambia. Un cliente con varias pestañas no gasta los intentos del login.

### D9. Respuestas HTTP

| Ruta | Éxito | Fallo |
|---|---|---|
| `POST /auth/register` | 201 `{ user, accessToken, refreshToken }` | Sin cambios |
| `POST /auth/login` | 200 `{ user, accessToken, refreshToken }` | Sin cambios |
| `POST /auth/refresh` | 200 `{ user, accessToken, refreshToken }` | 400 solo si `refreshToken` falta, está vacío o no es texto (Zod, AUT-017); 401 con `detail` exacto "La sesión no es válida. Iniciá sesión de nuevo." para todo rechazo, incluido cualquier texto nunca emitido, aunque no tenga el formato de un token (no existe, vencida, revocada, invalidada o reúso); 429 por el limitador |
| `POST /auth/logout` | 204 sin cuerpo | Nunca falla (salvo un 500 de la base) |

`refresh` devuelve también `user`, con la misma forma que el login, para que el cliente actualice el rol guardado. El 401 usa un solo mensaje, así no revela el motivo. Al revocar por reúso o por un token invalidado se registra `console.warn` con el id de la sesión, nunca con el token.

### D10. Cliente: `api/sesion.ts` es el único dueño del almacenamiento y de la renovación

**Elección:** un módulo sin React con estas funciones:
- `leerSesion()`: devuelve `null` si falta alguna de las tres claves (`token`, `refreshToken`, `user`) o si el rol no es válido. En ese caso limpia las claves. Así, una sesión guardada antes del cambio cuenta como cerrada.
- `guardarSesion()`.
- `limpiarSesion()`.
- `renovarSesion(tokenQueFallo)`.
- `cerrarSesionEnServidor(refreshToken)`.
- `suscribirCambios(fn)`.

La renovación usa una instancia de axios aparte, sin interceptores, para no entrar en recursión.

Dentro de la misma pestaña, `guardarSesion` y `limpiarSesion` emiten el evento propio `sesion-cambiada`, porque el evento `storage` solo llega a las **otras** pestañas.

**Alternativa descartada:** dejar la lógica en `AuthContext`. El interceptor de axios corre fuera de React y no puede leer el contexto.
**Razón:** concentra en un solo lugar las claves de `localStorage`, que hoy están repetidas en `axios.ts` y `AuthContext.tsx`.

**Ajuste de `sdd-apply`:** `leerSesion()` (la que limpia) se usa solo al restaurar la sesión al cargar. El resto lee con `consultarSesion()`, que no escribe: otra pestaña guarda las tres claves de a una y limpiar ante un estado a medias borraría una sesión buena.

### D11. Una sola renovación compartida: promesa y `navigator.locks`

**Ajuste de `sdd-apply`:** si durante la renovación la sesión guardada cambió pero sigue siendo del mismo usuario (otra pestaña renovó, posible sin `navigator.locks`), el resultado es `"renovada"` y no se llama a `logout`, porque revocaría la sesión compartida. Solo se pide el cierre del token recién recibido si ya no hay sesión o es de otro usuario. Lo mismo vale ante un 400 o 401.

**Elección:**

```
renovarSesion(tokenQueFallo):
  si hay una promesa en curso en esta pestaña -> devolverla
  promesa = conCandado("sesion-renovacion", async () => {
    actual = leerSesion();  si no hay -> "cerrada"
    si actual.token !== tokenQueFallo -> "renovada"   // otra pestaña ya renovó mientras se esperaba el candado
    POST /auth/refresh { refreshToken: actual.refreshToken }
      200 -> despues = leerSesion()
             si despues es null o despues.refreshToken !== actual.refreshToken:
                 // la sesión se cerró o cambió durante el pedido: no se resucita
                 cerrarSesionEnServidor(nuevo.refreshToken) (mejor esfuerzo); devolver "cerrada"
             guardarSesion(nuevo); devolver "renovada"
      400/401 -> si leerSesion()?.refreshToken === actual.refreshToken -> limpiarSesion(); devolver "cerrada"
      red, 5xx o 429 -> "error" (no cierra la sesión)
  }).finally(() => promesa = null)
```

Si falta `navigator.locks`, `conCandado` ejecuta la función directamente. Sigue habiendo una sola renovación por pestaña, y entre pestañas cubre la gracia de 60 s del servidor.
**Razón:** el candado entre pestañas evita que dos pestañas presenten el mismo token. La comparación con `tokenQueFallo` evita renovar dos veces. Que 429 no cierre la sesión es una aclaración de "solo 400 o 401 cierra la sesión".

### D12. Interceptor de respuestas en `api/axios.ts`

**Elección:**
- **Interceptor de pedidos:** pone `Authorization` con `leerSesion()?.token` y guarda en el pedido `idUsuarioSesion`. Se quitan las lecturas viejas de `accessToken` y `auth`.
- **Interceptor de respuestas:** actúa solo si se cumplen las cuatro condiciones:
  1. el estado es 401;
  2. el pedido llevaba `Authorization`;
  3. la URL no empieza con `/auth/`;
  4. el pedido no se reintentó todavía (`reintentoSesion`).

Si actúa, llama a `renovarSesion(tokenQueFallo)`:
- **`renovada`:** se reintenta una sola vez con el token nuevo, salvo que `leerSesion()?.user.id` difiera de `idUsuarioSesion`. Eso pasa si otra cuenta ingresó en otra pestaña; en ese caso se rechaza con el error original.
- **`cerrada` o `error`:** se rechaza con el error original.

Los campos propios del pedido se tipan con `declare module "axios"` sobre `InternalAxiosRequestConfig`, sin `any`.

### D13. `AuthContext`, `LoginPage` y `Navbar`

- **`AuthContext`:**
  - El estado inicial sale de `leerSesion()`.
  - Un `useEffect` se suscribe a `storage` y a `sesion-cambiada`, y en el manejador hace `setAuthState(leerSesion())`. El `setState` corre en el manejador del evento, no en el cuerpo del efecto, como exige `AGENTS.md`.
  - `isAuthenticated` exige el token de acceso, el de refresco y el usuario.
  - `login(sesion)` recibe `{ accessToken, refreshToken, user }`.
  - `logout()` limpia primero lo local, para que la pantalla responda enseguida, y después llama a `cerrarSesionEnServidor` sin esperar.
- **`LoginPage`:** lee `location.state?.from` (con su tipo, sin `any`). Después de ingresar, navega con `replace` a `from.pathname + from.search` si empieza con `/` y no es `/login`; si no, a `/`.
- **`Navbar`:** sin cambios de lógica, salvo que `logout()` ahora también cierra en el servidor.
- **`ProtectedRoute`:** sin cambios. Cuando la sesión se cierra, el estado cambia y redirige a `/login` con `from`.

### D14. La sesión no pertenece a un negocio

**Elección:** `SesionUsuario` cuelga del usuario, no del negocio.
**Razón:** el jugador es una cuenta global, y la sesión es un dato de la cuenta, no del negocio. El negocio del dueño viaja en el JWT y se relee en cada renovación (D5). No hay ids del cliente que verificar: el token de refresco es la única entrada, y es secreto.

## Flujo de datos

```
Login / registro
  LoginPage -> POST /auth/login -> AuthService.login -> SesionService.crearSesion(tx)
     <- { user, accessToken, refreshToken } -> sesion.guardarSesion -> AuthContext

Pedido con el token de acceso vencido
  api (pedido) --401--> interceptor -> renovarSesion(tokenQueFallo)
       [candado "sesion-renovacion"]
         axios aparte -> POST /auth/refresh -> AuthController.refresh
            -> SesionService.renovar:
               $transaction:
                 token por hash -> FOR UPDATE sesión -> se relee el estado
                 -> decidirRotacion -> se aplican los efectos (hijo, usado, invalidar, revocar, extender, limpiar)
               después de confirmar: emitida -> 200 | revocada/rechazada -> 401
       guardarSesion -> evento "sesion-cambiada" (esta pestaña) / "storage" (las demás)
  interceptor -> reintenta una vez el pedido original

Cierre de sesión
  Navbar -> AuthContext.logout -> limpiarSesion (local) -> POST /auth/logout (mejor esfuerzo)
         -> SesionService.cerrar -> updateMany revocadaEn -> 204
  otras pestañas: "storage" -> estado null -> ProtectedRoute -> /login
```

## Cambios de archivos

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` | Modificar | Modelos `SesionUsuario` y `TokenRefresco`; relación `sesiones` en `User` (sin columnas nuevas en `users`) |
| `backend/prisma/migrations/20261203120000_sesiones_usuario/migration.sql` | Crear | Solo `CREATE TABLE`, índices y claves foráneas |
| `backend/src/modules/auth/reglaRotacion.ts` | Crear | `decidirRotacion` y sus constantes (gracia de 60 s y vigencia de 30 días) |
| `backend/src/modules/auth/sesion.service.ts` | Crear | `SesionService`: `crearSesion`, `renovar`, `cerrar`; reloj inyectable |
| `backend/src/modules/auth/auth.service.ts` | Modificar | Login y registro crean la sesión, limpian las viejas y devuelven `refreshToken` |
| `backend/src/modules/auth/auth.dto.ts` | Modificar | `tokenRefrescoSchema` (`refreshToken` texto no vacío, para `refresh`) y `cierreSesionSchema` (`refreshToken` con `TOKEN_VALIDO`, para `logout`) |
| `backend/src/modules/auth/auth.controller.ts` | Modificar | Manejadores `refresh` (200) y `logout` (204) |
| `backend/src/modules/auth/auth.routes.ts` | Modificar | `POST /refresh` con `limitadorRenovacion`; `POST /logout`; `authRoutes` exporta el router seguido de `absorberCuerpoInvalidoEnLogout` (204 ante un error de `body-parser` en el cierre) |
| `backend/src/core/middlewares/limitadorRenovacion.ts` | Crear | 30 fallos cada 15 minutos |
| `backend/src/modules/public/tokenAcceso.ts` | Modificar | Solo el comentario: también sirve para el token de refresco |
| `backend/tests/reglaRotacion.test.ts` | Crear | `unit`: los 7 casos y los límites |
| `backend/tests/rutasSesion.test.ts` | Crear | `unit`: rutas con `SesionService` simulado (400, 401, 204, 429 y forma de las respuestas) |
| `backend/tests/sesionPersistente.test.ts` | Crear | `db`: flujo completo, vencimiento, revocación, cambio de rol, cascada y limpieza |
| `backend/tests/concurrenciaRenovacionSesion.test.ts` | Crear | `db`: renovaciones en paralelo con el mismo token |
| `backend/tests/clasificacion/archivosConBase.ts` | Modificar | Agrega los dos archivos `db` |
| Pruebas existentes de login y registro (`authRoles.test.ts` u otras que simulen Prisma) | Modificar | Ajustar los mocks si el login ahora crea la sesión |
| `frontend/src/api/sesion.ts` | Crear | Almacén, renovación compartida, candado y eventos |
| `frontend/src/api/axios.ts` | Modificar | Pedido simplificado e interceptor de respuestas |
| `frontend/src/context/AuthContext.tsx` | Modificar | Estado desde `sesion.ts`, suscripción y cierre en el servidor |
| `frontend/src/context/authContextDef.ts` | Modificar | Nueva firma de `login` |
| `frontend/src/pages/LoginPage.tsx` | Modificar | Guarda `refreshToken` y vuelve a `state.from` |
| `frontend/src/components/Navbar.tsx` | Modificar | Sin cambios de lógica; se ajusta solo si cambia la firma de `logout` |
| `docs/operacion/variables-entorno.md` | Modificar | Rotar `JWT_SECRET` ya no cierra las sesiones; cómo cerrarlas todas por SQL |
| `docs/producto/hoja-de-ruta.md`, glosario | Modificar | Estado del cambio y términos (sesión, token de refresco) |
| `openspec/specs/reservas/spec.md` | Modificar | Solo el texto de la observación 12 (lo que se decida) |
| `.claude/skills/prisma-migraciones/SKILL.md` | Modificar | Agrega la migración nueva a la lista |

## Interfaces y contratos

```ts
// backend/src/modules/auth/reglaRotacion.ts
export const GRACIA_ROTACION_MS = 60_000;
export const VIGENCIA_SESION_MS = 30 * 24 * 60 * 60 * 1000;

export interface EntradaRotacion {
  ahora: Date;
  sesion: { venceEn: Date; revocadaEn: Date | null };
  token: { usadoEn: Date | null; invalidadoEn: Date | null };
  hayHijoUsado: boolean;
}

export type MotivoEmision = "normal" | "gracia" | "respuesta_perdida";

export type DecisionRotacion =
  | { tipo: "emitir"; motivo: MotivoEmision }
  | { tipo: "revocar" }
  | { tipo: "rechazar" };

export function decidirRotacion(entrada: EntradaRotacion): DecisionRotacion;
```

```ts
// backend/src/modules/auth/sesion.service.ts
export interface UsuarioPublico {
  id: string; email: string; firstName: string; lastName: string; role: Rol;
}
export interface SesionEmitida {
  user: UsuarioPublico; accessToken: string; refreshToken: string;
}

export class SesionService {
  constructor(reloj?: () => Date);
  /** Borra las sesiones revocadas o vencidas del usuario, crea una nueva y devuelve el token en claro. */
  crearSesion(tx: Prisma.TransactionClient, usuarioId: string): Promise<string>;
  /** Lanza UnauthorizedError("La sesión no es válida. Iniciá sesión de nuevo.") después de confirmar, ante cualquier rechazo, reúso o token invalidado. */
  renovar(refreshToken: string): Promise<SesionEmitida>;
  /** Idempotente; nunca lanza por un token desconocido. */
  cerrar(refreshToken: string): Promise<void>;
}
```

```prisma
model SesionUsuario {
  id         String    @id @default(uuid()) @db.Uuid
  usuarioId  String    @map("usuario_id") @db.Uuid
  venceEn    DateTime  @map("vence_en") @db.Timestamptz()
  revocadaEn DateTime? @map("revocada_en") @db.Timestamptz()
  createdAt  DateTime  @default(now()) @map("created_at") @db.Timestamptz()

  usuario User            @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  tokens  TokenRefresco[]

  @@index([usuarioId])
  @@map("sesiones_usuario")
}

model TokenRefresco {
  id           String    @id @default(uuid()) @db.Uuid
  sesionId     String    @map("sesion_id") @db.Uuid
  padreId      String?   @map("padre_id") @db.Uuid
  hashToken    String    @unique @map("hash_token") @db.Char(64)
  usadoEn      DateTime? @map("usado_en") @db.Timestamptz()
  invalidadoEn DateTime? @map("invalidado_en") @db.Timestamptz()
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz()

  sesion SesionUsuario   @relation(fields: [sesionId], references: [id], onDelete: Cascade)
  padre  TokenRefresco?  @relation("ArbolTokens", fields: [padreId], references: [id], onDelete: SetNull)
  hijos  TokenRefresco[] @relation("ArbolTokens")

  @@index([sesionId])
  @@index([padreId])
  @@map("tokens_refresco")
}
```

```ts
// frontend/src/api/sesion.ts
export interface SesionGuardada { token: string; refreshToken: string; user: User }
export type ResultadoRenovacion = "renovada" | "cerrada" | "error";
export function leerSesion(): SesionGuardada | null;
export function guardarSesion(sesion: SesionGuardada): void;
export function limpiarSesion(): void;
export function renovarSesion(tokenQueFallo: string): Promise<ResultadoRenovacion>;
export function cerrarSesionEnServidor(refreshToken: string): Promise<void>;
export function suscribirCambios(alCambiar: () => void): () => void; // storage + "sesion-cambiada"
```

## Estrategia de pruebas

TDD estricto solo en el backend. El frontend no tiene pruebas (cambio `calidad-ci`).

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unit | `decidirRotacion`: los 7 casos, el orden entre casos (revocada antes que la gracia; invalidado revoca antes que sin usar y antes que la gracia, aunque se haya usado hace menos de 60 s), gracia a 60 s exactos y a 60 s + 1 ms, vencimiento justo en `venceEn` | `reglaRotacion.test.ts`, funciones puras, sin base |
| Unit | Rutas: `refresh` con cuerpo mal formado (400), rechazo (401 con mensaje único), éxito (forma `{ user, accessToken, refreshToken }`); `logout` responde 204 sin llamar al servicio con un token desconocido, sin cuerpo, con un cuerpo vacío `{}`, con `refreshToken` de otro tipo o formato y con JSON inválido (`Content-Type: application/json` y cuerpo `{no-json`) (AUT-022); un error del servicio en `logout` sigue dando 500; `/auth/login` con JSON inválido no responde 204; limitador (429 al fallo 31); `/register` y `/login` incluyen `refreshToken` | `rutasSesion.test.ts`, `supertest` contra `app` con `SesionService` o Prisma simulados |
| DB | Login, renovación y nueva renovación; el token viejo fuera de la gracia y con un hijo usado revoca la sesión y el 401 persiste (la revocación sobrevive al error); la respuesta perdida acepta el token viejo e invalida el hijo; presentar después ese hijo invalidado revoca la sesión y el token vigente también da 401; todo rechazo responde 401 con el `detail` exacto de D9; el `logout` y después `refresh` da 401; el vencimiento con el reloj inyectado; el cambio de rol se ve en el JWT nuevo; borrar un usuario borra sus sesiones y tokens (cascada); el login borra las sesiones vencidas y revocadas; la rotación borra los tokens usados hace más de 30 días | `sesionPersistente.test.ts`, `describe.skipIf(!DATABASE_URL_PRUEBA)` |
| DB | N renovaciones en paralelo con el mismo token: todas 200 (gracia) y la sesión no queda revocada; una renovación y un `logout` en paralelo: la sesión termina revocada | `concurrenciaRenovacionSesion.test.ts`, con gate |
| Regresión | Pagos, webhook, reserva de invitado y OAuth de Mercado Pago | `npm test` completo contra `reservas_prueba` |
| Frontend | Renovación transparente, dos pestañas, cierre entre pestañas, sesión vieja sin token de refresco, vuelta a `from`, red caída durante la renovación | `npm run lint`, `npm run build` y prueba manual en el navegador (chrome-devtools) |

## Matriz de amenazas

No aplica (`N/A`): no hay enrutamiento de agentes, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos.

Amenazas propias de la sesión, cubiertas por el diseño:

| Amenaza | Respuesta |
|---|---|
| Robo del token de refresco (XSS, `localStorage`) | Rotación; el reúso fuera de la gracia y la presentación de un token invalidado revocan la sesión (D3, casos 3 y 6). Riesgo residual aceptado hasta `despliegue` (cookie `httpOnly`) |
| Fuerza bruta o enumeración de tokens | 256 bits de entropía, limitador de 30 fallos (D8), 401 con mensaje único, `logout` siempre 204 |
| Token filtrado desde la base | Solo se guarda el hash SHA-256 |
| Carrera entre renovaciones | `FOR UPDATE` sobre la sesión (D4) y candado en el cliente (D11) |
| Privilegios viejos en el JWT | Se releen en cada renovación (D5); como mucho 15 minutos de desfase |

## Migración y despliegue

1. Generar el SQL sin usar la base, comparando el esquema de `HEAD` con el nuevo:
   `git show HEAD:backend/prisma/schema.prisma > <scratch>/schema-anterior.prisma`
   `npx prisma migrate diff --from-schema-datamodel <scratch>/schema-anterior.prisma --to-schema-datamodel prisma/schema.prisma --script`
   Así no se usa una base auxiliar (se evita el P3005 de la bitácora) y el diff no puede proponer borrar restricciones manuales, porque ninguno de los dos esquemas las conoce.
2. Revisar el SQL. Solo debe tener 2 `CREATE TABLE`, el índice único de `hash_token`, 3 índices y 3 claves foráneas (`usuario_id` → `users` con CASCADE, `sesion_id` → `sesiones_usuario` con CASCADE y `padre_id` → `tokens_refresco` con SET NULL). Rechazar cualquier `DROP` o `ALTER` sobre tablas existentes.
3. Aplicar en `reservas_prueba` (5434) con `migrate deploy` y correr `npm test`.
4. Respaldar la base de desarrollo (5433) con `pg_dump` dentro del contenedor y `docker cp`, y recién después aplicar `migrate deploy`. Comprobar con `prisma migrate diff` que no queda diferencia.
5. **Sesiones abiertas:** quien tenga una sesión guardada sin `refreshToken` verá que se cierra al cargar la página (D10) e ingresará una vez.
6. **Reversa:** ver la propuesta. Las tablas nuevas pueden quedar sin uso sin afectar al código anterior.

Entrega en las unidades de la propuesta (S1 a S4), cada una con un commit del usuario en `desarrollo`. S1, con sus pruebas `unit` y `db`, puede pasar las 400 líneas. Se sugiere que `sdd-tasks` la parta en S1a (esquema, migración y regla) y S1b (servicio y pruebas `db`).

## Preguntas abiertas

- [ ] Alinear con la delta spec, que se escribe en paralelo:
  - `refresh` devuelve también `user` (D9).
  - Un 429 de `refresh` no cierra la sesión en el cliente (D11).
- [ ] Observación 12 de `reservas`: corregir solo la frase de "Cancelar" o toda la observación (pendiente del orquestador en la propuesta). No bloquea el diseño.
