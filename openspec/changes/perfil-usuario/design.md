# Diseño: perfil-usuario (N.º 20)

Base: `desarrollo` en `76f362f`. Lo citado con archivo y línea se leyó en el código. No se ejecutaron pruebas ni se consultó ninguna base. Lo que falta comprobar figura en "Sin verificar".

## Enfoque técnico

Módulo `perfil` nuevo, con el usuario siempre tomado del token. El cambio de contraseña y el ingreso comparten una sola función que bloquea la fila del usuario y devuelve su hash vigente: esa lectura bajo bloqueo es lo que cierra las carreras. En el frontend, el nombre se actualiza bajo el mismo candado que usa la renovación, y la página se vuelve a montar si cambia el usuario.

| Decisión | Tema | Tramo |
|---|---|---|
| D1 a D4 | Módulo `perfil`, lectura, edición y usuario borrado | T1a, T1b |
| D5 a D7 | Bloqueo del usuario, guarda del ingreso y revocación | T2a |
| D8 a D10 | Cambio de contraseña, interbloqueos y log | T2b |
| D11 y D12 | Límite por usuario, ruta y aislamiento en pruebas | T2c |
| D13 a D19 | Sesión guardada, página, teléfono, foco, barra y rutas fijas | T3 |
| D20 | Formulario de contraseña | T4 |
| D21 | Carreras deterministas en las pruebas | T2a, T2b |

## Módulo `perfil` (T1a, T1b)

### D1. Archivos y rutas

```text
backend/src/modules/perfil/
  perfil.routes.ts            authenticate en todo el router
  perfil.controller.ts        obtener, editar, cambiarContrasena
  perfil.dto.ts               edicionPerfilSchema, cambioContrasenaSchema
  perfil.service.ts           PerfilService: obtener, editar
  cambioContrasena.service.ts CambioContrasenaService: cambiar
```

```ts
router.use(authenticate);
router.get("/", controller.obtener);                                             // T1a
router.patch("/", controller.editar);                                            // T1b
router.put("/contrasena", limitadorCambioContrasena, controller.cambiarContrasena); // T2c
```

`app.ts` lo monta en `/api/v1/perfil`. Sin `requireRole`: valen los tres roles. El controlador obtiene el id con una función privada que lee `req.user?.userId` y lanza `UnauthorizedError` si falta; no lee `params` ni `query`.

- **Por qué dos servicios**: el cambio de contraseña depende de sesiones y bloqueos; la edición, no. Además, cada tramo agrega un archivo.
- **Descartado**: ponerlo en `modules/auth`, porque sus rutas cuelgan de `/auth/`, donde el interceptor no renueva (`frontend/src/api/axios.ts:43`).

### D2. Lectura y edición

```ts
export interface PerfilPropio {
  id: string; email: string; firstName: string; lastName: string;
  phone: string | null; role: Rol;
}

const CAMPOS_DEL_PERFIL = {
  id: true, email: true, firstName: true, lastName: true, phone: true, role: true,
} as const;

obtener(idUsuario: string): Promise<PerfilPropio>                       // findUnique con select
editar(idUsuario: string, datos: EdicionPerfilDTO): Promise<PerfilPropio> // update con el mismo select
```

- **`select` y no `omit` ni desestructurar**: el hash nunca sale de la base, y una columna nueva no se filtra sola a la respuesta.
- **`update` directo, sin transacción**: es una sola fila y los tres campos llegan siempre. `data` se arma campo por campo.
- La edición toma un bloqueo compatible con la inserción de reservas (no toca claves) y solo espera si hay un cambio de contraseña en curso.

### D3. DTO con los validadores vigentes

```ts
export const edicionPerfilSchema = z.object({
  firstName: nombreDeCuentaSchema("El nombre"),
  lastName: nombreDeCuentaSchema("El apellido"),
  phone: telefonoSchema("phone"),
});

const MENSAJE_ACTUAL_REQUERIDA = "La contraseña actual es requerida";
export const cambioContrasenaSchema = z.object({
  passwordActual: z.string(MENSAJE_ACTUAL_REQUERIDA).min(1, MENSAJE_ACTUAL_REQUERIDA),
  passwordNueva: contrasenaSchema,
  refreshToken: tokenRefrescoSchema.shape.refreshToken,
});
```

- `nombreDeCuentaSchema` (`auth.dto.ts:22`) solo necesita `export`. `contrasenaSchema`, `tokenRefrescoSchema` y `telefonoSchema` ya se exportan.
- `z.object` descarta los campos ajenos: `email`, `role`, `negocioId` e `id` no llegan al servicio.
- El controlador valida `req.body ?? {}`, como `auth.controller.ts:51`: sin cuerpo responde 400 y no 500.
- Con `firstName`, `lastName` o `passwordNueva` ausentes, el mensaje es el genérico de Zod, igual que hoy en el registro. La spec exige el campo, no ese texto, y la interfaz siempre envía los tres. No se cambia la regla compartida.

| Endpoint | Éxito | Rechazos |
|---|---|---|
| `GET /perfil` | 200, `PerfilPropio` | 401 |
| `PATCH /perfil` | 200, `PerfilPropio` | 400 con `errors`; 401 |
| `PUT /perfil/contrasena` | 204 sin cuerpo | 400 (D8); 401; 429 |

### D4. Usuario borrado con el token vigente

Los tres endpoints responden 401 con "La sesión no es válida. Iniciá sesión de nuevo.":

| Operación | Cómo se detecta |
|---|---|
| `obtener` | `findUnique` devuelve `null` |
| `editar` | `P2025` del `update`. No usa `traducirNoEncontrado` (`pertenencia.ts:82`), que responde 404 |
| `cambiar` | La lectura inicial devuelve `null`, o la fila desaparece mientras se espera el bloqueo |

El texto vive hoy como constante privada en `sesion.service.ts:16`. Pasa a `backend/src/modules/auth/mensajes.ts` (`MENSAJE_SESION_INVALIDA`) y lo importan ambos módulos. No se exporta desde `sesion.service.ts` porque dos pruebas (`rutasSesion` y `registroJugador`) reemplazan ese módulo entero.

La validación del cuerpo va antes: un usuario borrado que además envía datos inválidos recibe 400.

## Guarda del ingreso y revocación (T2a)

### D5. `bloquearUsuario`, una sola función para los tres usos

`backend/src/modules/auth/bloqueoUsuario.ts`:

```ts
/**
 * Bloquea la fila del usuario hasta el fin de la transacción y devuelve su hash vigente, o `null`
 * si no existe. Va siempre antes que cualquier bloqueo de sus sesiones.
 */
export const bloquearUsuario = async (
  tx: Prisma.TransactionClient,
  idUsuario: string,
): Promise<string | null> => {
  await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
  const [fila] = await tx.$queryRaw<{ passwordHash: string }[]>`
    SELECT password_hash AS "passwordHash" FROM users
    WHERE id = ${idUsuario}::uuid FOR NO KEY UPDATE`;
  return fila?.passwordHash ?? null;
};
```

`crearSesion` la llama en lugar de sus líneas 55 a 58 e ignora el resultado: mantiene firma y comportamiento, y **el registro no cambia**.

- **El hash sale de la misma sentencia que bloquea**: con `READ COMMITTED`, el nivel por defecto de PostgreSQL, una sentencia que esperó el bloqueo devuelve la versión confirmada más reciente de la fila. No hace falta otra lectura.
- **`FOR NO KEY UPDATE`** alcanza: choca con otro igual y con cualquier `UPDATE` de la fila, y deja pasar la clave foránea de las reservas.

### D6. El ingreso compara antes de crear nada

```ts
// AuthService.login, después de comparePassword
const refreshToken = await prisma.$transaction(async (transaccion) => {
  const hashVigente = await bloquearUsuario(transaccion, user.id);
  // La contraseña cambió después de verificarla: este ingreso ya no vale (AUT-035).
  if (hashVigente !== user.passwordHash) {
    throw new UnauthorizedError("Credenciales inválidas");
  }
  return this.sesionService.crearSesion(transaccion, user.id);
}, OPCIONES_DE_TRANSACCION);
const accessToken = generateAccessToken(armarPayloadJwt(user));
```

- **Se comparan los dos hashes guardados como texto**, no la contraseña: cada hash lleva una sal aleatoria, así que todo cambio lo modifica. No se corre bcrypt con la fila bloqueada.
- **El token de acceso se genera después** de la transacción; hoy se genera antes (`auth.service.ts:100`). Si la guarda rechaza, no existe ni token ni sesión.
- `crearSesion` vuelve a pedir el mismo bloqueo dentro de la transacción: no espera y cuesta dos sentencias. Así sigue siendo segura si se la llama sola, como en el registro.
- Un usuario borrado entre las dos lecturas da `null` y responde 401; hoy daría 500.

**Descartado**:

| Alternativa | Motivo |
|---|---|
| Tercer parámetro opcional en `crearSesion` | Olvidarlo en un llamador nuevo no avisa, y el error de credenciales quedaría en el servicio de sesiones |
| Crear la sesión y comprobar después, con reversión | Correcto, pero borra y revoca sesiones para deshacerlo |
| Repetir `comparePassword` bajo el bloqueo | Retiene la fila durante todo bcrypt |

### D7. `SesionService.cerrarDemas`

```ts
/**
 * Revoca las sesiones activas del usuario salvo la del token presentado y devuelve cuántas cerró, o
 * `null`, sin escribir, si el token no es de una sesión activa suya. No lo consume ni aplica la
 * detección de reúso. Exige la fila del usuario ya bloqueada (`bloquearUsuario`).
 */
async cerrarDemas(tx, usuarioId: string, refreshToken: string): Promise<number | null> {
  await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE usuario_id = ${usuarioId}::uuid FOR UPDATE`;
  const ahora = this.reloj();
  const activas = { usuarioId, revocadaEn: null, venceEn: { gt: ahora } };
  const conservada = await tx.sesionUsuario.findFirst({
    where: { ...activas, tokens: { some: { hashToken: hashearToken(refreshToken) } } },
    select: { id: true },
  });
  if (!conservada) return null;
  const { count } = await tx.sesionUsuario.updateMany({
    where: { ...activas, id: { not: conservada.id } },
    data: { revocadaEn: ahora },
  });
  return count;
}
```

- **Primero bloquear, después leer**: la búsqueda es una sentencia nueva y ve lo que dejaron una renovación o un cierre recién terminados.
- **Un solo `where` decide todo**: token desconocido, ajeno, o de una sesión cerrada o vencida son el mismo resultado. No mira `usadoEn` ni `invalidadoEn`: AUT-034 acepta cualquier token que el sistema conserve.
- **No escribe en `tokens_refresco`**: no rota, no marca y no consume cupo, que cuenta tokens creados.
- El conteo incluye solo las que estaban activas; una sesión vencida ya no servía.

## Cambio de contraseña (T2b)

### D8. Secuencia y orden de los rechazos

`CambioContrasenaService.cambiar(idUsuario, datos): Promise<void>`

| Paso | Dónde | Acción | Rechazo |
|---|---|---|---|
| 1 | Controlador | `cambioContrasenaSchema.parse` | 400 con `errors` |
| 2 | Sin transacción | Leer `passwordHash` | 401 si no existe |
| 3 | Sin transacción | `comparePassword(actual, hash)` | 400 "La contraseña actual es incorrecta." |
| 4 | Sin transacción | `comparePassword(nueva, hash)` | 400 "La contraseña nueva debe ser distinta de la actual." |
| 5 | Sin transacción | `hashPassword(nueva)` | |
| 6 | Transacción | `bloquearUsuario` | 401 si es `null` |
| 7 | Transacción | Hash vigente distinto del leído en 2 | 400 "La contraseña actual es incorrecta." |
| 8 | Transacción | `cerrarDemas` | 400 "La sesión no es válida. Iniciá sesión de nuevo." si es `null` |
| 9 | Transacción | `user.update` con el hash nuevo | |
| 10 | Tras confirmar | Línea de log (D10) | |

- **Los errores se lanzan dentro de la transacción**: deshacen todo. No es el caso de `rotar`, que devuelve resultados porque su revocación debe quedar guardada.
- **El paso 7 va antes que el 8**: quien pierde una carrera recibe el mensaje que fija AUT-035 y el orden de AUT-034 se mantiene, porque la contraseña que envió ya no es la actual.
- **El paso 4 compara contra el hash**: así una contraseña antigua de más de 72 bytes y sus primeros 72 cuentan como iguales.
- **El token inválido se detecta recién en el paso 8**, después de calcular el hash. Una comprobación previa ahorraría un cálculo solo en un caso raro y habría que repetirla bajo el bloqueo igual.
- Los 400 son `new AppError(mensaje, 400)`; nunca 401 ni 403.
- `OPCIONES_DE_TRANSACCION` y `lock_timeout` son los vigentes: una espera de más de 5 s responde 500 sin efectos, igual que hoy en el ingreso.

### D9. Interbloqueos

| Operación | Bloqueos, en orden |
|---|---|
| `cambiar` | fila de `users` → todas las sesiones del usuario |
| `crearSesion` (ingreso y registro) | fila de `users` → todas las sesiones del usuario |
| `rotar` | una sesión |
| `cerrar` | una sesión |
| Borrar un usuario | fila de `users` → sus sesiones, por la cascada |
| `PATCH /perfil` | fila de `users` |
| Reserva con cuenta | `KEY SHARE` sobre `users`, compatible |

No hay ciclos: las que toman varias sesiones se ordenan antes por la fila del usuario, así que nunca compiten entre sí por las sesiones; `rotar` y `cerrar` retienen una sola y no piden el usuario después. `rotar` lee al usuario sin bloquearlo (`sesion.service.ts:169`).

| Carrera | Si llega primero | Si llega después |
|---|---|---|
| Ingreso con la contraseña anterior | Crea la sesión; el cambio la revoca | Ve otro hash: 401, sin sesión |
| Renovación de otra sesión | Entrega un token de una sesión que el cambio revoca | Relee la sesión revocada: 401 |
| Renovación de la sesión conservada | El token enviado sigue guardado y la sesión, activa: 204 | La sesión no cambió: 200 |
| Cierre de la sesión actual | `cerrarDemas` da `null`: 400 sin cambios | Cierra también la conservada |
| Otro cambio de contraseña | El segundo ve otro hash: 400 | — |

### D10. Log

`[PERFIL] El usuario <id> cambió su contraseña y se cerraron <n> sesiones.` con `console.info`, como `[BLOQUEO]` (`bloqueo.service.ts:113`). Se escribe después de confirmar la transacción: una línea nunca describe un cambio deshecho.

## Límite por usuario (T2c)

### D11. `limitadorCambioContrasena`

`backend/src/core/middlewares/limitadorCambioContrasena.ts`, con las opciones de `limitadorAutenticacion` (10 en 15 minutos, `skipSuccessfulRequests`, `draft-8`, mismo `handler`) y:

```ts
keyGenerator: (req) => {
  // Va siempre después de `authenticate`: sin usuario es un error de montaje.
  if (!req.user) throw new Error("El límite por usuario exige una sesión autenticada.");
  return req.user.userId;
},
```

- **Orden**: `authenticate` → limitador → controlador. Un 401 por falta de token no llega al limitador; los 400 de validación y el 401 del usuario borrado sí cuentan.
- **Lanzar y no recurrir a la IP**: un contador compartido por error pasaría inadvertido. La biblioteca pasa la excepción a `next` (`handleAsyncErrors`, `index.mjs:834-840`).
- **Contador propio**: cada `rateLimit` crea su almacén en memoria. Como los demás límites, se pierde al reiniciar y no se comparte entre procesos.
- El éxito se descuenta al terminar la respuesta (`index.mjs:1000-1010`): con 9 fallos previos, un éxito y un fallo dan 204 y 400, y el siguiente, 429.

### D12. Aislamiento en las pruebas

- **`unit`**: `vi.resetModules()` y aplicación nueva por caso, como `rutasSesion.test.ts:60`.
- **`db`**: cada prueba crea su usuario, y como la clave es el usuario, los contadores no se cruzan. El ingreso sí se limita por IP: cada archivo hace menos de 10 ingresos fallidos por HTTP y los demás se prueban contra el servicio.
- **Otra dirección IP**: `TRUST_PROXY=1` antes de importar la aplicación, y dos valores de `X-Forwarded-For`.

No se agrega ningún modo de prueba al código de producción.

## Frontend: sesión y datos (T3)

### D13. `actualizarNombreGuardado` en `api/sesion.ts`

```ts
/**
 * Refleja un nombre editado en la sesión guardada, sin tocar los tokens (AUT-027). Espera a la
 * renovación en curso, que puede traer el nombre anterior. No escribe si la sesión se cerró o es
 * de otra cuenta. Nunca rechaza.
 */
export async function actualizarNombreGuardado(
  idUsuario: string,
  { firstName, lastName }: Pick<User, "firstName" | "lastName">,
): Promise<void> {
  try {
    // Sin Web Locks solo se puede ordenar con la renovación de esta pestaña.
    if (!navigator.locks) await renovacionEnCurso;
    await conCandado(async () => {
      const actual = consultarSesion();
      if (actual?.user.id !== idUsuario) return;
      localStorage.setItem("user", JSON.stringify({ ...actual.user, firstName, lastName }));
      avisarCambio();
    });
  } catch (error) {
    console.warn("No se pudo actualizar el nombre guardado:", error);
  }
}
```

`conCandado` pasa a ser genérica: `async <T>(tarea: () => Promise<T>): Promise<Awaited<T>>`, porque así tipa TypeScript `locks.request` (`lib.dom.d.ts:23497`).

| Situación | Resultado |
|---|---|
| Renovación iniciada antes de guardar, en esta u otra pestaña | La escritura espera el candado y queda última: nombre nuevo |
| Renovación iniciada después de guardar | El servidor ya devuelve el nombre nuevo |
| La sesión se cerró mientras tanto | `consultarSesion()` es `null`: no escribe |
| Ingresó otra cuenta | El `id` no coincide: no escribe |
| Se cerró y volvió a ingresar la misma cuenta | Escribe el nombre sobre los tokens vigentes |

- **Relee dentro del candado**, en el mismo turno en que escribe. Solo cambia dos campos: el teléfono no entra en `user`.
- **`renovacionEnCurso` se espera solo sin Web Locks**: esperarla con el candado tomado sería un bloqueo mutuo, porque ella también lo pide.
- **El formulario no la espera**: una renovación colgada retiene el candado hasta 10 s, y los datos ya están guardados. "Datos guardados." aparece enseguida y la barra se actualiza al liberarse el candado, normalmente en el acto.

**Descartado**: `guardarSesion` completa (repondría tokens viejos) y forzar una renovación para refrescar el nombre (gasta cupo y rota sin necesidad).

### D14. `refreshToken` en el envío de la contraseña

Se lee de `consultarSesion()` en el momento de enviar. Si el token de acceso venció:

```text
PUT (R1) ─> 401 ─> renovación: R1 se usa, llega R2 ─> reintento con el mismo cuerpo (R1) ─> 204
```

El reintento repite el cuerpo original (`axios.ts:59-60`) y lleva R1, ya rotado. **El servidor lo acepta** porque pertenece a la misma sesión activa (D7), y R2 sigue vigente. Lo mismo vale si lo rotó otra pestaña. No se toca el interceptor.

**Descartado**: reescribir el cuerpo en el reintento, que metería una regla de un endpoint en el cliente HTTP.

Las contraseñas viven solo en el estado del componente.

### D15. Componentes

| Archivo | Responsabilidad |
|---|---|
| `src/api/perfil.ts` | `consultarPerfil`, `editarPerfil` y, en T4, `cambiarContrasena` |
| `src/pages/PerfilPage.tsx` | Título, carga y las dos secciones |
| `src/components/FormularioDatosPersonales.tsx` | Edición de los datos |
| `src/components/FormularioContrasena.tsx` (T4) | Cambio de contraseña |

```tsx
export const PerfilPage = () => {
  const { user } = useAuth();
  // La clave descarta todo lo del usuario anterior si cambia la cuenta (AUT-037).
  return user && <ContenidoPerfil key={user.id} idUsuario={user.id} />;
};
```

- **Carga**: el estado inicial es `{ estado: "cargando" }`; el efecto pide el perfil y llama a `setState` solo en `then` y `catch`, con la marca `vivo` del proyecto (`NegocioContext.tsx:129`). Cambiar de usuario vuelve a montar: ningún efecto reinicia estado.
- **`FormularioDatosPersonales`** recibe el perfil ya cargado, así que inicializa sus campos con `useState` y sin efectos.
- **Independencia**: cada sección es un `<form>` con su propio estado, y "Contraseña" no depende de la carga.

**Cambio de usuario con la página abierta**:

1. Si la otra pestaña cierra la sesión, `ProtectedRoute` redirige al ingreso. Si el ingreso de B llega junto, la clave vuelve a montar la página con los datos de B.
2. Antes de enviar, cada formulario comprueba `consultarSesion()?.user.id === idUsuario`; si no coincide, no envía. Cubre el instante en que el almacenamiento ya cambió y el aviso todavía no llegó.
3. Una respuesta tardía de A no se muestra (componente desmontado) ni pisa el `user` de B (D13), y el interceptor no reintenta con otra cuenta (`axios.ts:54`).

### D16. Teléfono: reglas puras en `utils/telefono.ts`

```ts
export type TelefonoGuardado =
  | { tipo: "local"; digitos: string }      // 549 + 10 dígitos
  | { tipo: "otroFormato"; valor: string }  // válido, se muestra y se conserva
  | { tipo: "falta" }
  | { tipo: "invalido"; valor: string };

export const clasificarTelefono = (guardado: string | null): TelefonoGuardado;
/** Teléfono a enviar, o `null` si hay que pedir los 10 dígitos. */
export const telefonoAEnviar = (guardado: TelefonoGuardado, escrito: string): string | null;
```

| Guardado | Campo | Aviso | Vacío al guardar | Escrito |
|---|---|---|---|---|
| `local` | Los 10 dígitos | Ninguno | Error | `549` + 10 dígitos o error |
| `otroFormato` | Vacío | "Teléfono actual: ..." | Envía `valor` sin tocar | Igual |
| `falta` | Vacío | "Falta el teléfono..." | Error | Igual |
| `invalido` | Vacío | "El teléfono guardado (...) no es válido..." | Error | Igual |

- `clasificarTelefono` normaliza como `core/validacion/telefono.ts:7`, copiado con un comentario que nombra el original. El servidor sigue siendo la autoridad: si las copias se desvían, el resultado es un 400 visible y no un dato malo.
- Un texto guardado vacío o de espacios es `falta`. Un campo solo con espacios es vacío; uno con letras no llega a 10 dígitos y es error.
- El error es `MENSAJE_TELEFONO_INVALIDO`, ya existente. `telefonoInternacional` no cambia.
- El campo no lleva `required` nativo, que mostraría el aviso del navegador en lugar del que pide la spec; lleva `aria-required`.
- Tras guardar, los campos y la clasificación salen de la respuesta.

### D17. Foco y anuncios

```ts
interface AvisoDeError<Campo extends string> { texto: string; campos: readonly Campo[] }
```

- Un solo aviso por formulario, `role="alert"` y `tabIndex={-1}`, encima de los campos, con el texto de `mensajeDeError`. Los campos señalados llevan `aria-invalid` y `aria-describedby` hacia él.
- **El foco se mueve en un efecto que depende del objeto `aviso`**: va al primer campo señalado o, si no hay, al aviso. Es un objeto nuevo en cada fallo, así que repetir el mismo error vuelve a mover el foco. El efecto solo toca el DOM.
- `camposConError(error: unknown): string[]`, en `utils/mensajeDeError.ts`, devuelve los `field` de `errors`. Cada formulario los filtra por sus campos, en el orden en que se ven.
- **Éxito**: contenedor `role="status"` siempre presente, cuyo texto cambia. Editar un campo borra el éxito y el error.
- **Durante el envío**: botón deshabilitado y campos `readOnly`, no `disabled`: un campo deshabilitado pierde el foco y no puede recibirlo.
- El correo es un `input` `readOnly` con `autoComplete="email"`: se alcanza y se lee como los demás.

### D18. Barra y menú

- `opcionesDeNavegacion`: `SUPER_ADMIN` pasa a `["turnos", "usuario", "cerrarSesion"]`.
- El texto es "Mi Perfil", fijo para los tres roles, en línea y en el menú (pedido del usuario, 2026-12-23). Reemplaza al nombre y el apellido, que se recortaban y no decían adónde llevaba el enlace.
- En línea, el `span` pasa a `Link` con aspecto de botón (pedido del usuario, 2026-12-23, sobre muestras): borde, icono de persona y fondo `superficie-alta` al pasar el mouse, como "Panel Canchero". A 768 px la separación entre opciones baja a 8 px (`gap-2 lg:gap-4`) para no quitarle ancho al nombre del negocio. El botón "Cerrar sesión" en línea usa el mismo fondo y el cursor de mano.
- En el menú usa `CLASE_ENLACE_DEL_MENU` (44 px como mínimo) con el borde superior actual y el mismo icono. Llama a `cerrarMenu`, como los demás enlaces.
- La actualización del `user` guardado (D13) se conserva: la barra ya no muestra el nombre, pero la sesión no debe quedar con datos viejos (AUT-027).

### D19. Rutas fijas y `verificar:temas`

| Lugar | Cambio |
|---|---|
| `App.tsx` | `/perfil` en `ProtectedRoute`, sin rol |
| `utils/negocioActual.ts:32` | `"perfil"` en la lista: la pantalla es "otra" |
| `index.html:11` | `"perfil"` en `rutasFijas` |
| `backend/.../negocios/slug.ts:7` | `"perfil"` (T1a) |

`coherencia-temas.mjs` ya compara los tres del frontend. Se le agregan:

1. La comprobación de que cada ruta fija de `App.tsx`, y `reserva`, estén en `SLUGS_RESERVADOS`. Es la única copia que hoy nadie vigila, y olvidarla permite un negocio inalcanzable.
2. Casos de `/perfil`: jugador (tema del último negocio visitado), dueño con otro negocio visitado (el suyo), `SUPER_ADMIN` (Oscuro) y mayúsculas. La caché simulada suma `["perfil", "claro"]` para detectar que se la trate como slug.

El tema y el nombre de la barra salen de las reglas de la pantalla "otra", sin código nuevo.

## Formulario de contraseña (T4)

### D20. Validación, destino del foco y éxito

- Los tres campos son `required`, `type="password"`. La confirmación se compara antes de enviar.
- Destino del foco:

| Error | Destino |
|---|---|
| Confirmación distinta | Confirmación |
| `errors` con `passwordActual` o `passwordNueva` | Ese campo |
| `detail` "La contraseña actual es incorrecta." | Actual |
| `detail` "La contraseña nueva debe ser distinta de la actual." | Nueva |
| Otro: sesión no válida, 429, red, 500 | Aviso |

- **Los dos `detail` se comparan por texto** en una función pura, `campoDelCambio(error)`: la API no envía códigos y esos textos están fijados en AUT-034. Si alguno cambiara, el foco iría al aviso, sin perder el mensaje. **Descartado**: agregar `errors` a esos 400, que repetiría el mensaje en pantalla.
- **Éxito**: vacía los tres campos y muestra el mensaje. No toca la sesión: el servidor conservó sus tokens.
- Un 400 no pasa por la renovación, que solo atiende el 401 (`axios.ts:32`).

## Pruebas

### D21. Carreras deterministas

`backend/tests/ayudantes/retencionDeFilas.ts`:

```ts
retenerFila(bloquear: (tx) => Promise<unknown>): Promise<{ pid: number; soltar: () => Promise<void> }>
esperarEnCola(pid: number, cantidad: number): Promise<void>
enOrden(bloquear, operaciones: (() => Promise<unknown>)[]): Promise<PromiseSettledResult<unknown>[]>
```

1. Una transacción toma la fila y guarda su `pg_backend_pid()`.
2. Se lanza una operación y se espera a que PostgreSQL la muestre bloqueada, directa o indirectamente, detrás de ese `pid`: consulta recursiva sobre `pg_stat_activity` con `pg_blocking_pids`. Recién entonces se lanza la siguiente.
3. Se suelta la fila y se esperan todos los resultados, también si algo falló.

El orden de la cola decide quién gana, sin esperas fijas: el sondeo consulta un estado, y vence con un error claro antes de los 5 s de `lock_timeout`. Hay precedente con bloqueos de aviso (`migracionReservaInvitado.test.ts:418-447`). La consulta es recursiva porque el segundo en la fila espera al primero y no a quien la retiene.

| Carrera | Fila retenida | Orden en la cola |
|---|---|---|
| Ingreso, luego cambio | `users` | Sesión creada y revocada; renovarla da 401 |
| Cambio, luego ingreso | `users` | Ingreso 401 y ninguna sesión nueva |
| Dos cambios | `users` | 204 y 400; solo entra la contraseña del primero |
| Otra sesión renueva, luego cambio, y al revés | La otra sesión | Ningún token de esa sesión renueva |
| La sesión actual renueva, luego cambio, y al revés | La actual | Ambas bien; el token entregado renueva |
| Cierre de la actual, luego cambio | La actual | 400, sin cambiar el hash ni las demás |

En T2a todavía no existe el cambio: la transacción que retiene la fila escribe ella misma otro hash antes de soltarla.

El ayudante `retenerFila` interno de `concurrenciaRenovacionSesion.test.ts` queda como está: moverlo sumaría unas 40 líneas ajenas al tramo.

### Archivos por tramo

TDD estricto en el backend: RED observado, GREEN y REFACTOR.

| Tramo | Archivo | Proyecto | Cubre |
|---|---|---|---|
| T1a | `rutasPerfil.test.ts` (nuevo) | `unit` | `GET` por rol, `phone` nulo y sin normalizar, sin token, usuario borrado, id ajeno en la dirección, sin hash |
| T1a | `slugNegocio.test.ts`, `resolutorNegocio.test.ts` | `unit` | `perfil` en el alta, la edición y el resolutor |
| T1b | `rutasPerfil.test.ts` | `unit` | `PATCH`: normalización, tabla de inválidos por campo, tres roles sin teléfono, campos ajenos, `P2025`, sin escritura ante un 400 |
| T1b | `edicionPerfil.test.ts` (nuevo) | **`db`** | Guardado real, otra cuenta intacta, teléfonos antiguos, sesiones sin cambios, reserva pasada con datos nuevos e invitado sin cambios |
| T2a | `authRoles.test.ts`, `rutasSesion.test.ts` | `unit` | Dobles con el hash bajo bloqueo; hash cambiado: 401, sin sesión |
| T2a | `guardaIngreso.test.ts` (nuevo) | **`db`** | Carrera del ingreso; `cerrarDemas`: actual, rotado, rotado hace 5 minutos, invalidado, ajeno, desconocido, cerrado, vencido, conteo y tokens sin modificar |
| T2b | `cambioContrasena.test.ts` (nuevo) | **`db`** | Orden de rechazos, igualdad, más de 72 bytes, tres roles, otros usuarios, falla tras revocar que deshace todo, log |
| T2b | `concurrenciaCambioContrasena.test.ts` (nuevo) | **`db`** | Tabla de carreras; ingreso, renovación y cambio juntos sin error de bloqueo |
| T2c | `rutasCambioContrasena.test.ts` (nuevo) | `unit` | Validación, 401 sin contar, 204 sin cuerpo, límite por usuario e IP, éxitos, contadores independientes |
| T2c | `cambioContrasena.test.ts` | **`db`** | Por HTTP: ingreso con la anterior 401 y con la nueva 200; acceso residual |

Los cuatro nuevos de `db` se agregan a `ARCHIVOS_CON_BASE`. Usan `describe.skipIf(!DATABASE_URL_PRUEBA)`, crean y borran sus usuarios, y preparan los hashes con 4 rondas para no sumar segundos; el hash que escribe el servicio se comprueba con 12.

**`authRoles.test.ts`**: su `$queryRaw` simulado devuelve `[]` y la guarda lo tomaría como hash ausente. Pasa a devolver el hash del usuario simulado. **`rutasSesion.test.ts`** simula `bloqueoUsuario.js`.

**Comandos**. Backend: `npx tsc --noEmit`, `npm run test:unit` y `npm test` contra `reservas_prueba`, sin omitidas (exige `DATABASE_URL` y `DATABASE_URL_PRUEBA`). Frontend: `npm run lint`, `npm run build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.

### Guiones de navegador (Chromium, contra `reservas_prueba`)

| Guion | Tramo | Contenido |
|---|---|---|
| G1 | T3 | Los tres roles llegan a `/perfil` desde la barra (768 y 1280 px) y el menú (360 px), con puntero y teclado; visitante a `/login` y vuelta; el menú se cierra |
| G2 | T3 | Edición: "Guardando...", un solo pedido con doble clic, "Datos guardados.", barra sin recargar, tokens sin cambios; error de un campo, sin red y carga fallida |
| G3 | T3 | Teléfono: `5491155551234`, `+5492604998877`, `12025550123`, ausente y "s/n"; vacío, 8 dígitos y campo precargado vaciado; foco y pedidos enviados |
| G4 | T3 | Dos pestañas: nombre en ambas; renovación demorada durante el guardado; cierre durante el guardado; ingreso de otra cuenta; token vencido con una sola renovación |
| G5 | T3 | 320, 360, 768 y 1280 px en los cinco temas, nombre largo, solo teclado, árbol de accesibilidad |
| G6 | T4 | Cambio correcto con otra sesión abierta que se cierra; confirmación distinta; actual incorrecta sin renovación; débil; igual; límite; foco en cada caso |
| G7 | T4 | Token de acceso vencido con una sola renovación y sesión viva; datos personales sin guardar que se conservan; carga fallida con "Contraseña" disponible; almacenamiento sin contraseñas; repetir G5 con las dos secciones |

Quedan para el usuario: Firefox, lector de pantalla y teléfono real.

### Trazabilidad

| Requisito | Decisión | Prueba |
|---|---|---|
| AUT-003 | D2 | `rutasPerfil` |
| AUT-014 | D15, D19 | G1 |
| AUT-016 | D7, D8 | `cambioContrasena` |
| AUT-027 | D13 | G4 |
| AUT-031 | D18 | G1 |
| AUT-032 | D1, D2, D4 | `rutasPerfil`; `rutasSesion` ya fija la forma del `user` |
| AUT-033 | D2, D3, D4 | `rutasPerfil`, `edicionPerfil` |
| AUT-034 | D3, D7, D8 | `guardaIngreso`, `cambioContrasena`, `rutasCambioContrasena` |
| AUT-035 | D5 a D10 | `guardaIngreso`, `cambioContrasena`, `concurrenciaCambioContrasena` |
| AUT-036 | D11, D12 | `rutasCambioContrasena` |
| AUT-037 | D13, D15 a D17 | G2 a G5 |
| AUT-038 | D14, D17, D20 | G6, G7 |
| ADM-057 | D18 | G1, G5 |
| NEG-003 | D19 | `slugNegocio`, `resolutorNegocio`, `verificar:temas`; consulta previa en cada base |

## Tramos

Un commit del usuario por tramo. Las líneas suman agregadas y quitadas, con pruebas.

| Orden | Tramo | Archivos de producción | Estimado | Riesgo contra 400 | Reversa |
|---|---|---|---|---|---|
| 1 | T1a | `perfil/` (rutas, controlador, servicio), `app.ts`, `negocios/slug.ts`, `auth/mensajes.ts`, `auth/sesion.service.ts` | 200-280 | Bajo | `perfil` vuelve a estar libre como slug |
| 2 | T1b | `perfil/perfil.dto.ts`, servicio, controlador, rutas, `auth/auth.dto.ts` | 270-380 | Medio | Los datos editados son válidos |
| 3 | T2a | `auth/bloqueoUsuario.ts`, `auth/sesion.service.ts`, `auth/auth.service.ts` | 300-400 | Medio a alto | Solo si T2c y T2b ya se revirtieron |
| 4 | T2b | `perfil/cambioContrasena.service.ts` | 330-450 | **Alto** | Después de T2c |
| 5 | T2c | `core/middlewares/limitadorCambioContrasena.ts`, `perfil/` (DTO, controlador, rutas) | 260-370 | Medio | Primera del backend; alcanza con esta y T4 para retirar el cambio de contraseña |
| 6 | T3 | `PerfilPage`, `FormularioDatosPersonales`, `api/perfil.ts`, `api/sesion.ts`, `App.tsx`, `Navbar.tsx`, `opcionesNavegacion.ts`, `negocioActual.ts`, `telefono.ts`, `mensajeDeError.ts`, `types/index.ts`, `index.html`, `coherencia-temas.mjs` | 400-520 | **Alto** | Sin datos |
| 7 | T4 | `FormularioContrasena.tsx`, `PerfilPage.tsx`, `api/perfil.ts` | 170-250 | Bajo | Sin datos |

Total: unas 1.930 a 2.650 líneas. **T2b y T3 requieren consultar al usuario antes de aplicarlos** (`ask-on-risk`). Cortes posibles:

- **T2b**: servicio con `cambioContrasena.test.ts` primero y `concurrenciaCambioContrasena.test.ts` después. Es seguro porque no hay ruta expuesta.
- **T3**: primero ruta, barra, copias y página de solo lectura (unas 200); después, edición, `sesion.ts` y teléfono (unas 280). Descarta unas 20 líneas de la vista de solo lectura.

T2a, T2b y T2c no se reordenan: la ruta se expone cuando la guarda, la revocación y el límite ya existen. Cada commit deja la aplicación coherente; hasta T4 la página no muestra la sección "Contraseña".

La reversa es `git revert` en orden inverso, sin migración. Las sesiones cerradas no se reabren y las contraseñas cambiadas siguen valiendo.

Al cerrar, fuera de los tramos: hoja de ruta, glosario, `docs/arquitectura/vision-general.md` y skill `dominio-reservas` (tabla de bloqueos con el cambio de contraseña, mapa de módulos).

## Matriz de amenazas

No aplica: el cambio agrega rutas HTTP, pero no toca comandos, subprocesos, selección de repositorios, automatización de VCS, clasificación de ejecutables ni integración de procesos. Las amenazas propias del cambio están en las decisiones: identidad del token (D1), carreras (D9), fuerza bruta (D11) y mezcla de cuentas (D13, D15).

## Migración y despliegue

Sin migración. En **cada otra base**, antes de T1a, se ejecuta la consulta del slug `perfil` de la propuesta; si devuelve filas, el despliegue se detiene. En desarrollo ya se hizo, sin filas.

## Riesgos residuales

| Riesgo | Tratamiento |
|---|---|
| Hasta 15 minutos de acceso con un token ya emitido | Aceptado (AUT-035) |
| Sin Web Locks (HTTP fuera de `localhost`), una renovación de **otra** pestaña puede reponer el nombre anterior hasta la siguiente renovación | Aceptado: producción usa HTTPS; se corrige solo |
| El navegador no ofrece una escritura atómica entre pestañas: un cierre en el instante exacto entre leer y escribir podría dejar un `user` sin tokens | No restaura la sesión: `consultarSesion` exige las tres claves y la carga siguiente descarta el resto |
| Varios cambios correctos simultáneos cuentan hasta que terminan, y con 9 fallos previos uno puede recibir 429 | Aceptado: caso extremo, sin efecto sobre los datos |
| El límite se reinicia con el proceso | Igual que los demás límites; se revisa en `despliegue` |
| Copia de la normalización del teléfono en el frontend | Un desvío da un 400 visible (D16) |

## Observaciones sobre las specs

Ninguna es irrealizable. No se editaron. Interpretaciones:

1. **AUT-034 y AUT-036, cuerpo que no es JSON válido o supera el tamaño máximo**: lo rechaza el analizador global antes de autenticar (`app.ts:33`), responde 500 como en toda la API y no cuenta para el límite. No permite probar contraseñas.
2. **AUT-027, "no debe quedar el nombre anterior"**: se cumple entre pestañas con Web Locks. Sin ellos, solo dentro de la misma pestaña, el mismo límite que ya tiene la renovación.
3. **AUT-032, usuario borrado**: con un cuerpo inválido responde 400 antes que 401.
4. **AUT-035, dos cambios a la vez**: el segundo responde 400 salvo que espere más de 5 s el bloqueo, caso en que responde 500 sin efectos.
5. **AUT-035, cantidad del log**: cuenta las sesiones activas que se cerraron, no las ya vencidas.
6. **AUT-037, error de carga con "Contraseña" disponible**: se verifica en T4.

La propuesta queda superada en tres puntos: suma archivos (`auth/bloqueoUsuario.ts`, `auth/mensajes.ts`, dos componentes y `api/perfil.ts`), T3 pasa a riesgo alto y `verificar:temas` vigila también la lista del backend.

## Sin verificar

| Tema | Cómo se comprueba |
|---|---|
| El `SELECT ... FOR NO KEY UPDATE` que esperó devuelve el hash nuevo con Prisma 5.22 | Primera prueba de `guardaIngreso` (T2a) |
| `pg_blocking_pids` muestra la cola de dos esperas sobre una fila | Primer uso de `enOrden` (T2a) |
| Tipos de `conCandado` genérica | `npm run build` en T3 |
| Ancho de la barra a 768 px con el enlace, en especial para `SUPER_ADMIN` | G1 y G5 |
| Foco del botón tras deshabilitarse y volver a habilitarse | G2; si se pierde, se devuelve al botón |

## Preguntas abiertas

Ninguna bloquea. Pendiente del usuario: aceptar que T2b y T3 puedan superar las 400 líneas, o dividirlos.
