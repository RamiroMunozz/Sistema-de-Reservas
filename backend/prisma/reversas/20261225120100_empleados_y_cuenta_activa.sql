-- Reversa de 20261225120000_rol_empleado y 20261225120100_empleados_y_cuenta_activa
-- (ver docs/operacion/despliegue.md).
-- Ejecutar con el backend detenido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
-- El valor EMPLEADO queda en el enum "Role": PostgreSQL no permite quitarlo.
SET LOCAL client_encoding = 'UTF8';
UPDATE "sesiones_usuario" SET "revocada_en" = now()
  WHERE "revocada_en" IS NULL
    AND "usuario_id" IN (SELECT "id" FROM "users" WHERE "role" = 'EMPLEADO');
-- Las cuentas se conservan porque sus reservas y bloqueos las referencian.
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
