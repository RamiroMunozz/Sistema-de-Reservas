-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "nota" VARCHAR(200),
ADD COLUMN     "serie_id" UUID;

-- CreateIndex
CREATE INDEX "bookings_serie_id_court_id_start_time_idx" ON "bookings"("serie_id", "court_id", "start_time");

-- Restricción manual (Prisma no la representa): un BLOCKED ocupa el turno a nombre del dueño que lo cargó,
-- sin precio, sin invitado, sin cobro ni vencimiento; nota y serie existen solo en un BLOCKED.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_bloqueo_coherente"
  CHECK (
    ("status" <> 'BLOCKED' AND "nota" IS NULL AND "serie_id" IS NULL)
    OR (
      "status" = 'BLOCKED'
      AND "user_id" IS NOT NULL
      AND "total_price" = 0
      AND "guest_phone" IS NULL AND "guest_first_name" IS NULL
      AND "guest_last_name" IS NULL AND "guest_email" IS NULL
      AND "deposit_amount" IS NULL AND "expires_at" IS NULL
      AND "access_token_hash" IS NULL AND "mp_preference_id" IS NULL
      AND "deposit_paid_at_cancel" IS NULL AND "politica_cobro" IS NULL
      AND "medio_cobro_lugar" IS NULL AND "cobrado_en_lugar_en" IS NULL
    )
  );
