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
