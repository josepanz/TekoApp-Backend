import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentStatus, RefundRequestStatus } from '@prisma/client';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { RefundRequestsDbService } from '@modules/refund-requests-db/services/refund-requests-db.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { PaymentApiService } from '@api/payments/services/payments.service';
import { RefundSteps } from '@api/payments/interfaces/refund-steps.interface';
import { RefundRequestsService } from './refund-requests.service';

const mockFindPayment = jest.fn();
const mockCreate = jest.fn();
const mockFindByRef = jest.fn();
const mockHasPending = jest.fn();
const mockFindPaginated = jest.fn();
const mockCancel = jest.fn();
const mockReject = jest.fn();
const mockReserve = jest.fn();
const mockComplete = jest.fn();
const mockRelease = jest.fn();
const mockRunRefund = jest.fn();
const mockNotify = jest.fn();

const user = { id: 5, referenceId: 'user-ref' };
const payment = {
  id: 10,
  referenceId: 'pay-ref',
  userId: 5,
  status: PaymentStatus.COMPLETED,
  totalAmount: 1000,
  currencyCode: 'PYG',
  refundDetails: null as unknown,
};
const request = (extra: Record<string, unknown> = {}) => ({
  id: 7,
  referenceId: 'req-ref',
  paymentId: 10,
  requestedByUserId: 5,
  amount: null as number | null,
  reason: 'El profesional no vino',
  status: RefundRequestStatus.PENDING,
  decisionReason: null,
  decidedBy: null,
  decidedAt: null,
  refundTransactionRef: null,
  createdAt: new Date(),
  payment,
  requestedBy: { referenceId: 'user-ref', firstName: 'Ana', lastName: 'B' },
  ...extra,
});
const dto = { reason: 'El profesional no vino' };

describe('RefundRequestsService', () => {
  let service: RefundRequestsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefundRequestsService,
        {
          provide: PaymentDbService,
          useValue: { findPaymentByReferenceId: mockFindPayment },
        },
        {
          provide: RefundRequestsDbService,
          useValue: {
            create: mockCreate,
            findByReferenceId: mockFindByRef,
            hasPendingForPayment: mockHasPending,
            findPaginated: mockFindPaginated,
            cancel: mockCancel,
            reject: mockReject,
            reserveForRequest: mockReserve,
            completeApproval: mockComplete,
            releaseApproval: mockRelease,
          },
        },
        { provide: PaymentApiService, useValue: { runRefund: mockRunRefund } },
        { provide: NotificationsService, useValue: { create: mockNotify } },
      ],
    }).compile();

    service = module.get<RefundRequestsService>(RefundRequestsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('crear', () => {
    beforeEach(() => {
      mockFindPayment.mockResolvedValue(payment);
      mockHasPending.mockResolvedValue(false);
      mockCreate.mockResolvedValue(request());
    });

    it('debe registrar la solicitud pendiente del pagador', async () => {
      // Act
      const result = await service.create('pay-ref', user, dto);

      // Assert
      expect(result.status).toBe(RefundRequestStatus.PENDING);
      expect(result).not.toHaveProperty('decidedBy');
      expect(mockCreate).toHaveBeenCalledWith({
        paymentId: 10,
        requestedByUserId: 5,
        amount: undefined,
        reason: dto.reason,
        createdBy: 'user-ref',
      });
    });

    it.each([
      ['inexistente', null],
      ['de otro usuario', { ...payment, userId: 99 }],
    ])('debe responder 404 sobre un pago %s', async (_label, found) => {
      // Arrange
      mockFindPayment.mockResolvedValue(found);

      // Act & Assert
      await expect(service.create('pay-ref', user, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('debe rechazar un pago que no admite reembolso', async () => {
      // Arrange
      mockFindPayment.mockResolvedValue({
        ...payment,
        status: PaymentStatus.PENDING,
      });

      // Act & Assert
      await expect(service.create('pay-ref', user, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe responder 409 si ya hay una solicitud pendiente', async () => {
      // Arrange
      mockHasPending.mockResolvedValue(true);

      // Act & Assert
      await expect(service.create('pay-ref', user, dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe responder 409 si otra solicitud simultánea ganó', async () => {
      // Arrange
      mockCreate.mockResolvedValue(null);

      // Act & Assert
      await expect(service.create('pay-ref', user, dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe rechazar un monto mayor al saldo reembolsable', async () => {
      // Arrange
      mockFindPayment.mockResolvedValue({
        ...payment,
        status: PaymentStatus.PARTIAL_REFUNDED,
        refundDetails: { refundedAmount: 800 },
      });

      // Act & Assert
      await expect(
        service.create('pay-ref', user, { ...dto, amount: 201 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('aprobar', () => {
    beforeEach(() => {
      mockFindByRef.mockResolvedValue(request());
      mockRunRefund.mockImplementation(
        async (_ref: string, _amount: number, steps: RefundSteps) => {
          await steps.reserve(jest.fn());
          await steps.complete(3, 'gw-9');
        },
      );
    });

    it('debe reembolsar todo el saldo y marcar APPROVED dentro de los pasos del reembolso', async () => {
      // Act
      await service.approve('req-ref', 'staff-ref', 'Corresponde reembolsar');

      // Assert
      expect(mockRunRefund).toHaveBeenCalledWith(
        'pay-ref',
        1000,
        expect.any(Object),
      );
      expect(mockReserve).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: 7,
          paymentId: 10,
          amount: 1000,
          decidedBy: 'staff-ref',
        }),
      );
      expect(mockComplete).toHaveBeenCalledWith(7, 3, 'gw-9', {
        decisionReason: 'Corresponde reembolsar',
        decidedBy: 'staff-ref',
      });
      expect(mockNotify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.REFUND_REQUEST_APPROVED,
          data: {
            referenceId: 'pay-ref',
            refundRequestReferenceId: 'req-ref',
          },
        }),
        5,
      );
    });

    it('debe liberar la solicitud y propagar el error si el reembolso falla', async () => {
      // Arrange
      mockFindByRef.mockResolvedValue(request({ amount: 300 }));
      mockRunRefund.mockImplementation(
        async (_ref: string, _amount: number, steps: RefundSteps) => {
          await steps.rollback(3, 'timeout');
          throw new Error('pasarela caída');
        },
      );

      // Act & Assert
      await expect(
        service.approve('req-ref', 'staff-ref', 'Corresponde reembolsar'),
      ).rejects.toThrow('pasarela caída');
      expect(mockRelease).toHaveBeenCalledWith({
        requestId: 7,
        paymentId: 10,
        transactionId: 3,
        amount: 300,
        failureReason: 'timeout',
      });
      expect(mockComplete).not.toHaveBeenCalled();
      expect(mockNotify).not.toHaveBeenCalled();
    });

    it('debe responder 409 si la solicitud ya fue decidida', async () => {
      // Arrange
      mockFindByRef.mockResolvedValue(
        request({ status: RefundRequestStatus.APPROVED }),
      );

      // Act & Assert
      await expect(
        service.approve('req-ref', 'staff-ref', 'Corresponde reembolsar'),
      ).rejects.toThrow(ConflictException);
      expect(mockRunRefund).not.toHaveBeenCalled();
    });

    it('debe rechazar si ya no queda saldo suficiente', async () => {
      // Arrange
      mockFindByRef.mockResolvedValue(
        request({
          amount: 600,
          payment: { ...payment, refundDetails: { refundedAmount: 500 } },
        }),
      );

      // Act & Assert
      await expect(
        service.approve('req-ref', 'staff-ref', 'Corresponde reembolsar'),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe conservar la aprobación aunque falle el aviso', async () => {
      // Arrange
      mockNotify.mockRejectedValue(new Error('sin cola'));

      // Act & Assert
      await expect(
        service.approve('req-ref', 'staff-ref', 'Corresponde reembolsar'),
      ).resolves.toBeDefined();
    });
  });

  describe('rechazar', () => {
    beforeEach(() => mockFindByRef.mockResolvedValue(request()));

    it('debe guardar el motivo y avisar al usuario', async () => {
      // Arrange
      mockReject.mockResolvedValue(1);

      // Act
      await service.reject('req-ref', 'staff-ref', 'No corresponde');

      // Assert
      expect(mockReject).toHaveBeenCalledWith(7, {
        decisionReason: 'No corresponde',
        decidedBy: 'staff-ref',
      });
      expect(mockNotify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.REFUND_REQUEST_REJECTED,
          data: {
            referenceId: 'pay-ref',
            refundRequestReferenceId: 'req-ref',
          },
        }),
        5,
      );
    });

    it('debe responder 409 si ya no está pendiente', async () => {
      // Arrange
      mockReject.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.reject('req-ref', 'staff-ref', 'No corresponde'),
      ).rejects.toThrow(ConflictException);
      expect(mockNotify).not.toHaveBeenCalled();
    });
  });

  describe('cancelar', () => {
    beforeEach(() => mockFindByRef.mockResolvedValue(request()));

    it('debe cancelar la solicitud propia pendiente', async () => {
      // Arrange
      mockCancel.mockResolvedValue(1);

      // Act
      await service.cancel('req-ref', 5);

      // Assert
      expect(mockCancel).toHaveBeenCalledWith(7, 5);
    });

    it('debe responder 404 sobre una solicitud ajena', async () => {
      // Act & Assert
      await expect(service.cancel('req-ref', 99)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCancel).not.toHaveBeenCalled();
    });

    it('debe responder 409 si ya no puede cancelarse', async () => {
      // Arrange
      mockCancel.mockResolvedValue(0);

      // Act & Assert
      await expect(service.cancel('req-ref', 5)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('consultas', () => {
    it('debe listar solo las del usuario sin datos de staff', async () => {
      // Arrange
      mockFindPaginated.mockResolvedValue({
        data: [request()],
        pagination: {},
      });

      // Act
      const result = await service.listMine(5, {});

      // Assert
      expect(mockFindPaginated).toHaveBeenCalledWith({}, 5);
      expect(result.data[0]).not.toHaveProperty('requestedBy');
    });

    it('debe mostrar a staff desde cuándo hay un reembolso en curso', async () => {
      // Arrange
      const processingAt = new Date('2026-12-29T12:00:00Z');
      mockFindByRef.mockResolvedValue(request({ processingAt }));

      // Act
      const result = await service.getOne('req-ref');

      // Assert
      expect(result.processingAt).toEqual(processingAt);
    });

    it('debe listar todas con solicitante y saldo para staff', async () => {
      // Arrange
      mockFindPaginated.mockResolvedValue({
        data: [request()],
        pagination: {},
      });

      // Act
      const result = await service.listAll({});

      // Assert
      expect(result.data[0]).toMatchObject({
        refundableAmount: 1000,
        requestedBy: { firstName: 'Ana' },
      });
    });

    it('debe responder 404 si la solicitud no existe', async () => {
      // Arrange
      mockFindByRef.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getOne('x')).rejects.toThrow(NotFoundException);
    });
  });
});
