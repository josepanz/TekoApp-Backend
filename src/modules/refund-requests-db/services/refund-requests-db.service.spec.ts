import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, RefundRequestStatus } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { RefundRequestsDbService } from './refund-requests-db.service';

const mockCreate = jest.fn();
const mockFindUnique = jest.fn();
const mockFindMany = jest.fn();
const mockCount = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateMany = jest.fn();
const mockTransaction = jest.fn();
const mockReserveRefund = jest.fn();
const mockCompleteRefund = jest.fn();
const mockRollbackRefund = jest.fn();

const mockTx = {
  refundRequests: { update: mockUpdate, updateMany: mockUpdateMany },
};

const mockPrisma = {
  extended: {
    refundRequests: {
      create: mockCreate,
      findUnique: mockFindUnique,
      findMany: mockFindMany,
      count: mockCount,
      updateMany: mockUpdateMany,
    },
    $transaction: mockTransaction,
  },
};

const openWhere = {
  id: 7,
  status: RefundRequestStatus.PENDING,
  processingAt: null,
};
const decision = { decisionReason: 'Corresponde reembolsar', decidedBy: 's-1' };
const reservation = {
  requestId: 7,
  paymentId: 10,
  amount: 500,
  decide: jest.fn(),
  ...decision,
};

describe('RefundRequestsDbService', () => {
  let service: RefundRequestsDbService;

  beforeEach(async () => {
    mockTransaction.mockImplementation(
      (callback: (tx: typeof mockTx) => Promise<unknown>) => callback(mockTx),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefundRequestsDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
        {
          provide: PaymentDbService,
          useValue: {
            reserveRefund: mockReserveRefund,
            completeRefundTransaction: mockCompleteRefund,
            rollbackRefund: mockRollbackRefund,
          },
        },
      ],
    }).compile();

    service = module.get<RefundRequestsDbService>(RefundRequestsDbService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    const input = {
      paymentId: 10,
      requestedByUserId: 5,
      reason: 'El profesional no vino',
      createdBy: 'u-1',
    };

    it('debe devolver null si el índice único rechaza una segunda solicitud pendiente', async () => {
      // Arrange
      mockCreate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('duplicado', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      );

      // Act
      const result = await service.create(input);

      // Assert
      expect(result).toBeNull();
    });

    it('debe propagar cualquier otro error de la base', async () => {
      // Arrange
      mockCreate.mockRejectedValue(new Error('sin conexión'));

      // Act & Assert
      await expect(service.create(input)).rejects.toThrow('sin conexión');
    });
  });

  describe('cancel y reject', () => {
    it('debe cancelar solo una solicitud pendiente propia sin reembolso en curso', async () => {
      // Arrange
      mockUpdateMany.mockResolvedValue({ count: 1 });

      // Act
      const count = await service.cancel(7, 5);

      // Assert
      expect(count).toBe(1);
      expect(mockUpdateMany).toHaveBeenCalledWith({
        where: { ...openWhere, requestedByUserId: 5 },
        data: { status: RefundRequestStatus.CANCELLED },
      });
    });

    it('debe rechazar solo si sigue pendiente, guardando motivo y actor', async () => {
      // Arrange
      mockUpdateMany.mockResolvedValue({ count: 0 });

      // Act
      const count = await service.reject(7, decision);

      // Assert
      expect(count).toBe(0);
      expect(mockUpdateMany).toHaveBeenCalledWith({
        where: openWhere,
        data: expect.objectContaining({
          status: RefundRequestStatus.REJECTED,
          ...decision,
        }) as unknown,
      });
    });
  });

  describe('reserveForRequest', () => {
    it('no debe reservar dinero si otra decisión ya tomó la solicitud', async () => {
      // Arrange
      mockUpdateMany.mockResolvedValue({ count: 0 });

      // Act & Assert
      await expect(service.reserveForRequest(reservation)).rejects.toThrow(
        ConflictException,
      );
      expect(mockReserveRefund).not.toHaveBeenCalled();
    });

    it('debe aprobar en la misma transacción un reembolso manual', async () => {
      // Arrange
      mockUpdateMany.mockResolvedValue({ count: 1 });
      mockReserveRefund.mockResolvedValue({
        transaction: { referenceId: 'txn-1' },
        plan: { method: 'MANUAL' },
      });

      // Act
      await service.reserveForRequest(reservation);

      // Assert
      expect(mockReserveRefund).toHaveBeenCalledWith(
        10,
        500,
        decision.decisionReason,
        { tx: mockTx, decide: reservation.decide },
      );
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 7 },
        data: expect.objectContaining({
          status: RefundRequestStatus.APPROVED,
          refundTransactionRef: 'txn-1',
          ...decision,
        }) as unknown,
      });
    });

    it('debe dejar la solicitud pendiente mientras la pasarela no responda', async () => {
      // Arrange
      mockUpdateMany.mockResolvedValue({ count: 1 });
      mockReserveRefund.mockResolvedValue({
        transaction: { referenceId: 'txn-1' },
        plan: { method: 'GATEWAY' },
      });

      // Act
      await service.reserveForRequest(reservation);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { refundTransactionRef: 'txn-1' },
      });
    });
  });

  it('debe completar la transacción y marcar APPROVED juntas', async () => {
    // Arrange
    mockCompleteRefund.mockResolvedValue(true);
    mockUpdateMany.mockResolvedValue({ count: 1 });

    // Act
    await service.completeApproval(7, 3, 'gw-9', decision);

    // Assert
    expect(mockCompleteRefund).toHaveBeenCalledWith(3, 'gw-9', mockTx);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 7, status: RefundRequestStatus.PENDING },
      data: expect.objectContaining({
        status: RefundRequestStatus.APPROVED,
        processingAt: null,
      }) as unknown,
    });
  });

  it('no debe marcar APPROVED si la transacción ya no está en proceso', async () => {
    // Arrange
    mockCompleteRefund.mockResolvedValue(false);

    // Act
    const closed = await service.completeApproval(7, 3, 'gw-9', decision);

    // Assert
    expect(closed).toBe(false);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it('no debe liberar la solicitud si la transacción ya no está en proceso', async () => {
    // Arrange
    mockRollbackRefund.mockResolvedValue(false);

    // Act
    await service.releaseApproval({
      requestId: 7,
      paymentId: 10,
      transactionId: 3,
      amount: 500,
      failureReason: 'timeout',
    });

    // Assert
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it('debe revertir el saldo y liberar la solicitud si la pasarela falla', async () => {
    // Arrange
    mockRollbackRefund.mockResolvedValue(true);
    mockUpdateMany.mockResolvedValue({ count: 1 });

    // Act
    await service.releaseApproval({
      requestId: 7,
      paymentId: 10,
      transactionId: 3,
      amount: 500,
      failureReason: 'timeout',
    });

    // Assert
    expect(mockRollbackRefund).toHaveBeenCalledWith(
      10,
      3,
      500,
      'timeout',
      mockTx,
    );
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 7, status: RefundRequestStatus.PENDING },
      data: { processingAt: null, refundTransactionRef: null },
    });
  });

  it('debe paginar filtrando por el usuario cuando lista las propias', async () => {
    // Arrange
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);

    // Act
    await service.findPaginated({ status: 'PENDING' }, 5);

    // Assert
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { requestedByUserId: 5, status: 'PENDING' },
      }),
    );
  });

  it('debe filtrar por el pago sin pasar la clave cruda al where', async () => {
    // Arrange
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);

    // Act
    await service.findPaginated({ paymentReferenceId: 'pay-ref' }, 5);

    // Assert
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { requestedByUserId: 5, payment: { referenceId: 'pay-ref' } },
      }),
    );
  });

  it('debe filtrar por dueño aunque el id sea 0', async () => {
    // Arrange
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);

    // Act
    await service.findPaginated({}, 0);

    // Assert
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { requestedByUserId: 0 } }),
    );
  });
});
