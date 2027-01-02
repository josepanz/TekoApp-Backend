import { BudgetOptionWithLineItems } from '@modules/budgets-db/services/budgets-db.service';
import { BudgetLineItemResponseDTO } from '../dtos/response/budget-line-item.response.dto';
import { BudgetOptionResponseDTO } from '../dtos/response/budget-option.response.dto';
import { computePriceRange } from './budget-selection.helper';

/** `catalogItemId` (FK interna) nunca se expone — se reemplaza por el referenceId del catálogo. */
export function mapLineItemToResponse(
  item: BudgetOptionWithLineItems['lineItems'][number],
): BudgetLineItemResponseDTO {
  const rest: Record<string, unknown> = { ...item };
  delete rest.catalogItem;
  delete rest.catalogItemId;
  delete rest.budgetOptionId;
  rest.catalogItemReferenceId = item.catalogItem?.referenceId ?? null;
  return rest as unknown as BudgetLineItemResponseDTO;
}

export function mapOptionToResponse(
  option: BudgetOptionWithLineItems,
): BudgetOptionResponseDTO {
  const rest: Record<string, unknown> = { ...option };
  // `serviceId` (FK interna, solo en adicionales) no se expone.
  delete rest.serviceId;
  rest.lineItems = option.lineItems.map(mapLineItemToResponse);
  Object.assign(
    rest,
    computePriceRange(
      option.lineItems.map((item) => ({
        selectionType: item.selectionType,
        alternativeGroup: item.alternativeGroup,
        subtotal: Number(item.subtotal),
      })),
    ),
  );
  return rest as unknown as BudgetOptionResponseDTO;
}

export function mapOptionsToResponse(
  options: BudgetOptionWithLineItems[],
): BudgetOptionResponseDTO[] {
  return options.map(mapOptionToResponse);
}
