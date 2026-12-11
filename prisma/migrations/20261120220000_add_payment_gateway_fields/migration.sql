-- Pasarela de pagos agnóstica (aditiva: columnas nulas, no toca filas existentes)
ALTER TABLE "payments" ADD COLUMN     "gateway_provider" VARCHAR(30),
ADD COLUMN     "gateway_session_id" VARCHAR(255),
ADD COLUMN     "gateway_session_expires_at" TIMESTAMP(3),
ADD COLUMN     "gateway_operation_number" VARCHAR(255);

-- CreateIndex
CREATE INDEX "payments_gateway_session_id_idx" ON "payments"("gateway_session_id");
