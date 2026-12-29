-- Solicitudes de reembolso: el pagador solicita, staff aprueba o rechaza. Migración aditiva.
-- CreateEnum
CREATE TYPE "RefundRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "refund_requests" (
    "id" SERIAL NOT NULL,
    "reference_id" TEXT NOT NULL,
    "payment_id" INTEGER NOT NULL,
    "requested_by_user_id" INTEGER NOT NULL,
    "amount" DECIMAL(10,2),
    "reason" TEXT NOT NULL,
    "status" "RefundRequestStatus" NOT NULL DEFAULT 'PENDING',
    "decision_reason" TEXT,
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "refund_transaction_ref" TEXT,
    "processing_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "last_changed_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "last_changed_by" TEXT,
    "changed_reason" TEXT,
    "checksum" TEXT,
    "change_signature" TEXT,

    CONSTRAINT "refund_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "refund_requests_reference_id_key" ON "refund_requests"("reference_id");

-- CreateIndex
CREATE INDEX "refund_requests_payment_id_idx" ON "refund_requests"("payment_id");

-- CreateIndex
CREATE INDEX "refund_requests_requested_by_user_id_idx" ON "refund_requests"("requested_by_user_id");

-- CreateIndex
CREATE INDEX "refund_requests_status_idx" ON "refund_requests"("status");

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Como mucho una solicitud PENDING por pago (índice parcial: Prisma no lo expresa en el schema).
CREATE UNIQUE INDEX "refund_requests_one_pending_per_payment" ON "refund_requests"("payment_id") WHERE "status" = 'PENDING';

-- Re-adjunta los triggers de auditoría genéricos (la tabla nueva califica).
SELECT fn_attach_audit_triggers();
