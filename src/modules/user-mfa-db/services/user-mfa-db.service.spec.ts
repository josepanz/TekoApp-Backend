import { Test, TestingModule } from '@nestjs/testing';

import { PrismaDatasource } from '@core/database/services/prisma.service';
import { UserMfaDbService } from './user-mfa-db.service';

const mockFindUnique = jest.fn();
const mockCreate = jest.fn();
const mockUpdateMany = jest.fn();
const mockDeleteMany = jest.fn();
const mockCodeCount = jest.fn();
const mockCodeUpdateMany = jest.fn();
const mockCodeDeleteMany = jest.fn();
const mockCodeCreateMany = jest.fn();
const mockTransaction = jest.fn();
const mockSessionUpdateMany = jest.fn();

const client = {
  userMfa: {
    findUnique: mockFindUnique,
    create: mockCreate,
    updateMany: mockUpdateMany,
    deleteMany: mockDeleteMany,
  },
  userMfaRecoveryCode: {
    count: mockCodeCount,
    updateMany: mockCodeUpdateMany,
    deleteMany: mockCodeDeleteMany,
    createMany: mockCodeCreateMany,
  },
  userSession: { updateMany: mockSessionUpdateMany },
};

describe('UserMfaDbService', () => {
  let service: UserMfaDbService;

  beforeEach(async () => {
    mockTransaction.mockImplementation((run: (tx: typeof client) => unknown) =>
      run(client),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserMfaDbService,
        {
          provide: PrismaDatasource,
          useValue: {
            extended: { ...client, $transaction: mockTransaction },
          },
        },
      ],
    }).compile();
    service = module.get(UserMfaDbService);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe buscar el MFA por usuario y contar solo los códigos sin usar', async () => {
    mockFindUnique.mockResolvedValue({ id: 1 });
    mockCodeCount.mockResolvedValue(7);

    await expect(service.findByUserId(10)).resolves.toEqual({ id: 1 });
    await expect(service.countUnusedRecoveryCodes(1)).resolves.toBe(7);
    expect(mockCodeCount).toHaveBeenCalledWith({
      where: { mfaId: 1, usedAt: null },
    });
  });

  it('debe reemplazar el secreto de un alta pendiente', async () => {
    mockUpdateMany.mockResolvedValue({ count: 1 });

    await expect(service.savePending(10, 'enc')).resolves.toBe(true);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { userId: 10, enabledAt: null },
      data: { secretEncrypted: 'enc', lastUsedStep: null },
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('debe crear el alta cuando el usuario no tiene MFA y no tocar uno activo', async () => {
    mockUpdateMany.mockResolvedValue({ count: 0 });
    mockFindUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 });

    await expect(service.savePending(10, 'enc')).resolves.toBe(true);
    await expect(service.savePending(10, 'enc')).resolves.toBe(false);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('debe reintentar cuando otra alta simultánea creó la fila', async () => {
    mockUpdateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockRejectedValueOnce({ code: 'P2002' });

    await expect(service.savePending(10, 'enc')).resolves.toBe(true);
  });

  it('debe propagar los errores que no sean de unicidad', async () => {
    mockUpdateMany.mockRejectedValue(new Error('db caída'));

    await expect(service.savePending(10, 'enc')).rejects.toThrow('db caída');
  });

  it('debe activar el MFA y guardar los códigos en la misma transacción', async () => {
    mockUpdateMany.mockResolvedValue({ count: 1 });

    const enabled = await service.enable({
      mfaId: 1,
      secretEncrypted: 'enc',
      step: 5,
      codeHashes: ['h1', 'h2'],
    });

    expect(enabled).toBe(true);
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(mockCodeCreateMany).toHaveBeenCalledWith({
      data: [
        { mfaId: 1, codeHash: 'h1' },
        { mfaId: 1, codeHash: 'h2' },
      ],
    });
  });

  it('no debe guardar códigos si el alta ya no está pendiente', async () => {
    mockUpdateMany.mockResolvedValue({ count: 0 });

    const enabled = await service.enable({
      mfaId: 1,
      secretEncrypted: 'enc',
      step: 5,
      codeHashes: ['h1'],
    });

    expect(enabled).toBe(false);
    expect(mockCodeCreateMany).not.toHaveBeenCalled();
  });

  it('debe reemplazar los códigos de recuperación anteriores', async () => {
    await service.replaceRecoveryCodes(1, ['h3']);

    expect(mockCodeDeleteMany).toHaveBeenCalledWith({ where: { mfaId: 1 } });
    expect(mockCodeCreateMany).toHaveBeenCalledWith({
      data: [{ mfaId: 1, codeHash: 'h3' }],
    });
  });

  it('debe avanzar el paso TOTP solo si es posterior al último usado', async () => {
    mockUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(service.advanceStep(1, 9)).resolves.toBe(true);
    await expect(service.advanceStep(1, 9)).resolves.toBe(false);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 1,
        OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: 9 } }],
      },
      data: { lastUsedStep: 9 },
    });
  });

  it('debe consumir un código de recuperación una sola vez y dejar quién lo usó', async () => {
    mockCodeUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(
      service.consumeRecoveryCode(1, ['h'], 'a@b.com'),
    ).resolves.toBe(true);
    await expect(
      service.consumeRecoveryCode(1, ['h'], 'a@b.com'),
    ).resolves.toBe(false);
    expect(mockCodeUpdateMany).toHaveBeenCalledWith({
      where: { mfaId: 1, codeHash: { in: ['h'] }, usedAt: null },
      data: {
        usedAt: expect.any(Date) as Date,
        lastChangedBy: 'a@b.com',
        changedReason: 'MFA_RECOVERY_CODE_USED',
      },
    });
  });

  it('debe borrar los códigos y el MFA juntos', async () => {
    await service.delete(1);

    expect(mockCodeDeleteMany).toHaveBeenCalledWith({ where: { mfaId: 1 } });
    expect(mockDeleteMany).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(mockTransaction).toHaveBeenCalledTimes(1);
  });

  it('debe restablecer por soporte: motivo en la fila, baja y cierre de sesiones en una transacción', async () => {
    mockSessionUpdateMany.mockResolvedValue({ count: 3 });

    await expect(
      service.supportReset({
        mfaId: 1,
        userId: 10,
        actor: 'staff-ref',
        reason: 'motivo',
      }),
    ).resolves.toBe(3);

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { changedReason: 'motivo', lastChangedBy: 'staff-ref' },
    });
    expect(mockDeleteMany).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(mockSessionUpdateMany).toHaveBeenCalledWith({
      where: { userId: 10, revokedAt: null },
      data: {
        revokedAt: expect.any(Date) as Date,
        revokedReason: 'ADMIN',
        lastChangedBy: 'staff-ref',
      },
    });
    expect(mockTransaction).toHaveBeenCalledTimes(1);
  });
});
