# Despliegue

**Pendiente.** El despliegue en producción se define en el cambio `despliegue` (ver [hoja de ruta](../producto/hoja-de-ruta.md)).

Hoy existen solo Dockerfiles (`backend/DockerFile`, `frontend/DockerFile`) y `docker-compose.yml`, orientados a desarrollo local (montan el código como volumen).

Temas a resolver:

- Plataforma de alojamiento y base de datos gestionada con soporte para `btree_gist`.
- Gestión de secretos en producción. La rotación de `JWT_SECRET` ya está documentada en [variables de entorno](variables-entorno.md#rotación-de-jwt_secret).
- Dominio, HTTPS y URL pública para el webhook de Mercado Pago.
- Resolución de subdominio o ruta para el slug de cada negocio.
- Integración continua (cambio `calidad-ci`).
- Reversa del bloqueo de turnos (cambio `bloqueo-de-turnos`). Las reservas no se tocan: los bloqueos se pueden borrar con `DELETE FROM bookings WHERE status = 'BLOCKED';`. Esa sentencia **borra todos los bloqueos de todos los negocios** (y libera sus turnos): antes hay que revisar el alcance con `SELECT negocio_id, count(*) FROM bookings WHERE status = 'BLOCKED' GROUP BY negocio_id;` y filtrar por `negocio_id` si no se quieren borrar todos. El valor `BLOCKED` del enum `BookingStatus` no se puede quitar; la migración `20261217120000_estado_bloqueado` usa `IF NOT EXISTS` para poder reaplicarse. Si además se revierte `20261217120100_bloqueo_de_turnos`, borrar antes los bloqueos, y recién después la restricción `bookings_bloqueo_coherente`, el índice y las columnas `nota` y `serie_id`.
- Reversa de las direcciones anteriores del negocio (cambio `pagina-publica-negocio`, migración `20261218120000_direcciones_anteriores`; estos pasos no se ejecutaron). En este orden:
  1. Revertir el código, primero el frontend (la barra consulta `GET /admin/negocio`) y después el backend: el resolutor y el alta consultan la tabla, así que no se puede borrar con el código actual en ejecución.
  2. Antes de borrar la tabla, listar los negocios que cambiaron de slug: `SELECT n."id", n."slug" AS vigente, d."slug" AS anterior, d."created_at" FROM "negocio_direcciones_anteriores" d JOIN "negocios" n ON n."id" = d."negocio_id" ORDER BY n."id", d."created_at";`.
  3. Decidir por cada negocio si conserva el slug vigente (las direcciones anteriores dejan de resolver) o vuelve a uno anterior: `UPDATE "negocios" SET "slug" = '<anterior>' WHERE "id" = '<id>';`, comprobando que ningún otro negocio lo tenga como vigente (`SELECT "id" FROM "negocios" WHERE "slug" = '<anterior>';`).
  4. Borrar la tabla y el registro de la migración: `DROP TABLE "negocio_direcciones_anteriores";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261218120000_direcciones_anteriores';`. La alternativa es una migración nueva que borre la tabla. Después, `npx prisma generate`. Las demás tablas no cambian.
- Reversa del tema del negocio (cambio `sistema-de-temas`, migración `20261222155720_tema_negocio`; estos pasos no se ejecutaron). En este orden:
  1. Revertir el código, primero el frontend y después el backend: el backend actual lee la columna, así que no se puede borrar con él en ejecución.
  2. Antes de borrar la columna, guardar los temas elegidos si se quieren conservar: `SELECT "id", "slug", "tema" FROM "negocios" WHERE "tema" <> 'oscuro';`.
  3. Borrar la restricción, la columna y el registro de la migración: `ALTER TABLE "negocios" DROP CONSTRAINT IF EXISTS "negocios_tema_valido";`, `ALTER TABLE "negocios" DROP COLUMN IF EXISTS "tema";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261222155720_tema_negocio';`. Después, `npx prisma generate`. Las demás columnas no cambian.
- Reversa del deporte libre (cambio `deporte-libre-canchas`, migración `20261224120000_deporte_texto`, script `backend/prisma/reversas/20261224120000_deporte_texto.sql`). En los comandos, `<contenedor>`, `<usuario>` y `<base>` son los de la base a revertir, y `<carpeta>` está fuera del repositorio. En este orden:
  1. Respaldar la base: `docker exec <contenedor> pg_dump -U <usuario> -Fc -f /tmp/antes_reversa.dump <base>` y `docker cp <contenedor>:/tmp/antes_reversa.dump <carpeta>`.
  2. Consultar los deportes que el enum no representa: `SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5','fútbol 7','pádel','tenis');`. Si devuelve filas, detenerse: hay que decidir el valor de cada cancha (uno de los cuatro) antes de seguir, o restaurar el respaldo previo a la migración, con pérdida de lo escrito desde entonces.
  3. Copiar el script **antes** del `git revert`, que lo borra: `docker cp backend/prisma/reversas/20261224120000_deporte_texto.sql <contenedor>:/tmp/reversa_deporte.sql`.
  4. Detener el backend: su cliente de Prisma espera la columna como texto y, en ejecución, `prisma generate` puede fallar con `EPERM`.
  5. Revertir el código en orden inverso: primero el combobox (`git revert 1448528`) y después la migración (`git revert 266bfb0`). El segundo también toca `openspec/changes/deporte-libre-canchas/`, así que puede pedir resolver conflictos en esos documentos. La normalización y los rótulos (`44c301d` y `6282d4c`) pueden quedar.
  6. Ejecutar el script en una sola transacción: `docker exec <contenedor> psql -U <usuario> -d <base> -1 -v ON_ERROR_STOP=1 -f /tmp/reversa_deporte.sql`. Se ejecuta con `-f` sobre el archivo copiado, no por una tubería de PowerShell, para no alterar las tildes. Si queda algún deporte libre, falla y no cambia nada. El script también borra el registro de la migración en `_prisma_migrations`.
  7. Desde `backend/`, `npx prisma generate`, y arrancar el backend.

  Qué se ensayó: el script, en una base temporal descartable con PostgreSQL 16.15 (con una cancha `fútbol 8` se detiene sin cambios; sin deportes libres revierte), y sus sentencias en `backend/tests/migracionDeporteTexto.test.ts`. El procedimiento completo (respaldo, restauración, `git revert` y comandos de Docker tal como figuran) no se ensayó, ni se ejecutó en la base de desarrollo.
- Slug reservado `perfil` (cambio `perfil-usuario`): antes de desplegar, en **cada** base, ejecutar esta consulta de solo lectura:

  ```sql
  SELECT 'vigente' AS origen, id::text, slug FROM negocios WHERE slug = 'perfil'
  UNION ALL
  SELECT 'anterior', negocio_id::text, slug FROM negocio_direcciones_anteriores WHERE slug = 'perfil';
  ```

  Sin filas, se continúa. Con filas, detener el despliegue y decidirlo con el usuario: un slug reservado deja de resolver, y ningún negocio se renombra sin avisar. En la base de desarrollo se ejecutó el 2026-12-23 la consulta de la propuesta, sin filas.
- Reversa del perfil de usuario (cambio `perfil-usuario`, sin migración; estos pasos no se ejecutaron). Con `git revert`, en orden inverso al de los commits:
  1. Frontend: `cb514b0`, `fecbca2`, `fa18164` y `60a568f`.
  2. Backend del cambio de contraseña, en este orden: `f0a39cb` (la ruta), `a063048` (pruebas), `572a6ce` (el servicio) y `d85ed34` (la guarda del ingreso). La guarda no se quita con la ruta expuesta.
  3. Datos del perfil y slug: `7a75a7e` y `b7c0a76`. Después de este último, `perfil` vuelve a estar libre como slug.

  Los commits tocan también los documentos de `openspec/changes/perfil-usuario/`, así que el `git revert` puede pedir resolver conflictos en ellos. Los nombres, teléfonos y contraseñas ya cambiados siguen valiendo y las sesiones cerradas no se reabren. Si solo falla el cambio de contraseña, alcanza con revertir `fecbca2` y `f0a39cb`.
- Límite de intentos en memoria: los límites (también el del cambio de contraseña) se reinician con el proceso y no se comparten entre instancias; revisarlo al definir el despliegue.
- Política de seguridad de contenido (CSP): `frontend/index.html` tiene un script en línea en el `<head>` que aplica el tema antes del primer pintado. Una CSP futura para el frontend debe permitirlo (por ejemplo, con su hash); si lo bloquea, la aplicación sigue funcionando, pero cada negocio abre en "Oscuro" hasta que responde la API.
