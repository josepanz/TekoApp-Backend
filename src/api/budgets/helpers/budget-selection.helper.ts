import { BadRequestException } from '@nestjs/common';
import { BudgetLineItemSelectionType } from '@prisma/client';
import { t } from '@common/i18n/i18n.helper';

/**
 * H-06: reglas de selección de ítems de un presupuesto.
 * - REQUIRED: siempre incluido.
 * - OPTIONAL: el cliente decide (por defecto fuera del total inicial).
 * - ALTERNATIVE: el cliente elige exactamente uno por `alternativeGroup` (por defecto, el primero).
 * El total siempre lo calcula el servidor a partir de los subtotales guardados.
 */

export interface SelectableItemShape {
  selectionType: BudgetLineItemSelectionType;
  alternativeGroup: string | null;
}

export interface SelectableItem extends SelectableItemShape {
  referenceId: string;
  subtotal: number;
}

export interface ResolvedSelection {
  selectedReferenceIds: Set<string>;
  totalPrice: number;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function invalid(errorCode: string, key: string, details?: object): never {
  throw new BadRequestException({
    message: t(`budgets.${key}`),
    errorCode,
    ...(details ? { details } : {}),
  });
}

/** Normaliza el grupo: solo ALTERNATIVE lo lleva; se compara sin espacios sobrantes. */
export function normalizeGroup(
  selectionType: BudgetLineItemSelectionType,
  alternativeGroup: string | null | undefined,
): string | null {
  if (selectionType !== BudgetLineItemSelectionType.ALTERNATIVE) return null;
  const trimmed = alternativeGroup?.trim();
  return trimmed ? trimmed : null;
}

/** Valida la forma de los ítems de un presupuesto al armarlo (lo hace el profesional). */
export function assertValidItemStructure(items: SelectableItemShape[]): void {
  const groupSizes = new Map<string, number>();
  for (const item of items) {
    if (item.selectionType === BudgetLineItemSelectionType.ALTERNATIVE) {
      if (!item.alternativeGroup) {
        invalid(
          'BUDGET_ALTERNATIVE_GROUP_REQUIRED',
          'ALTERNATIVE_GROUP_REQUIRED',
        );
      }
      groupSizes.set(
        item.alternativeGroup,
        (groupSizes.get(item.alternativeGroup) ?? 0) + 1,
      );
    }
  }
  for (const [group, size] of groupSizes) {
    if (size < 2) {
      invalid(
        'BUDGET_ALTERNATIVE_GROUP_TOO_SMALL',
        'ALTERNATIVE_GROUP_TOO_SMALL',
        {
          group,
        },
      );
    }
  }
  const hasMandatoryPart = items.some(
    (item) => item.selectionType !== BudgetLineItemSelectionType.OPTIONAL,
  );
  if (!hasMandatoryPart) {
    invalid('BUDGET_ONLY_OPTIONAL_ITEMS', 'ONLY_OPTIONAL_ITEMS');
  }
}

/** Selección por defecto: obligatorios + la primera alternativa de cada grupo; opcionales fuera. */
export function defaultSelectionFlags(items: SelectableItemShape[]): boolean[] {
  const seenGroups = new Set<string>();
  return items.map((item) => {
    if (item.selectionType === BudgetLineItemSelectionType.REQUIRED)
      return true;
    if (item.selectionType === BudgetLineItemSelectionType.OPTIONAL)
      return false;
    if (seenGroups.has(item.alternativeGroup)) return false;
    seenGroups.add(item.alternativeGroup);
    return true;
  });
}

/**
 * Resuelve la selección del cliente. `selectedReferenceIds` lista los opcionales y las
 * alternativas elegidas (los obligatorios pueden venir o no: siempre se incluyen). Sin lista,
 * solo es válido si el presupuesto no tiene grupos de alternativas (compatibilidad con clientes
 * anteriores): se toman los obligatorios.
 */
export function resolveSelection(
  items: SelectableItem[],
  selectedReferenceIds: string[] | undefined,
): ResolvedSelection {
  const requested = new Set(selectedReferenceIds ?? []);
  const known = new Set(items.map((item) => item.referenceId));
  for (const ref of requested) {
    if (!known.has(ref)) {
      invalid('BUDGET_SELECTION_UNKNOWN_ITEM', 'SELECTION_UNKNOWN_ITEM');
    }
  }

  const selected = new Set<string>();
  const chosenPerGroup = new Map<string, number>();
  const groups = new Set<string>();
  for (const item of items) {
    if (item.selectionType === BudgetLineItemSelectionType.REQUIRED) {
      selected.add(item.referenceId);
      continue;
    }
    if (item.selectionType === BudgetLineItemSelectionType.ALTERNATIVE) {
      groups.add(item.alternativeGroup);
      if (requested.has(item.referenceId)) {
        chosenPerGroup.set(
          item.alternativeGroup,
          (chosenPerGroup.get(item.alternativeGroup) ?? 0) + 1,
        );
        selected.add(item.referenceId);
      }
      continue;
    }
    if (requested.has(item.referenceId)) selected.add(item.referenceId);
  }

  for (const group of groups) {
    const count = chosenPerGroup.get(group) ?? 0;
    if (count === 0) {
      invalid(
        'BUDGET_SELECTION_MISSING_ALTERNATIVE',
        'SELECTION_MISSING_ALTERNATIVE',
        {
          group,
        },
      );
    }
    if (count > 1) {
      invalid(
        'BUDGET_SELECTION_MULTIPLE_ALTERNATIVES',
        'SELECTION_MULTIPLE_ALTERNATIVES',
        { group },
      );
    }
  }

  const totalPrice = roundCurrency(
    items
      .filter((item) => selected.has(item.referenceId))
      .reduce((sum, item) => sum + item.subtotal, 0),
  );
  return { selectedReferenceIds: selected, totalPrice };
}

/** Rango posible del total (sin opcionales / con todos los opcionales y la alternativa más cara). */
export function computePriceRange(
  items: {
    selectionType: BudgetLineItemSelectionType;
    alternativeGroup: string | null;
    subtotal: number;
  }[],
): { minTotalPrice: number; maxTotalPrice: number } {
  let min = 0;
  let max = 0;
  const groupMin = new Map<string, number>();
  const groupMax = new Map<string, number>();
  for (const item of items) {
    if (item.selectionType === BudgetLineItemSelectionType.REQUIRED) {
      min += item.subtotal;
      max += item.subtotal;
    } else if (item.selectionType === BudgetLineItemSelectionType.OPTIONAL) {
      max += item.subtotal;
    } else {
      const g = item.alternativeGroup ?? '';
      groupMin.set(g, Math.min(groupMin.get(g) ?? Infinity, item.subtotal));
      groupMax.set(g, Math.max(groupMax.get(g) ?? -Infinity, item.subtotal));
    }
  }
  for (const value of groupMin.values()) min += value;
  for (const value of groupMax.values()) max += value;
  return {
    minTotalPrice: roundCurrency(min),
    maxTotalPrice: roundCurrency(max),
  };
}
