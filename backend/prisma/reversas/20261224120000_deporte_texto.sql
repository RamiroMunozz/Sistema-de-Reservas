-- Reversa de la migración 20261224120000_deporte_texto (ver docs/operacion/despliegue.md).
-- Ejecutar con el código ya revertido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
-- Antes, listar lo que el enum no puede representar:
--   SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5','fútbol 7','pádel','tenis');
-- Con alguna de esas canchas la conversión da nulo, la columna NOT NULL la rechaza y no cambia nada.
SET LOCAL client_encoding = 'UTF8';
ALTER TABLE "courts" DROP CONSTRAINT "courts_sport_normalizado";
CREATE TYPE "Sport" AS ENUM ('FUTBOL_5', 'FUTBOL_7', 'PADEL', 'TENIS');
ALTER TABLE "courts"
  ALTER COLUMN "sport" TYPE "Sport"
  USING (CASE "sport"
    WHEN 'fútbol 5' THEN 'FUTBOL_5'
    WHEN 'fútbol 7' THEN 'FUTBOL_7'
    WHEN 'pádel' THEN 'PADEL'
    WHEN 'tenis' THEN 'TENIS'
  END)::"Sport";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261224120000_deporte_texto';
