-- Personal de operación autenticado por un emisor externo (rutas /admin) y adjudicador de disputas.
-- Aditiva: tabla nueva y columna nullable en payment_disputes.

-- CreateEnum
CREATE TYPE "StaffMemberStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- AlterTable
ALTER TABLE "payment_disputes" ADD COLUMN     "adjudicated_by_staff_id" INTEGER;

-- CreateTable
CREATE TABLE "staff_members" (
    "id" SERIAL NOT NULL,
    "reference_id" TEXT NOT NULL,
    "guardian_sub" TEXT NOT NULL,
    "email" TEXT,
    "display_name" TEXT,
    "status" "StaffMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_seen_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "last_changed_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "last_changed_by" TEXT,
    "changed_reason" TEXT,
    "checksum" TEXT,
    "change_signature" TEXT,

    CONSTRAINT "staff_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_members_reference_id_key" ON "staff_members"("reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_members_guardian_sub_key" ON "staff_members"("guardian_sub");

-- AddForeignKey
ALTER TABLE "payment_disputes" ADD CONSTRAINT "payment_disputes_adjudicated_by_staff_id_fkey" FOREIGN KEY ("adjudicated_by_staff_id") REFERENCES "staff_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Re-adjunta los triggers de auditoría genéricos: "staff_members" califica (id + created_by +
-- change_signature) — ver fn_attach_audit_triggers().
SELECT fn_attach_audit_triggers();
