# Diseño: configuracion-y-empleados

Commit de base: `f811279` para D1 a D26 y `e6c5f56` para D27 a D41; las líneas citadas son de esos commits. Rutas de backend relativas a `backend/` y de frontend relativas a `frontend/src/`, salvo indicación.

**Estado.** T1 a T5a están implementados. D1 a D19, D25 y D26 describen lo hecho; D20 a D24 están pendientes. D27 a D41 (2026-12-24) agregan los accesos por empleado y la edición y eliminación de cuentas. Lo que cambia en una decisión anterior está marcado en ella.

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
| Teléfono de las cargas del personal | D15 | T5a |
| Pestaña "Configuración" y seña | D16 a D19, D25, D26 | T4 |
| Migración de permisos y eliminación | D27, D28 | T5b |
| Permisos en las rutas y su prueba | D29 a D31 | T5b |
| Alta, listado y perfil con permisos | D32, D33 | T5c |
| Edición, eliminación y carreras | D34 a D37 | T5c |
| Panel, barra y tema del empleado | D20 a D23, D38, D39 | T5d |
| Sección "Empleados" | D24, D40, D41 | T6 |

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

Desde D28 se ejecuta después de la reversa de permisos y eliminación, nunca antes.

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

> Cambia con D30: las rutas con permiso pasan de `personalDelNegocio` a `conPermiso`; `metrics`, `recaudacion` y `ocupacion` suben por encima de `router.use(soloDueno)`; el reembolso deja `soloDueno`.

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

> D31 agrega una clase por permiso.

`tests/matrizDePermisos.test.ts` (proyecto `unit`, Prisma simulado). Contiene la matriz de AUT-040 como datos (`"GET /api/v1/admin/complexes": "personal"`, con las clases `personal`, `dueno`, `cuenta` y `plataforma`) y una lista explícita de rutas públicas: `/health`, `/auth/*`, `/public/*`, `/negocios/:slug*`, `POST /payments/webhook` y `GET /mercadopago/callback`.

1. **Inventario.** Recorre `app.router.stack` de forma recursiva. Una capa con `route` aporta sus métodos y `route.path`. Una capa cuyo `handle` tiene `stack` es un router montado. `router` no guarda el prefijo como texto (`node_modules/router/lib/layer.js:34-94`), así que se recupera probando los prefijos declarados en la prueba: vale el que cumple `layer.match(prefijo) && layer.path === prefijo`. Un router montado sin prefijo reconocido, o con más de uno, hace fallar la prueba.
2. **Igualdad de conjuntos.** Rutas registradas = matriz más públicas, en los dos sentidos. Una ruta nueva sin clasificar falla, y una fila sin ruta también.
3. **Comportamiento.** Por cada fila protegida y cada rol se envía un pedido con ids UUID y cuerpo vacío: sin token, 401; rol no permitido, exactamente 403 con el mensaje vigente; rol permitido, un código distinto de 401 y de 403 (con Prisma simulado puede ser 400, 404 o 500). En T3b se agrega la columna del empleado desactivado: 401 en todas.

La prueba verifica la autorización, no el resultado. Las respuestas 200 con datos reales y el aislamiento del empleado van en `tests/empleadoOperacion.test.ts` (proyecto `db`).

El recorrido depende de propiedades internas de `router`. Se acepta porque un cambio de versión hace fallar la prueba y no la deja verde: el inventario vacío no iguala a la matriz.

## Empleados: alta y listado (T3a)

### D8. Archivos, rutas y formas

> Cambia con D32 a D35: el alta exige `permisos`, `CAMPOS_DE_EMPLEADO` los incluye, y se agregan `PUT` y `DELETE /admin/empleados/:id`.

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

> Cambia con D33 a D35: `listar` excluye las cuentas eliminadas, `crear` guarda los permisos y se agregan `editar` y `eliminar`.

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

> Cambia con D29: la función devuelve los permisos en lugar de un booleano. La consulta sigue siendo una.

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

> Cambia con D35: la búsqueda agrega `eliminado_en IS NULL`. Los permisos no se tocan (NEG-037).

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

Las tres primeras se prueban con `tests/ayudantes/retencionDeFilas.ts` (`enOrden`) en los dos órdenes. Las carreras de la edición y de la eliminación están en D36.

## Teléfono de las cargas del personal (T5a)

### D15. Se decide en `armarVistaAdmin`

> Cambia con D37: el correo de una cuenta eliminada sale nulo.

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

## Permisos y eliminación: base de datos (T5b)

### D27. Una sola migración

`prisma/migrations/20261226120000_permisos_y_eliminacion/migration.sql`:

```sql
-- Permisos por empleado y cuentas eliminadas (AUT-042, NEG-040).
-- Prisma representa el tipo y las columnas. Las dos restricciones son manuales.
CREATE TYPE "PermisoEmpleado" AS ENUM (
  'COBRAR', 'BLOQUEAR_TURNOS', 'VER_RESERVAS', 'ADMINISTRAR_CANCHAS', 'VER_ESTADISTICAS', 'REEMBOLSAR'
);

ALTER TABLE "users"
  ADD COLUMN "permisos" "PermisoEmpleado"[] NOT NULL DEFAULT ARRAY[]::"PermisoEmpleado"[],
  ADD COLUMN "eliminado_en" TIMESTAMPTZ;

-- Los empleados que ya existen conservan el acceso que tenían.
UPDATE "users"
  SET "permisos" = ARRAY['COBRAR', 'BLOQUEAR_TURNOS', 'VER_RESERVAS', 'ADMINISTRAR_CANCHAS']::"PermisoEmpleado"[]
  WHERE "role" = 'EMPLEADO';

-- cardinality y no array_length: cardinality da 0 con una lista vacía y array_length da NULL.
ALTER TABLE "users"
  ADD CONSTRAINT "users_permisos_solo_empleado"
  CHECK ("role" = 'EMPLEADO' OR cardinality("permisos") = 0);

ALTER TABLE "users"
  ADD CONSTRAINT "users_eliminado_solo_empleado_inactivo"
  CHECK ("eliminado_en" IS NULL OR ("role" = 'EMPLEADO' AND NOT "activo"));
```

En `schema.prisma`: `enum PermisoEmpleado` con los seis valores en ese orden; en `User`, `permisos PermisoEmpleado[] @default([])` y `eliminadoEn DateTime? @map("eliminado_en") @db.Timestamptz()`. El comentario de restricciones manuales (75 a 78) pasa de tres a cinco.

- **Una migración alcanza.** La limitación de D1 es de `ALTER TYPE ... ADD VALUE`. Un tipo creado con `CREATE TYPE` se puede usar en la misma transacción. El valor `EMPLEADO` ya está confirmado por una migración anterior.
- **`NOT NULL` es necesario.** Con `permisos` nulo, `cardinality` da nulo y el `CHECK` dejaría pasar la fila de un rol sin permisos. Es equivalente al `DEFAULT '{}'` del plan: se escribe `ARRAY[]::` porque es la forma que se espera que genere Prisma.
- **Deriva.** Se espera que `migrate diff` no marque el `NOT NULL` de una lista ni los `CHECK`. Sin confirmar: se comprueba con el comando de D2 y código 0 antes de cerrar el tramo. Si marcara el valor por defecto, se copia el SQL que proponga `migrate diff`.
- **Convivencia con las restricciones de D2.** `users_negocio_segun_rol` se cumple porque la cuenta eliminada conserva rol y negocio. `users_inactivo_solo_empleado` ya exige que un inactivo sea empleado; la nueva agrega que un eliminado esté inactivo. Por eso `activo = false` alcanza para negar el acceso a una cuenta eliminada.
- La dependencia de `REEMBOLSAR` y la ausencia de repetidos no van en un `CHECK`: el servicio es el único que escribe y las valida D32.
- Las altas de otros roles no cambian: toman la lista vacía por defecto.

Descartado: una tabla de permisos (una consulta o unión más por pedido para seis valores fijos), seis columnas booleanas (una migración por permiso nuevo) y texto libre en lugar del enum (la base aceptaría valores inexistentes).

### D28. Reversa

`prisma/reversas/20261226120000_permisos_y_eliminacion.sql`:

```sql
-- Ejecutar con el backend detenido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
-- Va antes que la reversa 20261225120100: aquella convierte empleados en JUGADOR y estas
-- restricciones lo rechazarían.
SET LOCAL client_encoding = 'UTF8';
ALTER TABLE "users" DROP CONSTRAINT "users_eliminado_solo_empleado_inactivo";
ALTER TABLE "users" DROP CONSTRAINT "users_permisos_solo_empleado";
ALTER TABLE "users" DROP COLUMN "eliminado_en";
ALTER TABLE "users" DROP COLUMN "permisos";
DROP TYPE "PermisoEmpleado";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261226120000_permisos_y_eliminacion';
```

- **Devuelve el acceso operativo completo a todo empleado activo**, también al que tenía menos accesos. Antes de revertir hay que desactivar a quien no deba tenerlo.
- Las cuentas eliminadas quedan como empleados desactivados con correo interno. El código anterior las lista y permite reactivarlas, pero nadie puede ingresar: `'!'` no es un hash.
- Si se ejecuta en el orden equivocado, la reversa de D3 falla por el `CHECK` y la transacción se deshace sin daño.

Prueba: `tests/migracionPermisos.test.ts` (db), con el patrón de esquema temporal de D3. Comprueba los cuatro permisos del empleado existente, la lista vacía de los demás roles, los rechazos de los dos `CHECK` (incluido marcar como eliminado a un `DUENO`, un `JUGADOR` y un empleado activo), la reversa y las dos reversas en orden. `tests/migracionEmpleados.test.ts:285-307` lista las restricciones exactas de `users`: suma las dos nuevas.

## Permisos en las rutas (T5b)

### D29. De la base a `req.permisos`

`src/modules/auth/permisos.ts` es la única lista del backend:

```ts
import type { PermisoEmpleado } from "@prisma/client";
/** En el orden de AUT-042: es el orden en que se guardan y se responden. */
export const PERMISOS = [
  "COBRAR", "BLOQUEAR_TURNOS", "VER_RESERVAS", "ADMINISTRAR_CANCHAS", "VER_ESTADISTICAS", "REEMBOLSAR",
] as const satisfies readonly PermisoEmpleado[];
/** Un permiso que necesita otro. */
export const DEPENDENCIAS: Partial<Record<PermisoEmpleado, PermisoEmpleado>> = { REEMBOLSAR: "VER_RESERVAS" };
export const ordenarPermisos = (lista: readonly PermisoEmpleado[]): PermisoEmpleado[] =>
  PERMISOS.filter((permiso) => lista.includes(permiso));
```

En `estadoEmpleado.ts`, `empleadoHabilitado` se reemplaza por:

```ts
/** Permisos vigentes, o null si el token ya no vale: cuenta inactiva, eliminada, o con otro rol o negocio. */
export const permisosDelEmpleado = async (
  userId: string, negocioId: string,
): Promise<readonly PermisoEmpleado[] | null>
```

- Agrega `permisos: true` al `select` que ya existe: sigue siendo una lectura por pedido y solo para empleados.
- `authenticate`: nulo responde 401 como hoy; si no, asigna `req.permisos` junto con `req.user`. Los demás roles no lo reciben.
- `core/types/express.d.ts` suma `permisos?: readonly PermisoEmpleado[]`. No va en `req.user`: ese es el contenido firmado del token (`JwtPayload`) y los permisos no viajan en él, para que un cambio rija desde el pedido siguiente.
- `eliminado_en` no se consulta: una cuenta eliminada está inactiva por D27.
- La lista se lee con el cliente tipado. No se usa `$queryRaw` para leer una lista de enum: cómo la devuelve Prisma 5.22 no está confirmado y así no hace falta saberlo.

### D30. `conPermiso` y qué declara cada ruta

`role.middleware.ts` extrae el mensaje a la constante `MENSAJE_SIN_PERMISOS` y suma:

```ts
/** Va después de `personalDelNegocio`. El dueño pasa siempre; un empleado, solo con el permiso. */
export const exigirPermiso = (permiso: PermisoEmpleado): RequestHandler => (req, _res, next) => {
  const permitido = req.user?.role === "DUENO" || req.permisos?.includes(permiso) === true;
  next(permitido ? undefined : new ForbiddenError(MENSAJE_SIN_PERMISOS));
};
```

En `negocio.ts`:

```ts
export const conPermiso = (permiso: PermisoEmpleado): RequestHandler[] =>
  [...personalDelNegocio, exigirPermiso(permiso)];
```

El orden queda 401 (token o cuenta), 403 por rol, 403 por permiso y recién después la validación del pedido. Sin `req.permisos` la respuesta es 403: falla cerrado.

| Archivo | Rutas | Cadena |
| --- | --- | --- |
| `admin.routes.ts`, arriba de `router.use(soloDueno)` | `GET /complexes`, `GET /negocio` | `personalDelNegocio` |
| | `POST /courts`, `PATCH /courts/:id`, `PUT /courts/:id/horarios` | `conPermiso("ADMINISTRAR_CANCHAS")` |
| | `GET /metrics`, `GET /recaudacion`, `GET /ocupacion` | `conPermiso("VER_ESTADISTICAS")` |
| `admin.routes.ts`, debajo | Las demás, incluidas las cinco de empleados | `soloDueno`, por el `use` |
| `booking.routes.ts` | `GET /admin/daily`, `POST /admin/create`, `PATCH /admin/:id/status` | `personalDelNegocio` |
| | `GET /admin/all` | `conPermiso("VER_RESERVAS")` |
| | `PUT` y `DELETE /admin/:id/cobro` | `conPermiso("COBRAR")` |
| | Las cuatro de bloqueos | `conPermiso("BLOQUEAR_TURNOS")` |
| `payments.routes.ts` | `POST /admin/payments/:paymentId/refund` | `conPermiso("REEMBOLSAR")` |

`router.use(soloDueno)` se conserva: una ruta nueva agregada al final sigue cerrada al empleado, y la que se agregue arriba sin cadena no tiene negocio y falla (D6). `PUT` y `DELETE` de empleados se agregan debajo, en T5c.

El reembolso ya filtra por el negocio del pedido: no cambia el servicio. Se prueba con un empleado de A y un pago de B.

### D31. La matriz conoce los permisos

En `tests/matrizDePermisos.test.ts` la clase pasa a `"personal" | "dueno" | "cuenta" | "plataforma" | { permiso: PermisoEmpleado }`. La tabla se escribe a mano desde AUT-040 y no se deriva de las rutas: así detecta una ruta con el permiso equivocado. `buscarCuenta` (171 a 175) devuelve además `permisos`, configurable por caso.

| Clase de la ruta | Empleado sin permisos | Con el necesario | Con todos menos ese |
| --- | --- | --- | --- |
| `personal`, `cuenta` | Pasa | No aplica | No aplica |
| `{ permiso }` | 403 | Pasa | 403 |
| `dueno`, `plataforma` | 403 | 403 con los seis | No aplica |

"Con el necesario" incluye su dependencia: para `REEMBOLSAR` son `VER_RESERVAS` y `REEMBOLSAR`. "Todos menos ese" quita también al que depende: sin `VER_RESERVAS` tampoco va `REEMBOLSAR`. "Pasa" es un código distinto de 401 y 403. Se conservan el inventario, el empleado desactivado y los demás roles. Una prueba más compara `PERMISOS` con el enum de Prisma.

## Alta, listado y perfil con permisos (T5c)

### D32. Esquemas

En `empleados.dto.ts`:

```ts
// Un solo error y siempre en `permisos`: con z.array(z.enum()) un valor desconocido saldría en `permisos.0`.
const permisosSchema = z.array(z.unknown(), "Los accesos son obligatorios.").transform((lista, ctx) => {
  const error = errorDePermisos(lista);
  if (error) { ctx.addIssue({ code: "custom", message: error }); return z.NEVER; }
  return ordenarPermisos(lista.filter(esPermiso));
});

export const altaEmpleadoSchema = registerSchema.extend({ permisos: permisosSchema });
export const edicionEmpleadoSchema = altaEmpleadoSchema.extend({
  // Vacía equivale a ausente (NEG-039).
  password: z.preprocess((valor) => (valor === "" ? undefined : valor), contrasenaSchema.optional()).optional(),
});
```

`errorDePermisos` y `esPermiso` van en `permisos.ts`. Mensajes: "Hay un acceso desconocido.", "Hay accesos repetidos." y "Para reembolsar pagos hace falta ver todas las reservas.". Un `REEMBOLSAR` sin su dependencia se rechaza y no se completa: el formulario ya lo resuelve y la API no debe conceder lo que no se pidió.

La lista se guarda en el orden de `PERMISOS`, así que se responde igual sin reordenar y dos listas se comparan posición por posición. Las claves `activo`, `role` y `negocioId` se descartan como en D8.

### D33. Alta, listado y perfil

- `CAMPOS_DE_EMPLEADO` suma `permisos`; `insertar` lo guarda; `listar` filtra `eliminadoEn: null`.
- `GET` y `PATCH /perfil`: `CAMPOS_DEL_PERFIL` y `PerfilPropio` suman `permisos`. Es `[]` para los otros roles por el valor por defecto de la columna. No se agrega al `user` de registro, ingreso ni renovación: quedaría guardado en el navegador.
- **Estado intermedio.** Entre T5b y este tramo, un alta no envía `permisos` y crea un empleado con la lista vacía: solo usa la agenda y su perfil. Se acepta: es el valor seguro, no hay pantalla de alta y la rama no se integra en `main`. Las pruebas de ese tramo fijan los permisos en la base.

## Editar y eliminar la cuenta (T5c)

### D34. `editar`

`PUT /admin/empleados/:id` responde 200 con `Empleado`; 400, 404 o 409.

1. Sin transacción: busca la cuenta por id, negocio, rol y `eliminadoEn: null` (404) y el correo en otra cuenta, `{ email, NOT: { id } }` (409). Evita gastar bcrypt en un pedido que falla.
2. Si hay contraseña, `hashPassword` antes de abrir la transacción: el hash es lento y no debe retener el bloqueo.
3. Transacción con `OPCIONES_DE_TRANSACCION`: bloqueo de la fila (D35), relectura con el cliente tipado, cálculo de los campos que cambian, un solo `update` y, si hay contraseña, `cerrarTodas(tx, id)`. `P2002` sobre `email` se traduce a 409 con el mismo ayudante que `insertar` (119 a 128).
4. Después de confirmar: `[EMPLEADOS] El dueño <id> editó la cuenta de empleado <id>. Cambios: nombre, correo, accesos, contraseña. Sesiones cerradas: <n>.` Solo nombres de campos, nunca valores.

- **Sin cambios**: 200, sin escritura, sin log y sin cerrar sesiones. Una contraseña enviada cuenta siempre como cambio, aunque sea la actual: no se compara y cierra las sesiones.
- El correo llega normalizado por el esquema del registro; por eso el propio con otras mayúsculas no es un cambio.
- Cambiar solo el correo o los permisos no cierra sesiones. Los permisos rigen por D29.
- Con contraseña nueva, el token de acceso ya emitido sigue hasta 15 minutos (AUT-035). Para cortar en el acto está "Desactivar".
- No toca `activo`: un desactivado editado sigue desactivado.

### D35. `eliminar` y el bloqueo compartido

`bloquearEmpleado(tx, idNegocio, id)` reúne lo que hoy hace `cambiarEstado` (65 a 74): `SET LOCAL lock_timeout`, `SELECT activo ... WHERE id, negocio_id, role = 'EMPLEADO' AND eliminado_en IS NULL` y `NotFoundError("Empleado no encontrado.")`. Lo usan las tres operaciones y ninguna alcanza una cuenta eliminada, ajena o de otro rol. Las escrituras repiten las condiciones en `where`, con `eliminadoEn: null`.

`cambiarEstado` conserva `FOR NO KEY UPDATE`. `editar` y `eliminar` usan `FOR UPDATE`: cambian `email`, que tiene índice único, y PostgreSQL pide ese nivel al escribir; tomarlo desde el principio evita subir de nivel con el bloqueo ya tomado. Esperan, como máximo 5 segundos, a una reserva del mismo empleado que se esté guardando, porque la clave foránea retiene su fila.

`DELETE /admin/empleados/:id` responde 204 sin cuerpo. En una transacción:

```ts
await tx.user.update({
  where, // id, negocioId, role y eliminadoEn: null
  data: {
    eliminadoEn: new Date(),
    activo: false,
    permisos: [],
    phone: null,
    passwordHash: CONTRASENA_INUTILIZABLE, // "!": no es un hash, ninguna contraseña coincide
    email: `eliminado-${randomUUID()}@cuenta.invalid`,
  },
  select: { id: true },
});
const sesionesCerradas = await this.sesionService.cerrarTodas(tx, id);
```

- El dominio `.invalid` está reservado y no recibe correo. El valor al azar impide que alguien registre antes ese correo y bloquee la eliminación.
- Se conservan nombre, apellido, rol y negocio: las reservas y bloqueos no se tocan y siguen mostrando quién los cargó.
- Un segundo `DELETE` responde 404.
- Log: `[EMPLEADOS] El dueño <id> eliminó la cuenta de empleado <id>. Sesiones cerradas: <n>.`

Descartado: borrar la fila (`Booking.user` es `Restrict` y se perdería el historial) y un usuario genérico "eliminado" que reciba las reservas (pierde quién cargó cada una).

### D36. Carreras con la edición y la eliminación

El orden sigue siendo usuario y después sesiones (D14).

**`PATCH /perfil` debe exigir una cuenta activa.** Hoy `perfil.service.ts:47-51` escribe por id, sin bloqueo: un pedido que ya pasó `authenticate` podría reponer nombre y teléfono en una cuenta recién eliminada. `editar` pasa a una transacción con `bloquearUsuario` (D11); nula o inactiva responde 401 `MENSAJE_SESION_INVALIDA`, como `cambioContrasena.service.ts:46-62`. No se usa solo un `where` con `activo`, porque no está confirmado si Prisma 5.22 evalúa ese filtro en la misma sentencia que escribe. Vale para todos los roles: solo un empleado puede estar inactivo.

| Operación simultánea | Con la edición | Con la eliminación |
| --- | --- | --- |
| Ingreso | Contraseña nueva: relee el hash bajo el bloqueo y responde "Credenciales inválidas", o su sesión se cierra. Solo correo: puede entrar con el anterior si ya lo había leído; equivale a entrar un instante antes | El hash ya no coincide: "Credenciales inválidas", sin sesión; o su sesión se cierra |
| Renovación | Igual que D14 | Relee la sesión revocada: 401 |
| Cambio de contraseña propio | En serie. Si la edición puso otra, el hash no coincide y falla; si va después, vale la del dueño | Cuenta inactiva: 401 |
| Edición del perfil propio | En serie; vale la última confirmada, y el formulario del dueño pisa los datos que envía | Cuenta inactiva: 401, sin escribir |
| Desactivar o reactivar | En serie; no comparten columnas | La segunda responde 404 |
| Otra edición con el mismo correo | Una responde 200 y la otra 409 por el índice único | No aplica |
| Alta con el correo que se libera | No aplica | 409 si va antes de confirmar; 201 después |
| Pedido del empleado ya autorizado | Termina con los permisos leídos | Puede terminar, como en D10. La reserva queda a su nombre |

Se prueban con `enOrden`, en los dos órdenes: ingreso con contraseña nueva, ingreso con eliminación, perfil con eliminación, contraseña propia con edición y edición con eliminación. Las dos ediciones al mismo correo van con `Promise.all`.

### D37. Dónde se ve el correo de una cuenta eliminada

`vistaAdmin.ts` agrega `eliminadoEn: true` al `select` (19 a 29) y `TitularDeReserva.email` pasa a `string | null`: `armarTitular` devuelve nulo si la cuenta está eliminada. `eliminadoEn` no sale en la respuesta. El teléfono ya es nulo por D15.

| Otro lugar con el correo del usuario | Por qué no cambia |
| --- | --- |
| `payment.service.ts:185`, correo del pagador en la preferencia | Es quien pide el pago con su sesión; un eliminado recibe 401 antes |
| `auth.service.ts:57,119`, `sesion.service.ts:214` | Ingreso y renovación exigen contraseña válida o cuenta activa |
| `perfil.service.ts:20` | Perfil propio, detrás de `authenticate` |
| `negocio.service.ts:166-193` | Cuenta del dueño, que no se puede eliminar |
| Logs | No se encontró ninguno que escriba el correo del usuario |

En el frontend, `AdminBooking.user.email` pasa a `string | null` y cambian tres lugares de `AdminDashboard.tsx`:

- `nombreDeLaReserva` (200) usa `email.split("@")[0]` cuando falta el nombre: pasa a `email?.split("@")[0] ?? "Cuenta eliminada"`.
- El historial (1691 a 1698) dibuja el nombre solo si hay correo: pasa a depender de `b.user`. Sin este cambio desaparecería el nombre que NEG-040 manda conservar.
- `contactoDeReserva` no muestra correo si es nulo.

El cambio del frontend va en T5d. Hasta entonces, el historial del dueño oculta el nombre de una cuenta eliminada, pero no hay pantalla para eliminar.

## Frontend: pestaña "Configuración" (T4)

### D16. Pestañas como datos

`utils/pestanasPanel.ts` define `IdPestana` (`"estadisticas" | "grid" | "courts" | "bookings" | "configuracion"`) y `PESTANAS`, en el orden de ADM-067, con id y rótulo. `components/BarraPestanas.tsx` recibe la lista, la activa y `onElegir`, y reemplaza los cinco botones repetidos de `AdminDashboard.tsx:1208-1264` con las mismas clases. Conserva el desplazamiento interno de la barra (`min-w-0 max-w-full overflow-x-auto`), que no desplaza la página.

`pestanaInicial(search)` (desde T5d recibe también `esDueno`, D22) devuelve `configuracion` con `mercadopago=conectado` o `error`, y `grid` en cualquier otro caso. Reemplaza el inicializador de las líneas 404 a 413.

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

## Frontend: el empleado (T5d)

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

### D22. Panel según el rol y los accesos

`AdminDashboard` pasa a ser un envoltorio mínimo sobre el componente actual, que se renombra `PanelAdministrativo`, con el patrón de `PerfilPage.tsx:69-73`:

```tsx
export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;
  // La clave descarta el panel de la cuenta anterior si la sesión cambia en otra pestaña.
  const clave = `${user.id}-${user.role}`;
  return user.role === "DUENO"
    ? <PanelAdministrativo key={clave} esDueno accesos={PERMISOS} />
    : <PanelDelEmpleado key={clave} />;
};
```

- El dueño no consulta sus accesos: su panel se arma con el rol, sin pedido adicional ni demora. `PanelDelEmpleado` consulta y después monta `PanelAdministrativo` (D39).
- Sin la clave, un panel de dueño abierto en "Configuración" seguiría así tras ingresar un empleado en otra pestaña del navegador. `ProtectedRoute` (D21) ya impide que llegue un cliente.
- En `utils/pestanasPanel.ts` cada pestaña suma `requiere: Permiso | "dueno" | null`, y `pestanasDelPanel(esDueno, accesos)` filtra: "Estadísticas" `VER_ESTADISTICAS`, "Grilla del Día" nada, "Canchas" `ADMINISTRAR_CANCHAS`, "Todas las Reservas" `VER_RESERVAS` y "Configuración" `"dueno"`.
- `pestanaInicial(esDueno, search)` ignora el parámetro `mercadopago` para el empleado.

El efecto de cada acceso en los elementos del panel está en D39. No se divide `AdminDashboard.tsx` más allá de `BarraPestanas`, `PorcentajeSena`, `SeccionConfiguracion` y `PanelDelEmpleado`.

### D23. `index.html` y `verificar:temas`

En `index.html:35` la condición pasa a `rol === "DUENO" || rol === "EMPLEADO"`. La caché del panel ya se guarda por id de usuario (`utils/tema.ts:127-134`) y sirve igual.

`scripts/coherencia-temas.mjs` suma cuatro casos: panel de un empleado, perfil de un empleado con otro negocio visitado, empleado sin su negocio en la caché y panel con otro empleado. Además compara los roles de esa condición con `ROLES_DEL_PERSONAL` de `utils/rol.ts`, para que las copias no se separen.

### D38. `utils/accesos.ts`: una sola lista en el frontend

Define `PERMISOS`, el tipo `Permiso` y `ACCESOS`, en el orden de AUT-042:

| Permiso | Etiqueta | Ayuda | Inicial |
| --- | --- | --- | --- |
| `COBRAR` | Cobrar | Registra, cambia o borra cobros en el lugar. | Sí |
| `BLOQUEAR_TURNOS` | Bloquear turnos | Bloquea y libera turnos en la grilla. | Sí |
| `VER_RESERVAS` | Ver todas las reservas | Consulta el historial completo y sus filtros. | Sí |
| `ADMINISTRAR_CANCHAS` | Administrar canchas y horarios | Crea, edita y desactiva canchas, con sus precios y horarios. | Sí |
| `VER_ESTADISTICAS` | Ver estadísticas y recaudación | Ve los totales, la ocupación y los gráficos del negocio. | No |
| `REEMBOLSAR` | Reembolsar pagos | Devuelve pagos en línea. Incluye ver todas las reservas. | No |

`alternarAcceso(lista, permiso)` devuelve la lista nueva con las dependencias aplicadas: marcar "Reembolsar pagos" marca "Ver todas las reservas" y desmarcar esta desmarca aquella. `PerfilPropio` y `Empleado` suman `permisos: Permiso[]`; el `User` de la sesión, no: los accesos no se guardan en el navegador. Es una copia de `permisos.ts` del backend; el compilador no puede compararlas y se revisan con G3 y G5.

### D39. El panel se arma con los accesos

`components/PanelDelEmpleado.tsx` usa `hooks/useAccesos.ts`, que consulta `GET /perfil` al montarse. Es una consulta propia: la de `/perfil` no se comparte.

| Estado | Pantalla |
| --- | --- |
| Cargando | Aviso de carga. No se monta nada más ni sale otro pedido del panel |
| Error | "No se pudieron cargar tus accesos." con "Reintentar". Nada más montado |
| Listo | `<PanelAdministrativo esDueno={false} accesos={...} aviso={...} />` |

**Reacción al 403.** `api/axios.ts` suma un interceptor que, ante un 403 cuyo `detail` es exactamente "No tienes los permisos necesarios para realizar esta acción", avisa a los suscriptores de `api/faltaDePermiso.ts` y rechaza el error igual que hoy. Otros 403 tienen otro texto y no avisan. Solo `useAccesos` se suscribe, en un efecto con su limpieza.

- Un solo punto cubre los componentes que llaman a la API por su cuenta: `BarraBloqueo`, `EditorHorarios`, `EstadisticasDelPeriodo` y `TableroEstadisticas`. Pasar una función a cada uno dejaría huecos.
- Al recibir el aviso, el panel muestra el mensaje con `role="alert"` y botón para cerrarlo, y vuelve a consultar. Sigue montado con los accesos anteriores hasta que llega la respuesta. Varios 403 juntos hacen una sola consulta.
- Si esa consulta falla, el aviso queda y el panel no cambia: el servidor sigue negando lo que corresponde.
- Los accesos se reemplazan solo si cambiaron, para no repetir efectos ni pedidos.
- Un acceso agregado con el panel abierto aparece al recargar o tras un 403. Aceptado.
- Un 401 sigue el camino de D10.

**Pestaña que deja de estar permitida.** Se deriva al dibujar, sin `setState` en un efecto: `pestanaActiva` es `activeTab` si está en `pestanasDelPanel(...)` y `grid` si no. Los efectos, `BarraPestanas` y el contenido usan `pestanaActiva`.

`puede(permiso)` es `accesos.includes(permiso)`. El dueño recibe los seis y su panel no cambia.

| Elemento de `AdminDashboard.tsx` (`e6c5f56`) | Condición | Sin el acceso |
| --- | --- | --- |
| `TableroEstadisticas` (1110) | `VER_ESTADISTICAS` | Sin pestaña, no se monta |
| `EstadisticasDelPeriodo` en la grilla (1226) y el historial (1594) | `VER_ESTADISTICAS` | No se monta: no pide `/admin/metrics` ni `/admin/recaudacion` |
| Historial y su efecto (616 a 646) | `VER_RESERVAS`, por `pestanaActiva` | Sin pestaña ni pedido a `/bookings/admin/all` |
| "Reembolsar" en `ListaPagos` (331 a 393) | `REEMBOLSAR` | No recibe `onReembolsar`: quedan las etiquetas y "Devolución pendiente" |
| Cobro: `renderCobro` (727) y `DetalleReserva` (1767) | `COBRAR` | `CobroReserva` con `onRegistrar` y `onBorrar` opcionales: muestra importes y cobro, sin botones |
| "Bloquear turnos" (1163) y `BarraBloqueo` (1426) | `BLOQUEAR_TURNOS` | Sin botón. El modo se deriva: se apaga si se pierde el acceso |
| `DetalleBloqueo` (1786) | Siempre; liberar con `BLOQUEAR_TURNOS` | `onLiberar` opcional: detalle y nota, sin acciones |
| Pestaña "Canchas", `EditorHorarios` (1801) y modal de edición | `ADMINISTRAR_CANCHAS` | No se montan |
| `SeccionConfiguracion` (1758) | `esDueno` | Nunca se monta |
| Complejos (555), agenda (582), turno manual, cancelar y marcar jugado | Base | Igual que el dueño |

- `GET /admin/complexes` se pide siempre: la grilla la necesita.
- Un empleado con los seis accesos ve los avisos y tarjetas del dueño, salvo "Configuración".
- `contactoDeReserva` (210 a 227) pierde `idUsuarioActual` y la comparación con quien mira: el servidor ya envía el teléfono nulo (D15).

Descartado: guardar los accesos en la sesión (quedan viejos y el requisito lo prohíbe), un contexto global (solo los usa el panel) y ocultar con CSS (lo oculto igual pide datos).

## Sección "Empleados" (T6)

### D24. Componentes

- `api/empleados.ts`: `listarEmpleados`, `crearEmpleado`, `editarEmpleado`, `cambiarEstadoDeEmpleado` y `eliminarEmpleado`. Tipos `Empleado` y `DatosDeEmpleado` en `types/index.ts`.
- `components/SeccionEmpleados.tsx`: carga al montarse, con estados cargando, error con "Reintentar" y la lista de D41. Sin empleados dice "Todavía no hay empleados.".
- Desactivar pide `window.confirm`, como las demás confirmaciones del panel (por ejemplo, `AdminDashboard.tsx:1021`): "¿Desactivar a <nombre>? Pierde el acceso en el momento. Sus reservas se conservan." <nombre> es nombre y apellido. Reactivar no pide confirmación. La fila se reemplaza con la respuesta del servidor; mientras hay un pedido, los botones se deshabilitan.
- `components/FormularioEmpleado.tsx` sirve para el alta y la edición (D40).
- `utils/mensajeDeError.ts` suma `erroresPorCampo(error): Record<string, string>`, que agrupa los mensajes de `errors` por campo; `camposConError` (34 a 37) solo devuelve los nombres. Cada campo muestra su error con `aria-invalid` y `aria-describedby`; el foco va al primero. Sin errores de campo se muestra `mensajeDeError` en un aviso general. En ambos casos se conserva lo escrito.

La contraseña no se guarda ni se muestra después del alta, y el dueño la comunica por su cuenta: el sistema todavía no envía correos.

### D40. Un formulario para el alta y la edición

`FormularioEmpleado` recibe `empleado: Empleado | null`, `onGuardado(empleado)` y `onCerrar`, dentro de `VentanaDialogo` ("ancha"), con `key` por empleado para no arrastrar lo escrito.

| | Alta | Edición |
| --- | --- | --- |
| Título | "Agregar empleado" | "Editar empleado" |
| Datos | Vacíos | Precargados |
| Contraseña | "Contraseña inicial", obligatoria. "El empleado puede cambiarla desde Mi Perfil." | "Nueva contraseña", vacía. "Déjala vacía para no cambiarla. Si la cambias, se cierran las sesiones del empleado." |
| Accesos | Los cuatro iniciales | Los vigentes |
| Pedido | `POST` | `PUT`, sin `password` si está vacía |
| Al terminar | Fila nueva al final, que es el orden del servidor | Reemplaza la fila |

- Campos con las clases de `utils/clasesCampo.ts` y el patrón de `FormularioDatosPersonales`, incluidas las funciones de `utils/telefono.ts`. Contraseña con `type="password"` y `autoComplete="new-password"`.
- `components/CasillasDeAccesos.tsx`: `<fieldset>` con `<legend>` "Accesos", la frase "Siempre puede ver la grilla, cargar turnos y cambiar su estado." y seis casillas nativas de 44 px de área, cada una con su ayuda en `aria-describedby`. Usa `alternarAcceso`. El error de `permisos` va dentro del grupo.
- Un solo botón "Guardar" y "Cancelar". Durante el envío los campos quedan en solo lectura y la ventana no se cierra. En los demás casos "Cancelar", "Cerrar", `Esc` y el fondo cierran sin pedir nada.
- Un 409 en el alta o la edición solo puede venir del correo: se muestra junto a "Correo". Los errores de campo van en su campo, con el foco en el primero. Un 404 al editar, desactivar o eliminar significa que la cuenta ya no está: se muestra el mensaje y se vuelve a pedir la lista.

### D41. Lista, acciones y eliminación

- El encabezado de cada sección lo dibuja `SeccionConfiguracion` (102). "Empleados" es la excepción: `SeccionEmpleados` dibuja su propio `EncabezadoSeccion` con "Agregar empleado" en `accion`, porque el botón y la lista comparten estado. El contenedor omite el suyo para esa sección.
- Tabla desde `md` con seis columnas: empleado (nombre y correo), teléfono, rol ("Admin"), accesos, estado y acciones. El contenido mide 820 px como máximo (D17), así que se diseña para ese ancho: accesos como texto separado por comas ("Todos" con los seis, "Solo la grilla" sin ninguno) y acciones en columna. Por debajo de `md`, un bloque por empleado con su rótulo por dato. Como cambiar `display` puede quitar la semántica de tabla, se escriben los `role` de tabla, fila y celda. Textos largos con `min-w-0 break-words`; sin desplazamiento horizontal de la página.
- Acciones: "Editar", "Desactivar" o "Reactivar" y, separada por una línea, "Eliminar" en color de peligro. Cada botón nombra al empleado en su `aria-label`.
- "Eliminar" pide `window.confirm`: "¿Eliminar a <nombre>? No se puede deshacer. Sus reservas se conservan." Cancelar no envía nada.
- Al eliminar, la fila sale, el foco va a "Agregar empleado" y un `role="status"` lo anuncia. Al cerrar la ventana, el foco vuelve al botón que la abrió, que es lo que hace `<dialog>`.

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
| T5a | `telefonoDelPersonal.test.ts` (nuevo), `respuestasListaBlanca.test.ts` | db y unit | RES-049 en las siete operaciones; `role` y `negocioId` no salen |
| T5b1 | `migracionPermisos.test.ts` (nuevo), `migracionEmpleados.test.ts` | db | D27, D28 |
| T5b2 | `matrizDePermisos.test.ts` | unit | D29 a D31, AUT-040, AUT-042, ADM-001 |
| T5b2 | `empleadoOperacion.test.ts` | db | Cada permiso con 2xx y datos reales; reembolso de un pago de otro negocio: 404; permiso quitado: 403 en el pedido siguiente con el mismo token |
| T5c1 | `esquemasEmpleados.test.ts` (nuevo) | unit | D32: ausente, desconocido, repetido, sin dependencia, orden; un solo error en `permisos`; contraseña ausente, vacía y corta |
| T5c1 | `empleados.test.ts`, `rutasPerfil.test.ts`, `edicionPerfil.test.ts` | ambos | D33, NEG-035, NEG-036, AUT-032 |
| T5c2 | `edicionEmpleado.test.ts` (nuevo) | db | D34, NEG-038, NEG-039; log sin datos personales; 409 y falla de `cerrarTodas` sin ningún cambio |
| T5c3 | `eliminacionEmpleado.test.ts` (nuevo) | db | D35, NEG-038, NEG-040; ingreso anterior, correo reutilizado, falla a mitad, reservas y recaudación iguales |
| T5c2, T5c3 | `concurrenciaEmpleados.test.ts` (nuevo) | db | D36 |
| T5c3 | `telefonoDelPersonal.test.ts`, `respuestasListaBlanca.test.ts` | ambos | D37: correo nulo en las siete operaciones; `eliminadoEn` no sale |

La falla a mitad de la desactivación, la edición o la eliminación se provoca inyectando un `SesionService` cuyo `cerrarTodas` lanza.

**Pruebas existentes que se rompen.** Se adaptan sin quitar aserciones:

| Archivo | Causa | Adaptación |
| --- | --- | --- |
| `migracionEmpleados.test.ts:285-307` | Lista exacta de restricciones | Suma las dos nuevas |
| `payloadJwt.test.ts:12-22` | La cuenta simulada no trae permisos | Suma `permisos: []`; los 403 siguen |
| `matrizDePermisos.test.ts` | Clases y cuenta simulada | D31 |
| `empleadoOperacion.test.ts:81-97` | Empleados sin permisos | Se crean con los cuatro iniciales; 603 a 607 suma `permisos` |
| `telefonoDelPersonal.test.ts`, `empleadoDesactivado.test.ts` | Empleados que operan sin permisos; formas exactas | Permisos en la preparación; `permisos` en lo esperado |
| `empleados.test.ts:33-59, 138-145, 285-292` | Alta y formas exactas | Suman `permisos`; caso nuevo de 400 sin ellos |
| `rutasPerfil.test.ts`, `edicionPerfil.test.ts` | Forma exacta; `PATCH` pasa a transacción | Suman `permisos`; la simulación de Prisma suma `$transaction` y `$queryRaw`. El caso de `P2025` pasa a ser la fila ausente |
| `respuestasListaBlanca.test.ts:422-431` | `select` exacto | Suma `eliminadoEn` |

**Mutaciones.** Cada una debe hacer fallar una prueba y se deshace: quitar `exigirPermiso` de una ruta; cambiarle el permiso por otro; que `exigirPermiso` deje pasar sin `req.permisos`; quitar `eliminado_en IS NULL` de `bloquearEmpleado`; quitar `cerrarTodas` de la edición o de la eliminación; escribir el perfil sin mirar `activo`; quitar el `NOT NULL` de `permisos`.

Frontend, en cada tramo: `npm run lint`, `npm run build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas`. Guiones en el navegador contra la base descartable, a 320, 360, 768 y 1400 px:

| Guion | Tramo | Contenido |
| --- | --- | --- |
| G1 | T4 | Dueño: orden de pestañas y secciones, menú y selector con teclado, borrador conservado al cambiar de sección, pestaña activa a la vista, "Canchas" sin configuración, seña con uno y con dos complejos, cinco temas, sin desplazamiento horizontal |
| G2 | T4 | `/admin?mercadopago=conectado`, `error` y un valor desconocido: sección a la vista con respuestas lentas, cierre del aviso, aviso de la política tras desconectar, y Mercado Pago con error |
| G7 | T4c | Pie de los formularios: estados, descartar y guardar; avisos de dirección; tres opciones de cobro; Mercado Pago conectado, sin conexión y revocado |
| G8 | T4d | Muestras y vista previa de los cinco temas desde cada tema vigente; elegir, descartar, guardar y error |
| G4 | T5d1 | Empleado: barra, `/`, `/mis-reservas`, `/perfil`, tema y recarga sin destello; cambio de cuenta en otra pestaña; rótulos de los cuatro roles |
| G3 | T5d2 | Empleado sin accesos, con los cuatro iniciales, con los seis y con cada uno solo: pestañas, tarjetas y botones según D39, y consola de red sin 403 ni rutas negadas. Retorno de Mercado Pago ignorado. El dueño, igual que antes y sin pedir `/perfil` |
| G9 | T5d2 | Accesos en vivo: `/perfil` lento y con error, "Reintentar"; quitar `VER_RESERVAS` con el historial abierto, `COBRAR` con el detalle abierto y `BLOQUEAR_TURNOS` con turnos elegidos: mensaje, ajuste y sesión abierta. Otro 403 no dispara la consulta |
| G5 | T6a | Alta con accesos iniciales y dependencias de las casillas, con teclado; errores por campo; correo en uso; lista vacía; desactivar, cancelar y reactivar |
| G6 | T6a | Desactivar a un empleado con el panel abierto en otro navegador: su siguiente acción lo lleva al ingreso; luego ve el mensaje de cuenta desactivada |
| G10 | T6b | Editar datos, accesos y contraseña de un activo y de un desactivado; eliminar y cancelar; cuenta ya eliminada en otra ventana; el nombre del eliminado sigue en la grilla y el historial, sin correo |

Las cuentas de G3, G4 y G9 se cargan por la API contra la base descartable, porque la pantalla llega en T6.

Trazabilidad de lo que solo se ve en pantalla: ADM-010, 018, 020 a 022, 024, 055, 062 y 066 (G1, G2, G7, G8); ADM-009, 016, 017, 019, 035, 039, 045, 057, 059 y 067, AUT-012, 014 y 041, NEG-029 y 032 (G3, G4, G9); ADM-068 (G5, G6, G10).

## Tramos

Las líneas suman altas y bajas. La mudanza de código cuenta dos veces.

| Tramo | Archivos | Líneas | Corte recomendado |
| --- | --- | --- | --- |
| T1 | 2 migraciones, 1 reversa, `schema.prisma`, `security.ts`, `tokens.ts`, 2 pruebas | 300 a 380 | No |
| T2 | `negocio.ts`, `admin.routes.ts`, `booking.routes.ts`, `perfil.routes.ts`, `bloqueo.service.ts`, 2 pruebas | 450 a 600 | T2a permisos y matriz (~350); T2b operación con base (~200) |
| T3a | `modules/empleados/` (3), `admin.routes.ts`, `auth/mensajes.ts`, `auth.service.ts`, `negocio.service.ts`, 1 prueba | 380 a 450 | No |
| T3b | `estadoEmpleado.ts`, `auth.ts`, `bloqueoUsuario.ts`, `auth.service.ts`, `sesion.service.ts`, `cambioContrasena.service.ts`, `modules/empleados/`, 5 o 6 pruebas | 500 a 620 | T3b1 protecciones (D10, D11, `rotar`), probadas fijando `activo` en la base (~300); T3b2 `PATCH`, `cerrarTodas` y carreras (~300) |
| T4 | `PorcentajeSena`, `SeccionConfiguracion`, `BarraPestanas`, `pestanasPanel`, `seccionesConfiguracion`, `EncabezadoSeccion`, `PieDeFormulario`, `VistaPreviaTema`, `SeccionDatosNegocio`, `SeccionPoliticaCobro`, `SeccionMercadoPago`, `SeccionTema`, `AdminDashboard` | 1.060 a 1.320 | T4a la seña pasa junto a la política, todavía en "Canchas" (~330); T4b pestaña "Configuración" (~320); T4c pie común y secciones existentes (~350); T4d tema con vista previa (~200) |
| T5a | `vistaAdmin.ts` y 2 pruebas | 440 (medido) | Hecho |

**Lo que falta.** Los tramos hechos midieron entre 189 y 614 líneas; T5a tuvo 45 de código y 395 de pruebas. Las estimaciones siguientes parten de esa proporción.

| Commit | Archivos | Líneas |
| --- | --- | --- |
| T5b1 migración | `schema.prisma`, migración, reversa, `migracionPermisos.test.ts`, `migracionEmpleados.test.ts`, `archivosConBase.ts` | 270 a 350 |
| T5b2 permisos en las rutas | `permisos.ts`, `estadoEmpleado.ts`, `auth.ts`, `express.d.ts`, `role.middleware.ts`, `negocio.ts`, tres archivos de rutas, `matrizDePermisos`, `payloadJwt`, `empleadoOperacion`, `telefonoDelPersonal` y `empleadoDesactivado` | 330 a 430 |
| T5c1 alta, listado y perfil | `permisos.ts`, `empleados.dto.ts`, `empleados.service.ts`, `perfil.service.ts` (`permisos`), `esquemasEmpleados`, `empleados`, `rutasPerfil` y `edicionPerfil` | 260 a 340 |
| T5c2 edición | `empleados.service.ts`, controlador, `admin.routes.ts`, matriz, `edicionEmpleado`, `concurrenciaEmpleados` | 400 a 500 |
| T5c3 eliminación | Lo mismo para `DELETE`, `perfil.service.ts` (cuenta activa), `vistaAdmin.ts`, `eliminacionEmpleado`, `concurrenciaEmpleados`, `rutasPerfil`, `telefonoDelPersonal`, `respuestasListaBlanca` | 400 a 500 |
| T5d1 rol, rutas y tema | D20, D21, D23: `rol.ts`, `types`, `sesion.ts`, `ProtectedRoute`, `App`, `NegocioContext`, `negocioActual`, `tema`, `opcionesNavegacion`, `FormularioDatosPersonales`, `index.html`, `coherencia-temas.mjs` | 170 a 230 |
| T5d2 panel por accesos | D22, D37 a D39: `accesos.ts`, `faltaDePermiso.ts`, `axios.ts`, `useAccesos.ts`, `PanelDelEmpleado`, `pestanasPanel`, `AdminDashboard`, `CobroReserva`, `DetalleBloqueo` | 330 a 430 |
| T6a lista, alta y estado | `api/empleados.ts`, `types`, `SeccionEmpleados`, `FormularioEmpleado`, `CasillasDeAccesos`, `mensajeDeError.ts`, `seccionesConfiguracion`, `SeccionConfiguracion` | 450 a 560 |
| T6b editar y eliminar | `api/empleados.ts`, `SeccionEmpleados`, `FormularioEmpleado` | 130 a 200 |

Total de lo que falta: T5b 600 a 780, T5c 1.060 a 1.340, T5d 500 a 660 y T6 580 a 760; en conjunto, 2.740 a 3.540 líneas. Los tramos enteros superan 400, así que se recomiendan esos nueve commits. T5b2, T5c2, T5c3, T5d2 y T6a pueden pasar el límite: se consulta antes del commit y no se recortan pruebas.

Cada commit compila y deja el sistema usable para los roles actuales. Desde T3a existe la API de empleados, pero el frontend descarta su sesión hasta T5d1, y entre T5d1 y T5d2 un empleado vería el panel del dueño con errores 403: no se integra en `main` antes de cerrar T5d2. La base de desarrollo se migra inmediatamente después del commit de T5b1, porque la migración ya está completa: la hace el orquestador, con respaldo previo y una autorización expresa nueva. El backend de desarrollo falla solo desde que T5b1 regenera el cliente de Prisma hasta esa migración. T3b1 va antes que T3b2 para que no exista una desactivación sin sus protecciones; por lo mismo, T5b2 va antes que las pantallas. `revisor-multitenant` revisa también T5b2, T5c2 y T5c3.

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
| Averiguar correos con el alta o la edición | Aceptada: requiere sesión de dueño, y el registro público ya responde lo mismo |
| Ruta sin permiso o con el equivocado | D30 falla cerrado y D31 lo detecta |
| Empleado que se da permisos a sí mismo | Las rutas de empleados son `soloDueno`; `PATCH /perfil` no acepta `permisos` |
| Permiso revocado que sigue sirviendo | D29: se lee en cada pedido, no viaja en el token |
| Editar o eliminar una cuenta ajena | D35: id, negocio, rol y no eliminada en la misma consulta; mismo 404 |
| Cuenta eliminada que revive | D35 y D36: ninguna operación la alcanza y el perfil exige cuenta activa |
| Datos personales en el log | D34 y D35: solo identificadores y nombres de campos |
| Confiar en la pantalla para negar | D39 solo oculta; el servidor decide |

## Migración y despliegue

Base de desarrollo: respaldo con `pg_dump` y autorización expresa del usuario antes de `migrate deploy`. En un despliegue, primero las migraciones y después el código: el código anterior ignora las columnas nuevas, que tienen valor por defecto o admiten nulo. Las tres migraciones van juntas, seguidas del backend y después del frontend: el frontend nuevo necesita `permisos` en `GET /perfil`.

**Reversa parcial**, solo de los accesos y la eliminación (D27 a D41):

1. Respaldar y desactivar a los empleados que no deban tener el acceso operativo completo: **al revertir, todos los activos lo recuperan**.
2. Copiar el script de D28 fuera del repositorio y detener el backend.
3. Ejecutarlo y desplegar el código anterior con su cliente de Prisma. Los accesos asignados y la marca de eliminado se pierden; las cuentas eliminadas aparecen como desactivadas.

**Reversa completa**, en este orden:

1. Respaldar y copiar los dos scripts de reversa fuera del repositorio, antes de revertir el código.
2. Detener el backend. Es necesario: con el código nuevo activo se podrían crear empleados durante la reversa.
3. Ejecutar primero el script de D28 y después el de D3: este revoca sesiones, anula contraseñas, convierte las cuentas y restaura restricciones.
4. Desplegar el código anterior con su cliente de Prisma y comprobar el ingreso de un dueño y que un ex empleado no ingresa.

Para volver a avanzar, `migrate deploy` aplica las migraciones revertidas otra vez (`IF NOT EXISTS` tolera el valor del enum). Las cuentas convertidas no recuperan su rol: habría que restaurar el respaldo o crear cuentas nuevas con otro correo. Si no hay empleados creados, revertir el código sin tocar la base también es seguro.

Documentación del cierre: `docs/operacion/despliegue.md`, `docs/producto/glosario.md:63`, `docs/producto/vision.md:41`, ADR 0002 (línea 37), `AGENTS.md:33`, `openspec/config.yaml` (roles) y los skills `dominio-reservas`, `prisma-migraciones` y `testing-backend`.

## Riesgos residuales

- **Recorrido de rutas atado a `router`.** Una actualización puede romper la prueba. Falla visible, no silenciosa.
- **Consulta extra por pedido del empleado.** Despreciable para pocos empleados por negocio; no se medirá.
- **Permisos del empleado sobre las canchas.** Con `ADMINISTRAR_CANCHAS` puede cambiar precios y desactivar canchas. Es decisión de producto.
- **Contraseña conocida por el dueño.** La inicial y la que ponga al editar, hasta que el empleado la cambie. No se fuerza el cambio.
- **Contraseña cambiada por el dueño.** El token de acceso ya emitido sirve hasta 15 minutos. "Desactivar" corta en el acto.
- **Dos ediciones de la misma cuenta.** El formulario envía todos los campos: gana la última, sin aviso, también sobre lo que el empleado cambió en su perfil.
- **Sin estadísticas no es confidencial.** El empleado ve los importes y puede sumarlos.
- **La eliminación no se deshace.** Solo queda restaurar un respaldo.
- **Lista de permisos en dos lugares.** Backend y frontend; el servidor rechaza un permiso desconocido, pero nada avisa si falta uno en la pantalla.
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

El 2026-12-24 se corrigió además **NEG-039**: pedía una línea de log por cada edición; una edición sin cambios no la deja.

## Sin verificar

No hubo acceso a documentación externa ni ejecución, tampoco al escribir D27 a D41 (Context7 no estuvo disponible). Esta tabla se comprueba al empezar el tramo indicado:

| Tema | Tramo | Qué confirmar | Si falla |
| --- | --- | --- | --- |
| Prisma 5.22, lista de enum | T5b1 | `migrate diff` da 0 con `NOT NULL` y ese valor por defecto; `migrate deploy` ejecuta `CREATE TYPE` y su uso en un archivo | Copiar el SQL de `migrate diff`; dividir la migración |
| Prisma 5.22, lectura | T5b2 | El cliente tipado devuelve la lista de textos y conserva el orden | Ordenar al leer |
| Zod 4.6.7 | T5c1 | `ctx.addIssue` dentro de `transform` deja la ruta `permisos`; `permisos` ausente da ese campo y mensaje; `password` ausente y vacía pasan | Ajustar el esquema; las pruebas de D32 lo fijan |
| PostgreSQL 15 y 16 | T5c2 | Un cambio de `email` pide `FOR UPDATE` por su índice único | Sin efecto en el resultado |
| Prisma 5.22, `P2002` en `update` | T5c2 | `violaUnicidadDe(error, "email")` lo reconoce igual que en `create` | Ampliar el ayudante |
| React 19 y su plugin de reglas | T5d2 | `useAccesos` sin `setState` síncrono en el efecto | Seguir el patrón de `PerfilPage` |

Tabla original de la fase 0:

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

Ninguna de producto. Para el usuario, por el presupuesto de 400 líneas: aceptar los cortes de T5b (dos commits), T5c (tres), T5d (dos) y T6 (dos).
