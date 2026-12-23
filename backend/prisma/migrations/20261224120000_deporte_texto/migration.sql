-- Deporte de la cancha como texto normalizado (CAN-012, CAN-023). Conserva los datos.
-- Reversa: prisma/reversas/20261224120000_deporte_texto.sql (ver docs/operacion/despliegue.md).

-- Sin ELSE a propósito: un valor no contemplado da nulo y la columna NOT NULL detiene la migración.
ALTER TABLE "courts"
  ALTER COLUMN "sport" TYPE VARCHAR(40)
  USING (CASE "sport"::text
    WHEN 'FUTBOL_5' THEN 'fútbol 5'
    WHEN 'FUTBOL_7' THEN 'fútbol 7'
    WHEN 'PADEL' THEN 'pádel'
    WHEN 'TENIS' THEN 'tenis'
  END);

DROP TYPE "Sport";

-- Restricción manual (Prisma no la representa). Las tildes y los caracteres permitidos los
-- garantiza modules/courts/deporte.ts. La lista explícita de mayúsculas acentuadas cubre las
-- bases cuya configuración regional hace que lower() solo convierta letras sin tilde.
ALTER TABLE "courts"
  ADD CONSTRAINT "courts_sport_normalizado"
  CHECK (
    char_length("sport") BETWEEN 2 AND 40
    AND "sport" = btrim("sport")
    AND position('  ' in "sport") = 0
    AND "sport" = lower("sport")
    AND "sport" !~ '[ÁÉÍÓÚÜÑ]'
  );
