# Diseño: registro-jugadores

Base: `desarrollo` en `42b47b6`. Fuentes: `proposal.md` y `exploration.md` de este cambio, verificadas contra el código. Las delta specs se escriben en paralelo: los puntos de este diseño que las afectan se marcan con **(spec)**.

## Enfoque técnico

Enfoque A de la propuesta, en tres tramos secuenciales:

- **T1, backend:** el registro valida con `trim()` primero, máximos de columna, teléfono obligatorio con el esquema del invitado (extraído a `core/validacion/`) y contraseña de como máximo 72 bytes en `contrasenaSchema`; un `P2002` del correo se traduce a 409 en el servicio.
- **T2, panel:** `phone` en el `select` de `incluirParaVistaAdmin` y una única función de contacto en `AdminDashboard.tsx` que decide teléfono y WhatsApp para invitados y cuentas.
- **T3, frontend:** `RegistroPage` en `/registro`, una utilidad de ingreso compartida (destino y estado de origen) usada por la barra, `LoginPage` y `RegistroPage`, y la barra con el nombre real.

Sin migraciones ni dependencias nuevas.

## Decisiones de arquitectura

### D1. Esquema de teléfono compartido

**Elección:** nuevo `backend/src/core/validacion/telefono.ts` con `normalizarTelefono` (movida tal cual) y `telefonoSchema(campo: string)`, que arma los mensajes `${campo} es obligatorio` y `${campo} debe tener entre 8 y 15 dígitos`. `public.dto.ts` usa `telefonoSchema("guestPhone")` y **reexporta** `normalizarTelefono` (`export { normalizarTelefono } from "../../core/validacion/telefono.js"`), porque `datosInvitado.test.ts:4` la importa desde `public.dto.ts`. `registerSchema` usa `telefonoSchema("phone")`.
**Alternativas:** copiar el esquema en `auth.dto.ts` (dos fuentes de la regla de RES-024); importar de `public.dto.ts` desde `auth` (dependencia entre módulos de dominio); cambiar el import de la prueba del invitado (viola "pruebas del invitado sin cambios").
**Motivo:** `core/validacion/esquemas.ts` ya aloja esquemas parametrizados por nombre de campo (`uuidSchema`, `fechaHoraSchema`). Los mensajes del invitado quedan idénticos byte a byte, así que `datosInvitado.test.ts` y `reservaInvitadoCrear.test.ts` siguen sin cambios. El valor normalizado (8 a 15 dígitos) entra en `users.phone` `VarChar(30)`.

### D2. Orden de las reglas en `registerSchema`

**Elección:**

```ts
email: z.string().trim().toLowerCase()
  .max(255, "El correo electrónico no puede superar los 255 caracteres")
  .email("Formato de correo electrónico inválido"),
firstName: z.string().trim()
  .min(2, "El nombre debe tener al menos 2 caracteres")
  .max(100, "El nombre no puede superar los 100 caracteres"),
lastName: /* igual, con "El apellido" */,
phone: telefonoSchema("phone"),
password: contrasenaSchema,
```

**Alternativas:** `z.preprocess` con `trim`; recortar en el controlador.
**Motivo:** en Zod, `trim()` y `toLowerCase()` modifican el valor en el orden en que se declaran, así que las validaciones posteriores ven el valor recortado. Los mensajes existentes se conservan. La prueba RED del correo con espacios confirma el hueco 4 (inferido) antes del cambio. Los textos exactos de los mensajes nuevos los fija la delta spec **(spec)**; los de arriba son la propuesta.

### D3. Máximo de 72 bytes en `contrasenaSchema`

**Elección (decidida por el usuario):** `contrasenaSchema` agrega `.refine((valor) => Buffer.byteLength(valor, "utf8") <= 72, "La contraseña no puede superar los 72 bytes")`. Afecta el registro y el alta de dueño (NEG-007 **(spec)**); `loginSchema` no cambia (AUT-004).
**Alternativas:** limitar solo el registro (rompe la igualdad de mensajes que exige `slugNegocio.test.ts:139-163`); contar caracteres (una contraseña con acentos de 72 caracteres supera 72 bytes y bcrypt la truncaría).
**Motivo:** bcrypt solo usa los primeros 72 bytes; el límite se aplica donde se crea la contraseña, y el ingreso sigue aceptando contraseñas viejas más largas.

### D4. `P2002` del correo a 409

**Elección:** mover `violaUnicidadDe` de `negocios/negocio.service.ts:12-19` a `backend/src/core/errors/unicidad.ts` (exportada, sin cambiar su lógica) y usarla en los dos servicios. `AuthService.register` conserva la consulta previa (camino rápido) y envuelve la transacción en `try/catch`: un `PrismaClientKnownRequestError` con código `P2002` y `violaUnicidadDe(error, "email")` lanza `ConflictError("El correo electrónico ya se encuentra en uso")`; cualquier otro error se relanza.
**Alternativas:** copiar la función en `auth.service.ts` (duplicación); traducir en el `errorHandler` global (todo `P2002` sería 409, incluso los de otras tablas, como el hash de la sesión); traducir en el controlador (viola la separación de capas).
**Motivo:** sigue el patrón existente y deja la regla en el servicio. `core/errors/` ya aloja ayudantes de errores de base (`reservaSolapada.ts`). El `user.create` no es SQL crudo, así que `meta.target` trae el campo (la limitación de `23505` sin índice era de `$executeRaw`).

### D5. Reserva del dueño a nombre de su propia cuenta (RES-016)

**Hallazgo:** el alta del panel guarda `userId` del dueño (RES-016, escenario "Alta válida"). Con D6, si el dueño tiene teléfono (el alta de negocio lo pide), el panel mostraría su propio número y un WhatsApp hacia sí mismo en cada reserva manual.
**Elección:** el frontend no muestra teléfono ni botón cuando `reserva.userId` es el id del usuario con sesión (`useAuth().user.id`). La vista del dueño sigue enviando `user.phone` en todos los casos.
**Alternativas:** omitir `phone` en el backend cuando el titular es `DUENO` (agrega el rol al `select` y una regla de presentación a `armarVistaAdmin`; el dato no es secreto para su propio dueño); mostrarlo igual (ruido y un botón inútil).
**Motivo:** es una regla de presentación y el frontend ya tiene el id del usuario. Las delta specs de ADM-016 deben decir que la reserva cuyo titular es el propio dueño no muestra teléfono ni botón **(spec)**.

### D6. Contacto en el panel

**Elección:** en `AdminDashboard.tsx`, una función pura reemplaza las lecturas directas de `guestPhone`:

```ts
interface ContactoReserva { telefono: string; nombre: string }

const contactoDeReserva = (
  reserva: AdminBooking,
  idUsuarioActual: string | undefined,
): ContactoReserva | null => {
  if (esInvitado(reserva)) {
    return reserva.guestPhone
      ? { telefono: reserva.guestPhone, nombre: reserva.guestFirstName?.trim() || nombreDelInvitado(reserva) }
      : null;
  }
  if (!reserva.user?.phone || reserva.userId === idUsuarioActual) return null;
  return { telefono: reserva.user.phone, nombre: reserva.user.firstName?.trim() || "jugador" };
};
```

`BotonWhatsApp` recibe `{ contacto, reserva }` y la grilla diaria (`:982-1005`) y el historial (`:1343-1374`) muestran `contacto.telefono` también para las reservas con cuenta. El tipo `AdminBooking.user.phone` pasa a `string | null` (Prisma envía `null`).
**Alternativas:** duplicar el bloque del invitado para cuentas (dos caminos de la misma regla).
**Motivo:** un solo punto decide quién es contactable; las cuentas sin teléfono quedan como hoy. `armarEnlaceWhatsApp` ya quita lo que no es dígito, así que los teléfonos viejos de la semilla también funcionan.

### D7. Origen del ingreso y del registro (AUT-012 y AUT-026)

**Elección:** nuevo `frontend/src/utils/ingreso.ts`:

```ts
export interface EstadoIngreso {
  from?: Partial<Pick<Location, "pathname" | "search">>;
}

const RUTAS_DE_INGRESO = ["/login", "/registro"];

/** Ruta interna de origen o, si no la hay, la raíz (AUT-012). */
export const destinoTrasIngresar = (estado: EstadoIngreso | null): string;

/**
 * Estado para un enlace a /login o /registro: desde esas páginas conserva el
 * origen recibido; desde cualquier otra, la ubicación actual es el origen.
 */
export const estadoHaciaIngreso = (ubicacion: Location): EstadoIngreso | null =>
  RUTAS_DE_INGRESO.includes(ubicacion.pathname)
    ? (ubicacion.state as EstadoIngreso | null)
    : { from: { pathname: ubicacion.pathname, search: ubicacion.search } };
```

`destinoTrasIngresar` es la de `LoginPage.tsx:15-22`, con `/registro` agregado a las rutas excluidas. La barra ("Iniciar sesión" y "Crear cuenta") y los enlaces cruzados de `LoginPage` y `RegistroPage` usan `state={estadoHaciaIngreso(location)}`.

**Relación con AUT-026:** el cierre sigue igual: `startTransition(() => { logout(); navigate("/login"); })` sin estado, para que `ProtectedRoute` no redirija antes con la página protegida como origen. Después del cierre, la barra se dibuja en `/login` con estado nulo; como `/login` es ruta de ingreso, `estadoHaciaIngreso` conserva ese nulo y el próximo ingreso o registro va a `/`. Un clic posterior en la barra desde otra página es una navegación nueva, con esa página como origen. Escenario para la spec **(spec)**: cerrar sesión en `/admin`, ir a "Crear cuenta" desde `/login`, registrarse, y llegar a `/`.

**Sin transición extra al ingresar:** `RegistroPage` hace `login(data)` y `navigate(destino, { replace: true })` igual que `LoginPage`. `/registro` no está protegida, así que no hay redirección que compita; si el destino es protegido, `ProtectedRoute` ya ve la sesión. Tampoco hay redirección automática cuando ya hay sesión (competiría con `navigate`).

**Alternativas:** pasar siempre la ubicación actual (desde `/login`, la barra pondría `/login` como origen y perdería el original); leer `document.referrer` (no sirve en una SPA).
**Motivo:** una sola función define el origen para los cinco enlaces y no toca el cierre.

### D8. Teléfono en el formulario de registro

**Elección:** nuevo `frontend/src/utils/telefono.ts` con `PREFIJO_TELEFONO_INTERNACIONAL = "549"`, `DIGITOS_TELEFONO_LOCAL = 10` y `telefonoInternacional(local: string): string | null` (dígitos con prefijo, o `null` si no son 10). `BookingsPage.tsx:55-57,251-267` pasa a usarlo sin cambiar su mensaje. `RegistroPage` muestra el prefijo `+54 9`, el mismo mensaje de error y, bajo el campo, "El negocio verá este número" (decidido por el usuario).
**Alternativas:** copiar las constantes en `RegistroPage`.
**Motivo:** el invitado y el jugador envían el teléfono con el mismo formato internacional, que necesita `wa.me`.

### D9. Página de registro

**Elección:** `RegistroPage.tsx` con el marcado de `LoginPage`: nombre, apellido, correo, teléfono, contraseña y "Confirmar contraseña". Validación en el frontend: contraseñas iguales y teléfono de 10 dígitos; el resto lo valida el servidor. Envía `POST /auth/register` con `{ firstName, lastName, email, phone, password }` y muestra errores con `mensajeDeError` (400 con campos, 409, 429). El tipo `User` (`types/index.ts:137-144`) pasa a `{ id, email, firstName, lastName, role }` (la respuesta real de ingreso y registro); `Navbar` muestra `${firstName} ${lastName}`.
**Alternativas:** pestañas dentro de `LoginPage` (descartado en la propuesta).
**Motivo:** `login(data)` de `AuthContext` ya acepta la respuesta del registro (`SesionRecibida`).

## Flujo de datos

```
Barra / LoginPage ──state=estadoHaciaIngreso──▶ /registro (RegistroPage)
                                                   │ POST /auth/register
                                                   ▼
             auth.controller ─▶ registerSchema (trim, máximos, telefonoSchema("phone"), 72 bytes)
                                                   ▼
             AuthService.register ─▶ $transaction(user.create + crearSesion)
                                     └─ P2002(email) ─▶ ConflictError 409
                                                   ▼ 201 { user, accessToken, refreshToken }
             login(data) ─▶ navigate(destinoTrasIngresar(state), replace)

Panel: booking.service / payment.service ─▶ incluirParaVistaAdmin (user.phone)
       ─▶ armarVistaAdmin ─▶ AdminDashboard ─▶ contactoDeReserva ─▶ teléfono + BotonWhatsApp
```

## Cambios de archivos

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/src/core/validacion/telefono.ts` | Crear | T1 | `normalizarTelefono` y `telefonoSchema(campo)` |
| `backend/src/modules/public/public.dto.ts` | Modificar | T1 | Usa el esquema compartido y reexporta `normalizarTelefono` |
| `backend/src/modules/auth/auth.dto.ts` | Modificar | T1 | D2 y D3 |
| `backend/src/core/errors/unicidad.ts` | Crear | T1 | `violaUnicidadDe` movida |
| `backend/src/modules/negocios/negocio.service.ts` | Modificar | T1 | Importa `violaUnicidadDe` |
| `backend/src/modules/auth/auth.service.ts` | Modificar | T1 | `P2002` del correo a 409 |
| `backend/tests/registroJugador.test.ts` | Crear | T1 | Esquema (unit) y traducción del `P2002` con Prisma simulado |
| `backend/tests/registroConcurrente.test.ts` | Crear | T1 | Dos registros simultáneos (db; agregar a `ARCHIVOS_CON_BASE`) |
| `backend/tests/{authRoles,rutasSesion,sesionPersistente,slugNegocio}.test.ts` | Modificar | T1 | Registros con `phone` |
| `backend/src/modules/bookings/vistaAdmin.ts` | Modificar | T2 | `phone: true` en el `select` y comentario |
| `backend/tests/respuestasListaBlanca.test.ts` | Modificar | T2 | Claves del usuario con `phone` |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T2 | D5 y D6 |
| `frontend/src/utils/ingreso.ts` | Crear | T3 | D7 |
| `frontend/src/utils/telefono.ts` | Crear | T3 | D8 |
| `frontend/src/pages/RegistroPage.tsx` | Crear | T3 | D9 |
| `frontend/src/pages/LoginPage.tsx` | Modificar | T3 | Usa `ingreso.ts`; enlace "Crear cuenta" |
| `frontend/src/pages/BookingsPage.tsx` | Modificar | T3 | Usa `telefono.ts` |
| `frontend/src/components/Navbar.tsx` | Modificar | T3 | "Crear cuenta", origen y nombre real |
| `frontend/src/App.tsx` | Modificar | T3 | Ruta `/registro` antes de `/:slug` |
| `frontend/src/types/index.ts` | Modificar | T3 | Tipo `User` |
| `docs/producto/hoja-de-ruta.md` | Modificar | T3 | Condición de la decisión 1 |

## Estrategia de pruebas

| Capa | Qué | Cómo |
|---|---|---|
| Unit (`test:unit`) | `registerSchema`: correo con espacios aceptado y normalizado; nombre de dos espacios rechazado; 256/101 caracteres → 400; `phone` ausente o inválido con mensajes `phone ...`; contraseña de 73 bytes (y de 72 con acentos) rechazada; `contrasenaSchema` igual para registro y alta de dueño | `safeParse` directo, en `registroJugador.test.ts` |
| Unit | `P2002` con `target` `["email"]` → `ConflictError`; otro `P2002` se relanza | Prisma simulado, como las pruebas de servicio existentes |
| Unit | Ingreso con contraseña de más de 72 bytes sigue pasando la validación | `loginSchema.safeParse` |
| Unit | Pruebas del invitado sin cambios | `datosInvitado.test.ts` y `reservaInvitadoCrear.test.ts` en verde sin editarlas |
| HTTP | 400 (no 500) con valores largos; registro con teléfono → 201 y `phone` normalizado | `supertest`; las rutas actuales de `rutasSesion.test.ts` |
| DB (`npm test`) | Dos registros simultáneos con el mismo correo: un 201, un 409, una cuenta | `Promise.all` de dos `supertest` contra `reservas_prueba` |
| DB / lista blanca | Vista del dueño con `user.phone` | `respuestasListaBlanca.test.ts:293` |
| Frontend | Registro, origen desde `/<slug>`, enlaces cruzados, escenario de AUT-026, teléfono del jugador, reserva propia del dueño sin botón, barra en ancho de móvil | `npm run lint`, `npm run build` y prueba manual (backend en 3100 contra `reservas_prueba`, `vite preview` en 4173) |

TDD estricto en el backend: cada regla con su RED observado antes del cambio. La carrera de la prueba de base puede resolverse por la consulta previa o por el `P2002`; el camino del `P2002` lo fija la prueba unit con Prisma simulado.

## Matriz de amenazas

N/A: sin ruteo de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos. Las rutas web nuevas (`/registro`) no son ese tipo de límite; la redirección abierta ya la cubre `destinoTrasIngresar` (solo rutas internas que empiezan con `/` y no con `//`).

## Migración y entrega

Sin migración: `users.phone` sigue opcional. Entrega `stacked-to-main`: commits secuenciales en `desarrollo`, sin PR; los hace el usuario.

| Tramo | Contenido | Líneas previstas (altas + bajas) |
|---|---|---|
| T1 | Esquemas, teléfono compartido, `unicidad.ts`, `P2002`, pruebas nuevas y actualizadas | 230-300 |
| T2 | `vistaAdmin.ts`, lista blanca y panel | 80-140 |
| T3 | `ingreso.ts`, `telefono.ts`, `RegistroPage`, `LoginPage`, `BookingsPage`, barra, rutas, tipos y hoja de ruta | 300-380 |
| Total | | 610-820 |

T3 es el más cercano al presupuesto. Si al aplicarlo supera unas 400 líneas, se corta en T3a (utilidades, `LoginPage`, `BookingsPage`, origen y nombre en la barra, tipos) y T3b (`RegistroPage`, ruta, los dos enlaces "Crear cuenta" y hoja de ruta), para que ningún commit enlace a una página que no existe.

## Preguntas abiertas

Ninguna bloqueante. A alinear con las delta specs: textos de los mensajes nuevos de D2 y D3, la regla de D5 en ADM-016 y el escenario de AUT-026 de D7.
