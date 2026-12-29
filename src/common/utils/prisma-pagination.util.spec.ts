import { PrismaPaginationUtil } from './prisma-pagination.util';
import type { PrismaModelDelegate } from '@common/interfaces/prisma-pagination.interface';

const mockFindMany = jest.fn();
const mockCount = jest.fn();

const model = {
  findMany: mockFindMany,
  count: mockCount,
} as unknown as PrismaModelDelegate;

const orderByUsed = (): unknown =>
  (mockFindMany.mock.calls as Array<[{ orderBy: unknown }]>)[0][0].orderBy;

describe('PrismaPaginationUtil - ordenamiento', () => {
  beforeEach(() => {
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe ordenar por el campo pedido cuando es un identificador simple', async () => {
    // Arrange
    const query = { orderBy: 'amount:asc' };

    // Act
    await PrismaPaginationUtil.paginate(model, query);

    // Assert
    expect(orderByUsed()).toEqual({ amount: 'asc' });
  });

  it('debe traducir el campo con el mapeo configurado', async () => {
    // Arrange
    const query = { orderBy: 'status:desc' };

    // Act
    await PrismaPaginationUtil.paginate(model, query, {
      fieldMapping: { status: 'active' },
    });

    // Assert
    expect(orderByUsed()).toEqual({ active: 'desc' });
  });

  it.each(['__proto__', 'constructor', 'prototype', 'a b', 'x;drop'])(
    'debe ignorar el campo %s y usar el orden por defecto',
    async (field) => {
      // Arrange
      const query = { orderBy: `${field}:asc` };

      // Act
      await PrismaPaginationUtil.paginate(model, query, {
        defaultOrderByField: 'createdAt',
      });

      // Assert
      expect(orderByUsed()).toEqual({ createdAt: 'desc' });
    },
  );
});
