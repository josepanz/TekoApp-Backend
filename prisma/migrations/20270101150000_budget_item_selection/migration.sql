-- H-06: ítems de presupuesto obligatorios/opcionales/alternativos y presupuestos adicionales
-- post-aceptación. Aditiva: los ítems existentes quedan REQUIRED y seleccionados, las opciones
-- existentes quedan PROPOSAL (mismo total y comportamiento que antes).

-- CreateEnum
CREATE TYPE "BudgetLineItemSelectionType" AS ENUM ('REQUIRED', 'OPTIONAL', 'ALTERNATIVE');

-- CreateEnum
CREATE TYPE "BudgetOptionKind" AS ENUM ('PROPOSAL', 'ADDITIONAL');

-- CreateEnum
CREATE TYPE "AdditionalBudgetStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- AlterTable
ALTER TABLE "budget_options" ADD COLUMN     "additional_status" "AdditionalBudgetStatus",
ADD COLUMN     "kind" "BudgetOptionKind" NOT NULL DEFAULT 'PROPOSAL',
ADD COLUMN     "service_id" INTEGER,
ALTER COLUMN "service_request_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "budget_line_items" ADD COLUMN     "alternative_group" VARCHAR(50),
ADD COLUMN     "is_selected" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "selection_type" "BudgetLineItemSelectionType" NOT NULL DEFAULT 'REQUIRED';

-- CreateIndex
CREATE INDEX "budget_options_service_id_kind_idx" ON "budget_options"("service_id", "kind");

-- AddForeignKey
ALTER TABLE "budget_options" ADD CONSTRAINT "budget_options_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integridad por tipo: una PROPOSAL cuelga de una propuesta; una ADDITIONAL, del servicio y con estado.
ALTER TABLE "budget_options" ADD CONSTRAINT "budget_options_kind_owner_check" CHECK (
  ("kind" = 'PROPOSAL' AND "service_request_id" IS NOT NULL AND "additional_status" IS NULL)
  OR ("kind" = 'ADDITIONAL' AND "service_id" IS NOT NULL AND "additional_status" IS NOT NULL)
);

-- Un ítem ALTERNATIVE siempre tiene grupo; los demás nunca.
ALTER TABLE "budget_line_items" ADD CONSTRAINT "budget_line_items_alternative_group_check" CHECK (
  ("selection_type" = 'ALTERNATIVE' AND "alternative_group" IS NOT NULL)
  OR ("selection_type" <> 'ALTERNATIVE' AND "alternative_group" IS NULL)
);
