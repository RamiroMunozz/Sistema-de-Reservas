# Diseño: panel-super-admin (N.º 22)

Commit de base: `d50aa37`. Las líneas citadas son de ese commit. Rutas de backend relativas a `backend/` y de frontend relativas a `frontend/src/`, salvo indicación. La fuente de verdad del alcance es `proposal.md`; lo que ahí está decidido no se repite.

## Enfoque técnico

La plataforma se suma a la estructura vigente sin capas nuevas: rutas en `plataforma.routes.ts` (ya cerradas a `SUPER_ADMIN`), controlador delgado y servicios que hacen las transacciones. Hay tres ideas de fondo:

1. El personal, dueño incluido, se confirma en la base en cada pedido. Esa misma lectura dice si el negocio está activo.
2. La fila de `negocios` es el punto donde se ordenan suspender, cambiar el dueño y eliminar contra las reservas, los pagos y las altas de empleados.
3. Eliminar es una marca. Ninguna reserva, pago ni cuenta se borra.

| Tema | Decisiones | Tramo |
| --- | --- | --- |
| Personal confirmado y límite por ruta | D1 a D4 | T3, T4 |
| Suspender y carreras con reservas | D5 a D7 | T5 |
| Mercado Pago en un suspendido | D8 | T2 |
| Formas de la API, lista y alta | D9 a D11 | T1, T6 |
| Editar y restablecer la contraseña | D12, D13 | T7 |
| Orden de bloqueos | D14 | T5 a T9 |
| Baja de cuentas y cambio de dueño | D15, D16 | T8 |
| Migración, eliminar y vistas | D17 a D21 | T9 |
| Registro | D22 | T5 a T9 |
| Frontend | D23 a D29 | F1 a F5 |

## Personal confirmado y límites

### D1. `confirmarPersonal` reemplaza a `permisosDelEmpleado`

`src/modules/auth/estadoEmpleado.ts:8-21` pasa a `src/modules/auth/estadoPersonal.ts`:

```ts
export interface PersonalConfirmado {
  permisos: readonly PermisoEmpleado[];
  negocioActivo: boolean;
}

/** Null si el token ya no vale: cuenta inexistente, inactiva, o con otro rol o negocio. */
export const confirmarPersonal = async (
  usuario: Extract<JwtPayload, { negocioId: string }>,
): Promise<PersonalConfirmado | null>;
```

Una sola lectura por clave primaria, con `select: { activo, role, negocioId, permisos, negocio: { select: { activo: true } } }`. Exige `activo`, el mismo rol y el mismo negocio del token.

En `src/core/middlewares/auth.ts:29-43` la condición pasa de `EMPLEADO` a `esRolDelPersonal(usuario.role)`:

- Null: 401 `MENSAJE_SESION_INVALIDA`. El cliente intenta renovar, la sesión ya está cerrada y vuelve al ingreso.
- Error de la consulta: `next(error)` (500), como hoy. Una caída de la base no cierra sesiones.
- `req.permisos` se asigna solo al empleado. `req.negocioSuspendido` se asigna a todo el personal.
- `JUGADOR` y `SUPER_ADMIN` siguen sin consultar nada.

`src/core/types/express.d.ts:5-15` suma `negocioSuspendido?: boolean`.

**Motivo.** Cubre a la vez el dueño dado de baja y la suspensión, con efecto desde el pedido siguiente. Costo: una lectura por pedido del dueño.
**Descartado.** Poner la suspensión en el token (quedaría vieja hasta 15 minutos), una segunda consulta en otro middleware, y una caché en memoria (no es inmediata y no se comparte entre instancias).

### D2. `exigirNegocioActivo`, por ruta y cerrado ante la duda

En `src/core/middlewares/negocio.ts`:

```ts
export const MENSAJE_NEGOCIO_SUSPENDIDO =
  "El negocio está suspendido. Solo puedes atender las reservas existentes.";

export const exigirNegocioActivo: RequestHandler = (req, _res, next) =>
  next(req.negocioSuspendido === false ? undefined : new ForbiddenError(MENSAJE_NEGOCIO_SUSPENDIDO));
```

Va al final de la cadena de permisos. El orden queda: 401, 403 por rol, 403 por acceso, 403 por suspensión y validación del pedido. Sin `req.negocioSuspendido` no pasa.

| Archivo | Rutas que lo llevan |
| --- | --- |
| `admin.routes.ts` | `POST /courts`, `PATCH /courts/:id`, `PUT /courts/:id/horarios`, `PATCH /politica-cobro`, `PATCH /tema`, `PATCH /negocio`, `PATCH` del porcentaje de seña, `POST /empleados` |
| `booking.routes.ts` | `POST /admin/bloqueos/vista-previa`, `POST /admin/bloqueos`, `POST /admin/create` |
| `mercadoPago.routes.ts` | `POST /conectar`, `DELETE /` |

Quedan permitidas las demás rutas del personal: lecturas, `PATCH /bookings/admin/:id/status`, `PUT` y `DELETE` del cobro, reembolso, `PATCH`, `PUT` y `DELETE` de empleados, y las dos de liberar bloqueos. Las rutas de cuenta (`/perfil`, reservas propias como cliente) no cambian: no dependen del negocio de la cuenta.

**Descartado.** 401 (haría renovar o cerrar la sesión), validar en cada servicio (fácil de olvidar) y bloquear por método HTTP (impediría cobrar y cancelar).

### D3. La matriz obliga a clasificar

En `tests/matrizDePermisos.test.ts:86-128`, cada fila de personal, dueño o permiso declara el comportamiento del suspendido en el tipo:

```ts
type Suspendido = "permitido" | "bloqueado";
type Fila =
  | { clase: "cuenta" | "plataforma" }
  | { clase: "personal" | "dueno" | { permiso: PermisoEmpleado }; suspendido: Suspendido };
```

- Olvidar el dato no compila. Una ruta sin fila ya hace fallar el inventario (203-224).
- La tabla se escribe a mano desde AUT-040; no se deriva de las rutas.
- Una prueba recorre todas las filas con el negocio suspendido, como dueño y como empleado con el acceso necesario. `"bloqueado"`: 403 exacto con el texto de D2 y sin escrituras. `"permitido"`: un código distinto de 401 y del 403 de suspensión.
- Un empleado sin el acceso recibe el 403 de acceso, no el de suspensión.
- Cambian tres pruebas que hoy fijan que solo el empleado consulta la base: 351-365, 428-431 y 434-441.

### D4. El panel sabe que está suspendido por `GET /admin/negocio`

`NegocioDelDueno` (`negocio.service.ts:25-31`) suma `suspendido: boolean`, igual a `!activo`. Lo reciben el dueño y el empleado, que ya consultan esa ruta al entrar (`NegocioContext.tsx:160-184`).

**Descartado.** Exponer `activo` en `GET /negocios/:slug`: un negocio suspendido responde 404 ahí, y debe seguir así. Tampoco una ruta nueva: sería un pedido más.

## Suspender y reactivar

### D5. `cambiarEstado`

`PATCH /plataforma/negocios/:id/estado` con `{ activo: boolean }`. Transacción con `lock_timeout` de 5 s:

1. `SELECT activo FROM negocios WHERE id = ... AND eliminado_en IS NULL FOR NO KEY UPDATE` (la condición de eliminado se agrega en T9). Sin fila: 404.
2. Si el estado ya es el pedido, no escribe ni registra, y responde 200.
3. Si cambia, `UPDATE`. Se registra después de confirmar.

No toca reservas, bloqueos, sesiones ni la conexión de Mercado Pago. Por eso reactivar devuelve todo como estaba.

### D6. Una reserva ya validada contra suspender o eliminar

`validarTurnoReservable` lee `negocio.activo` fuera de la transacción (`booking.service.ts:99`). Entre esa lectura y el `INSERT` puede confirmarse una suspensión, y después una eliminación que no vea esa reserva.

Módulo nuevo `src/modules/negocios/estadoNegocio.ts`:

```ts
/** Estado vigente, con la fila retenida hasta el final de la transacción. */
export const leerEstadoConBloqueo = async (
  tx: Prisma.TransactionClient, idNegocio: string,
): Promise<{ activo: boolean; eliminado: boolean } | null>;  // SELECT ... FOR SHARE
```

En T5 devuelve solo `activo`; `eliminado` se agrega en T9, cuando existe la columna.

`FOR SHARE` es compatible consigo mismo: las reservas de canchas distintas no se esperan. Choca con `FOR NO KEY UPDATE` y `FOR UPDATE`, que son los modos de suspender y eliminar. Entonces, o la reserva se confirma antes y queda contada, o relee el estado nuevo y se rechaza.

| Lugar, después de cancha y titular y antes de escribir | Si no está activo |
| --- | --- |
| `createBooking` (`booking.service.ts:173`) | 400 "La cancha no existe.", como en 118 |
| `ReservaInvitadoService.crear` (`reservaInvitado.service.ts:100`) | Igual |
| `createAdminBooking` (`booking.service.ts:529`) | 403 de D2 |
| `transaccionDeCancha` (`bloqueo.service.ts:313`), antes de `createMany` | 403 de D2 |
| `insertar` de empleados (`empleados.service.ts:256-278`), que pasa a tener transacción | 403 de D2 |

`updateBookingStatus` (`booking.service.ts:360-409`) está permitido en un suspendido, pero desmarcar "jugado" devuelve un turno a `CONFIRMED` y escaparía del recuento de eliminar. Desde T9, si el destino es `CONFIRMED`, llama a `leerEstadoConBloqueo` después del bloqueo de cancha: con el negocio eliminado responde 404 "Reserva no encontrada."; suspendido, sigue igual.

Un alta de empleado en curso, sin esto, dejaría una cuenta activa en un negocio eliminado.

En el bloqueo de varias canchas, `crearEnCancha` solo atrapa `ConflictError` (284): el 403 sube, y las canchas ya confirmadas quedan bloqueadas. Es el comportamiento vigente ante cualquier otro error.

**Descartado.** Tomar los bloqueos de todas las canchas al suspender (lento y con riesgo de ciclo) y un aislamiento `Serializable` (obligaría a reintentar en todo el sistema).

### D7. Lo que no se cierra

Una modificación de cancha o de configuración que ya pasó `authenticate` puede terminar milisegundos después de suspender. No crea reservas ni cuentas y no afecta a eliminar. Se acepta, con el mismo criterio que la desactivación de un empleado.

También se acepta que una conexión de Mercado Pago iniciada en ese instante deje un `state` después de eliminar: es inocuo, porque el callback vuelve a exigir un negocio activo. Y que un cliente cancele una reserva pasada de un negocio eliminado: solo cambia su propia reserva, y una devolución a criterio ya no se puede hacer desde el sistema (decisión 7).

## Mercado Pago

### D8. Renovar sin mirar el estado

Se quita de `renovarBajoBloqueo` la condición de `conexionMercadoPago.service.ts:351-359` y se corrige el comentario de `errores.ts:23-26`.

- **No habilita cobros de reservas nuevas.** Se rechazan antes: `validarTurnoReservable` y el resolutor por slug (`negocio.service.ts:141`) exigen un negocio activo, y D6 lo repite dentro de la transacción.
- Sí permite pagar una `PENDING` existente hasta que vence, recibir su webhook y reembolsar.
- Se conservan las comprobaciones que impiden **conectar**: `guardarConexion` (198-205) y `oauthMercadoPago.service.ts:43` y `148`.
- Un negocio eliminado no tiene conexión: no hay nada que renovar.

## API

### D9. Formas de pedido y respuesta

Todas bajo `/api/v1/plataforma`, con `authenticate` y `requireRole(["SUPER_ADMIN"])` ya puestos en el router (`plataforma.routes.ts:10`). El `:id` se valida con `uuidSchema` (400). Los errores usan el formato vigente de `errorHandler.ts`.

| Ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `GET /negocios` | | 200 `NegocioDePlataforma[]` |
| `POST /negocios` | `{ negocio, dueno, complejo }` | 201 `{ negocio, dueno, complejo }`; 400; 409 |
| `PATCH /negocios/:id/estado` | `{ activo }` | 200 `NegocioDePlataforma`; 400; 404 |
| `PATCH /negocios/:id` | `{ nombre?, slug? }`, al menos uno | 200 `NegocioDePlataforma`; 400; 404; 409 |
| `PUT /negocios/:id/dueno/contrasena` | `{ password }` | 204; 400; 404; 409 |
| `PUT /negocios/:id/dueno` | `CambioDeDueno` | 200 `NegocioDePlataforma`; 400; 404; 409 |
| `DELETE /negocios/:id` | `{ nombre }` | 204; 400; 404; 409 |

```ts
export interface NegocioDePlataforma {
  id: string;
  nombre: string;
  slug: string;
  activo: boolean;
  createdAt: string;                    // instante real, ISO
  dueno: { id: string; firstName: string; lastName: string; email: string; phone: string | null } | null;
  canchasActivas: number;
  proximasReservas: number;             // "turnos por jugar" (D18)
  mercadoPagoConectado: boolean;
  /** Candidatos a dueño: empleados activos y no eliminados. */
  empleadosActivos: { id: string; firstName: string; lastName: string; email: string }[];
  /** Pagos sin devolver: los obligatorios impiden eliminar; los otros se informan. */
  devoluciones: { obligatorias: number; aCriterio: number };
}

type CambioDeDueno =
  | { tipo: "cuentaNueva"; firstName: string; lastName: string; email: string; phone: string; password: string }
  | { tipo: "empleado"; idEmpleado: string };
```

`CambioDeDueno` es una unión discriminada de Zod: `registerSchema.extend({ tipo: z.literal("cuentaNueva") })` y `z.object({ tipo: z.literal("empleado"), idEmpleado: uuidSchema("idEmpleado") })`. Con el discriminante, los errores llegan con el campo exacto; una unión simple los agrupa.

**Agregado respecto del contrato compartido**, ya incluido en NEG-042. `empleadosActivos` y `devoluciones` van en la lista porque el contrato no tiene una ruta para elegir al empleado (NEG-047) ni para informar las devoluciones a criterio antes de confirmar (decisión 7). Son cuentas del personal y cantidades: no hay clientes, importes ni tokens. Se descartó una ruta de detalle: agregaría una ruta no acordada para dos datos chicos.

### D10. Lista

`src/modules/negocios/plataforma.service.ts`, método `listar`:

- `negocio.findMany` ordenado por nombre e id, sin paginar: son pocos negocios y el buscador trabaja en el navegador. Desde T9, `eliminadoEn: null`.
- En la misma consulta: `usuarios` filtrados (dueño, o empleado activo y no eliminado), las canchas activas por complejo y `_count` de `reservas` con el filtro de D18. El conteo filtrado de una relación ya se usa en `admin.service.ts:117-121`.
- Devoluciones: una consulta aparte de `bookingPayment` con `refundedAt: null` y `refundReason` no nulo, que trae solo el motivo y el negocio. Se cuentan en memoria.
- Conexiones: método nuevo `negociosConectados(ids: string[]): Promise<Set<string>>` en `ConexionMercadoPagoService`, que sigue siendo el único lector de la tabla.
- Tres consultas en total, sin una por negocio. `obtener(id)` usa el mismo armado para responder las mutaciones.

Los tipos de salida se arman campo por campo, sin expandir filas de Prisma: así no puede salir un dato no previsto.

### D11. Alta con primer complejo

- Se extrae `complejoSchema` de `cargaInicial.dto.ts:6-36` a un módulo compartido, sin cambiar sus reglas.
- `altaNegocioSchema` (`negocio.dto.ts:49-73`) usa `registerSchema` para `dueno` y `complejoSchema` para `complejo`.
- `crearConDueno` (`negocio.service.ts:149-199`) crea el complejo en la transacción que ya existe. El teléfono vacío se guarda nulo.
- La respuesta suma `complejo: { id, name, address }`.
- El 409 de slug conserva "El slug ya está en uso.".

### D12. Editar nombre y dirección

Reutiliza `editarDelDueno` (`negocio.service.ts:70-135`), que ya recibe el id del negocio y trabaja bajo `conBloqueoDeSlugs`. Se renombra a `editarDatos` porque deja de ser solo del dueño. Rigen el tope de 5 direcciones y el 409 "Esa dirección ya está en uso.". Desde T9, la lectura de la línea 75 agrega `eliminadoEn: null`. Funciona también con el negocio suspendido: el límite de D2 es del personal.

### D13. Restablecer la contraseña del dueño

1. Se lee el id del dueño por `{ negocioId, role: "DUENO" }`. Sin negocio: 404. Sin dueño: 409 "El negocio no tiene un dueño.".
2. `hashPassword` fuera de la transacción.
3. En una transacción: `SELECT id ... WHERE id, negocio_id, role = 'DUENO' FOR NO KEY UPDATE`, `UPDATE` del hash y `cerrarTodas` (`sesion.service.ts:169-178`).
4. Si la fila ya no cumple, otro pedido cambió el dueño: 409 "El dueño del negocio cambió. Actualiza la lista e intenta de nuevo.". Nunca se aplica la contraseña a otra persona.

Un ingreso en curso queda en serie por la misma fila: o crea su sesión y se cierra, o compara contra el hash nuevo y falla (`auth.service.ts:102-114`). Un token de acceso ya emitido dura hasta 15 minutos, igual que con los empleados.

## Bloqueos

### D14. Orden único

Dos cadenas que solo se cruzan en la fila del negocio:

```text
Plataforma:  (5,0) slugs -> (3,negocio) conexión -> fila negocios -> filas users por id -> sesiones_usuario
Reservas:    cancha -> titular (2 o 4) -> fila negocios (SHARE) -> fila users (KEY SHARE de la clave foránea)
Webhook:     cancha -> fila negocios (SHARE) -> reserva y pago
```

| Operación | (5,0) | (3,n) | Fila `negocios` | Filas `users` | Sesiones |
| --- | --- | --- | --- | --- | --- |
| Suspender y reactivar | | | `NO KEY UPDATE` | | |
| Editar nombre y slug | sí | | la del `UPDATE` | | |
| Contraseña del dueño | | | | `NO KEY UPDATE` | todas las suyas |
| Cambiar el dueño | | | `NO KEY UPDATE` | `UPDATE`, por id | del anterior y del promovido |
| Eliminar | sí | sí | `UPDATE` | `UPDATE`, por id | de todo el personal |
| Alta de empleado | | | `SHARE` | la inserción | |
| Editar, desactivar o eliminar un empleado | | | | una | las suyas |
| Renovar, conectar y desconectar Mercado Pago | | sí | `KEY SHARE` si inserta | | |

- **Sin ciclos.** Ninguna operación de la plataforma toma un bloqueo de cancha o de titular, y ninguna reserva toma `(5,0)` ni `(3,n)`. Quien retiene la fila del negocio solo espera cuentas o sesiones, y quien retiene una cuenta nunca pide después la fila del negocio con un modo que choque.
- **Plazos.** Todas usan `lock_timeout` de 5 s. La renovación puede retener `(3,n)` hasta unos 8 s, porque llama a Mercado Pago dentro del bloqueo. Si eliminar coincide con ella, la transacción se deshace entera y responde 500 genérico; repetir alcanza. No se agrega una traducción propia: hoy ninguna operación traduce ese caso y acá es muy improbable. La transacción de eliminar fija un `timeout` mayor que la suma de sus esperas (20 s): los 10 s de `conBloqueoDeSlugs` (`direcciones.ts:13-20`) no alcanzan y pasan a ser un parámetro opcional.

## Dueño

### D15. Una sola baja de cuenta

Los datos de baja de `empleados.service.ts:236-247` se extraen a `src/modules/auth/bajaDeCuenta.ts`:

```ts
/** Exige las filas ya bloqueadas. Devuelve cuántas sesiones cerró. */
export const darDeBaja = async (tx: Prisma.TransactionClient, ids: readonly string[]): Promise<number>;
```

Por cada cuenta, un solo `UPDATE` fija `role: "EMPLEADO"`, `activo: false`, `eliminadoEn`, `permisos: []`, `phone: null`, `passwordHash: "!"` y el correo `eliminado-<uuid>@cuenta.invalid`; después, `cerrarTodas`. La usan eliminar un empleado, cambiar el dueño y eliminar un negocio.

El rol pasa a `EMPLEADO` en la misma sentencia porque `users_eliminado_solo_empleado_inactivo` y `users_inactivo_solo_empleado` rechazan un `DUENO` inactivo. Conserva `negocioId`, exigido por `users_negocio_segun_rol`. Así `vistaAdmin.ts:104-115` ya oculta su correo y su teléfono y muestra su nombre, sin cambios.

### D16. Cambiar el dueño

`src/modules/negocios/cambioDueno.service.ts`:

1. Fuera de la transacción: el negocio existe (404) y, con cuenta nueva, el correo no es de otra cuenta (409 `MENSAJE_CORREO_EN_USO`) y se calcula el hash. El correo del dueño saliente se admite (NEG-047): `darDeBaja` lo libera en el paso 4, antes de crear la cuenta nueva.
2. En la transacción: fila del negocio `FOR NO KEY UPDATE`, que se vuelve a comprobar bajo el bloqueo (desde T9a con `eliminado_en IS NULL`; sin fila, 404 "Negocio no encontrado."); después, filas del dueño y del candidato `FOR UPDATE ORDER BY id`. Sin esta segunda comprobación, un cambio que espera a una eliminación crearía un dueño activo en un negocio eliminado.
3. Con un empleado: bajo el bloqueo, debe ser `EMPLEADO`, activo, no eliminado y de ese negocio. Si no, 404 "Empleado no encontrado.".
4. `darDeBaja` del dueño anterior, si lo hay.
5. `create` con rol `DUENO`, o `update` del empleado a `role: "DUENO", permisos: []` y `cerrarTodas`.

El anterior sale antes porque `users_un_dueno_por_negocio` no es diferible. Un `P2002` de correo se traduce a 409 con la ayuda de `errors/unicidad.ts`.

| Carrera | Resultado |
| --- | --- |
| Promover y desactivar al mismo empleado | Gana quien toma la fila. Si primero se desactiva, 404 en la promoción y nada cambia. Si primero se promueve, la desactivación ya no encuentra un `EMPLEADO` y da 404 |
| Cambiar el dueño y eliminar | En serie por la fila del negocio. Si primero se elimina, el cambio da 404 y no crea la cuenta. Si primero se cambia, eliminar da de baja al nuevo |
| Dos cambios de dueño a la vez | En serie por la fila del negocio. El segundo da de baja al que entró con el primero: vale el último |
| Pedido del dueño anterior en curso | Puede terminar. El siguiente recibe 401 por D1 |
| Token viejo del promovido | Dice `EMPLEADO` y la base `DUENO`: 401. Vuelve a ingresar |

Se permite con el negocio suspendido. No toca la conexión de Mercado Pago, pero borra los `state` del negocio (`estados_oauth_mercadopago`) en la misma transacción: el callback no pasa por `authenticate` y, sin esto, el dueño anterior podría terminar una autorización ya iniciada y dejar los cobros en su cuenta. `guardarConexion` consume la misma fila: si el cambio la borró antes, no guarda nada (`StateNoDisponibleError`). Si la conexión se guardó antes del cambio, es la vigente y no cambia. Queda aceptado un `state` creado por un pedido del dueño anterior que ya estaba en curso al confirmarse el cambio.

## Eliminar

### D17. Migración

`prisma/migrations/20261229120000_negocio_eliminado/migration.sql`:

```sql
-- Negocio eliminado (NEG-048). Prisma representa la columna; la restricción es manual.
ALTER TABLE "negocios" ADD COLUMN "eliminado_en" TIMESTAMPTZ;

ALTER TABLE "negocios"
  ADD CONSTRAINT "negocios_eliminado_inactivo"
  CHECK ("eliminado_en" IS NULL OR NOT "activo");
```

En `schema.prisma:151-171`: `eliminadoEn DateTime? @map("eliminado_en") @db.Timestamptz()` y un comentario con la restricción manual. El nombre lleva una fecha posterior a la última, `20261226120000`; si se crea otro día, se ajusta conservando ese orden.

**Compatible con el código anterior en ejecución.** La columna es nula y sin valor por defecto calculado, el código anterior no la nombra, toda fila existente cumple la restricción y ese código no escribe `activo`. El bloqueo de la tabla dura lo que tarda en revisar unas pocas filas.

Reversa en `prisma/reversas/20261229120000_negocio_eliminado.sql`, con el modelo de cabecera vigente (`psql -1 -v ON_ERROR_STOP=1 -f`, backend detenido):

```sql
SET LOCAL client_encoding = 'UTF8';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "negocios" WHERE "eliminado_en" IS NOT NULL) THEN
    RAISE EXCEPTION 'Hay negocios eliminados: sin la columna se verían como suspendidos. No se revierte.';
  END IF;
END $$;
ALTER TABLE "negocios" DROP CONSTRAINT "negocios_eliminado_inactivo";
ALTER TABLE "negocios" DROP COLUMN "eliminado_en";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261229120000_negocio_eliminado';
```

El bloque `DO` tiene `;` internos: el ayudante `sentenciasDe` de `migracionPermisos.test.ts:44-51` no sirve tal cual. La prueba separa el bloque `DO` como una sola sentencia.

### D18. "Turno por jugar" y devoluciones

Filtro nuevo en `filtrosReserva.ts`, usado por la lista y por la eliminación:

```ts
/** PENDING vigente o CONFIRMED cuyo turno todavía no terminó. */
export const filtroTurnoPorJugar = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
  endTime: { gt: horaDelNegocio(ahora) },
  OR: noVencidaPendiente(ahora),
});
```

No sirve `filtroReservaFutura` (62-66): mira `startTime` y dejaría afuera un turno en curso. Los `BLOCKED` no cuentan.

Devolución obligatoria: `refundedAt: null` y `refundReason` en los cuatro motivos distintos de `OWNER_DISCRETION`, la misma regla de `derivarReembolsoPendiente` (`estadoSena.ts:58-72`), aplicada por pago.

### D19. Transacción de eliminar

`src/modules/negocios/eliminacionNegocio.service.ts`, dentro de `conBloqueoDeSlugs`:

1. `(3,negocio)` y la fila del negocio `FOR UPDATE`. Sin fila o ya eliminado: 404. Dos eliminaciones simultáneas quedan en serie y la segunda da 404.
2. Condiciones, en este orden; la primera que falla responde 409 y deshace todo:
   - Activo: "Para eliminar un negocio, primero suspéndelo."
   - Nombre distinto, comparado sin espacios en los extremos y con mayúsculas: "El nombre escrito no coincide con el del negocio."
   - Turnos por jugar: "El negocio tiene N turnos por jugar."
   - Devoluciones obligatorias: "El negocio tiene N devoluciones pendientes."
3. `slug` = `~` más un UUID sin guiones; `eliminadoEn` = ahora.
4. Borra `direccionesAnteriores`, la conexión y los `state`. Lo de Mercado Pago va en `ConexionMercadoPagoService.borrarDeNegocio(tx, idNegocio)`, que exige el bloqueo `(3)` ya tomado.
5. Filas de `users` del negocio no eliminadas, `FOR UPDATE ORDER BY id`, y `darDeBaja` de todas.

Quedan intactos los complejos, las canchas, las reservas, los pagos y los bloqueos de turnos. Si las delta specs fijan otros textos para los 409, valen los de las specs.

**El slug.** `~` más 32 caracteres suma 33, dentro de los 40 de la columna, que es única y no tiene `CHECK` de formato. `FORMATO_SLUG` (`slug.ts:1`) no admite `~`: nadie puede pedirlo ni registrarlo, y el resolutor responde 404 sin consultar la base. Se descartó volver nula la columna: obligaría a tratar un nulo en todo el código.

**Por qué el recuento es confiable.** En `READ COMMITTED` cada sentencia toma una instantánea nueva. Las condiciones se leen después de obtener la fila del negocio, así que ven toda reserva o pago confirmado antes; los que llegan después encuentran el negocio inactivo o eliminado (D6 y D20).

### D20. Pago o webhook tardío

- Después de eliminar no hay conexión: el webhook ya responde 200 y deja el aviso de revisión manual (`payment.service.ts:426-429`).
- Un webhook que ya tenía el cliente resuelto entra a `clasificarPago` (507-645). Ahí, bajo el bloqueo de cancha, se llama a `leerEstadoConBloqueo`. Si está eliminado, `advertirRevisionManual` (734) y ninguna escritura. La misma comprobación va en la segunda transacción del webhook, la que registra `SLOT_TAKEN` (`payment.service.ts:487-503`). Si confirmó antes, su devolución obligatoria hace que eliminar responda 409.
- Con el negocio solo suspendido, el pago se procesa como siempre.

### D21. Qué excluye y qué muestra un eliminado

| Consulta | Cambio |
| --- | --- |
| Lista, estado, editar, contraseña, dueño y eliminar | `eliminadoEn: null`: 404 "Negocio no encontrado." |
| `resolverPorSlug`, `validarTurnoReservable`, conectar Mercado Pago | Ninguno: ya exigen `activo` |
| `slugOcupadoPorOtro` (`direcciones.ts:53-64`) | Ninguno: el slug se reemplazó y las direcciones se borraron, así que queda libre |
| "Mis reservas" (`vistaJugador.ts:65`) y enlace del invitado (`vistaPublica.ts:81`) | `negocio.slug` nulo si está eliminado |

El jugador ve su historial con el nombre del negocio como texto, sin enlace. El invitado ve su reserva sin "Reservar de nuevo" y con la marca en la barra: su vista nunca trajo el nombre del negocio (RES-028) y sin slug no se puede consultar. El valor `~...` nunca sale por la API. Un negocio **suspendido** conserva su slug: al reactivarse, el enlace vuelve a servir.

### D22. Registro

Una línea por acción, después de confirmar y solo si hubo cambio:

```text
[PLATAFORMA] La cuenta <id> suspendió el negocio <id>.
[PLATAFORMA] La cuenta <id> editó el negocio <id>. Cambios: nombre, dirección.
[PLATAFORMA] La cuenta <id> restableció la contraseña del dueño <id> del negocio <id>. Sesiones cerradas: <n>.
[PLATAFORMA] La cuenta <id> cambió el dueño del negocio <id>: de <id> a <id> (empleado promovido).
[PLATAFORMA] La cuenta <id> eliminó el negocio <id>. Cuentas dadas de baja: <n>.
```

Solo ids, cantidades y nombres de campos. Nunca nombres de personas ni de negocios, correos, teléfonos, slugs ni contraseñas.

## Frontend

### D23. Ruta y navegación

- `App.tsx`: `/plataforma` con `ProtectedRoute` y `roles={["SUPER_ADMIN"]}`. Otro rol vuelve a `/`, como hoy (`ProtectedRoute.tsx:31-33`).
- La raíz `/` y `destinoTrasIngresar` (`ingreso.ts:11-22`) llevan al `SUPER_ADMIN` a `/plataforma`. "Turnos Disponibles" y el logo conservan su destino actual, el último negocio visitado (NEG-032): por eso el destino de la raíz se separa de `destinoDeTurnos` (`negocioActual.ts:73-100`), que hoy comparten.
- Para el personal de un negocio suspendido, el destino pasa a `/admin`: su página pública responde 404.
- Menú del `SUPER_ADMIN` (`opcionesNavegacion.ts:16-24`): `["turnos", "plataforma", "usuario", "cerrarSesion"]`, con el rótulo "Configuración" (ADM-057). La ruta y los nombres internos conservan `plataforma`.
- `/plataforma` se agrega a `pantallaDeRuta`, a `rutasFijas` de `frontend/index.html:11` y a los casos de `coherencia-temas.mjs:61-92`. El slug `plataforma` ya está reservado (`slug.ts:7-21`).
- Tema: "Oscuro", el que ya rige para la plataforma.

### D24. Pantalla de la plataforma

| Archivo | Contenido |
| --- | --- |
| `pages/PlataformaPage.tsx` | Carga, buscador, avisos y ventana abierta |
| `components/plataforma/ListaDeNegocios.tsx` | Cuatro columnas desde `md` y los botones debajo; un bloque por negocio en pantallas menores |
| `components/plataforma/FormularioAltaNegocio.tsx` | Negocio, dueño y complejo |
| `components/plataforma/VentanaEstadoNegocio.tsx`, `VentanaEditarNegocio.tsx`, `VentanaContrasenaDueno.tsx`, `VentanaCambiarDueno.tsx`, `VentanaEliminarNegocio.tsx` | Una acción cada una |
| `api/plataforma.ts` | Pedidos tipados |
| `utils/plataforma.ts` | Reglas puras: filtro, textos de consecuencias y condiciones visibles |

- **Disposición aprobada por el usuario el 2026-12-28 sobre una muestra navegable:** título "Configuración" y, debajo, `EncabezadoSeccion` con "Negocios" y "Agregar negocio" a la derecha. Sin menú lateral mientras haya una sola sección; si se suma otra, se usa el de `SeccionConfiguracion.tsx`. Después, el buscador, la cantidad de negocios y la lista en un solo panel: por negocio, una fila de cuatro columnas (negocio, dueño, actividad y estado) y, debajo, sus botones, con "Eliminar" en rojo y separado a la derecha. Por debajo de `md`, una columna con rótulos y los botones de a dos, "Eliminar" a todo el ancho.
- Sigue el patrón de `SeccionEmpleados.tsx`: cargando, error con "Reintentar", lista vacía, y sin resultados con el texto buscado. `useEffect` solo actualiza el estado al resolver la promesa.
- El buscador filtra en el navegador por nombre, dirección y nombre o correo del dueño, sin distinguir mayúsculas ni tildes.
- Tras una mutación se reemplaza la fila con la respuesta; tras eliminar se quita. Un 404 o un 409 dentro de una ventana se muestra en ella y se vuelve a pedir la lista: el dato estaba viejo.
- Estado del negocio con `clasesInsignia` y la palabra "Activo" o "Suspendido". Solo tokens de tema.
- 360 px: sin desplazamiento horizontal, controles de 44 px y correos con corte de palabra. Las acciones de cada fila van como botones de texto que se reparten en varias líneas.

### D25. Confirmaciones

Todas usan `VentanaDialogo`, sin `window.confirm`. El título nombra la acción y el negocio, el foco empieza en "Cerrar", como en las demás ventanas, vuelve al botón de origen al cerrar, `Esc` no cierra mientras se guarda y los errores usan `role="alert"`.

| Acción | Qué avisa |
| --- | --- |
| Suspender | No entran reservas nuevas y la página deja de verse; las existentes se respetan y el dueño solo podrá atenderlas. Si la dirección es `principal`, la raíz del sitio queda sin negocio para visitantes nuevos (`negocioActual.ts:98`). Si no tiene Mercado Pago conectado, no podrá conectarlo para devolver hasta reactivarlo |
| Reactivar | Vuelve a verse la página y a recibir reservas; el dueño recupera todas sus acciones |
| Editar | Reutiliza `avisosDeDireccion` y `erroresDeGuardado` (`datosNegocio.ts`). La lista no trae las direcciones anteriores, así que no nombra cuál se descarta (ADM-072 lo pide solo si el dato está disponible) |
| Restablecer contraseña | Se cierran las sesiones del dueño; hay que entregarle la contraseña por fuera del sistema |
| Cambiar el dueño | No se deshace; los demás empleados siguen; el anterior pierde el acceso y también su cuenta de cliente; sus turnos en otros negocios siguen, sin teléfono de contacto; Mercado Pago sigue cobrando en la cuenta anterior hasta reconectar; el promovido vuelve a ingresar |
| Eliminar | No se deshace; el personal pierde sus cuentas; se borra la conexión de Mercado Pago; las reservas y los pagos se conservan; la dirección queda libre y los enlaces viejos pueden llevar a otro negocio; `aCriterio` devoluciones ya no se podrán hacer desde el sistema; aviso de `principal` |

En eliminar, el botón se habilita cuando el nombre coincide. Si está activo, con turnos por jugar o con devoluciones obligatorias, la ventana explica el motivo y no ofrece confirmar. El servidor decide siempre.

La contraseña provisoria se escribe en un campo con "Mostrar", con `autocomplete="new-password"`, y no se guarda en el estado de la página al cerrar la ventana.

### D26. Aviso del panel suspendido

Franja fija al comienzo del panel, en todas las pestañas, con `clasesAviso("aviso")` y `role="status"`: "El negocio está suspendido. Solo puedes atender las reservas existentes.". No se puede cerrar.

`suspendido` sale de `NegocioContext`, comparado con `=== true`. Con un backend anterior el dato falta y el panel funciona como hoy.

### D27. Qué se oculta y qué queda en lectura

| Lugar | Suspendido |
| --- | --- |
| "Cargar Turno Manual" y "Bloquear turnos" (`AdminDashboard.tsx:1204-1234`) | No se muestran. `modoBloqueoActivo` se deriva con `&& !suspendido`: si la suspensión llega con el modo abierto, se apaga sin un efecto |
| Pestaña "Canchas" (1496-1621) | Solo la lista: sin "Nueva Cancha", "Editar", "Horarios" ni "Desactivar" o "Reactivar" |
| Ventanas de horarios, edición y turno manual (1859, 1873, 1913) | No se montan |
| "Datos del negocio", "Política de cobro" y "Tema" | Los campos, dentro de `<fieldset disabled>` con los valores visibles; `PieDeFormulario` no se muestra (ADM-066). La navegación entre secciones queda fuera del `fieldset` |
| "Mercado Pago" | Sin `fieldset`: muestra el estado sin los botones de conectar, reconectar y desconectar; "Reintentar" sigue funcionando |
| "Mercado Pago" sin conexión | Además, explica que para conectarlo y devolver pagos la plataforma tiene que reactivar el negocio (ADM-073) |
| "Empleados" | Sin "Agregar empleado"; lo demás, igual |
| Grilla, detalle, cobro, reembolso, liberar bloqueo, "Mi Perfil" | Igual |

`<fieldset disabled>` deshabilita todos los controles nativos que contiene sin tocar cada campo. Necesita `min-w-0` y sin borde para no desbordar a 360 px.

**Descartado.** Pasar una propiedad `soloLectura` a cada campo de las secciones: más código y fácil de olvidar en un control nuevo.

### D28. La suspensión llega con el panel abierto

`api/faltaDePermiso.ts` ya avisa ante el 403 de accesos comparando el texto. Se generaliza para reconocer también el de D2 y avisar por separado. `NegocioContext` vuelve a pedir `/admin/negocio` **conservando** el valor anterior: el `recargarNegocioDelDueno` actual pasa por "cargando" (160-184) y desmontaría el panel. El mensaje del 403 se muestra en el lugar de la acción, como cualquier error.

La reactivación se ve al recargar la página: no hay consultas periódicas.

### D29. `slug` nulo en las vistas del cliente

`VistaReservaJugador.negocio.slug` y `VistaPublicaReserva.negocio.slug` pasan a `string | null` (`types/index.ts:263-328`). `MyBookingsPage.tsx:278-283` muestra el nombre sin `Link`; `ReservaInvitadoPage.tsx` no consulta el negocio (197-219) ni muestra "Reservar de nuevo" (557-564), y usa el tema "Oscuro".

Va en F1, antes de que exista la eliminación: una web sin esto enlazaría a `/null`.

## Flujo de datos

```text
Panel del personal
  pedido -> authenticate -> confirmarPersonal (1 lectura) -> rol -> acceso -> exigirNegocioActivo -> servicio
                                  |                                               |
                                 401                                             403

Eliminar
  DELETE -> controlador -> EliminacionNegocioService
     (5,0) -> (3,n) -> negocio FOR UPDATE -> condiciones -> slug y marca
     -> conexión, state y direcciones -> users FOR UPDATE -> baja y sesiones -> COMMIT -> [PLATAFORMA]
```

## Cambios por archivo

| Archivo | Acción | Tramo |
| --- | --- | --- |
| `src/modules/negocios/negocio.dto.ts`, `cargaInicial.dto.ts`, `negocio.service.ts`, `negocio.controller.ts` | Modificar: alta, `editarDatos`, `suspendido` | T1, T4, T7 |
| `src/modules/mercadopago/conexionMercadoPago.service.ts`, `errores.ts` | Modificar: renovación, `negociosConectados`, `borrarDeNegocio` | T2, T6, T9 |
| `src/modules/auth/estadoEmpleado.ts` | Reemplazar por `estadoPersonal.ts` | T3 |
| `src/core/middlewares/auth.ts`, `negocio.ts`, `src/core/types/express.d.ts` | Modificar | T3, T4 |
| `src/modules/admin/admin.routes.ts`, `bookings/booking.routes.ts`, `mercadopago/mercadoPago.routes.ts` | Modificar: `exigirNegocioActivo` | T4 |
| `src/modules/negocios/estadoNegocio.ts` | Crear | T5 |
| `src/modules/bookings/booking.service.ts`, `bloqueo.service.ts`, `public/reservaInvitado.service.ts`, `empleados/empleados.service.ts` | Modificar: estado bajo bloqueo; baja compartida | T5, T8 |
| `src/modules/negocios/plataforma.routes.ts`, `plataforma.controller.ts`, `plataforma.service.ts`, `plataforma.dto.ts` | Modificar la primera; crear las demás | T5 a T9 |
| `src/modules/bookings/filtrosReserva.ts` | Modificar: `filtroTurnoPorJugar` | T6 |
| `src/modules/auth/bajaDeCuenta.ts`, `negocios/cambioDueno.service.ts` | Crear | T8 |
| `prisma/schema.prisma`, migración y reversa de D17 | Modificar y crear | T9 |
| `src/modules/negocios/eliminacionNegocio.service.ts` | Crear | T9 |
| `src/modules/negocios/cambioDueno.service.ts`, `plataforma.service.ts`, `negocio.service.ts`, `estadoNegocio.ts`, `direcciones.ts`, `bookings/booking.service.ts`, `payments/payment.service.ts`, `bookings/vistaJugador.ts`, `public/vistaPublica.ts` | Modificar | T9 |
| Frontend: archivos de D23 a D29 | Crear y modificar | F1 a F5 |
| `docs/` (despliegue, glosario, ADR 0002, hoja de ruta) y skills del proyecto | Modificar | Cierre |

## Pruebas

TDD estricto en el backend: cada prueba se observa fallar antes de implementar. Los archivos con base se agregan a `tests/clasificacion/archivosConBase.ts`.

| Tramo | Proyecto | Qué se prueba |
| --- | --- | --- |
| T1 | db (`altaNegocio`) | Crea complejo; sin teléfono del dueño o sin complejo, 400 y ninguna fila; el dueño nuevo carga una cancha |
| T2 | unit y db | Renueva y procesa webhook y reembolso con el negocio inactivo; conectar sigue rechazado |
| T3 | unit y db | Dueño inexistente, dado de baja, con otro rol o negocio: 401. Base caída: 500. Una sola lectura |
| T4 | unit (matriz) y db | Recorrido completo de D3 y, con datos reales, que las rutas bloqueadas no escriben |
| T5 | db | Idempotencia; página pública en 404; carrera de D6 en los dos órdenes, para las cinco escrituras |
| T6 | unit y db | Conteos, turno en curso, `PENDING` vencida y `BLOCKED` excluidos; igualdad exacta de claves de la respuesta |
| T7 | db | Reglas de dirección compartidas; sesiones cerradas; carrera con un cambio de dueño |
| T8 | db | Las dos variantes; correo de otra cuenta en uso y correo del saliente admitido; las carreras de D16; los demás empleados siguen |
| T9 | db | Ida y reversa en un esquema temporal; negativa con eliminados; cada 409; doble eliminación; eliminar contra cambiar el dueño y contra desmarcar "jugado", en los dos órdenes; slug reutilizable; mismas reservas y pagos antes y después; webhook tardío; vistas con `slug` nulo |
| T5 a T9 | unit y db | El registro no contiene correo, teléfono, nombre ni contraseña |

- **Dueños de prueba (T3).** Muchas pruebas firman tokens de dueños que no existen (`payloadDePrueba("DUENO", randomUUID(), ...)`, por ejemplo `aislamientoAdmin.test.ts:105`). Se agrega `crearDuenoDePrueba(idNegocio)` a `negociosDePrueba.ts` y, para las que simulan Prisma, una respuesta de `user.findUnique` con el dueño activo. Un negocio admite un solo dueño: se crea una vez por negocio.
- **Concurrencia.** `retenerFila`, `esperarEnCola` y `enOrden` (`tests/ayudantes/retencionDeFilas.ts`), que ordenan sin esperas fijas. Cada carrera se prueba en los dos órdenes.
- **Verificación.** `npm run test:unit`, `npm test` contra `reservas_prueba` con la semilla recargada, `npx tsc --noEmit`, y `migrate diff` con código 0.

El frontend no tiene pruebas automáticas (N.º 24): lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y estos guiones en el navegador, a 360 y 1280 px, con teclado:

| Guion | Contenido |
| --- | --- |
| GF1 | Ingreso de la plataforma, destino, menú, lista, buscador, error y reintento; otro rol no entra; historial del cliente |
| GF2 | Alta con errores por campo, 409 de correo y de dirección, e ingreso del dueño nuevo que carga una cancha |
| GF3 | Panel suspendido como dueño y como empleado; suspensión con el panel abierto en el modo de bloqueo; reactivación |
| GF4 | Suspender, reactivar, editar y restablecer; foco y `Esc` |
| GF5 | Cambio de dueño en las dos variantes; eliminar con cada impedimento y con devoluciones a criterio; dirección reutilizada |

## Matriz de amenazas

No aplica. El cambio agrega rutas HTTP y una pantalla, pero no toca comandos de consola, subprocesos, automatización de control de versiones o de PR, clasificación de archivos ejecutables ni integración de procesos. Las cinco filas de la matriz de referencia son N/A por ese motivo.

Riesgos de autorización propios del cambio y dónde se cubren: rol equivocado (matriz, D3), ruta nueva sin límite (D2 y D3), cuenta dada de baja con token vigente (D1), fuga de datos en la lista (D10) y secretos en el registro (D22).

## Tramos y publicación

Cada integración en `main` se publica sola, y el backend y la web se publican por separado: puede haber unos minutos de versiones cruzadas. Por eso la API va siempre antes que su pantalla y la web tolera que falte un dato nuevo.

| Orden | Tramo | Estado seguro al publicarlo solo |
| --- | --- | --- |
| 1 | T1 alta | Ninguna pantalla usa la ruta |
| 2 | T2 renovación | Solo amplía cuándo se registra un pago |
| 3 | T3a ayudantes y pruebas; T3b `confirmarPersonal` | El dueño legítimo no nota nada |
| 4 | T4a middleware y matriz; T4b dato `suspendido` y pruebas con base | Nadie está suspendido todavía |
| 5 | T6 lista | Solo lectura. Va antes que T5 porque las mutaciones responden con su armado (`obtener`, D10) |
| 6 | T5 suspender y D6 | Depende de T2 a T4 y de T6. Sin botón aún |
| 7 | T7 editar y contraseña | Sin botón aún |
| 8 | F1a ruta, navegación y D29; F1b lista y buscador | Sin acciones |
| 9 | F2 alta | |
| 10 | F3 panel suspendido | Antes que F4: nadie queda suspendido sin ver el aviso |
| 11 | F4 suspender, editar y restablecer | |
| 12 | T8a cuenta nueva; T8b promoción y carreras | Sin botón aún |
| 13 | T9a migración, reversa y exclusión de eliminados; T9b eliminar y carreras | **Respaldo de Neon antes de publicar T9a** |
| 14 | F5a cambiar el dueño; F5b eliminar | **Respaldo antes del primer uso real** |

- T3, T4, F1 y F5 se parten porque superan las 400 líneas estimadas. T9b y T8b son los de mayor riesgo de excederse: ante eso se consulta al usuario (`ask-on-risk`).
- T9a filtra `eliminadoEn: null` y entrega las vistas de D21 antes de que se pueda eliminar.
- **Migración en Render.** Se aplica durante la compilación, con el código anterior atendiendo (`docs/operacion/despliegue.md`, "Cambios con migraciones"). D17 lo permite sin detener el backend.
- **Reversa.** La de la propuesta. En particular: reactivar los suspendidos antes de revertir T2, T4 o T5; no revertir T3 sin T4, T5, T8 y T9; no revertir T9 si ya hay eliminados, porque el código anterior los trataría como suspendidos y permitiría reactivarlos.
- **Base de desarrollo.** Migrar solo con respaldo y autorización del usuario. Producción nunca se usa para pruebas.

## Puntos abiertos

Ninguno bloquea las tareas. A comprobar en la ejecución:

- [ ] Que `migrate diff` no marque deriva por el `CHECK` manual (con los anteriores no lo hizo).
- [ ] Que el cuerpo de un `DELETE` llegue al backend a través de Render. En local se prueba con `supertest`. En producción se comprueba con el negocio de prueba; si no llegara, eliminar responde 400 y no cambia nada.
- [ ] Que `<fieldset disabled>` alcance a todos los controles de las tres secciones que lo usan, incluidos los que no sean nativos.
- [ ] La ausencia de interbloqueos de D14 se razonó sobre el código, sin ejecutar: la confirman las pruebas de concurrencia de T5, T8 y T9.

No quedan decisiones de producto pendientes.
