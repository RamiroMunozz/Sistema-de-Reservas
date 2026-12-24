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
