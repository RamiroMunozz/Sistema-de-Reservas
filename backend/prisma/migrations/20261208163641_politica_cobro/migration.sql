-- Política de cobro por negocio y cobro en el lugar (cambio politica-cobro, T1a). Migración aditiva:
-- los negocios existentes quedan en SENA y las reservas existentes, con las columnas nuevas nulas.
-- No toca bookings_sin_solapamiento, bookings_horario_valido, bookings_titular_valido ni el trigger
-- bookings_negocio_coherente.

-- CreateEnum
CREATE TYPE "PoliticaCobro" AS ENUM ('TOTAL_ONLINE', 'SENA', 'EN_EL_LUGAR');

-- CreateEnum
CREATE TYPE "MedioCobro" AS ENUM ('EFECTIVO', 'MERCADOPAGO');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "cobrado_en_lugar_en" TIMESTAMPTZ,
ADD COLUMN     "medio_cobro_lugar" "MedioCobro",
ADD COLUMN     "politica_cobro" "PoliticaCobro";

-- AlterTable
ALTER TABLE "negocios" ADD COLUMN     "politica_cobro" "PoliticaCobro" NOT NULL DEFAULT 'SENA';

-- Restricción manual (Prisma no la representa): el medio y el instante del cobro en el lugar van juntos.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_cobro_en_lugar_coherente"
  CHECK (("medio_cobro_lugar" IS NULL) = ("cobrado_en_lugar_en" IS NULL));
