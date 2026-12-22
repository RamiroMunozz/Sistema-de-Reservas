-- Tema visual del negocio (NEG-034). Aditiva: los negocios existentes quedan en 'oscuro'.
-- Reversa manual (ver docs/operacion/despliegue.md):
--   ALTER TABLE "negocios" DROP CONSTRAINT "negocios_tema_valido";
--   ALTER TABLE "negocios" DROP COLUMN "tema";

-- AlterTable
ALTER TABLE "negocios" ADD COLUMN     "tema" VARCHAR(20) NOT NULL DEFAULT 'oscuro';

-- Restricción manual (Prisma no la representa): lista blanca del tema. Copias de la lista:
-- backend/src/modules/negocios/tema.ts, frontend/src/utils/tema.ts y frontend/index.html.
ALTER TABLE "negocios"
  ADD CONSTRAINT "negocios_tema_valido"
  CHECK ("tema" IN ('oscuro', 'claro', 'lino', 'bosque-suave', 'cacao'));
