---
name: prisma-migraciones
description: Cómo crear y revisar migraciones de Prisma 5 en este repositorio, incluidas las restricciones SQL manuales (EXCLUDE gist). Usar al modificar backend/prisma/schema.prisma, crear una migración o diagnosticar un error de solapamiento de reservas.
---

# Migraciones con Prisma

Prisma 5 (`@prisma/client` y `prisma` ^5.22.0), PostgreSQL. Todos los comandos se ejecutan desde `backend/`.

## Flujo

1. Editar `backend/prisma/schema.prisma`.
2. Crear y aplicar la migración en desarrollo: `npx prisma migrate dev --name <nombre>`. El README usa `npx prisma migrate dev`.
3. Para revisar el SQL antes de aplicarlo, la CLI estándar de Prisma ofrece `--create-only`; edite el SQL y luego aplique con `npx prisma migrate dev`. Atención: `migrate dev --create-only` aplica antes las migraciones pendientes y crea la carpeta con la hora actual; si el nombre debe seguir la numeración del proyecto, renombre la carpeta antes de aplicarla con `migrate deploy`.
4. Revisar siempre el `migration.sql` generado antes de confirmar.
5. Los cambios de esquema que alteren el comportamiento van acompañados de una prueba y de la actualización de la spec correspondiente.

Migraciones existentes en `backend/prisma/migrations/`: `20260826202621_init_schema`, `20261031231330_nueva_migracion`, `20261104120000_reservas_sin_solapamiento`, `20261119120000_reserva_invitado`, `20261119120100_sin_solapamiento_excluye_vencidas`, `20261125120000_negocios`, `20261125120100_roles_negocio`, `20261130120000_conexion_mercadopago`, `20261203120000_sesiones_usuario`, `20261208163641_politica_cobro`, `20261217120000_estado_bloqueado`, `20261217120100_bloqueo_de_turnos`, `20261218120000_direcciones_anteriores`, `20261222155720_tema_negocio`, `20261224120000_deporte_texto`, `20261225120000_rol_empleado`, `20261225120100_empleados_y_cuenta_activa` y `20261226120000_permisos_y_eliminacion`.

Los scripts de reversa ejecutables van en `backend/prisma/reversas/`, fuera de `migrations/` para que Prisma no los lea, con el nombre de su migración. Hoy hay tres: `20261224120000_deporte_texto.sql`, `20261225120100_empleados_y_cuenta_activa.sql` (revierte también `rol_empleado`) y `20261226120000_permisos_y_eliminacion.sql`.

## Restricciones SQL manuales

La migración `20261104120000_reservas_sin_solapamiento` crea, con SQL escrito a mano:

- La extensión `btree_gist`.
- `bookings_horario_valido`: `CHECK (end_time > start_time)`.
- `bookings_sin_solapamiento`: `EXCLUDE USING gist (court_id WITH =, tstzrange(start_time, end_time) WITH &&) WHERE (status NOT IN ('CANCELLED', 'EXPIRED'))` (vigente desde la migración `sin_solapamiento_excluye_vencidas`; un `BLOCKED` ocupa el turno).

Prisma **no las representa** en `schema.prisma` (hay un comentario sobre el modelo `Booking` que lo recuerda). Precauciones:

- No eliminarlas al editar el modelo `Booking`.
- Si Prisma propone borrarlas (por desvío entre esquema y base), rechazar esa parte del SQL.
- Una base nueva necesita que su usuario pueda crear `btree_gist`.
- Cualquier restricción nueva que Prisma no soporte se agrega en SQL manual y se documenta con un comentario en el modelo.

## Restricciones y trigger de negocios

Las migraciones `20261125120000_negocios` y `20261125120100_roles_negocio` agregan, con SQL manual que Prisma no modela:

- `users_un_dueno_por_negocio`: `EXCLUDE USING btree (negocio_id WITH =) WHERE (role = 'DUENO')` (hasta `empleados_y_cuenta_activa`, `WHERE (negocio_id IS NOT NULL)`). Es una restricción y no un `CREATE UNIQUE INDEX` suelto porque Prisma 5 borra los índices que no modela, pero no las restricciones.
- Trigger `bookings_negocio_coherente` (función `bookings_validar_negocio`): antes de insertar o de modificar `court_id` o `negocio_id`, exige que la reserva pertenezca al negocio del complejo de su cancha.
- `users_negocio_segun_rol`: `CHECK ((role IN ('DUENO', 'EMPLEADO')) = (negocio_id IS NOT NULL))`.

Mismas precauciones: no borrarlas al editar los modelos `User` o `Booking`, y rechazar cualquier SQL de Prisma que las elimine. Los roles se renombraron con `ALTER TYPE "Role" RENAME VALUE` (conserva los datos) y `SUPER_ADMIN` se agregó en una migración aparte, porque PostgreSQL no deja usar un valor agregado con `ADD VALUE` en la misma transacción.

## Empleados, accesos y eliminación

Tres migraciones, en este orden:

1. `20261225120000_rol_empleado`: solo `ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'EMPLEADO'`. Va sola porque un valor agregado no se puede usar en la misma transacción, y no se puede quitar.
2. `20261225120100_empleados_y_cuenta_activa`: columna `users.activo`, índice `users_negocio_id_idx` y reemplazo de las dos restricciones de la sección anterior.
3. `20261226120000_permisos_y_eliminacion`: tipo `PermisoEmpleado`, columnas `users.permisos` (lista `NOT NULL`, vacía por defecto) y `users.eliminado_en`, y cuatro accesos para los empleados que ya existían.

Las cinco restricciones manuales de `users`, que Prisma no modela (no borrarlas y rechazar cualquier SQL que las elimine):

| Restricción | Regla |
|---|---|
| `users_un_dueno_por_negocio` | Un `DUENO` por negocio (`EXCLUDE`). |
| `users_negocio_segun_rol` | Tienen negocio exactamente `DUENO` y `EMPLEADO`. |
| `users_inactivo_solo_empleado` | `activo OR role = 'EMPLEADO'`. |
| `users_permisos_solo_empleado` | `role = 'EMPLEADO' OR cardinality(permisos) = 0` (`cardinality`, no `array_length`, que da `NULL` con una lista vacía). |
| `users_eliminado_solo_empleado_inactivo` | `eliminado_en IS NULL OR (role = 'EMPLEADO' AND NOT activo)`. |

Las dos reversas se ejecutan en orden inverso: primero `20261226120000_permisos_y_eliminacion.sql` y después `20261225120100_empleados_y_cuenta_activa.sql`. Al revés, la segunda falla por los `CHECK` y no cambia nada. El procedimiento está en `docs/operacion/despliegue.md`.

## Restricción de la conexión de Mercado Pago

La migración `20261130120000_conexion_mercadopago` crea las tablas `conexiones_mercadopago` y `estados_oauth_mercadopago` y agrega, con SQL manual que Prisma no modela:

- `conexiones_mercadopago_tokens_segun_estado`: `CHECK ((estado = 'CONECTADA') = (access_token_cifrado IS NOT NULL AND refresh_token_cifrado IS NOT NULL AND vence_en IS NOT NULL))`. Solo la conexión `CONECTADA` tiene tokens y vencimiento.

Mismas precauciones: no borrarla al editar el modelo `ConexionMercadoPago` y rechazar cualquier SQL de Prisma que la elimine. Solo `modules/mercadopago/conexionMercadoPago.service.ts` lee esa tabla.

## Restricción del cobro en el lugar

La migración `20261208163641_politica_cobro` crea los tipos `PoliticaCobro` y `MedioCobro`, la columna `negocios.politica_cobro` (por defecto `SENA`) y las columnas nulas `bookings.politica_cobro`, `medio_cobro_lugar` y `cobrado_en_lugar_en`, y agrega, con SQL manual que Prisma no modela:

- `bookings_cobro_en_lugar_coherente`: `CHECK ((medio_cobro_lugar IS NULL) = (cobrado_en_lugar_en IS NULL))`. El medio y el instante del cobro en el lugar van juntos o ninguno.

Mismas precauciones: no borrarla al editar el modelo `Booking` y rechazar cualquier SQL de Prisma que la elimine.

## Restricción del bloqueo de turnos

Las migraciones `20261217120000_estado_bloqueado` (solo agrega el valor `BLOCKED` a `BookingStatus`, con `ADD VALUE IF NOT EXISTS`) y `20261217120100_bloqueo_de_turnos` (columnas `bookings.nota` y `bookings.serie_id` y el índice `bookings_serie_id_court_id_start_time_idx`) agregan, con SQL manual que Prisma no modela:

- `bookings_bloqueo_coherente`: `CHECK` que, fuera de `BLOCKED`, exige `nota` y `serie_id` nulos y, en un `BLOCKED`, exige `user_id` no nulo, `total_price` 0 y sin invitado, seña, vencimiento, token de acceso, preferencia de pago, política ni cobro en el lugar.

Mismas precauciones: no borrarla al editar el modelo `Booking` y rechazar cualquier SQL de Prisma que la elimine. El valor de enum va en una migración aparte porque PostgreSQL no deja usar un valor agregado con `ADD VALUE` en la misma transacción que el `CHECK` que lo menciona, y un valor de enum no se puede quitar: la reversa borra las filas y la restricción, no el valor. La exclusión `bookings_sin_solapamiento` no cambia: un `BLOCKED` ocupa el turno porque solo exceptúa `CANCELLED`.

## Direcciones anteriores del negocio

La migración `20261218120000_direcciones_anteriores` es aditiva: crea la tabla `negocio_direcciones_anteriores` (índice único en `slug`, índice en `negocio_id, created_at` y clave foránea a `negocios` con borrado en cascada) sin crear filas ni tocar las tablas existentes. No tiene SQL que Prisma no modele. La unicidad entre esa tabla y `negocios.slug` **no la garantiza la base**: la garantiza la aplicación (`modules/negocios/direcciones.ts`), así que una semilla, un guion o SQL manual que escriba slugs tiene que comprobar las dos tablas. La reversa está en la cabecera del `migration.sql` y en `docs/operacion/despliegue.md`.

## Tema del negocio: texto con `CHECK`, no enum

Cuando los valores de una columna no son identificadores válidos de Prisma (caso `bosque-suave`), se usa una columna de texto con un `CHECK` en SQL manual en lugar de un enum. Un enum exigiría `BOSQUE_SUAVE @map("bosque-suave")` y traducir cada lectura y escritura, porque el cliente expone el nombre del esquema y no el valor mapeado; además, un valor de enum no se puede quitar.

La migración `20261222155720_tema_negocio` agrega `negocios.tema` (`VARCHAR(20) NOT NULL DEFAULT 'oscuro'`) y, con SQL manual que Prisma no modela:

- `negocios_tema_valido`: `CHECK ("tema" IN ('oscuro', 'claro', 'lino', 'bosque-suave', 'cacao'))`.

Mismas precauciones: no borrarla al editar el modelo `Negocio` y rechazar cualquier SQL de Prisma que la elimine. Cambiar la lista exige una migración que reemplace el `CHECK` y actualizar sus copias (`npm run verificar:temas`, desde `frontend/`, las compara; busca la carpeta que termina en `_tema_negocio`). La reversa manual está en `docs/operacion/despliegue.md`.

## Deporte de la cancha: texto con `CHECK`

La migración `20261224120000_deporte_texto` convierte `courts.sport` del enum `Sport` a `VARCHAR(40)` conservando los datos (`ALTER COLUMN ... USING`, sin `ELSE`: un valor no contemplado da nulo y `NOT NULL` detiene la migración), elimina el tipo `Sport` y agrega, con SQL manual que Prisma no modela:

- `courts_sport_normalizado`: `CHECK` de largo de 2 a 40, sin espacios en los extremos ni dobles, en minúsculas y sin `ÁÉÍÓÚÜÑ` (lista explícita, para las bases donde `lower()` solo convierte letras sin tilde). Las tildes y los caracteres permitidos los garantiza `modules/courts/deporte.ts`, no la base.

Mismas precauciones: no borrarla al editar el modelo `Court` y rechazar cualquier SQL de Prisma que la elimine. La reversa es `backend/prisma/reversas/20261224120000_deporte_texto.sql`; el procedimiento está en `docs/operacion/despliegue.md`.

## Detectar una violación de la exclusión

`backend/src/core/errors/reservaSolapada.ts` identifica el error porque su mensaje incluye el nombre `bookings_sin_solapamiento` y lo convierte en un `ConflictError` (409, "El turno seleccionado ya fue reservado."). Si renombra la restricción, actualice ese módulo y sus pruebas.

El bloqueo por cancha (`backend/src/modules/bookings/bloqueoCancha.ts`) complementa la restricción; ver `docs/arquitectura/adr/0003-prevencion-solapamiento-reservas.md`.

## Precauciones

- No ejecutar `prisma migrate reset` ni migraciones sobre una base con datos reales sin respaldo y aprobación explícita.
- Las pruebas de concurrencia usan una base descartable (ver skill `testing-backend`).
- Los campos de usuario son `firstName` y `lastName`.
