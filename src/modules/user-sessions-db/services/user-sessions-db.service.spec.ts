/**
 * Suite: UserSessionsDbService (persistencia de sesiones)
 * Casos: CP-BE-SES-013 (ver test/qa/casos/CP-SES.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Prisma mockeado
 * Trazabilidad: AUTH-1
 */
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { UserSessionsDbService } from './user-sessions-db.service';

const mockCreate = jest.fn();
const mockFindUnique = jest.fn();
const mockUpdateMany = jest.fn();
const mockTransaction = jest.fn((cb: (tx: unknown) => unknown) =>
  cb({ userSession: { updateMany: mockUpdateMany } }),
);

describe('UserSessionsDbService', () => {
  const service = new UserSessionsDbService({
    extended: {
      $transaction: mockTransaction,
      userSession: {
        create: mockCreate,
        findUnique: mockFindUnique,
        updateMany: mockUpdateMany,
      },
    },
  } as unknown as PrismaDatasource);

  afterEach(() => jest.clearAllMocks());

  it('crea la sesión con los datos recibidos', async () => {
    const data = {
      userId: 1,
      familyId: 'fam',
      currentTokenHash: 'h',
      expiresAt: new Date(),
    };

    await service.create(data);

    expect(mockCreate).toHaveBeenCalledWith({ data });
  });

  it('busca la sesión por familia', async () => {
    await service.findByFamilyId('fam');

    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { familyId: 'fam' },
    });
  });

  it.each([
    [1, true],
    [0, false],
  ])(
    'rota solo si el hash vigente no cambió (filas: %i)',
    async (count, rotated) => {
      mockUpdateMany.mockResolvedValue({ count });

      await expect(
        service.rotate({ id: 3, expectedHash: 'viejo', newHash: 'nuevo' }),
      ).resolves.toBe(rotated);
      expect(mockTransaction).toHaveBeenCalledTimes(1);
      expect(mockUpdateMany).toHaveBeenCalledWith({
        where: {
          id: 3,
          currentTokenHash: 'viejo',
          revokedAt: null,
          expiresAt: { gt: expect.any(Date) as Date },
        },
        data: {
          currentTokenHash: 'nuevo',
          previousTokenHash: 'viejo',
          rotatedAt: expect.any(Date) as Date,
          lastUsedAt: expect.any(Date) as Date,
        },
      });
    },
  );

  it('revoca la familia sin pisar una revocación previa', async () => {
    await service.revokeByFamilyId('fam', 'LOGOUT');

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { familyId: 'fam', revokedAt: null },
      data: {
        revokedAt: expect.any(Date) as Date,
        revokedReason: 'LOGOUT',
      },
    });
  });
});
