-- Conexión de Mercado Pago por negocio (cambio mercadopago-por-negocio, UT-1b).
-- Crea las tablas de la conexión y del state de OAuth. No crea filas: `principal` queda sin conexión.
-- No toca bookings_sin_solapamiento, bookings_horario_valido, users_un_dueno_por_negocio,
-- users_negocio_segun_rol ni el trigger bookings_negocio_coherente.

-- CreateEnum
CREATE TYPE "EstadoConexionMercadoPago" AS ENUM ('CONECTADA', 'REVOCADA', 'DESCONECTADA');

-- CreateTable
CREATE TABLE "conexiones_mercadopago" (
    "id" UUID NOT NULL,
    "negocio_id" UUID NOT NULL,
    "estado" "EstadoConexionMercadoPago" NOT NULL,
    "mp_user_id" VARCHAR(30) NOT NULL,
    "access_token_cifrado" TEXT,
    "refresh_token_cifrado" TEXT,
    "vence_en" TIMESTAMPTZ,
    "conectado_en" TIMESTAMPTZ NOT NULL,
    "renovado_en" TIMESTAMPTZ,
    "ultimo_error" VARCHAR(50),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "conexiones_mercadopago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estados_oauth_mercadopago" (
    "id" UUID NOT NULL,
    "hash_estado" CHAR(64) NOT NULL,
    "negocio_id" UUID NOT NULL,
    "vence_en" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "estados_oauth_mercadopago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "conexiones_mercadopago_negocio_id_key" ON "conexiones_mercadopago"("negocio_id");

-- CreateIndex
CREATE UNIQUE INDEX "estados_oauth_mercadopago_hash_estado_key" ON "estados_oauth_mercadopago"("hash_estado");

-- CreateIndex
CREATE INDEX "estados_oauth_mercadopago_vence_en_idx" ON "estados_oauth_mercadopago"("vence_en");

-- AddForeignKey
ALTER TABLE "conexiones_mercadopago" ADD CONSTRAINT "conexiones_mercadopago_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estados_oauth_mercadopago" ADD CONSTRAINT "estados_oauth_mercadopago_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Restricción manual (Prisma no la representa): solo la conexión CONECTADA tiene tokens y vencimiento.
ALTER TABLE "conexiones_mercadopago"
  ADD CONSTRAINT "conexiones_mercadopago_tokens_segun_estado"
  CHECK (("estado" = 'CONECTADA') = (
    "access_token_cifrado" IS NOT NULL AND
    "refresh_token_cifrado" IS NOT NULL AND
    "vence_en" IS NOT NULL));
