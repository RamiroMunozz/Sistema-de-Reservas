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
