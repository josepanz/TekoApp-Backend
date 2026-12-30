import { Test, TestingModule } from '@nestjs/testing';
import { CredentialsRepository } from './credentials.repository';
import { PrismaDatasource } from '@core/database/services/prisma.service';

// ─── Mocks de Prisma (cliente extendido + transacción) ────────────────────────

const mockTxUpdateMany = jest.fn();
const mockTxCreate = jest.fn();
const mockTxFindUniqueOrThrow = jest.fn();
const mockTxUpdate = jest.fn();
const mockFindFirst = jest.fn();
const mockFindMany = jest.fn();
const mockUpdate = jest.fn();
const mockTxSessionUpdateMany = jest.fn();

const mockTx = {
  userCredentials: {
    updateMany: mockTxUpdateMany,
    create: mockTxCreate,
    findUniqueOrThrow: mockTxFindUniqueOrThrow,
    update: mockTxUpdate,
  },
  userSession: {
    updateMany: mockTxSessionUpdateMany,
  },
};

// Ejecuta el callback de la transacción con el tx mockeado.
const mockTransaction = jest.fn((cb: (tx: typeof mockTx) => unknown) =>
  cb(mockTx),
);

describe('CredentialsRepository', () => {
  let repository: CredentialsRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CredentialsRepository,
        {
          provide: PrismaDatasource,
          useValue: {
            extended: {
              $transaction: mockTransaction,
              userCredentials: {
                findFirst: mockFindFirst,
                findMany: mockFindMany,
                update: mockUpdate,
              },
            },
          },
        },
      ],
    }).compile();

    repository = module.get<CredentialsRepository>(CredentialsRepository);
  });

  afterEach(() => jest.clearAllMocks());

  describe('rotatePassword', () => {
    it('debe desactivar las credenciales activas e insertar una nueva fila activa dentro de una transacción', async () => {
      // Arrange
      const created = { id: 99, userId: 10, isActive: true };
      mockTxUpdateMany.mockResolvedValue({ count: 1 });
      mockTxCreate.mockResolvedValue(created);

      // Act
      const result = await repository.rotatePassword(
        10,
        'new_hash',
        null,
        'PASSWORD_CHANGED',
      );

      // Assert
      expect(mockTransaction).toHaveBeenCalledTimes(1);
      expect(mockTxUpdateMany).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true },
        data: { isActive: false },
      });
      expect(mockTxCreate).toHaveBeenCalledWith({
        data: {
          userId: 10,
          passwordHash: 'new_hash',
          attempts: 0,
          isActive: true,
          expiredAt: null,
        },
      });
      expect(result).toBe(created);
    });

    it('debe insertar la nueva fila con el expiredAt recibido cuando se pasa una fecha', async () => {
      // Arrange
      const expiredAt = new Date('2030-01-01T00:00:00.000Z');
      const created = { id: 100, userId: 10, isActive: true, expiredAt };
      mockTxUpdateMany.mockResolvedValue({ count: 1 });
      mockTxCreate.mockResolvedValue(created);

      // Act
      const result = await repository.rotatePassword(
        10,
        'new_hash',
        expiredAt,
        'PASSWORD_RESET',
      );

      // Assert
      expect(mockTxCreate).toHaveBeenCalledWith({
        data: {
          userId: 10,
          passwordHash: 'new_hash',
          attempts: 0,
          isActive: true,
          expiredAt,
        },
      });
      expect(result).toBe(created);
    });
  });

  describe('rotatePassword: sesiones', () => {
    it.each(['PASSWORD_CHANGED', 'PASSWORD_RESET'] as const)(
      'revoca todas las sesiones vigentes en la misma transacción (%s)',
      async (reason) => {
        await repository.rotatePassword(10, 'new_hash', null, reason);

        expect(mockTxSessionUpdateMany).toHaveBeenCalledWith({
          where: { userId: 10, revokedAt: null },
          data: { revokedAt: expect.any(Date) as Date, revokedReason: reason },
        });
      },
    );

    it('si no puede revocar las sesiones, falla todo el cambio', async () => {
      mockTxSessionUpdateMany.mockRejectedValueOnce(new Error('db'));

      await expect(
        repository.rotatePassword(10, 'new_hash', null, 'PASSWORD_RESET'),
      ).rejects.toThrow('db');
    });
  });

  describe('findRecentByUserId', () => {
    it('debe devolver las últimas N credenciales del usuario (activas e inactivas) ordenadas por fecha desc', async () => {
      // Arrange
      const credenciales = [
        { id: 3, userId: 10, isActive: true },
        { id: 2, userId: 10, isActive: false },
      ];
      mockFindMany.mockResolvedValue(credenciales);

      // Act
      const result = await repository.findRecentByUserId(10, 5);

      // Assert
      expect(result).toBe(credenciales);
      expect(mockFindMany).toHaveBeenCalledWith({
        where: { userId: 10 },
        orderBy: { createdAt: 'desc' },
        take: 5,
      });
    });
  });

  describe('findByUserId', () => {
    it('debe buscar la credencial activa más reciente del usuario', async () => {
      // Arrange
      const credential = { id: 1, userId: 10, isActive: true };
      mockFindFirst.mockResolvedValue(credential);

      // Act
      const result = await repository.findByUserId(10);

      // Assert
      expect(result).toBe(credential);
      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('registerFailedAttempt', () => {
    const NOW = new Date('2026-12-20T12:00:00.000Z');
    const durationMs = (lockCount: number): number => lockCount * 5 * 60_000;

    it('debe sumar el intento y no bloquear mientras no llegue al umbral', async () => {
      // Arrange
      mockTxUpdateMany.mockResolvedValue({ count: 1 });
      mockTxFindUniqueOrThrow.mockResolvedValue({
        attempts: 3,
        lockCount: 0,
        lockedUntil: null,
      });

      // Act
      const result = await repository.registerFailedAttempt(
        1,
        4,
        durationMs,
        NOW,
      );

      // Assert
      expect(result).toEqual({ lockedUntil: null, newlyLocked: false });
      expect(mockTxUpdate).not.toHaveBeenCalled();
    });

    it('debe fijar lockedUntil, subir lockCount y reiniciar attempts al llegar al umbral', async () => {
      // Arrange
      mockTxUpdateMany.mockResolvedValue({ count: 1 });
      mockTxFindUniqueOrThrow.mockResolvedValue({
        attempts: 4,
        lockCount: 1,
        lockedUntil: null,
      });

      // Act
      const result = await repository.registerFailedAttempt(
        1,
        4,
        durationMs,
        NOW,
      );

      // Assert
      const expected = new Date(NOW.getTime() + 10 * 60_000);
      expect(result).toEqual({ lockedUntil: expected, newlyLocked: true });
      expect(mockTxUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { attempts: 0, lockCount: 2, lockedUntil: expected },
      });
    });

    it('debe condicionar el incremento a que no haya un bloqueo vigente', async () => {
      // Arrange
      mockTxUpdateMany.mockResolvedValue({ count: 1 });
      mockTxFindUniqueOrThrow.mockResolvedValue({
        attempts: 1,
        lockCount: 0,
        lockedUntil: null,
      });

      // Act
      await repository.registerFailedAttempt(1, 4, durationMs, NOW);

      // Assert
      expect(mockTxUpdateMany).toHaveBeenCalledWith({
        where: {
          id: 1,
          OR: [{ lockedUntil: null }, { lockedUntil: { lte: NOW } }],
        },
        data: { attempts: { increment: 1 } },
      });
    });

    it('no debe contar el intento ni renovar el bloqueo cuando ya hay uno vigente', async () => {
      // Arrange
      const lockedUntil = new Date(NOW.getTime() + 60_000);
      mockTxUpdateMany.mockResolvedValue({ count: 0 });
      mockTxFindUniqueOrThrow.mockResolvedValue({
        attempts: 0,
        lockCount: 1,
        lockedUntil,
      });

      // Act
      const result = await repository.registerFailedAttempt(
        1,
        4,
        durationMs,
        NOW,
      );

      // Assert
      expect(result).toEqual({ lockedUntil, newlyLocked: false });
      expect(mockTxUpdate).not.toHaveBeenCalled();
    });
  });

  describe('clearLockout', () => {
    it('debe poner attempts y lockCount en 0 y lockedUntil en null', async () => {
      // Arrange
      mockUpdate.mockResolvedValue({});

      // Act
      await repository.clearLockout(7);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { attempts: 0, lockedUntil: null, lockCount: 0 },
      });
    });
  });
});
