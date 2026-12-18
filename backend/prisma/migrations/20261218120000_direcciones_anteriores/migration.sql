-- Direcciones anteriores del slug de cada negocio (cambio pagina-publica-negocio, NEG-025).
-- Aditiva: no crea filas ni toca negocios, complejos, canchas ni reservas.
--
-- Reversa manual:
--   DROP TABLE "negocio_direcciones_anteriores";
--   DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261218120000_direcciones_anteriores';
-- o una migración nueva que borre la tabla.

-- CreateTable
CREATE TABLE "negocio_direcciones_anteriores" (
    "id" UUID NOT NULL,
    "negocio_id" UUID NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "negocio_direcciones_anteriores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "negocio_direcciones_anteriores_slug_key" ON "negocio_direcciones_anteriores"("slug");

-- CreateIndex
CREATE INDEX "negocio_direcciones_anteriores_negocio_id_created_at_idx" ON "negocio_direcciones_anteriores"("negocio_id", "created_at");

-- AddForeignKey
ALTER TABLE "negocio_direcciones_anteriores" ADD CONSTRAINT "negocio_direcciones_anteriores_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
