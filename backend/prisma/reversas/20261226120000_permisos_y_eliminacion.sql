-- Reversa de 20261226120000_permisos_y_eliminacion (ver docs/operacion/despliegue.md).
-- Ejecutar con el backend detenido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
-- Va antes que la reversa 20261225120100: aquella convierte empleados en JUGADOR y estas
-- restricciones lo rechazarían.
-- Devuelve el acceso operativo completo a todo empleado activo: desactivar antes a quien no
-- deba tenerlo.
SET LOCAL client_encoding = 'UTF8';
ALTER TABLE "users" DROP CONSTRAINT "users_eliminado_solo_empleado_inactivo";
ALTER TABLE "users" DROP CONSTRAINT "users_permisos_solo_empleado";
ALTER TABLE "users" DROP COLUMN "eliminado_en";
ALTER TABLE "users" DROP COLUMN "permisos";
DROP TYPE "PermisoEmpleado";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261226120000_permisos_y_eliminacion';
