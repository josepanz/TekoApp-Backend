import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  PaymentStatus,
  TransactionStatus,
  TransactionType,
  Prisma,
} from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PaymentDbService } from './payment-db.service';

// Las partes del pago viajan solo por referenceId: nunca se incluye la fila completa del
// usuario ni del profesional.
const serviceRefInclude = {
  service: { select: { referenceId: true } },
  users: { select: { referenceId: true } },
  professionals: { select: { referenceId: true } },
  tip: true,
};

// ── Mock functions ─────────────────────────────────────────────────────────────
const mockPaymentsFindFirst = jest.fn();
const mockPaymentsFindMany = jest.fn();
const mockPaymentsFindUnique = jest.fn();
const mockPaymentsCreate = jest.fn();
const mockPaymentsUpdate = jest.fn();
const mockPaymentsAggregate = jest.fn();
const mockPaymentsCount = jest.fn();

const mockServicesFindUnique = jest.fn();
const mockServiceRequestsFindFirst = jest.fn();
const mockPromotionUsageFindFirst = jest.fn();
const mockProfessionalsFindUnique = jest.fn();

const mockPaymentMethodFindFirst = jest.fn();
const mockPaymentMethodFindMany = jest.fn();
const mockPaymentMethodCreate = jest.fn();
const mockPaymentMethodUpdate = jest.fn();
const mockPaymentMethodUpdateMany = jest.fn();
const mockPaymentMethodCount = jest.fn();

const mockTransactionFindUnique = jest.fn();
const mockTransactionCreate = jest.fn();
const mockTransactionUpdate = jest.fn();
const mockTransactionUpdateMany = jest.fn();

const mockQueryRaw = jest.fn();
const mockTransaction = jest.fn();

const mockPrisma = {
  extended: {
    services: {
      findUnique: mockServicesFindUnique,
    },
    professionals: {
      findUnique: mockProfessionalsFindUnique,
    },
    serviceRequests: { findFirst: mockServiceRequestsFindFirst },
    promotionUsage: { findFirst: mockPromotionUsageFindFirst },
    payments: {
      findFirst: mockPaymentsFindFirst,
      findMany: mockPaymentsFindMany,
      findUnique: mockPaymentsFindUnique,
      create: mockPaymentsCreate,
      update: mockPaymentsUpdate,
      aggregate: mockPaymentsAggregate,
      count: mockPaymentsCount,
    },
    paymentMethodEntity: {
      findFirst: mockPaymentMethodFindFirst,
      findMany: mockPaymentMethodFindMany,
      create: mockPaymentMethodCreate,
      update: mockPaymentMethodUpdate,
      updateMany: mockPaymentMethodUpdateMany,
      count: mockPaymentMethodCount,
    },
    paymentTransaction: {
      findUnique: mockTransactionFindUnique,
      create: mockTransactionCreate,
      update: mockTransactionUpdate,
    },
    $queryRaw: mockQueryRaw,
    $transaction: mockTransaction,
  },
};

// ── Fixtures ──────────────────────────────────────────────────────────────────
const fakePayment = {
  id: 1,
  referenceId: 'pay-uuid-1',
  userId: 10,
  professionalId: 20,
  serviceId: 30,
  service: { referenceId: 'svc-uuid-1' },
  totalAmount: new Prisma.Decimal(1500),
  platformFee: new Prisma.Decimal(150),
  status: PaymentStatus.PENDING,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const fakePaymentMethod = {
  id: 1,
  referenceId: 'pm-uuid-1',
  userId: 10,
  isDefault: false,
  isActive: true,
};

const fakeTransaction = {
  id: 1,
  paymentId: 1,
  externalTransactionId: 'ext-123',
  status: TransactionStatus.PENDING,
  type: TransactionType.PAYMENT,
};

describe('PaymentDbService', () => {
  let service: PaymentDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<PaymentDbService>(PaymentDbService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── findServiceByReferenceId ─────────────────────────────────────────────────
  describe('findServiceByReferenceId', () => {
    it('debe resolver el UUID público del servicio a su PK interna', async () => {
      // Arrange
      const row = {
        id: 30,
        userId: 7,
        status: 'COMPLETED',
        professionalId: 20,
      };
      mockServicesFindUnique.mockResolvedValue(row);

      // Act
      const result = await service.findServiceByReferenceId('svc-uuid-1');

      // Assert
      expect(result).toEqual(row);
      expect(mockServicesFindUnique).toHaveBeenCalledWith({
        where: { referenceId: 'svc-uuid-1' },
        select: {
          id: true,
          userId: true,
          status: true,
          professionalId: true,
          finalAmount: true,
          fixedPrice: true,
          totalAmount: true,
        },
      });
    });
  });

  // ── findAcceptedOfferPrice (DEF-BE-058) ──────────────────────────────────────
  describe('findAcceptedOfferPrice', () => {
    it('debe devolver el precio propuesto de la oferta ACEPTADA como número', async () => {
      // Arrange
      mockServiceRequestsFindFirst.mockResolvedValue({
        proposedPrice: new Prisma.Decimal('150000.50'),
      });

      // Act
      const result = await service.findAcceptedOfferPrice(30);

      // Assert
      expect(result).toBe(150000.5);
      expect(mockServiceRequestsFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { serviceId: 30, status: 'ACCEPTED' },
        }),
      );
    });

    it('debe devolver null sin oferta aceptada o sin precio', async () => {
      // Arrange
      mockServiceRequestsFindFirst.mockResolvedValueOnce(null);
      mockServiceRequestsFindFirst.mockResolvedValueOnce({
        proposedPrice: null,
      });

      // Act & Assert
      await expect(service.findAcceptedOfferPrice(30)).resolves.toBeNull();
      await expect(service.findAcceptedOfferPrice(30)).resolves.toBeNull();
    });
  });

  // ── findPromotionUsageForService (DEF-BE-058) ────────────────────────────────
  describe('findPromotionUsageForService', () => {
    it('debe buscar el último uso del usuario sobre el servicio por código de promo', async () => {
      // Arrange
      mockPromotionUsageFindFirst.mockResolvedValue({
        originalAmount: new Prisma.Decimal(100000),
        discountAmount: new Prisma.Decimal(10000),
      });

      // Act
      const result = await service.findPromotionUsageForService(
        10,
        'svc-uuid-1',
        'PROMO10',
      );

      // Assert
      expect(result).toEqual({ originalAmount: 100000, discountAmount: 10000 });
      expect(mockPromotionUsageFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 10,
            serviceId: 'svc-uuid-1',
            promotion: { code: 'PROMO10' },
          },
          orderBy: { usedAt: 'desc' },
        }),
      );
    });

    it('debe devolver null si no hay uso registrado', async () => {
      // Arrange
      mockPromotionUsageFindFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.findPromotionUsageForService(10, 'x', 'Y'),
      ).resolves.toBeNull();
    });
  });

  // ── findProfessionalByReferenceId ─────────────────────────────────────────────
  describe('findProfessionalByReferenceId', () => {
    it('debe resolver el UUID público del profesional a su PK interna', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue({ id: 20 });

      // Act
      const result = await service.findProfessionalByReferenceId('prof-uuid-1');

      // Assert
      expect(result).toEqual({ id: 20 });
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { referenceId: 'prof-uuid-1' },
        select: { id: true },
      });
    });

    it('debe retornar null cuando el profesional no existe', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findProfessionalByReferenceId('no-existe');

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── findExistingPayment ──────────────────────────────────────────────────────
  describe('findExistingPayment', () => {
    it('debe retornar el pago existente para un usuario y servicio dados', async () => {
      // Arrange
      mockPaymentsFindFirst.mockResolvedValue(fakePayment);

      // Act
      const result = await service.findExistingPayment(10, 30);

      // Assert
      expect(result).toEqual(fakePayment);
      // DEF-BE-055: los pagos FAILED/CANCELLED no cuentan como "existente"
      expect(mockPaymentsFindFirst).toHaveBeenCalledWith({
        where: {
          userId: 10,
          serviceId: 30,
          status: { notIn: [PaymentStatus.FAILED, PaymentStatus.CANCELLED] },
        },
      });
    });

    it('debe retornar null cuando no existe pago para la combinación usuario/servicio', async () => {
      // Arrange
      mockPaymentsFindFirst.mockResolvedValue(null);

      // Act
      const result = await service.findExistingPayment(99, 999);

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── createPaymentWithTransaction ─────────────────────────────────────────────
  describe('createPaymentWithTransaction', () => {
    it('debe crear el pago y su transacción dentro de una transacción ACID y retornar el pago', async () => {
      // Arrange
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $executeRaw: jest.fn().mockResolvedValue(1),
            payments: {
              findFirst: jest.fn().mockResolvedValue(null),
              create: jest.fn().mockResolvedValue(fakePayment),
            },
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
          };
          return callback(txClient);
        },
      );

      const data = {
        userId: 10,
        serviceId: 30,
        amount: 1500,
        totalAmount: 1500,
        platformFee: 150,
        currencyCode: 'PYG',
        paymentMethod: 'CREDIT_CARD',
        paymentProvider: 'BANCARD',
        transactionId: 'txn-ext-123',
        status: PaymentStatus.PENDING,
        professionalId: 20,
      } as unknown as Omit<
        Prisma.PaymentsUncheckedCreateInput,
        'id' | 'referenceId' | 'createdAt' | 'updatedAt'
      >;

      // Act
      const result = await service.createPaymentWithTransaction(
        data,
        'ext-txn-123',
      );

      // Assert
      expect(mockTransaction).toHaveBeenCalled();
      expect(result).toEqual(fakePayment);
    });

    it('DEF-BE-035: bajo el lock detecta el pago duplicado del mismo usuario/servicio y no crea nada', async () => {
      // Arrange
      const mockCreate = jest.fn();
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
          callback({
            $executeRaw: jest.fn().mockResolvedValue(1),
            payments: {
              findFirst: jest.fn().mockResolvedValue({ id: 5 }),
              create: mockCreate,
            },
            paymentTransaction: { create: jest.fn() },
          }),
      );

      // Act & Assert
      await expect(
        service.createPaymentWithTransaction(
          { userId: 10, serviceId: 30 } as unknown as Parameters<
            typeof service.createPaymentWithTransaction
          >[0],
          'ext-txn-123',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-055: bajo el lock solo busca duplicados bloqueantes (ignora FAILED/CANCELLED) y crea el pago nuevo', async () => {
      // Arrange
      const txFindFirst = jest.fn().mockResolvedValue(null);
      const txCreate = jest.fn().mockResolvedValue(fakePayment);
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
          callback({
            $executeRaw: jest.fn().mockResolvedValue(1),
            payments: { findFirst: txFindFirst, create: txCreate },
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
          }),
      );

      // Act
      await service.createPaymentWithTransaction(
        { userId: 10, serviceId: 30 } as unknown as Parameters<
          typeof service.createPaymentWithTransaction
        >[0],
        'ext-txn-retry',
      );

      // Assert
      expect(txFindFirst).toHaveBeenCalledWith({
        where: {
          userId: 10,
          serviceId: 30,
          status: { notIn: [PaymentStatus.FAILED, PaymentStatus.CANCELLED] },
        },
        select: { id: true },
      });
      expect(txCreate).toHaveBeenCalledTimes(1);
    });
  });

  // ── findAllPayments ──────────────────────────────────────────────────────────
  describe('findAllPayments', () => {
    it('debe retornar todos los pagos sin filtros cuando no se proporcionan parámetros', async () => {
      // Arrange
      mockPaymentsFindMany.mockResolvedValue([fakePayment]);

      // Act
      const result = await service.findAllPayments();

      // Assert
      expect(result).toEqual([fakePayment]);
      expect(mockPaymentsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {}, include: serviceRefInclude }),
      );
    });

    it('debe filtrar por userId cuando se proporciona', async () => {
      // Arrange
      mockPaymentsFindMany.mockResolvedValue([fakePayment]);

      // Act
      await service.findAllPayments(10);

      // Assert
      expect(mockPaymentsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 10 }) as object,
        }),
      );
    });

    it('debe filtrar por status cuando se proporciona', async () => {
      // Arrange
      mockPaymentsFindMany.mockResolvedValue([]);

      // Act
      await service.findAllPayments(
        undefined,
        undefined,
        PaymentStatus.COMPLETED,
      );

      // Assert
      expect(mockPaymentsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: PaymentStatus.COMPLETED,
          }) as object,
        }),
      );
    });
  });

  it('findAllPayments acota con take solo cuando se pide (el export no lo usa)', async () => {
    // Arrange
    mockPaymentsFindMany.mockResolvedValue([]);

    // Act
    await service.findAllPayments(undefined, undefined, undefined, 500);
    await service.findAllPayments();

    // Assert
    const calls = mockPaymentsFindMany.mock.calls as [
      Record<string, unknown>,
    ][];
    expect(calls[0][0]).toEqual(expect.objectContaining({ take: 500 }));
    expect(calls[1][0]).not.toHaveProperty('take');
  });

  // ── countPayments ─────────────────────────────────────────────────────────────
  describe('countPayments', () => {
    it('debe contar con el where recibido tal cual', async () => {
      // Arrange
      mockPaymentsCount.mockResolvedValue(3);
      const where: Prisma.PaymentsWhereInput = {
        userId: 1,
        status: { in: [PaymentStatus.PENDING] },
      };

      // Act
      const result = await service.countPayments(where);

      // Assert
      expect(result).toBe(3);
      expect(mockPaymentsCount).toHaveBeenCalledWith({ where });
    });
  });

  // ── findPaymentById ──────────────────────────────────────────────────────────
  describe('findPaymentById', () => {
    it('debe retornar el pago cuando existe la PK interna', async () => {
      // Arrange
      mockPaymentsFindUnique.mockResolvedValue(fakePayment);

      // Act
      const result = await service.findPaymentById(1);

      // Assert
      expect(result).toEqual(fakePayment);
      expect(mockPaymentsFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: serviceRefInclude,
      });
    });

    it('debe retornar null cuando no existe el pago', async () => {
      // Arrange
      mockPaymentsFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findPaymentById(999);

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── findPaymentByReferenceId ─────────────────────────────────────────────────
  describe('findPaymentByReferenceId', () => {
    it('debe buscar el pago por su referenceId (UUID público) incluyendo el servicio', async () => {
      // Arrange
      mockPaymentsFindUnique.mockResolvedValue(fakePayment);

      // Act
      const result = await service.findPaymentByReferenceId('pay-uuid-1');

      // Assert
      expect(result).toEqual(fakePayment);
      expect(mockPaymentsFindUnique).toHaveBeenCalledWith({
        where: { referenceId: 'pay-uuid-1' },
        include: serviceRefInclude,
      });
    });
  });

  // ── updatePayment ────────────────────────────────────────────────────────────
  describe('updatePayment', () => {
    it('debe actualizar y retornar el pago con los nuevos datos', async () => {
      // Arrange
      const updated = { ...fakePayment, status: PaymentStatus.COMPLETED };
      mockPaymentsUpdate.mockResolvedValue(updated);

      // Act
      const result = await service.updatePayment(1, {
        status: PaymentStatus.COMPLETED,
      });

      // Assert
      expect(result).toEqual(updated);
      expect(mockPaymentsUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { status: PaymentStatus.COMPLETED },
        include: serviceRefInclude,
      });
    });
  });

  // ── setPaymentMethodAsDefault ─────────────────────────────────────────────────
  describe('setPaymentMethodAsDefault', () => {
    it('debe limpiar el default anterior y setear el nuevo dentro de la misma transacción', async () => {
      // Arrange
      const mockLock = jest.fn().mockResolvedValue(1);
      const mockClear = jest.fn().mockResolvedValue({ count: 1 });
      const mockUpdate = jest
        .fn()
        .mockResolvedValue({ ...fakePaymentMethod, isDefault: true });
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $executeRaw: mockLock,
            paymentMethodEntity: { updateMany: mockClear, update: mockUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      const result = await service.setPaymentMethodAsDefault(1, 10, {
        isDefault: true,
      });

      // Assert
      // DEF-BE-045: toma el advisory lock del usuario antes de limpiar/marcar
      expect(mockLock).toHaveBeenCalledTimes(1);
      expect(mockLock.mock.invocationCallOrder[0]).toBeLessThan(
        mockClear.mock.invocationCallOrder[0],
      );
      expect(mockClear).toHaveBeenCalledWith({
        where: { userId: 10, isDefault: true },
        data: { isDefault: false },
      });
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isDefault: true },
      });
      expect(result).toEqual({ ...fakePaymentMethod, isDefault: true });
    });
  });

  // ── deactivatePaymentMethodIfNotLast ────────────────────────────────────────
  describe('deactivatePaymentMethodIfNotLast', () => {
    it('debe desactivar el método cuando el usuario tiene más de un método activo', async () => {
      // Arrange
      const mockUpdate = jest.fn().mockResolvedValue({});
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: jest.fn().mockResolvedValue([{ id: 1 }, { id: 2 }]),
            paymentMethodEntity: { update: mockUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      const result = await service.deactivatePaymentMethodIfNotLast(1, 10);

      // Assert
      expect(result).toBe(true);
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isActive: false },
      });
    });

    it('DEF-BE-044: bloquea las filas sobre la tabla real payment_methods (no el nombre del modelo)', async () => {
      // Arrange
      const mockQueryRaw = jest.fn().mockResolvedValue([{ id: 1 }, { id: 2 }]);
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
          callback({
            $queryRaw: mockQueryRaw,
            paymentMethodEntity: { update: jest.fn() },
          }),
      );

      // Act
      await service.deactivatePaymentMethodIfNotLast(1, 10);

      // Assert
      const sql = (mockQueryRaw.mock.calls[0] as [string[]])[0].join('?');
      expect(sql).toContain('FROM payment_methods');
      expect(sql).not.toContain('payment_method_entity');
    });

    it('debe devolver false sin desactivar cuando es el único método activo', async () => {
      // Arrange
      const mockUpdate = jest.fn();
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: jest.fn().mockResolvedValue([{ id: 1 }]),
            paymentMethodEntity: { update: mockUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      const result = await service.deactivatePaymentMethodIfNotLast(1, 10);

      // Assert
      expect(result).toBe(false);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  // ── createPaymentMethod ──────────────────────────────────────────────────────
  describe('createPaymentMethod', () => {
    it('debe crear y retornar el nuevo método de pago', async () => {
      // Arrange
      mockPaymentMethodCreate.mockResolvedValue(fakePaymentMethod);

      // Act
      const result = await service.createPaymentMethod({
        userId: 10,
        type: 'CREDIT_CARD',
        provider: 'BANCARD',
        name: 'Visa terminada en 1234',
        details: {},
      } as unknown as Prisma.PaymentMethodEntityUncheckedCreateInput);

      // Assert
      expect(result).toEqual(fakePaymentMethod);
      expect(mockPaymentMethodCreate).toHaveBeenCalled();
    });
  });

  describe('createPaymentMethod con isDefault', () => {
    it('DEF-BE-033: desmarca el default anterior dentro de la misma transacción antes de crear', async () => {
      // Arrange
      const mockLock = jest.fn().mockResolvedValue(1);
      const mockClear = jest.fn().mockResolvedValue({ count: 1 });
      const mockCreate = jest.fn().mockResolvedValue(fakePaymentMethod);
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
          callback({
            $executeRaw: mockLock,
            paymentMethodEntity: { updateMany: mockClear, create: mockCreate },
          }),
      );

      // Act
      const result = await service.createPaymentMethod({
        userId: 10,
        isDefault: true,
      } as unknown as Prisma.PaymentMethodEntityUncheckedCreateInput);

      // Assert
      expect(result).toEqual(fakePaymentMethod);
      expect(mockClear).toHaveBeenCalledWith({
        where: { userId: 10, isDefault: true },
        data: { isDefault: false },
      });
      expect(mockClear.mock.invocationCallOrder[0]).toBeLessThan(
        mockCreate.mock.invocationCallOrder[0],
      );
      expect(mockPaymentMethodCreate).not.toHaveBeenCalled();
    });
  });

  // ── findAllPaymentMethods ────────────────────────────────────────────────────
  describe('findAllPaymentMethods', () => {
    it('debe retornar los métodos de pago activos del usuario ordenados con el default primero', async () => {
      // Arrange
      const methods = [
        { ...fakePaymentMethod, isDefault: true },
        fakePaymentMethod,
      ];
      mockPaymentMethodFindMany.mockResolvedValue(methods);

      // Act
      const result = await service.findAllPaymentMethods(10);

      // Assert
      expect(result).toEqual(methods);
      expect(mockPaymentMethodFindMany).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });
    });
  });

  // ── findPaymentMethodByReferenceId ───────────────────────────────────────────
  describe('findPaymentMethodByReferenceId', () => {
    it('debe retornar el método de pago que coincide con referenceId y userId', async () => {
      // Arrange
      mockPaymentMethodFindFirst.mockResolvedValue(fakePaymentMethod);

      // Act
      const result = await service.findPaymentMethodByReferenceId(
        'pm-uuid-1',
        10,
      );

      // Assert
      expect(result).toEqual(fakePaymentMethod);
      expect(mockPaymentMethodFindFirst).toHaveBeenCalledWith({
        where: { referenceId: 'pm-uuid-1', userId: 10 },
      });
    });

    it('debe retornar null cuando el método de pago no pertenece al usuario', async () => {
      // Arrange
      mockPaymentMethodFindFirst.mockResolvedValue(null);

      // Act
      const result = await service.findPaymentMethodByReferenceId(
        'pm-uuid-1',
        99,
      );

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── countActivePaymentMethods ────────────────────────────────────────────────
  describe('countActivePaymentMethods', () => {
    it('debe retornar la cantidad de métodos de pago activos del usuario', async () => {
      // Arrange
      mockPaymentMethodCount.mockResolvedValue(3);

      // Act
      const result = await service.countActivePaymentMethods(10);

      // Assert
      expect(result).toBe(3);
      expect(mockPaymentMethodCount).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true },
      });
    });
  });

  // ── updatePaymentMethod ──────────────────────────────────────────────────────
  describe('updatePaymentMethod', () => {
    it('debe actualizar y retornar el método de pago modificado', async () => {
      // Arrange
      const updated = { ...fakePaymentMethod, isDefault: true };
      mockPaymentMethodUpdate.mockResolvedValue(updated);

      // Act
      const result = await service.updatePaymentMethod(1, {
        isDefault: true,
      });

      // Assert
      expect(result).toEqual(updated);
      expect(mockPaymentMethodUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isDefault: true },
      });
    });
  });

  // ── executeRefund ────────────────────────────────────────────────────────────
  describe('executeRefund', () => {
    function mockLockedPayment(overrides: {
      status: PaymentStatus;
      total_amount: number;
      refund_details?: Record<string, unknown> | null;
    }) {
      return jest.fn().mockResolvedValue([
        {
          id: 1,
          status: overrides.status,
          total_amount: new Prisma.Decimal(overrides.total_amount),
          refund_details: overrides.refund_details ?? null,
        },
      ]);
    }

    it('debe bloquear la fila (FOR UPDATE), crear la transacción de reembolso y actualizar el pago en una transacción ACID', async () => {
      // Arrange
      const refundedPayment = {
        ...fakePayment,
        status: PaymentStatus.REFUNDED,
      };
      const mockCreate = jest
        .fn<Promise<Record<string, unknown>>, unknown[]>()
        .mockResolvedValue({});
      const mockUpdate = jest
        .fn<Promise<typeof refundedPayment>, unknown[]>()
        .mockResolvedValue(refundedPayment);
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.COMPLETED,
              total_amount: 1500,
            }),
            paymentTransaction: { create: mockCreate },
            payments: { update: mockUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      const result = await service.executeRefund(1, 1500, 'defecto');

      // Assert
      expect(mockTransaction).toHaveBeenCalled();
      const updateCall = mockUpdate.mock.calls[0]?.[0] as {
        where: { id: number };
        data: { status: PaymentStatus };
      };
      expect(updateCall.where).toEqual({ id: 1 });
      expect(updateCall.data.status).toBe(PaymentStatus.REFUNDED);
      expect(result).toEqual(refundedPayment);
    });

    it('debe marcar el pago como PARTIAL_REFUNDED cuando el reembolso no es total', async () => {
      // Arrange
      const partialRefundedPayment = {
        ...fakePayment,
        status: PaymentStatus.PARTIAL_REFUNDED,
      };
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.COMPLETED,
              total_amount: 1500,
            }),
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
            payments: {
              update: jest
                .fn()
                .mockImplementation(
                  ({ data }: { data: { status: PaymentStatus } }) => {
                    expect(data.status).toBe(PaymentStatus.PARTIAL_REFUNDED);
                    return Promise.resolve(partialRefundedPayment);
                  },
                ),
            },
          };
          return callback(txClient);
        },
      );

      // Act
      const result = await service.executeRefund(1, 500, 'parcial');

      // Assert
      expect(result).toEqual(partialRefundedPayment);
    });

    it('debe sumar reembolsos previos (leídos bajo lock) al validar el monto disponible', async () => {
      // Arrange
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.COMPLETED,
              total_amount: 1000,
              refund_details: { refundedAmount: 400 },
            }),
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
            payments: { update: jest.fn().mockResolvedValue(fakePayment) },
          };
          return callback(txClient);
        },
      );

      // Act & Assert — 400 ya reembolsados + 700 nuevos > 1000 disponibles
      await expect(service.executeRefund(1, 700, 'excede')).rejects.toThrow(
        'El monto del reembolso excede el monto disponible',
      );
    });

    it('debe rechazar el reembolso si el estado ya no es COMPLETED (otro reembolso ganó la carrera)', async () => {
      // Arrange
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.REFUNDED,
              total_amount: 1500,
            }),
            paymentTransaction: { create: jest.fn() },
            payments: { update: jest.fn() },
          };
          return callback(txClient);
        },
      );

      // Act & Assert
      await expect(service.executeRefund(1, 100, 'tarde')).rejects.toThrow(
        'Solo se pueden reembolsar pagos completados',
      );
    });

    it('debe permitir un segundo reembolso parcial sobre el mismo pago (PARTIAL_REFUNDED sigue siendo reembolsable)', async () => {
      // Arrange — primer reembolso: pago COMPLETED de 1000, se reembolsan 300
      const firstPartialPayment = {
        ...fakePayment,
        status: PaymentStatus.PARTIAL_REFUNDED,
      };
      mockTransaction.mockImplementationOnce(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.COMPLETED,
              total_amount: 1000,
            }),
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
            payments: {
              update: jest.fn().mockResolvedValue(firstPartialPayment),
            },
          };
          return callback(txClient);
        },
      );

      // Act — primer reembolso parcial
      const firstResult = await service.executeRefund(1, 300, 'parcial 1');

      // Assert — primer reembolso exitoso, pago queda PARTIAL_REFUNDED
      expect(firstResult).toEqual(firstPartialPayment);

      // Arrange — segundo reembolso: la fila bloqueada ahora refleja el estado dejado por el
      // primer reembolso (PARTIAL_REFUNDED, con los 300 ya acumulados en refund_details)
      const secondPartialPayment = {
        ...fakePayment,
        status: PaymentStatus.PARTIAL_REFUNDED,
      };
      let secondUpdateData:
        | { status: PaymentStatus; refundDetails: { refundedAmount: number } }
        | undefined;
      mockTransaction.mockImplementationOnce(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.PARTIAL_REFUNDED,
              total_amount: 1000,
              refund_details: { refundedAmount: 300 },
            }),
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
            payments: {
              update: jest.fn().mockImplementation(
                ({
                  data,
                }: {
                  data: {
                    status: PaymentStatus;
                    refundDetails: { refundedAmount: number };
                  };
                }) => {
                  secondUpdateData = data;
                  return Promise.resolve(secondPartialPayment);
                },
              ),
            },
          };
          return callback(txClient);
        },
      );

      // Act — segundo reembolso parcial sobre el mismo pago (no debe lanzar)
      const secondResult = await service.executeRefund(1, 200, 'parcial 2');

      // Assert — segundo reembolso exitoso y monto acumulado correcto (300 + 200 = 500)
      expect(secondResult).toEqual(secondPartialPayment);
      expect(secondUpdateData?.status).toBe(PaymentStatus.PARTIAL_REFUNDED);
      expect(secondUpdateData?.refundDetails.refundedAmount).toBe(500);
    });

    // I-03 (openspec/changes/platform-hardening-2026-09/I-03-dispute-records.md): el reembolso
    // disparado por la adjudicación de una disputa debe trazar `disputeReferenceId` en el mismo
    // JSON, y correr DENTRO de la transacción que ya abrió el caller (no una propia).
    it('debe incluir disputeReferenceId en refundDetails cuando se recibe', async () => {
      // Arrange
      const refundedPayment = {
        ...fakePayment,
        status: PaymentStatus.REFUNDED,
      };
      const mockUpdate = jest
        .fn<Promise<typeof refundedPayment>, unknown[]>()
        .mockResolvedValue(refundedPayment);
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
          const txClient = {
            $queryRaw: mockLockedPayment({
              status: PaymentStatus.COMPLETED,
              total_amount: 1500,
            }),
            paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
            payments: { update: mockUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      await service.executeRefund(1, 1500, 'adjudicación', 'dsp-uuid-1');

      // Assert
      const updateData = mockUpdate.mock.calls[0]?.[0] as {
        data: { refundDetails: { disputeReferenceId?: string } };
      };
      expect(updateData.data.refundDetails.disputeReferenceId).toBe(
        'dsp-uuid-1',
      );
    });

    it('debe usar el `tx` recibido en vez de abrir una transacción propia cuando se pasa uno', async () => {
      // Arrange
      const refundedPayment = {
        ...fakePayment,
        status: PaymentStatus.REFUNDED,
      };
      const externalTx = {
        $queryRaw: mockLockedPayment({
          status: PaymentStatus.COMPLETED,
          total_amount: 1500,
        }),
        paymentTransaction: { create: jest.fn().mockResolvedValue({}) },
        payments: { update: jest.fn().mockResolvedValue(refundedPayment) },
      };

      // Act
      const result = await service.executeRefund(
        1,
        1500,
        'adjudicación',
        'dsp-uuid-2',
        externalTx as unknown as Prisma.TransactionClient,
      );

      // Assert — nunca se abre una transacción propia: se usó `externalTx` directo
      expect(mockTransaction).not.toHaveBeenCalled();
      expect(result).toEqual(refundedPayment);
    });
  });

  // ── findTransactionByExternalId ──────────────────────────────────────────────
  describe('findTransactionByExternalId', () => {
    it('debe retornar la transacción con el ID externo indicado', async () => {
      // Arrange
      mockTransactionFindUnique.mockResolvedValue(fakeTransaction);

      // Act
      const result = await service.findTransactionByExternalId('ext-123');

      // Assert
      expect(result).toEqual(fakeTransaction);
      expect(mockTransactionFindUnique).toHaveBeenCalledWith({
        where: { externalTransactionId: 'ext-123' },
      });
    });

    it('debe retornar null cuando no existe la transacción externa', async () => {
      // Arrange
      mockTransactionFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findTransactionByExternalId('ext-999');

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── updateTransactionAndPaymentStatus ───────────────────────────────────────
  describe('updateTransactionAndPaymentStatus', () => {
    it('debe actualizar el estado de la transacción y el pago en una sola transacción ACID', async () => {
      // Arrange
      const mockTxUpdate = jest.fn().mockResolvedValue({});
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<void>) => {
          const txClient = {
            paymentTransaction: { update: mockTxUpdate },
            payments: { update: mockTxUpdate },
          };
          return callback(txClient);
        },
      );

      // Act
      await service.updateTransactionAndPaymentStatus(
        1,
        1,
        TransactionStatus.COMPLETED,
        PaymentStatus.COMPLETED,
      );

      // Assert
      expect(mockTransaction).toHaveBeenCalled();
      expect(mockTxUpdate).toHaveBeenCalledTimes(2);
    });

    it('debe incluir failureReason cuando el estado es FAILED', async () => {
      // Arrange
      let capturedTxData: Record<string, unknown> | null = null;
      mockTransaction.mockImplementation(
        async (callback: (tx: Record<string, unknown>) => Promise<void>) => {
          const txClient = {
            paymentTransaction: {
              update: jest
                .fn()
                .mockImplementation(
                  ({ data }: { data: Record<string, unknown> }) => {
                    capturedTxData = data;
                    return Promise.resolve({});
                  },
                ),
            },
            payments: { update: jest.fn().mockResolvedValue({}) },
          };
          return callback(txClient);
        },
      );

      // Act
      await service.updateTransactionAndPaymentStatus(
        1,
        1,
        TransactionStatus.FAILED,
        PaymentStatus.FAILED,
        'Fondos insuficientes',
      );

      // Assert
      expect(capturedTxData).toMatchObject({
        failureReason: 'Fondos insuficientes',
      });
    });
  });

  // ── getPaymentSummary ────────────────────────────────────────────────────────
  describe('getPaymentSummary', () => {
    it('debe retornar el resumen de pagos con todos los conteos y montos', async () => {
      // Arrange
      mockPaymentsAggregate.mockResolvedValue({
        _count: { id: 10 },
        _sum: { totalAmount: 50000 },
      });
      mockPaymentsCount
        .mockResolvedValueOnce(7) // completed
        .mockResolvedValueOnce(2) // failed
        .mockResolvedValueOnce(1); // pending

      // Act
      const result = await service.getPaymentSummary();

      // Assert
      expect(result).toEqual({
        totalPayments: 10,
        totalAmount: 50000,
        successfulPayments: 7,
        failedPayments: 2,
        pendingPayments: 1,
      });
    });

    it('debe filtrar por userId cuando se proporciona', async () => {
      // Arrange
      mockPaymentsAggregate.mockResolvedValue({
        _count: { id: 0 },
        _sum: { totalAmount: null },
      });
      mockPaymentsCount.mockResolvedValue(0);

      // Act
      await service.getPaymentSummary(10);

      // Assert
      expect(mockPaymentsAggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 10 }) as object,
        }),
      );
    });

    it('debe retornar totalAmount = 0 cuando no hay pagos', async () => {
      // Arrange
      mockPaymentsAggregate.mockResolvedValue({
        _count: { id: 0 },
        _sum: { totalAmount: null },
      });
      mockPaymentsCount.mockResolvedValue(0);

      // Act
      const result = await service.getPaymentSummary();

      // Assert
      expect(result.totalAmount).toBe(0);
    });
  });

  // ── getPaymentTrends ─────────────────────────────────────────────────────────
  describe('getPaymentTrends', () => {
    it('debe ejecutar una consulta raw y retornar las tendencias diarias', async () => {
      // Arrange
      const trends = [
        {
          date: '2024-01-01',
          totalPayments: 5,
          totalAmount: 10000,
          successfulPayments: 4,
          failedPayments: 1,
        },
      ];
      mockQueryRaw.mockResolvedValue(trends);

      // Act
      const result = await service.getPaymentTrends(7);

      // Assert
      expect(result).toEqual(trends);
      expect(mockQueryRaw).toHaveBeenCalled();
    });
  });

  describe('cierre de un reembolso por pasarela', () => {
    const txClient = {
      $queryRaw: mockQueryRaw,
      payments: { update: mockPaymentsUpdate },
      paymentTransaction: { updateMany: mockTransactionUpdateMany },
    };

    beforeEach(() => {
      mockTransaction.mockImplementation(
        (run: (client: typeof txClient) => Promise<unknown>) => run(txClient),
      );
      mockQueryRaw.mockResolvedValue([
        {
          refund_details: { refundedAmount: 500 },
          total_amount: new Prisma.Decimal(1500),
        },
      ]);
    });

    it('debe completar solo una transacción que sigue en proceso', async () => {
      // Arrange
      mockTransactionUpdateMany.mockResolvedValue({ count: 1 });

      // Act
      const done = await service.completeRefundTransaction(
        3,
        'gw-9',
        txClient as unknown as Prisma.TransactionClient,
      );

      // Assert
      expect(done).toBe(true);
      expect(mockTransactionUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 3, status: TransactionStatus.PROCESSING },
        }),
      );
    });

    it('debe devolver el saldo al revertir una transacción en proceso', async () => {
      // Arrange
      mockTransactionUpdateMany.mockResolvedValue({ count: 1 });

      // Act
      const done = await service.rollbackRefund(1, 3, 500, 'timeout');

      // Assert
      expect(done).toBe(true);
      expect(mockPaymentsUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 1 } }),
      );
    });

    it('no debe tocar el saldo si la transacción ya se cerró', async () => {
      // Arrange
      mockTransactionUpdateMany.mockResolvedValue({ count: 0 });

      // Act
      const done = await service.rollbackRefund(1, 3, 500, 'timeout');

      // Assert
      expect(done).toBe(false);
      expect(mockPaymentsUpdate).not.toHaveBeenCalled();
    });
  });

  describe('cobros de un profesional', () => {
    it('debe resolver el perfil profesional del usuario', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue({ id: 20 });

      // Act
      const id = await service.findProfessionalIdByUserId(10);

      // Assert
      expect(id).toBe(20);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { userId: 10 },
        select: { id: true },
      });
    });

    it('debe listar solo los cobros del profesional, sin datos del pagador', async () => {
      // Arrange
      mockPaymentsFindMany.mockResolvedValue([]);
      mockPaymentsCount.mockResolvedValue(0);

      // Act
      await service.findReceivedPayments(20, { status: 'COMPLETED' });

      // Assert
      expect(mockPaymentsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { professionalId: 20, status: 'COMPLETED' },
          include: serviceRefInclude,
        }),
      );
    });

    it('debe buscar el detalle acotado al profesional', async () => {
      // Arrange
      mockPaymentsFindFirst.mockResolvedValue(null);

      // Act
      await service.findReceivedPayment(20, 'pay-uuid-1');

      // Assert
      expect(mockPaymentsFindFirst).toHaveBeenCalledWith({
        where: { referenceId: 'pay-uuid-1', professionalId: 20 },
        include: serviceRefInclude,
      });
    });
  });

  describe('confirmManualRefund', () => {
    it.each([
      ['staff externo', { referenceId: 'staff-ref', staffId: 4 }, undefined],
      ['usuario', { referenceId: 'user-ref', userId: 9 }, 9],
    ])('guarda el autor (%s)', async (_caso, actor, userId) => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      mockTransaction.mockImplementation(
        (run: (client: unknown) => Promise<unknown>) =>
          run({
            paymentTransaction: {
              findFirst: jest.fn().mockResolvedValue({
                id: 1,
                transactionDetails: { method: 'MANUAL' },
              }),
              updateMany,
            },
          }),
      );

      await service.confirmManualRefund(1, 'r', { actor, note: 'ok' });

      const [[{ data }]] = updateMany.mock.calls as [
        [{ data: { transactionDetails: Record<string, unknown> } }],
      ];
      expect(data.transactionDetails.confirmedBy).toBe(actor.referenceId);
      expect(data.transactionDetails.confirmedByUserId).toBe(userId);
    });
  });
});
