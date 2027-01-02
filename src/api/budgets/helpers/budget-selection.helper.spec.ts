import { BadRequestException } from '@nestjs/common';
import { BudgetLineItemSelectionType as T } from '@prisma/client';
import {
  assertValidItemStructure,
  computePriceRange,
  defaultSelectionFlags,
  resolveSelection,
} from './budget-selection.helper';

const items = [
  {
    referenceId: 'base',
    selectionType: T.REQUIRED,
    alternativeGroup: null,
    subtotal: 100,
  },
  {
    referenceId: 'eco',
    selectionType: T.ALTERNATIVE,
    alternativeGroup: 'r',
    subtotal: 20,
  },
  {
    referenceId: 'prem',
    selectionType: T.ALTERNATIVE,
    alternativeGroup: 'r',
    subtotal: 80,
  },
  {
    referenceId: 'extra',
    selectionType: T.OPTIONAL,
    alternativeGroup: null,
    subtotal: 30.555,
  },
];

describe('budget-selection.helper (H-06)', () => {
  it('resolveSelection incluye obligatorios siempre y redondea el total', () => {
    // Arrange
    const selected = ['prem', 'extra'];

    // Act
    const result = resolveSelection(items, selected);

    // Assert
    expect(result.totalPrice).toBe(210.56);
    expect([...result.selectedReferenceIds].sort()).toEqual(
      ['base', 'extra', 'prem'].sort(),
    );
  });

  it('resolveSelection sin lista solo vale si no hay grupos de alternativas', () => {
    // Arrange
    const sinGrupos = items.filter((i) => i.selectionType !== T.ALTERNATIVE);

    // Act
    const result = resolveSelection(sinGrupos, undefined);

    // Assert
    expect(result.totalPrice).toBe(100);
    expect(() => resolveSelection(items, undefined)).toThrow(
      BadRequestException,
    );
  });

  it('defaultSelectionFlags marca obligatorios y la primera alternativa', () => {
    // Act
    const flags = defaultSelectionFlags(items);

    // Assert
    expect(flags).toEqual([true, true, false, false]);
  });

  it('assertValidItemStructure exige grupo en las alternativas', () => {
    // Act & Assert
    expect(() =>
      assertValidItemStructure([
        { selectionType: T.REQUIRED, alternativeGroup: null },
        { selectionType: T.ALTERNATIVE, alternativeGroup: null },
      ]),
    ).toThrow(BadRequestException);
  });

  it('computePriceRange devuelve el mínimo y el máximo posibles', () => {
    // Act
    const range = computePriceRange(items);

    // Assert
    expect(range).toEqual({ minTotalPrice: 120, maxTotalPrice: 210.56 });
  });
});
