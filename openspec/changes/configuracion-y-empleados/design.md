# Diseño: configuracion-y-empleados

Commit de base: `f811279`. Las líneas citadas son de ese commit. Rutas de backend relativas a `backend/` y de frontend relativas a `frontend/src/`, salvo indicación.

## Enfoque técnico

El rol `EMPLEADO` se suma a la estructura vigente sin capas nuevas: el negocio sigue saliendo del token, la autorización sigue en middlewares y las reglas quedan en servicios. La novedad de fondo es que el token de un empleado se confirma en la base en cada pedido, porque la desactivación debe regir en el momento.

| Tema | Decisión | Tramo |
| --- | --- | --- |
| Dos migraciones y su reversa | D1 a D3 | T1 |
| Rol, token y constantes del personal | D4 | T1 |
| Permisos por ruta, cerrados por defecto | D5, D6 | T2 |
| Prueba de la matriz de permisos | D7 | T2 |
| Alta y listado de empleados | D8, D9 | T3a |
| Confirmación del empleado en la base | D10 | T3b |
| Desactivación, sesiones y carreras | D11 a D14 | T3b |
| Teléfono de las cargas del personal | D15 | T5 |
| Pestaña "Configuración" y seña | D16 a D19 | T4 |
| Panel, barra y tema del empleado | D20 a D23 | T5 |
| Sección "Empleados" | D24 | T6 |

## Migraciones y reversa (T1)

### D1. Primera migración: solo el valor del enum

`prisma/migrations/20261225120000_rol_empleado/migration.sql`:

```sql
-- Rol EMPLEADO (AUT-015). Va sola: PostgreSQL no permite usar un valor de enum en la misma
-- transacción que lo agrega. Precedente: 20261217120000_estado_bloqueado.
-- IF NOT EXISTS: la reversa conserva el valor (ver prisma/reversas).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'EMPLEADO';
```

### D2. Segunda migración: cuenta activa y restricciones

`prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql`:

```sql
-- Empleados de un negocio y cuenta activa (NEG-009, NEG-037).
-- Prisma representa la columna y el índice; las tres restricciones son manuales.
ALTER TABLE "users" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "users" DROP CONSTRAINT "users_negocio_segun_rol";
ALTER TABLE "users"
  ADD CONSTRAINT "users_negocio_segun_rol"
  CHECK (("role" IN ('DUENO', 'EMPLEADO')) = ("negocio_id" IS NOT NULL));

ALTER TABLE "users" DROP CONSTRAINT "users_un_dueno_por_negocio";
ALTER TABLE "users"
  ADD CONSTRAINT "users_un_dueno_por_negocio"
  EXCLUDE USING btree ("negocio_id" WITH =) WHERE ("role" = 'DUENO');

ALTER TABLE "users"
  ADD CONSTRAINT "users_inactivo_solo_empleado"
  CHECK ("activo" OR "role" = 'EMPLEADO');

-- La exclusión dejó de indexar a los empleados.
CREATE INDEX "users_negocio_id_idx" ON "users"("negocio_id");
```

- Las restricciones reemplazadas son `20261125120000_negocios` (líneas 70 a 72) y `20261125120100_roles_negocio` (18 a 20). Se conservan los nombres: `tests/migracionConexionMercadoPago.test.ts:184-192` y `tests/migracionNegocios.test.ts:195-234` los comprueban y siguen siendo válidos.
- Los datos existentes cumplen las reglas nuevas: hoy solo un `DUENO` tiene negocio y todas las cuentas quedan activas.
- En `schema.prisma`: `EMPLEADO` en `enum Role` (15 a 19); en `User`, `activo Boolean @default(true)` y `@@index([negocioId])`; el comentario de las líneas 74 a 76 se actualiza con las tres restricciones manuales.

Comprobación de deriva, siempre contra la base descartable: `migrate deploy` desde cero, `migrate deploy` sobre una base con la semilla anterior, y `prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code` con resultado 0. Prisma no informa los `CHECK` ni las exclusiones: los cubre D3.

Descartado:
- Un estado con enum en lugar de `activo`: solo hay dos estados.
- Una tabla de empleados: duplicaría cuenta, correo único, contraseña y sesiones.
- Un trigger: las tres reglas dependen de una sola fila o de una exclusión parcial.

### D3. Reversa

`prisma/reversas/20261225120100_empleados_y_cuenta_activa.sql` revierte las dos migraciones:

```sql
-- Ejecutar con el backend detenido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
SET LOCAL client_encoding = 'UTF8';
UPDATE "sesiones_usuario" SET "revocada_en" = now()
  WHERE "revocada_en" IS NULL
    AND "usuario_id" IN (SELECT "id" FROM "users" WHERE "role" = 'EMPLEADO');
-- '!' no es un hash de bcrypt: ninguna contraseña coincide.
UPDATE "users"
  SET "password_hash" = '!', "role" = 'JUGADOR', "negocio_id" = NULL, "activo" = true, "updated_at" = now()
  WHERE "role" = 'EMPLEADO';
DROP INDEX "users_negocio_id_idx";
ALTER TABLE "users" DROP CONSTRAINT "users_inactivo_solo_empleado";
ALTER TABLE "users" DROP COLUMN "activo";
ALTER TABLE "users" DROP CONSTRAINT "users_un_dueno_por_negocio";
ALTER TABLE "users"
  ADD CONSTRAINT "users_un_dueno_por_negocio"
  EXCLUDE USING btree ("negocio_id" WITH =) WHERE ("negocio_id" IS NOT NULL);
ALTER TABLE "users" DROP CONSTRAINT "users_negocio_segun_rol";
ALTER TABLE "users"
  ADD CONSTRAINT "users_negocio_segun_rol"
  CHECK (("role" = 'DUENO') = ("negocio_id" IS NOT NULL));
DELETE FROM "_prisma_migrations"
  WHERE "migration_name" IN ('20261225120000_rol_empleado', '20261225120100_empleados_y_cuenta_activa');
```

- Las cuentas se conservan porque sus reservas y bloqueos las referencian (`Booking.user` con `Restrict`). Convertir sin anular la contraseña dejaría ingresar como cliente a quien trabajaba en el negocio, incluso si estaba desactivado.
- El valor `EMPLEADO` queda en el enum: PostgreSQL no permite quitar un valor. Sin filas que lo usen, el código anterior no lo lee. `migrate diff` contra el esquema anterior lo informará: es deriva conocida y se documenta en `docs/operacion/despliegue.md`.
- Después de la reversa, las cargas de esas cuentas vuelven a mostrar el teléfono: es el comportamiento del código anterior.
- Los tokens de acceso ya emitidos duran 15 minutos. El código anterior rechaza el rol desconocido con 401 (`src/core/config/security.ts:17-25`).

Prueba: `tests/migracionEmpleados.test.ts`, con el patrón de `tests/migracionDeporteTexto.test.ts` (esquema temporal, `SET LOCAL search_path`, SQL real y transacción siempre deshecha). El tipo `Role` del esquema temporal se crea ya con `EMPLEADO`: la primera migración no se puede ejecutar y usar dentro de esa transacción, y la cubre `migrate deploy`. El esquema temporal incluye `negocios`, `users` con su clave foránea, `sesiones_usuario` y `_prisma_migrations`.

## Rol y token (T1)

### D4. `Rol`, carga del token y constantes del personal

En `src/core/config/security.ts`:

```ts
export type Rol = "JUGADOR" | "DUENO" | "EMPLEADO" | "SUPER_ADMIN";
/** Roles vinculados a un negocio (AUT-039). */
export const ROLES_DEL_PERSONAL = ["DUENO", "EMPLEADO"] as const;
export type RolDelPersonal = (typeof ROLES_DEL_PERSONAL)[number];
export const esRolDelPersonal = (rol: Rol): rol is RolDelPersonal =>
  ROLES_DEL_PERSONAL.some((candidato) => candidato === rol);

export type JwtPayload =
  | { userId: string; role: "JUGADOR" }
  | { userId: string; role: "SUPER_ADMIN" }
  | { userId: string; role: RolDelPersonal; negocioId: string };
```

- `payloadJwtSchema` suma un cuarto objeto con `role: z.literal("EMPLEADO")` y `negocioId: z.uuid()`. Un token de empleado sin negocio se rechaza como hoy el del dueño.
- `armarPayloadJwt` (70 a 83) usa `esRolDelPersonal(usuario.role)` y lanza si falta el negocio.
- `activo` no va en el token: quedaría desactualizado hasta 15 minutos.
- `tests/ayudantes/tokens.ts` amplía `RolDePrueba` a los cuatro roles.

Tras T1 un token de empleado recibe 403 en las rutas del dueño y no hay forma de crear empleados por la API.

## Permisos (T2)

### D5. `personalDelNegocio` y `soloDueno`

En `src/core/middlewares/negocio.ts`, `asignarNegocioDelDueno` (9 a 20) pasa a `asignarNegocioDelPersonal` y acepta los dos roles; no se usa fuera de ese archivo.

```ts
// Dueño o empleado del negocio (AUT-039).
export const personalDelNegocio = [authenticate, requireRole([...ROLES_DEL_PERSONAL]), asignarNegocioDelPersonal];
export const soloDueno = [authenticate, requireRole(["DUENO"]), asignarNegocioDelPersonal];
```

El orden conserva los códigos: 401 sin token válido y después 403 por rol, con el mensaje vigente de `role.middleware.ts`.

### D6. Router de administración cerrado por defecto

`src/modules/admin/admin.routes.ts`:

```ts
// 1. Rutas del personal: cada una declara su permiso.
router.post("/courts", personalDelNegocio, controller.createCourt);
router.patch("/courts/:id", personalDelNegocio, controller.updateCourt);
router.put("/courts/:id/horarios", personalDelNegocio, controller.reemplazarHorarios);
router.get("/complexes", personalDelNegocio, controller.listarComplejos);
router.get("/negocio", personalDelNegocio, negocioController.obtenerDelDueno);

// 2. Desde aquí, solo el dueño. Las rutas nuevas van debajo: quedan cerradas al empleado.
router.use(soloDueno);
// metrics, recaudacion, ocupacion, politica-cobro, tema, PATCH negocio, deposit-percent, empleados
```

Hay tres defensas para una ruta nueva: agregada al final, es solo del dueño; agregada antes sin permiso, `obtenerIdNegocio` lanza y responde 500 sin leer datos; y en cualquier caso la prueba de D7 falla porque no está en la matriz. Una ruta inexistente bajo `/admin` conserva el 401 o 403 actual.

En `src/modules/bookings/booking.routes.ts` (13 a 22) las diez rutas pasan de `soloDueno` a `personalDelNegocio`. `payments.routes.ts:17-21` (reembolso) y `mercadoPago.routes.ts:9` no cambian. El comentario "tres roles" de `perfil.routes.ts` se corrige.

Los servicios no cambian: ya reciben el negocio de `obtenerIdNegocio` y el id de la cuenta de `req.user`. La regla de anticipación `"DUENO"` (`booking.service.ts:526`) depende de la ruta y no del rol, así que rige para el empleado sin tocarla. En `bloqueo.service.ts` los tres registros (113, 128, 160) dicen "El dueño" y pasan a "La cuenta"; el parámetro `idDueno` pasa a `idUsuario`.

Descartado:
- Una tabla central de permisos consultada en ejecución: aleja el permiso de la ruta y necesita resolver parámetros.
- Dos routers montados en `/admin`: el `use` del primero cortaría los pedidos del segundo.
- `requireRole` dentro de los controladores: rompe la separación de capas.

### D7. Prueba que recorre las rutas registradas

`tests/matrizDePermisos.test.ts` (proyecto `unit`, Prisma simulado). Contiene la matriz de AUT-040 como datos (`"GET /api/v1/admin/complexes": "personal"`, con las clases `personal`, `dueno`, `cuenta` y `plataforma`) y una lista explícita de rutas públicas: `/health`, `/auth/*`, `/public/*`, `/negocios/:slug*`, `POST /payments/webhook` y `GET /mercadopago/callback`.

1. **Inventario.** Recorre `app.router.stack` de forma recursiva. Una capa con `route` aporta sus métodos y `route.path`. Una capa cuyo `handle` tiene `stack` es un router montado. `router` no guarda el prefijo como texto (`node_modules/router/lib/layer.js:34-94`), así que se recupera probando los prefijos declarados en la prueba: vale el que cumple `layer.match(prefijo) && layer.path === prefijo`. Un router montado sin prefijo reconocido, o con más de uno, hace fallar la prueba.
2. **Igualdad de conjuntos.** Rutas registradas = matriz más públicas, en los dos sentidos. Una ruta nueva sin clasificar falla, y una fila sin ruta también.
3. **Comportamiento.** Por cada fila protegida y cada rol se envía un pedido con ids UUID y cuerpo vacío: sin token, 401; rol no permitido, exactamente 403 con el mensaje vigente; rol permitido, un código distinto de 401 y de 403 (con Prisma simulado puede ser 400, 404 o 500). En T3b se agrega la columna del empleado desactivado: 401 en todas.

La prueba verifica la autorización, no el resultado. Las respuestas 200 con datos reales y el aislamiento del empleado van en `tests/empleadoOperacion.test.ts` (proyecto `db`).

El recorrido depende de propiedades internas de `router`. Se acepta porque un cambio de versión hace fallar la prueba y no la deja verde: el inventario vacío no iguala a la matriz.

## Empleados: alta y listado (T3a)

### D8. Archivos, rutas y formas

`src/modules/empleados/` con `empleados.controller.ts`, `empleados.service.ts` y `empleados.dto.ts`. Las rutas se declaran en `admin.routes.ts`, debajo de `router.use(soloDueno)`, igual que las de `NegocioController`: no hace falta otro router.

| Ruta | Validación | Respuesta |
| --- | --- | --- |
| `GET /admin/empleados` | ninguna | 200, lista de `Empleado` |
| `POST /admin/empleados` | `altaEmpleadoSchema` | 201 `Empleado`; 400; 409 |
| `PATCH /admin/empleados/:id` (T3b) | `uuidSchema("id")` y `cambioDeEstadoSchema` | 200 `Empleado`; 400; 404 |

```ts
export const altaEmpleadoSchema = registerSchema;            // mismas reglas que el registro (AUT-002)
export const cambioDeEstadoSchema = z.object({ activo: z.boolean() });

const CAMPOS_DE_EMPLEADO = {
  id: true, firstName: true, lastName: true, email: true, phone: true, activo: true,
} satisfies Prisma.UserSelect;
```

Zod descarta las claves no declaradas, de modo que `role`, `negocioId`, `activo` en el alta o `email` y `password` en el cambio de estado no llegan al servicio. El controlador pasa `obtenerIdNegocio(req)` y `req.user.userId`; este último solo para el registro.

### D9. Servicio

```ts
listar(idNegocio: string): Promise<Empleado[]>
crear(idNegocio: string, idDueno: string, datos: AltaEmpleadoDTO): Promise<Empleado>
cambiarEstado(idNegocio: string, idDueno: string, id: string, activo: boolean): Promise<Empleado>   // T3b
```

- `listar`: `findMany` con `{ negocioId: idNegocio, role: "EMPLEADO" }` y orden `[{ createdAt: "asc" }, { id: "asc" }]`.
- `crear`: consulta previa del correo (409 sin gastar bcrypt), `hashPassword`, y `create` con `role: "EMPLEADO"` y `negocioId` fijados por el servicio. Una carrera por el mismo correo termina en `P2002` y se traduce a 409 con la misma condición que `auth.service.ts:72-79`. No crea sesión ni toca una cuenta existente.
- `MENSAJE_CORREO_EN_USO` se muda a `auth/mensajes.ts`; hoy está repetido en `auth.service.ts:18` y `negocio.service.ts:15`, y así no aparece una tercera copia.
- Registro después de confirmar: `[EMPLEADOS] El dueño <id> creó la cuenta de empleado <id>.` Sin correo, teléfono ni contraseña.

T3a se entrega sin `PATCH`: no existe forma de desactivar antes de que existan las protecciones de T3b.

## Desactivación (T3b)

### D10. `authenticate` confirma al empleado en la base

`src/modules/auth/estadoEmpleado.ts`:

```ts
/** El token sigue valiendo si la cuenta está activa y conserva el rol y el negocio firmados (AUT-039). */
export const empleadoHabilitado = async (userId: string, negocioId: string): Promise<boolean> => {
  const cuenta = await prisma.user.findUnique({
    where: { id: userId },
    select: { activo: true, role: true, negocioId: true },
  });
  return cuenta !== null && cuenta.activo && cuenta.role === "EMPLEADO" && cuenta.negocioId === negocioId;
};
```

`src/core/middlewares/auth.ts`:

```ts
export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  // Encabezado ausente o sin Bearer: 401, igual que hoy.
  let usuario: JwtPayload;
  try {
    usuario = verifyAccessToken(token);
  } catch {
    res.status(401).json({ message: "Token inválido o expirado." });
    return;
  }

  if (usuario.role === "EMPLEADO") {
    try {
      if (!(await empleadoHabilitado(usuario.userId, usuario.negocioId))) {
        res.status(401).json({ message: MENSAJE_SESION_INVALIDA });
        return;
      }
    } catch (error) {
      // Sin poder confirmar la cuenta nadie pasa: 500, no 401, para no cerrar la sesión por una caída.
      next(error);
      return;
    }
  }

  req.user = usuario;
  next();
};
```

- **Costo.** Una lectura por clave primaria por pedido, solo para empleados. Los demás roles no consultan nada y llaman a `next()` en el mismo turno: las pruebas con `prisma: {}` siguen valiendo (`tests/payloadJwt.test.ts:7`).
- **Sin caché.** AUT-039 exige efecto desde el primer pedido posterior.
- **Un solo punto.** Todas las rutas con sesión usan `authenticate`: `booking.routes.ts:25-27`, `payments.routes.ts`, `perfil.routes.ts:10`, `plataforma.routes.ts:10` y las dos cadenas de D5. No hay rutas con autenticación opcional. D7 lo comprueba con el empleado desactivado.
- `req.user` se asigna después de confirmar. `next()` queda fuera del `try`: un error posterior no se disfraza de 401.
- **Cliente.** Un 401 dispara la renovación (`api/axios.ts:31-61`); esta responde 401 y `limpiarSesion` cierra la sesión (`api/sesion.ts:158-169`). `ProtectedRoute` redirige al ingreso. No hace falta código nuevo.
- Un pedido que ya pasó `authenticate` cuando se confirma la desactivación puede terminar. AUT-039 habla del primer pedido posterior.

Descartado: una lista de tokens revocados (otro almacén y limpieza), acortar la vigencia (no es inmediato) y consultar para todos los roles (costo sin requisito).

### D11. `bloquearUsuario` devuelve también el estado

`auth/bloqueoUsuario.ts` pasa de `Promise<string | null>` a `Promise<{ passwordHash: string; activo: boolean } | null>`, con el mismo `SELECT ... FOR NO KEY UPDATE`. Consumidores:

| Lugar | Cambio |
| --- | --- |
| `sesion.service.ts:57` | Ninguno: no usa el resultado |
| `auth.service.ts:103` | Primero compara el hash ("Credenciales inválidas"); si coincide y no está activo, 401 "Tu cuenta está desactivada. Consulta con el dueño del negocio." |
| `cambioContrasena.service.ts:46` | Nulo o inactivo: 401 `MENSAJE_SESION_INVALIDA` |

El mensaje de cuenta desactivada solo se alcanza con la contraseña correcta y se decide bajo el bloqueo (AUT-004, AUT-005). `LoginPage.tsx:40-44` ya muestra el `detail`.

Pruebas que cambian por la forma nueva: `guardaIngreso.test.ts` (64, 87, 88), `rutasSesion.test.ts` (223, 280, 355), `authRoles.test.ts` (simula `$queryRaw`) y, si lee el resultado, `concurrenciaCambioContrasena.test.ts:100`.

### D12. Cerrar todas las sesiones y rechazar la renovación

En `sesion.service.ts`:

```ts
/** Revoca todas las sesiones activas del usuario y devuelve cuántas. Exige su fila ya bloqueada. */
async cerrarTodas(tx: Prisma.TransactionClient, usuarioId: string): Promise<number> {
  await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE usuario_id = ${usuarioId}::uuid FOR UPDATE`;
  const ahora = this.reloj();
  const { count } = await tx.sesionUsuario.updateMany({
    where: { usuarioId, revocadaEn: null, venceEn: { gt: ahora } },
    data: { revocadaEn: ahora },
  });
  return count;
}
```

`rotar` agrega `activo: true` al `select` del usuario (196 a 205) y devuelve `rechazada` si la cuenta está inactiva, junto a la condición `!token` (211). `activo` se quita del `user` de la respuesta en la línea 293. Es una segunda defensa: la sesión ya está revocada.

### D13. `cambiarEstado`

Una transacción con `OPCIONES_DE_TRANSACCION`:

1. `SET LOCAL lock_timeout = '5s'` y `SELECT activo FROM users WHERE id = ... AND negocio_id = ... AND role = 'EMPLEADO' FOR NO KEY UPDATE`. Sin fila: `NotFoundError("Empleado no encontrado.")`. La búsqueda por las tres condiciones a la vez evita bloquear o revelar una cuenta ajena (NEG-038).
2. Si el estado ya es el pedido, no se escribe nada.
3. Si cambia, `user.update` de `activo`; al desactivar, `cerrarTodas(tx, id)`.
4. Se lee y devuelve con `CAMPOS_DE_EMPLEADO`.

Un fallo en cualquier paso deshace todo y responde 500 (NEG-037). Reactivar no toca sesiones: las revocadas siguen sin servir. El registro va después de confirmar y solo si hubo cambio, con la cantidad de sesiones cerradas.

### D14. Orden de bloqueos y carreras

Todas las operaciones que toman los dos recursos siguen el orden usuario y después sesiones; `rotar` toma solo una sesión. No hay ciclo posible.

| Operación | Fila del usuario | Sesiones |
| --- | --- | --- |
| Ingreso | `FOR NO KEY UPDATE` | todas las suyas (`crearSesion`) |
| Cambio de contraseña | `FOR NO KEY UPDATE` | todas (`cerrarDemas`) |
| Desactivación | `FOR NO KEY UPDATE` | todas (`cerrarTodas`) |
| Renovación | ninguna | una (`rotar`) |

| Carrera | Primero la otra operación | Primero la desactivación |
| --- | --- | --- |
| Ingreso | Crea la sesión; la desactivación la revoca y `authenticate` frena su token de acceso | Lee `activo` falso bajo el bloqueo: 401, sin sesión |
| Renovación | Emite tokens de una sesión que luego se revoca; el de acceso lo frena `authenticate` | Relee la sesión revocada: 401 |
| Cambio de contraseña | Se confirma; después se cierran todas las sesiones | Lee `activo` falso: 401, sin cambio |
| Reactivación | En serie por la fila; vale la última confirmada | Igual |

Las tres primeras se prueban con `tests/ayudantes/retencionDeFilas.ts` (`enOrden`) en los dos órdenes.

## Teléfono de las cargas del personal (T5)

### D15. Se decide en `armarVistaAdmin`

`src/modules/bookings/vistaAdmin.ts` ya trae al titular en la misma consulta (15 a 21). Se agregan `role: true` y `negocioId: true` a ese `select`, sin consultas nuevas ni consultas por fila. El mapeo pasa a ser explícito:

```ts
/** El teléfono de quien carga el turno no es un contacto del cliente (RES-049). */
const armarTitular = ({ user, negocioId }: ReservaParaVistaAdmin): TitularDeReserva | null => {
  if (!user) return null;
  const esDelPersonal = esRolDelPersonal(user.role) && user.negocioId === negocioId;
  return {
    id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email,
    phone: esDelPersonal ? null : user.phone,
  };
};
```

`VistaReservaAdmin` omite `user` del tipo de Prisma y lo declara como `TitularDeReserva | null`: `role` y `negocioId` no pueden salir. `armarVistaAdmin` es el único punto de armado de las siete operaciones: `booking.service.ts` 334 (historial), 357 (agenda), 408 (estado), 467 y 508 (cobro), 551 (alta manual) y `payment.service.ts:260` (reembolso).

`tests/respuestasListaBlanca.test.ts` fija hoy el `select` exacto (417) y el teléfono de un titular (413): se actualiza.

Descartado: guardar en la reserva quién la cargó (columna y migración para algo derivable) y ocultarlo en el frontend (el teléfono viajaría igual).

## Frontend: pestaña "Configuración" (T4)

### D16. Pestañas como datos

`utils/pestanasPanel.ts` define `IdPestana` (`"estadisticas" | "grid" | "courts" | "bookings" | "configuracion"`) y `PESTANAS`, en el orden de ADM-067, con id y rótulo. `components/BarraPestanas.tsx` recibe la lista, la activa y `onElegir`, y reemplaza los cinco botones repetidos de `AdminDashboard.tsx:1208-1264` con las mismas clases. Conserva el desplazamiento interno de la barra (`min-w-0 max-w-full overflow-x-auto`), que no desplaza la página.

`pestanaInicial(search)` devuelve `configuracion` con `mercadopago=conectado` o `error`, y `grid` en cualquier otro caso. Reemplaza el inicializador de las líneas 404 a 413.

### D17. `SeccionConfiguracion`: una sección por vez

Diseño aprobado por el usuario sobre una muestra el 2026-12-23.

`components/SeccionConfiguracion.tsx` recibe `complejos`, `errorComplejos` y `seccionInicial`, y guarda en estado la sección visible. `utils/seccionesConfiguracion.ts` define `IdSeccion` (`"negocio" | "cobro" | "mercadopago" | "tema" | "empleados"`) y la lista con id, rótulo y descripción, en el orden de ADM-066. "Empleados" se agrega en T6.

- Todas las secciones quedan montadas y las no elegidas llevan `hidden`. Así se conserva lo escrito al cambiar de sección, y las consultas son las mismas que con todas a la vista. El contenedor oculto no lleva clases de `display`, que anularían `hidden`.
- Desde `lg`: `lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]`, con `<nav aria-label="Secciones de configuración">` y un botón de 44 px por sección. La visible lleva `aria-current="page"`, fondo `superficie-alta` y borde `borde-fuerte`: solo con el fondo casi no se distingue en Lino.
- Por debajo de `lg`: un `<select>` nativo con el rótulo "Sección". El menú y el selector comparten estado y se alternan con `hidden lg:block` y `lg:hidden`.
- El foco queda en el botón o en el selector usado. El contenido va después en el orden del documento.
- Ancho máximo del contenido: `max-w-[820px]`.

`components/EncabezadoSeccion.tsx` muestra título, descripción y una acción opcional ("Agregar empleado"). Las tarjetas quedan debajo, sin repetir el título.

`versionConexion` se muda de `AdminDashboard.tsx:416` a este componente: `SeccionMercadoPago` la incrementa al desconectar y `SeccionPoliticaCobro` vuelve a consultar. Al conectar se sale del sitio y se vuelve con una carga nueva, que consulta el estado vigente (ADM-024). Las dos secciones consultan `GET /negocio/mercadopago` por separado, como hoy: así el error de una no afecta a la otra.

Descartado:
- Las cinco secciones una debajo de otra: fue la primera muestra; en el celular quedaba una página muy larga.
- Desmontar la sección que se deja: pierde lo escrito y repite las consultas.
- Una dirección por sección: agrega entradas al historial y convive mal con el parámetro `mercadopago`.

### D18. Volver de Mercado Pago y pestaña a la vista

`AdminDashboard` pasa `seccionInicial="mercadopago"` cuando `pestanaInicial` dio `configuracion`, e `irAPestana` la vuelve a `negocio`: al regresar más tarde a la pestaña se abre la primera sección. Con una sección por vez no hace falta desplazar la página. El aviso, su cierre y la limpieza del parámetro siguen en `SeccionMercadoPago.tsx:73-89`; el aviso suma `role="status"` o `role="alert"`.

`BarraPestanas` deja a la vista la pestaña activa: un efecto que depende de la activa ajusta `scrollLeft` de la barra con las posiciones del botón. No se usa `scrollIntoView`, que también puede desplazar la página.

### D19. Seña con su propio selector de complejo

`components/PorcentajeSena.tsx` es una tarjeta propia debajo de la política, dentro de la misma sección, con su propio formulario.

- El componente externo guarda el complejo elegido, deriva el efectivo (el elegido si existe o el primero) y muestra el selector si hay más de uno.
- El interno, `<FormularioSena key={idComplejo} />`, pide `GET /admin/complexes/:id/deposit-percent` al montarse y guarda con `PATCH`. La clave descarta el estado del complejo anterior, sin reinicios a mano ni `setState` síncrono en el efecto.
- Se mudan sin cambiar reglas ni textos las líneas 560 a 567, 669 a 699, 709 a 748 y 1658 a 1700 de `AdminDashboard.tsx`. En "Canchas" queda el selector de complejo del alta (1626 a 1647), y `handleSelectComplex` se reduce a `setComplexId`.
- Se corrige el texto de `SeccionPoliticaCobro.tsx:32`: "El porcentaje se ajusta en esta misma sección."

Con esto el porcentaje deja de pedirse al abrir el panel en cualquier pestaña, que en un empleado sería un 403.

### D25. Pie común y secciones existentes (T4c)

`components/PieDeFormulario.tsx` recibe `hayCambios`, `guardando`, `guardado`, `rotuloGuardar` y `onDescartar`. Muestra el estado en un `role="status"`, "Descartar" y el botón de guardar (`type="submit"`, "Guardando..." durante el pedido). En el celular el estado va en su propia línea. Lo usan datos, política, seña y tema.

- "Cambios guardados" reemplaza a los avisos de éxito actuales. Los errores siguen en su aviso, con `role="alert"`, o junto al campo.
- **Datos del negocio:** un renglón por campo (rótulo y ayuda a la izquierda, control a la derecha; apilados por debajo de `md`). El origen del sitio se ve como prefijo del campo "Dirección" desde `md`, y la línea "Enlace público" se conserva en todos los anchos, porque es la vista previa de ADM-055. Los avisos de dirección no cambian.
- **Política de cobro:** las tres opciones en renglones, con los títulos y descripciones actuales y "Vigente" en la guardada. El aviso sin Mercado Pago queda arriba de la tarjeta.
- **Mercado Pago:** la cuenta y su estado arriba, y un renglón por acción con su explicación. No lleva pie: sus acciones se aplican al confirmarlas. Textos, advertencias y estados "No conectado" y revocada no cambian.

### D26. Tema con vista previa (T4d)

`SeccionTema` conserva su estado y su guardado. Cambia la presentación:

- Cinco opciones en renglones dentro de un `<fieldset>`: radio, nombre, "Vigente" si corresponde y una muestra de cuatro colores (fondo, superficie, texto fuerte y acento).
- `components/VistaPreviaTema.tsx`: barra, horarios, una reserva confirmada, una pendiente y un botón, hechos con `<span>` y `<div>`, sin controles. Lleva `aria-hidden="true"`; el rótulo "Vista previa: <tema>" queda afuera.
- La muestra y la vista previa llevan `data-theme` en su contenedor. Funciona porque los bloques de `index.css` son `[data-theme="..."]` sin atarse a `<html>` y `@theme inline` resuelve cada utilidad en el elemento. El contenedor debe fijar `bg-fondo` y `text-texto`, porque el color heredado llega ya calculado con el tema del panel.
- Ningún color se escribe a mano: si cambia una paleta, cambian la muestra y la vista previa.

## Frontend: el empleado (T5)

### D20. Un solo módulo de roles

`utils/rol.ts`:

```ts
export const ETIQUETAS_ROL: Record<Rol, string> = {
  DUENO: "Súper admin", EMPLEADO: "Admin", JUGADOR: "Cliente", SUPER_ADMIN: "Plataforma",
};
export const ROLES: readonly Rol[] = ["SUPER_ADMIN", "DUENO", "EMPLEADO", "JUGADOR"];
export const ROLES_DEL_PERSONAL: readonly Rol[] = ["DUENO", "EMPLEADO"];
/** Roles con "Mis reservas": todos menos el empleado (AUT-014). */
export const ROLES_CON_RESERVAS: readonly Rol[] = ROLES.filter((rol) => rol !== "EMPLEADO");
export const esDelPersonal = (rol: Rol | null): boolean => rol !== null && ROLES_DEL_PERSONAL.includes(rol);
```

| Archivo | Cambio |
| --- | --- |
| `types/index.ts:328` | `Rol` suma `EMPLEADO` |
| `api/sesion.ts:24` | `ROLES_VALIDOS` se reemplaza por `ROLES`; sin esto la sesión del empleado se descarta |
| `context/NegocioContext.tsx:160,239` | `!esDelPersonal(rol)` |
| `utils/negocioActual.ts:62,80` | `esDelPersonal(rol)` |
| `utils/tema.ts:181` | `esDelPersonal(rol)` |
| `utils/opcionesNavegacion.ts` | `EMPLEADO`: `["turnos", "panel", "usuario", "cerrarSesion"]` |
| `components/FormularioDatosPersonales.tsx` | Rótulo "Rol" con `ETIQUETAS_ROL[vigente.role]`, como texto y no como campo (AUT-041) |

Los nombres `negocioDelDueno` y derivados se conservan: renombrarlos ampliaría el cambio sin efecto. Se corrige su comentario.

### D21. Rutas

`ProtectedRoute` cambia `requiredRole?: Rol` por `roles?: readonly Rol[]` y redirige a `/` si el rol no está. En `App.tsx`: `/admin` con `ROLES_DEL_PERSONAL`, `/mis-reservas` con `ROLES_CON_RESERVAS` y `/perfil` sin lista. `MyBookingsPage` no llega a montarse para el empleado, así que no pide sus reservas. `/` lo lleva a la página de su negocio por `destinoDeTurnos`. La barra es el único enlace a `/mis-reservas`.

### D22. Panel según el rol

`AdminDashboard` pasa a ser un envoltorio mínimo sobre el componente actual, con el patrón de `PerfilPage.tsx:69-73`:

```tsx
export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  // La clave descarta el panel de la cuenta anterior si la sesión cambia en otra pestaña.
  return user && <PanelAdministrativo key={`${user.id}-${user.role}`} esDueno={user.role === "DUENO"} />;
};
```

Sin la clave, un panel de dueño abierto en "Configuración" seguiría así tras ingresar un empleado en otra pestaña del navegador.

`PESTANAS` suma `soloDueno`, y `pestanasDelPanel(esDueno)` filtra. `pestanaInicial(esDueno, search)` ignora el parámetro para el empleado.

| Elemento de `AdminDashboard.tsx` | Para el empleado |
| --- | --- |
| `TableroEstadisticas` (1268) y `SeccionConfiguracion` | No se montan: no hay pestaña |
| `EstadisticasDelPeriodo` (1397 y 1809) | No se monta: no pide métricas ni recaudación |
| Porcentaje de seña (670) | Ya no se pide al abrir (D19) |
| `ListaPagos` (336 a 398) | `onReembolsar` pasa a opcional; sin él no hay botón y quedan las etiquetas |
| Efectos de complejos (576), agenda (603) e historial (637) | Sin cambio: sus rutas son del personal |
| `GET /admin/negocio` de la barra | Permitido (D6) |

`contactoDeReserva` (215 a 232) pierde el parámetro `idUsuarioActual` y la comparación con quien mira: el servidor ya envía el teléfono nulo (D15). Los demás componentes no cambian: `EditorHorarios` y `BarraBloqueo` usan rutas del personal.

No se divide `AdminDashboard.tsx` más allá de `BarraPestanas`, `PorcentajeSena` y `SeccionConfiguracion`: el resto no cambia.

### D23. `index.html` y `verificar:temas`

En `index.html:35` la condición pasa a `rol === "DUENO" || rol === "EMPLEADO"`. La caché del panel ya se guarda por id de usuario (`utils/tema.ts:127-134`) y sirve igual.

`scripts/coherencia-temas.mjs` suma cuatro casos: panel de un empleado, perfil de un empleado con otro negocio visitado, empleado sin su negocio en la caché y panel con otro empleado. Además compara los roles de esa condición con `ROLES_DEL_PERSONAL` de `utils/rol.ts`, para que las copias no se separen.

## Sección "Empleados" (T6)

### D24. Componentes

- `api/empleados.ts`: `listarEmpleados`, `crearEmpleado` y `cambiarEstadoDeEmpleado`. Tipos `Empleado` y `AltaDeEmpleado` en `types/index.ts`.
- `components/SeccionEmpleados.tsx`: carga al montarse, con estados cargando, error con "Reintentar" y tabla: nombre y correo, teléfono, "Admin" (`ETIQUETAS_ROL.EMPLEADO`), la insignia "Activo" o "Desactivado" (`clasesInsignia`) y un botón. Por debajo de `md` las celdas se apilan; como cambiar `display` puede quitar la semántica de tabla, se escriben los `role` de tabla, fila y celda. "Agregar empleado" va en el encabezado de la sección. Sin empleados dice "Todavía no hay empleados.". Textos largos con `min-w-0 break-words`.
- Desactivar pide `window.confirm`, como las demás confirmaciones del panel (por ejemplo, `AdminDashboard.tsx:1021`): "¿Desactivar a <nombre>? Pierde el acceso en el momento. Sus reservas se conservan." Reactivar no pide confirmación. La fila se reemplaza con la respuesta del servidor; mientras hay un pedido, los botones se deshabilitan.
- `components/FormularioEmpleado.tsx`, dentro de `VentanaDialogo` ("ancha"): cinco campos con las clases de "Mi perfil" (`utils/clasesCampo.ts`), prefijo +54 9 y `telefonoInternacional`. Contraseña con `type="password"` y `autoComplete="new-password"`, y la nota "Es la contraseña inicial. El empleado puede cambiarla desde Mi Perfil.". Al crear, cierra la ventana y agrega la cuenta al final, que es el orden del servidor. "Cancelar", "Cerrar", `Esc` y el fondo cierran sin pedir nada, salvo durante el envío.
- `utils/mensajeDeError.ts` suma `erroresPorCampo(error): Record<string, string>`, que agrupa los `errors` de un 400. Cada campo muestra el suyo con `aria-invalid` y `aria-describedby`; el foco va al primero. Sin errores de campo se muestra `mensajeDeError` en un aviso general. En ambos casos se conserva lo escrito.

La contraseña no se guarda ni se muestra después del alta, y el dueño la comunica por su cuenta: el sistema todavía no envía correos.

## Pruebas

Backend con TDD estricto: prueba en rojo, implementación, refactor. Comandos: `npm run test:unit`, `npm test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` hacia la base descartable, y `npx tsc --noEmit`. Los archivos nuevos con base se agregan a `tests/clasificacion/archivosConBase.ts`.

| Tramo | Archivo | Proyecto | Cubre |
| --- | --- | --- | --- |
| T1 | `migracionEmpleados.test.ts` (nuevo) | db | D2, D3, NEG-009; la contraseña `'!'` no coincide con ninguna |
| T1 | `payloadJwt.test.ts` | unit | D4, AUT-006, AUT-015 |
| T2 | `matrizDePermisos.test.ts` (nuevo) | unit | D5 a D7, AUT-009, AUT-040, ADM-001 |
| T2 | `empleadoOperacion.test.ts` (nuevo) | db | Las 15 rutas del personal con 2xx, y con ids de otro negocio: CAN-011, CAN-016, RES-013 a RES-017, RES-041 a RES-044, ADM-008, ADM-052, ADM-054 |
| T3a | `empleados.test.ts` (nuevo) | db | NEG-035, NEG-036, NEG-038; correos simultáneos |
| T3b | `empleadoDesactivado.test.ts` (nuevo) | db | AUT-004, AUT-005, AUT-008, AUT-017, AUT-039, NEG-037, NEG-038; error de base en `authenticate` |
| T3b | `concurrenciaDesactivacion.test.ts` (nuevo) | db | D14, en los dos órdenes |
| T3b | `matrizDePermisos.test.ts`, `guardaIngreso.test.ts`, `rutasSesion.test.ts`, `authRoles.test.ts` | ambos | Columna del desactivado y forma nueva de `bloquearUsuario` |
| T5 | `telefonoDelPersonal.test.ts` (nuevo), `respuestasListaBlanca.test.ts` | db y unit | RES-049 en las siete operaciones; `role` y `negocioId` no salen |

La falla a mitad de la desactivación se provoca inyectando un `SesionService` cuyo `cerrarTodas` lanza.

Frontend, en cada tramo: `npm run lint`, `npm run build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas`. Guiones en el navegador contra la base descartable, a 320, 360, 768 y 1400 px:

| Guion | Tramo | Contenido |
| --- | --- | --- |
| G1 | T4 | Dueño: orden de pestañas y secciones, menú y selector con teclado, borrador conservado al cambiar de sección, pestaña activa a la vista, "Canchas" sin configuración, seña con uno y con dos complejos, cinco temas, sin desplazamiento horizontal |
| G2 | T4 | `/admin?mercadopago=conectado`, `error` y un valor desconocido: sección a la vista con respuestas lentas, cierre del aviso, aviso de la política tras desconectar, y Mercado Pago con error |
| G7 | T4c | Pie de los formularios: estados, descartar y guardar; avisos de dirección; tres opciones de cobro; Mercado Pago conectado, sin conexión y revocado |
| G8 | T4d | Muestras y vista previa de los cinco temas desde cada tema vigente; elegir, descartar, guardar y error |
| G3 | T5 | Empleado: pestañas, consola de red sin 403 ni rutas del dueño al cargar, cobrar, bloquear, cancelar y editar una cancha; devolución pendiente sin botón; retorno de Mercado Pago ignorado |
| G4 | T5 | Empleado: barra, `/`, `/mis-reservas`, `/perfil`, tema y recarga sin destello; cambio de cuenta en otra pestaña; rótulos de los cuatro roles |
| G5 | T6 | Alta, errores por campo, correo en uso, lista vacía, confirmar y cancelar, reactivar |
| G6 | T6 | Desactivar a un empleado con el panel abierto en otro navegador: su siguiente acción lo lleva al ingreso; luego ve el mensaje de cuenta desactivada |

Trazabilidad de lo que solo se ve en pantalla: ADM-010, 018, 020 a 022, 024, 055, 062 y 066 (G1, G2, G7, G8); ADM-009, 016, 017, 019, 035, 039, 045, 057, 059 y 067, AUT-012, 014 y 041, NEG-029 y 032 (G3, G4); ADM-068 (G5, G6).

## Tramos

Las líneas suman altas y bajas. La mudanza de código cuenta dos veces.

| Tramo | Archivos | Líneas | Corte recomendado |
| --- | --- | --- | --- |
| T1 | 2 migraciones, 1 reversa, `schema.prisma`, `security.ts`, `tokens.ts`, 2 pruebas | 300 a 380 | No |
| T2 | `negocio.ts`, `admin.routes.ts`, `booking.routes.ts`, `perfil.routes.ts`, `bloqueo.service.ts`, 2 pruebas | 450 a 600 | T2a permisos y matriz (~350); T2b operación con base (~200) |
| T3a | `modules/empleados/` (3), `admin.routes.ts`, `auth/mensajes.ts`, `auth.service.ts`, `negocio.service.ts`, 1 prueba | 380 a 450 | No |
| T3b | `estadoEmpleado.ts`, `auth.ts`, `bloqueoUsuario.ts`, `auth.service.ts`, `sesion.service.ts`, `cambioContrasena.service.ts`, `modules/empleados/`, 5 o 6 pruebas | 500 a 620 | T3b1 protecciones (D10, D11, `rotar`), probadas fijando `activo` en la base (~300); T3b2 `PATCH`, `cerrarTodas` y carreras (~300) |
| T4 | `PorcentajeSena`, `SeccionConfiguracion`, `BarraPestanas`, `pestanasPanel`, `seccionesConfiguracion`, `EncabezadoSeccion`, `PieDeFormulario`, `VistaPreviaTema`, `SeccionDatosNegocio`, `SeccionPoliticaCobro`, `SeccionMercadoPago`, `SeccionTema`, `AdminDashboard` | 1.060 a 1.320 | T4a la seña pasa junto a la política, todavía en "Canchas" (~330); T4b pestaña "Configuración" (~320); T4c pie común y secciones existentes (~350); T4d tema con vista previa (~200) |
| T5 | `vistaAdmin.ts` y 2 pruebas; `rol.ts`, `types`, `sesion.ts`, `ProtectedRoute`, `App`, `NegocioContext`, `negocioActual`, `tema`, `opcionesNavegacion`, `pestanasPanel`, `AdminDashboard`, `FormularioDatosPersonales`, `index.html`, `coherencia-temas.mjs` | 330 a 420 | Solo si supera 400: servidor y pantalla |
| T6 | `SeccionEmpleados`, `FormularioEmpleado`, `api/empleados.ts`, `types`, `mensajeDeError.ts`, `SeccionConfiguracion` | 400 a 480 | Solo si supera 400: alta y listado |

Total: 3.420 a 4.270 líneas, por encima de las 1.950 a 3.050 de la propuesta. La diferencia está en las pruebas con base, en la mudanza de T4 y en el diseño aprobado de "Configuración" (T4c, T4d).

Cada tramo compila y deja el sistema usable para los roles actuales. Desde T3a existe la API de empleados, pero el frontend descarta su sesión hasta T5: no se integra en `main` antes de T5. T3b1 va antes que T3b2 para que no exista una desactivación sin sus protecciones. T4 no depende de T2 ni de T3. `revisor-multitenant` revisa T2, T3a y T3b; conviene sumarle D15 en T5.

## Matriz de amenazas

La matriz de límites de ejecución (terminal, procesos, control de versiones) no aplica: el cambio son rutas HTTP, SQL y pantallas. Amenazas propias del cambio:

| Amenaza | Control |
| --- | --- |
| Ruta del dueño accesible al empleado | D6 y D7 |
| Token vigente de un desactivado | D10 |
| Caída de la base que deja pasar | D10: error a `next`, nunca continúa |
| Dueño que gestiona cuentas de otro negocio o la propia | D13: id, negocio y rol en la misma consulta |
| Escalada por el cuerpo (`role`, `negocioId`) | D8: Zod los descarta y el servicio los fija |
| Sesión creada a la vez que la desactivación | D14 |
| Averiguar si una cuenta está desactivada | D11: solo con la contraseña correcta |
| Averiguar correos con el alta | Aceptada: requiere sesión de dueño, y el registro público ya responde lo mismo |

## Migración y despliegue

Base de desarrollo: respaldo con `pg_dump` y autorización expresa del usuario antes de `migrate deploy`. En un despliegue, primero las migraciones y después el código: el código anterior ignora la columna nueva y no hay empleados todavía.

Reversa, en este orden:

1. Respaldar y copiar el script de reversa fuera del repositorio, antes de revertir el código.
2. Detener el backend. Es necesario: con el código nuevo activo se podrían crear empleados durante la reversa.
3. Ejecutar el script (D3): revoca sesiones, anula contraseñas, convierte las cuentas y restaura restricciones.
4. Desplegar el código anterior con su cliente de Prisma y comprobar el ingreso de un dueño y que un ex empleado no ingresa.

Para volver a avanzar, `migrate deploy` aplica las dos migraciones otra vez (`IF NOT EXISTS` tolera el valor del enum). Las cuentas convertidas no recuperan su rol: habría que restaurar el respaldo o crear cuentas nuevas con otro correo. Si no hay empleados creados, revertir el código sin tocar la base también es seguro.

Documentación del cierre: `docs/operacion/despliegue.md`, `docs/producto/glosario.md:63`, `docs/producto/vision.md:41`, ADR 0002 (línea 37), `AGENTS.md:33`, `openspec/config.yaml` (roles) y los skills `dominio-reservas`, `prisma-migraciones` y `testing-backend`.

## Riesgos residuales

- **Recorrido de rutas atado a `router`.** Una actualización puede romper la prueba. Falla visible, no silenciosa.
- **Consulta extra por pedido del empleado.** Despreciable para pocos empleados por negocio; no se medirá.
- **Permisos del empleado sobre las canchas.** Puede cambiar precios y desactivar canchas. Es decisión de producto.
- **Contraseña inicial conocida por el dueño.** Hasta que el empleado la cambie. No se fuerza el cambio.
- **Correo ya registrado.** Un cliente que pasa a trabajar en el negocio necesita otro correo.
- **"Datos del negocio" y "Tema" en la misma pestaña.** Guardar los dos a la vez puede reponer un nombre anterior en la barra hasta recargar. Es un pendiente previo de `sistema-de-temas` y no se agrava: ya compartían pestaña.
- **Cambios sin guardar al salir de la pestaña.** Pasar a otra pestaña del panel los descarta sin aviso, como hoy.

## Observaciones sobre las specs

Ninguna impide implementar. Las cinco se aplicaron a las delta specs al escribir las tareas (2026-12-23).

1. **AUT-009, "Token con rol anterior".** Dice 403; el código responde 401 porque `verifyAccessToken` rechaza roles desconocidos, y `payloadJwt.test.ts:54-70` lo fija. Desajuste previo. Sugerencia: cambiar a 401.
2. **AUT-014 y ADM-009, comparación del rol "sin distinguir mayúsculas".** `ProtectedRoute.tsx:30` compara de forma exacta y `api/sesion.ts:37-43` ya descarta una sesión con otra escritura, así que la diferencia no se puede observar. Sugerencia: quitar la frase.
3. **AUT-040, "Sin sesión: según su requisito".** Las cuatro rutas de esa fila usan `authenticate` y responden 401. Sugerencia: escribir 401, que es lo que comprueba D7.
4. **ADM-066, "el fallo de una sección".** "Datos del negocio" y "Tema" comparten `GET /admin/negocio`: si falla, las dos muestran error con "Reintentar". Sugerencia: aclarar que comparten la consulta.
5. **RES-045.** Cita `POST /payments/create-preference/:id`; la ruta es `POST /payments/create-preference` con `bookingId` en el cuerpo. Desajuste previo.

## Sin verificar

No hubo acceso a documentación externa ni ejecución. Para la fase 0:

| Tema | Versión | Qué confirmar |
| --- | --- | --- |
| PostgreSQL | 15 (desarrollo) y la de la CI | `ADD VALUE` seguido de su uso en otra migración; exclusión parcial con un enum en el predicado |
| Prisma | 5.22 | `migrate deploy` ejecuta cada archivo por separado; `migrate diff` no marca las restricciones manuales. Hay precedente en `20261217120000` y `20261217120100` |
| Express y `router` | 5.2 y la instalada | `app.router.stack`, `layer.match` y `layer.path`; rechazo de un middleware asíncrono hacia el manejador de errores (visto en `layer.js:142-167`) |
| bcrypt | 6 | `compare` contra `'!'` devuelve falso y no lanza; si lanzara, el ingreso daría 500 y habría que usar un hash bien formado de un valor aleatorio |
| Zod | 4.4.3 local, 4.6.7 en el lockfile | `discriminatedUnion` con cuatro objetos |
| React y su plugin de reglas | 19 | Referencia y efecto que ajusta `scrollLeft` en `BarraPestanas` |
| Tailwind | 4 | La columna arbitraria en el CSS compilado y las utilidades de color dentro de un `data-theme` anidado |

## Preguntas abiertas

Ninguna de producto. Para el usuario, por el presupuesto de 400 líneas: aceptar los cortes recomendados de T2, T3b y T4 (este último, en cuatro).
