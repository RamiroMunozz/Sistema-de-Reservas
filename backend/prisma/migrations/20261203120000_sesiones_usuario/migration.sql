-- CreateTable
CREATE TABLE "sesiones_usuario" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "vence_en" TIMESTAMPTZ NOT NULL,
    "revocada_en" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesiones_usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tokens_refresco" (
    "id" UUID NOT NULL,
    "sesion_id" UUID NOT NULL,
    "padre_id" UUID,
    "hash_token" CHAR(64) NOT NULL,
    "usado_en" TIMESTAMPTZ,
    "invalidado_en" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tokens_refresco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sesiones_usuario_usuario_id_idx" ON "sesiones_usuario"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "tokens_refresco_hash_token_key" ON "tokens_refresco"("hash_token");

-- CreateIndex
CREATE INDEX "tokens_refresco_sesion_id_idx" ON "tokens_refresco"("sesion_id");

-- CreateIndex
CREATE INDEX "tokens_refresco_padre_id_idx" ON "tokens_refresco"("padre_id");

-- AddForeignKey
ALTER TABLE "sesiones_usuario" ADD CONSTRAINT "sesiones_usuario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens_refresco" ADD CONSTRAINT "tokens_refresco_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesiones_usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens_refresco" ADD CONSTRAINT "tokens_refresco_padre_id_fkey" FOREIGN KEY ("padre_id") REFERENCES "tokens_refresco"("id") ON DELETE SET NULL ON UPDATE CASCADE;

