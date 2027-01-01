import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, ProfessionalStatus, UserStatus } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import {
  AccountDeletionDbService,
  UserDueForAnonymization,
} from './account-deletion-db.service';

const mockUsersUpdateMany = jest.fn();
const mockUsersFindMany = jest.fn();
const mockUsersFindUnique = jest.fn();
const mockUsersFindFirst = jest.fn();
const mockTransaction = jest.fn();

const mockCount = jest.fn();

const mockPrisma = {
  extended: {
    professionalDocuments: { count: mockCount },
    professionalPortfolioItems: { count: mockCount },
    contracts: { count: mockCount },
    serviceProgressEntries: { count: mockCount },
    services: { count: mockCount },
    paymentDisputes: { count: mockCount },
    users: {
      count: mockCount,
      updateMany: mockUsersUpdateMany,
      findMany: mockUsersFindMany,
      findUnique: mockUsersFindUnique,
      findFirst: mockUsersFindFirst,
    },
    $transaction: mockTransaction,
  },
};

function buildUserDue(
  overrides: Partial<UserDueForAnonymization> = {},
): UserDueForAnonymization {
  const id = overrides.id ?? 1;
  return {
    id,
    referenceId: `ref-${id}`,
    email: 'ana@correo.com',
    avatarKey: null,
    professionals: null,
    ...overrides,
  } as UserDueForAnonymization;
}

/** `tx` falso: cualquier `tx.<modelo>.<operación>` es un jest.fn creado al primer uso. */
function useFakeTx() {
  const fns = new Map<string, jest.Mock>();
  const fn = (model: string, operation: string): jest.Mock => {
    const name = `${model}.${operation}`;
    let mock = fns.get(name);
    if (!mock) {
      mock = jest
        .fn()
        .mockResolvedValue(operation === 'findMany' ? [] : { count: 1 });
      fns.set(name, mock);
    }
    return mock;
  };
  const executeRaw = jest.fn().mockResolvedValue(0);
  const tx = new Proxy(
    {},
    {
      get: (_target, model: string) =>
        model === '$executeRaw'
          ? executeRaw
          : new Proxy(
              {},
              { get: (_t, operation: string) => fn(model, operation) },
            ),
    },
  );
  mockTransaction.mockImplementation(
    async (callback: (client: unknown) => Promise<unknown>) => callback(tx),
  );
  return { fn, executeRaw };
}

describe('AccountDeletionDbService', () => {
  let service: AccountDeletionDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountDeletionDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AccountDeletionDbService>(AccountDeletionDbService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('requestDeletion', () => {
    it('debe actualizar solo si el usuario sigue ACTIVE y devolver el count', async () => {
      // Arrange
      mockUsersUpdateMany.mockResolvedValue({ count: 1 });
      const requestedAt = new Date('2026-09-07');
      const scheduledAt = new Date('2026-09-21');

      // Act
      const result = await service.requestDeletion(1, requestedAt, scheduledAt);

      // Assert
      expect(result).toBe(1);
      expect(mockUsersUpdateMany).toHaveBeenCalledWith({
        where: { id: 1, status: UserStatus.ACTIVE },
        data: {
          status: UserStatus.PENDING_DELETION,
          deletionRequestedAt: requestedAt,
          deletionScheduledAt: scheduledAt,
        },
      });
    });

    it('debe devolver 0 si el usuario ya no está ACTIVE', async () => {
      // Arrange
      mockUsersUpdateMany.mockResolvedValue({ count: 0 });

      // Act
      const result = await service.requestDeletion(1, new Date(), new Date());

      // Assert
      expect(result).toBe(0);
    });
  });

  describe('findStatus', () => {
    it('DEF-BE-077: debe devolver el estado actual de la cuenta o null si no existe', async () => {
      // Arrange
      mockUsersFindUnique.mockResolvedValueOnce({
        status: 'PENDING_VERIFICATION',
      });
      mockUsersFindUnique.mockResolvedValueOnce(null);

      // Act
      const found = await service.findStatus(1);
      const missing = await service.findStatus(2);

      // Assert
      expect(found).toBe('PENDING_VERIFICATION');
      expect(missing).toBeNull();
      expect(mockUsersFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { status: true },
      });
    });
  });

  describe('cancelDeletion', () => {
    it('debe volver a ACTIVE y limpiar las 2 fechas solo si sigue PENDING_DELETION', async () => {
      // Arrange
      mockUsersUpdateMany.mockResolvedValue({ count: 1 });

      // Act
      const result = await service.cancelDeletion(1);

      // Assert
      expect(result).toBe(1);
      expect(mockUsersUpdateMany).toHaveBeenCalledWith({
        where: { id: 1, status: UserStatus.PENDING_DELETION },
        data: {
          status: UserStatus.ACTIVE,
          deletionRequestedAt: null,
          deletionScheduledAt: null,
        },
      });
    });
  });

  describe('findDueForAnonymization', () => {
    it('debe buscar usuarios PENDING_DELETION con deletionScheduledAt vencido', async () => {
      // Arrange
      const dueUsers = [buildUserDue()];
      mockUsersFindMany.mockResolvedValue(dueUsers);

      // Act
      const result = await service.findDueForAnonymization();

      // Assert
      expect(result).toBe(dueUsers);
      expect(mockUsersFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: UserStatus.PENDING_DELETION,
            deletionScheduledAt: { lte: expect.any(Date) as unknown },
          }) as unknown,
        }),
      );
    });
  });

  describe('deleteUnverifiedUser', () => {
    it('debe devolver null sin abrir transacción si la cuenta ya no está PENDING_VERIFICATION', async () => {
      // Arrange
      mockUsersFindFirst.mockResolvedValue(null);

      // Act
      const result = await service.deleteUnverifiedUser(9);

      // Assert
      expect(result).toBeNull();
      expect(mockUsersFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9, status: UserStatus.PENDING_VERIFICATION },
        }),
      );
      expect(mockTransaction).not.toHaveBeenCalled();
    });

    it('debe anonimizar con la misma transacción que una cuenta verificada', async () => {
      // Arrange
      mockUsersFindFirst.mockResolvedValue(buildUserDue({ id: 9 }));
      const tx = useFakeTx();

      // Act
      const result = await service.deleteUnverifiedUser(9);

      // Assert
      expect(result).not.toBeNull();
      expect(tx.fn('users', 'updateMany')).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9, status: UserStatus.PENDING_VERIFICATION },
        }),
      );
      expect(tx.fn('userCredentials', 'deleteMany')).toHaveBeenCalledWith({
        where: { userId: 9 },
      });
    });
  });

  describe('anonymizeUser', () => {
    it('debe devolver null y no escribir nada más si la baja se canceló', async () => {
      // Arrange
      const tx = useFakeTx();
      tx.fn('users', 'updateMany').mockResolvedValue({ count: 0 });

      // Act
      const result = await service.anonymizeUser(buildUserDue({ id: 5 }));

      // Assert
      expect(result).toBeNull();
      expect(tx.fn('userCredentials', 'deleteMany')).not.toHaveBeenCalled();
      expect(tx.fn('services', 'updateMany')).not.toHaveBeenCalled();
      expect(tx.executeRaw).not.toHaveBeenCalled();
    });

    it('debe reemplazar la identidad por valores neutros y un email no reutilizable', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('users', 'updateMany')).toHaveBeenCalledWith({
        where: { id: 7, status: UserStatus.PENDING_DELETION },
        data: {
          email: 'deleted+ref-7@invalid',
          firstName: 'Usuario',
          lastName: 'eliminado',
          documentNumber: null,
          phoneNumber: null,
          unverifiedEmail: null,
          avatarKey: null,
          lastLogin: null,
          shareContactInfo: false,
          changedReason: null,
          status: UserStatus.DELETED,
        },
      });
    });

    it('debe borrar credenciales, suscripciones push, tokens FCM, medios de pago y preferencias', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      for (const model of [
        'userCredentials',
        'pushSubscriptions',
        'fcmTokens',
        'paymentMethodEntity',
        'notificationPreferences',
        'userSession',
        'userMfa',
      ]) {
        expect(tx.fn(model, 'deleteMany')).toHaveBeenCalledWith({
          where: { userId: 7 },
        });
      }
      expect(mockTransaction).toHaveBeenCalledTimes(1);
    });

    it('debe borrar direcciones y texto libre de los servicios que pidió como cliente', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('services', 'updateMany')).toHaveBeenCalledWith({
        where: { userId: 7 },
        data: {
          title: 'Servicio eliminado',
          description: 'Contenido eliminado',
          address: 'Dirección eliminada',
          latitude: 0,
          longitude: 0,
          additionalNotes: null,
          images: [],
          cancellationReason: null,
        },
      });
    });

    it('debe vaciar el texto de las reseñas conservando el puntaje y desvinculando al autor', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(
        buildUserDue({
          id: 7,
          professionals: { id: 42, professionalDocuments: [] },
        } as unknown),
      );

      // Assert
      expect(tx.fn('rating', 'updateMany')).toHaveBeenCalledWith({
        where: { OR: [{ userId: 7 }, { professionalId: 42 }] },
        data: { review: null, criteria: Prisma.DbNull, reportReason: null },
      });
      expect(tx.fn('rating', 'updateMany')).toHaveBeenCalledWith({
        where: {
          OR: [
            { userId: 7, type: 'CLIENT_TO_PROFESSIONAL' },
            { professionalId: 42, type: 'PROFESSIONAL_TO_CLIENT' },
          ],
        },
        data: { isAnonymous: true },
      });
    });

    it('debe conservar los pagos sin los datos personales que acompañan', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('refundRequests', 'updateMany')).toHaveBeenCalledWith({
        where: { requestedByUserId: 7 },
        data: { reason: 'Contenido eliminado' },
      });
      expect(tx.fn('payments', 'updateMany')).toHaveBeenCalledWith({
        where: { userId: 7 },
        data: { paymentDetails: Prisma.DbNull, description: null },
      });
      expect(tx.fn('payments', 'deleteMany')).not.toHaveBeenCalled();
    });

    it('debe limpiar IP y user agent de los consentimientos sin borrar la aceptación', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('userConsents', 'updateMany')).toHaveBeenCalledWith({
        where: { userId: 7 },
        data: { ipAddress: null, userAgent: null },
      });
    });

    it('debe quitar la firma tipeada solo de contratos que nunca quedaron firmados', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('contracts', 'updateMany')).toHaveBeenCalledWith({
        where: { clientUserId: 7, status: { not: 'SIGNED' } },
        data: { clientSignatureName: null },
      });
    });

    it('debe anonimizar el perfil profesional, sus documentos y borrar el portafolio', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(
        buildUserDue({
          id: 9,
          professionals: { id: 42, professionalDocuments: [] },
        } as unknown),
      );

      // Assert
      expect(tx.fn('professionals', 'update')).toHaveBeenCalledWith({
        where: { id: 42 },
        data: {
          status: ProfessionalStatus.SUSPENDED,
          isActive: false,
          isOnline: false,
          isAvailable: false,
          currentLatitude: null,
          currentLongitude: null,
          lastLocationUpdate: null,
          description: '',
          skills: [],
          certifications: [],
        },
      });
      expect(tx.fn('professionalDocuments', 'updateMany')).toHaveBeenCalledWith(
        {
          where: { professionalId: 42 },
          data: {
            fileKey: null,
            metadata: Prisma.DbNull,
            rejectionReason: null,
          },
        },
      );
      expect(
        tx.fn('professionalPortfolioItems', 'deleteMany'),
      ).toHaveBeenCalledWith({ where: { professionalId: 42 } });
    });

    it('debe devolver todos los archivos del usuario y el prefijo de sus documentos de comercio', async () => {
      // Arrange
      const tx = useFakeTx();
      tx.fn('professionalPortfolioItems', 'findMany').mockResolvedValue([
        { id: 1, fileKey: 'portfolio.jpg' },
      ]);
      tx.fn('services', 'findMany').mockResolvedValue([
        { id: 2, images: ['casa.jpg'] },
      ]);
      tx.fn('serviceProgressEntries', 'findMany').mockResolvedValue([
        { id: 3, images: ['avance.jpg', 'casa.jpg'] },
      ]);
      tx.fn('paymentDisputes', 'findMany').mockResolvedValue([
        { id: 4, evidenceKeys: ['prueba.pdf'] },
      ]);

      // Act
      const result = await service.anonymizeUser(
        buildUserDue({
          id: 9,
          avatarKey: 'avatar.jpg',
          professionals: {
            id: 42,
            professionalDocuments: [
              { id: 5, fileKey: 'cedula.pdf' },
              { id: 6, fileKey: null },
            ],
          },
        } as unknown),
      );

      // Assert
      expect(result).toEqual({
        userId: 9,
        professionalId: 42,
        referenceId: 'ref-9',
        s3Keys: [
          'avatar.jpg',
          'cedula.pdf',
          'portfolio.jpg',
          'casa.jpg',
          'avance.jpg',
          'prueba.pdf',
        ],
        s3Prefixes: ['onboarding/merchants/ref-9/'],
      });
    });

    it('debe reemplazar el email original usado como autor en otras filas', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      expect(tx.fn('users', 'updateMany')).toHaveBeenCalledWith({
        where: { createdBy: 'ana@correo.com' },
        data: { createdBy: 'deleted+ref-7@invalid' },
      });
      expect(tx.fn('users', 'updateMany')).toHaveBeenCalledWith({
        where: { lastChangedBy: 'ana@correo.com' },
        data: { lastChangedBy: 'deleted+ref-7@invalid' },
      });
    });

    it('debe redactar el historial de auditoría después de todas las escrituras', async () => {
      // Arrange
      const tx = useFakeTx();

      // Act
      await service.anonymizeUser(buildUserDue({ id: 7 }));

      // Assert
      const lastWrite = Math.max(
        ...tx.fn('users', 'updateMany').mock.invocationCallOrder,
      );
      expect(tx.executeRaw).toHaveBeenCalled();
      expect(tx.executeRaw.mock.invocationCallOrder[0]).toBeGreaterThan(
        lastWrite,
      );
    });
  });

  describe('isKeyReferenced', () => {
    it('debe indicar que la key sigue en uso si algún registro la referencia', async () => {
      // Arrange
      mockCount.mockResolvedValue(0);
      mockCount.mockResolvedValueOnce(1);

      // Act
      const used = await service.isKeyReferenced('ajena.pdf');

      // Assert
      expect(used).toBe(true);
    });

    it('debe indicar que la key está libre si nadie la referencia', async () => {
      // Arrange
      mockCount.mockResolvedValue(0);

      // Act
      const used = await service.isKeyReferenced('propia.pdf');

      // Assert
      expect(used).toBe(false);
    });
  });
});
