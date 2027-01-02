// src/api/payments/services/payments.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentStatus,
  PaymentProvider,
  PaymentMethod,
  ServiceStatus,
} from '@prisma/client';

import { PaymentApiService } from './payments.service';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { FeeCalculatorService } from '@modules/payments-db/services/fee-calculator.service';
import { TaxService } from '@api/tax/services/tax.service';
import { PaymentGatewayRegistry } from '@modules/payment-gateway/services/payment-gateway.registry';
import { ReportService } from '@modules/report/services/report.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { EmailService } from '@modules/email/services/email.service';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { RefundReason } from '../dtos/request/refund-payment.dto';
import { t } from '@common/i18n/i18n.helper';
import type { CreatePaymentDto } from '../dtos/request/create-payment.dto';
import type { RefundPaymentDto } from '../dtos/request/refund-payment.dto';
import type { CreatePaymentMethodRequestDTO } from '../dtos/request/create-payment-method.request.dto';
import type { UpdatePaymentMethodDto } from '../dtos/request/update-payment-method.dto';
import type { PaymentListQueryDTO } from '../dtos/request/payment-list.query.dto';
import { MAX_UNPAGED_LIST_ROWS } from '@common/dtos/pagination.dto';

// ============================================================
// Mocks a nivel de módulo — nunca inline en useValue
// ============================================================

// PaymentDbService
const mockFindServiceByReferenceId = jest.fn();
const mockFindProfessionalByReferenceId = jest.fn();
const mockFindExistingPayment = jest.fn();
const mockFindAcceptedOfferPrice = jest.fn();
const mockFindPromotionUsageForService = jest.fn();
const mockCreatePaymentWithTransaction = jest.fn();
const mockFindAllPayments = jest.fn();
const mockFindPaymentByReferenceId = jest.fn();
const mockFindPaymentDetailForStaff = jest.fn();
const mockUpdatePayment = jest.fn();
const mockUpdatePaymentConditional = jest.fn();
const mockReserveRefund = jest.fn();
const mockConfirmManualRefund = jest.fn();
const mockCompleteRefundTx = jest.fn();
const mockRollbackRefund = jest.fn();
const mockFindProfessionalIdByUserId = jest.fn();
const mockFindReceivedPayments = jest.fn();
const mockFindReceivedPayment = jest.fn();
const mockRegistryByName = jest.fn();
const manualReservation = (payment: unknown) => ({
  payment,
  transaction: { id: 9, referenceId: 'tx-ref-1' },
  plan: { method: 'MANUAL', reason: 'NOT_PROCESSED_BY_GATEWAY' },
});
const mockFindTransactionByExternalId = jest.fn();
const mockUpdateTransactionAndPaymentStatus = jest.fn();
const mockCreatePaymentMethod = jest.fn();
const mockFindAllPaymentMethods = jest.fn();
const mockFindPaymentMethodByReferenceId = jest.fn();
const mockUpdatePaymentMethod = jest.fn();
const mockSetPaymentMethodAsDefault = jest.fn();
const mockDeactivatePaymentMethodIfNotLast = jest.fn();
const mockGetPaymentSummary = jest.fn();
const mockGetPaymentTrends = jest.fn();

// FeeCalculatorService
const mockCalculateProviderFee = jest.fn();
const mockCalculatePlatformFee = jest.fn();

// TaxService
const mockCalculateTax = jest.fn();

// ReportService
const mockGenerate = jest.fn();

// NotificationsService
const mockNotificationsCreate = jest.fn();

// UsersDBService / EmailService (tarea 6 — alta de medio de pago)
const mockUsersFindById = jest.fn();
const mockUsersFindByReferenceId = jest.fn();
const mockSendEmailByType = jest.fn();

// ============================================================
// Fixtures reutilizables
// ============================================================

// PK interna (Int) vs UUID público (referenceId, lo que viaja en la wire API).
const BASE_PAYMENT_REF = 'pay-uuid-0001';
const BASE_PAYMENT_PK = 1;
const BASE_USER_ID = 42;
const BASE_PROFESSIONAL_ID = '77'; // referenceId (UUID) tal como viaja en el DTO
const BASE_PROFESSIONAL_PK = 99; // PK interna (Int) que resuelve findProfessionalByReferenceId
const BASE_SERVICE_REF = 'svc-uuid-0001';
const BASE_SERVICE_PK = 30;
const BASE_PM_REF = 'pm-uuid-0001';
const BASE_PM_PK = 5;
// referenceId (UUID v4 ficticio) del pagador y del profesional, como salen en la respuesta.
const BASE_USER_REF = '3f1c2b7e-8a4d-4c6e-9b2a-1d5e7f9a0b3c';
const BASE_PROFESSIONAL_REF = '7b9e4d2a-1c3f-4a5b-8d6e-2f4a6c8e0d1b';

function buildService(overrides: Record<string, unknown> = {}) {
  return {
    id: BASE_SERVICE_PK,
    userId: BASE_USER_ID,
    status: ServiceStatus.COMPLETED,
    professionalId: BASE_PROFESSIONAL_PK,
    finalAmount: 100,
    fixedPrice: null,
    totalAmount: null,
    ...overrides,
  };
}

function buildPayment(overrides: Record<string, unknown> = {}) {
  return {
    id: BASE_PAYMENT_PK,
    referenceId: BASE_PAYMENT_REF,
    userId: BASE_USER_ID,
    professionalId: BASE_PROFESSIONAL_PK,
    serviceId: BASE_SERVICE_PK,
    service: { referenceId: BASE_SERVICE_REF },
    users: { referenceId: BASE_USER_REF },
    professionals: { referenceId: BASE_PROFESSIONAL_REF },
    amount: 100,
    fee: 3,
    tax: 10.3,
    totalAmount: 113.3,
    currencyCode: 'USD',
    paymentMethod: PaymentMethod.CREDIT_CARD,
    paymentProvider: PaymentProvider.STRIPE,
    status: PaymentStatus.PENDING,
    refundDetails: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  };
}

function buildCreatePaymentDto(
  overrides: Partial<CreatePaymentDto> = {},
): CreatePaymentDto {
  return {
    professionalId: BASE_PROFESSIONAL_ID,
    serviceId: BASE_SERVICE_REF,
    amount: 100,
    paymentMethod: PaymentMethod.CREDIT_CARD,
    paymentProvider: PaymentProvider.STRIPE,
    currencyCode: 'USD',
    ...overrides,
  };
}

function buildRefundDto(
  overrides: Partial<RefundPaymentDto> = {},
): RefundPaymentDto {
  return {
    amount: 50,
    reason: RefundReason.CUSTOMER_REQUEST,
    ...overrides,
  };
}

// ============================================================
// Suite principal
// ============================================================

const STAFF = { referenceId: 'staff-ref', staffId: 4 };

describe('PaymentApiService', () => {
  let service: PaymentApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentApiService,
        {
          provide: PaymentDbService,
          useValue: {
            findServiceByReferenceId: mockFindServiceByReferenceId,
            findProfessionalByReferenceId: mockFindProfessionalByReferenceId,
            findExistingPayment: mockFindExistingPayment,
            findAcceptedOfferPrice: mockFindAcceptedOfferPrice,
            findPromotionUsageForService: mockFindPromotionUsageForService,
            createPaymentWithTransaction: mockCreatePaymentWithTransaction,
            findAllPayments: mockFindAllPayments,
            findPaymentByReferenceId: mockFindPaymentByReferenceId,
            findPaymentDetailForStaff: mockFindPaymentDetailForStaff,
            updatePayment: mockUpdatePayment,
            updatePaymentConditional: mockUpdatePaymentConditional,
            reserveRefund: mockReserveRefund,
            confirmManualRefund: mockConfirmManualRefund,
            completeRefundTransaction: mockCompleteRefundTx,
            rollbackRefund: mockRollbackRefund,
            findProfessionalIdByUserId: mockFindProfessionalIdByUserId,
            findReceivedPayments: mockFindReceivedPayments,
            findReceivedPayment: mockFindReceivedPayment,
            findTransactionByExternalId: mockFindTransactionByExternalId,
            updateTransactionAndPaymentStatus:
              mockUpdateTransactionAndPaymentStatus,
            createPaymentMethod: mockCreatePaymentMethod,
            findAllPaymentMethods: mockFindAllPaymentMethods,
            findPaymentMethodByReferenceId: mockFindPaymentMethodByReferenceId,
            updatePaymentMethod: mockUpdatePaymentMethod,
            setPaymentMethodAsDefault: mockSetPaymentMethodAsDefault,
            deactivatePaymentMethodIfNotLast:
              mockDeactivatePaymentMethodIfNotLast,
            getPaymentSummary: mockGetPaymentSummary,
            getPaymentTrends: mockGetPaymentTrends,
          },
        },
        {
          provide: PaymentGatewayRegistry,
          useValue: { byName: mockRegistryByName },
        },
        {
          provide: FeeCalculatorService,
          useValue: {
            calculateProviderFee: mockCalculateProviderFee,
            calculatePlatformFee: mockCalculatePlatformFee,
          },
        },
        {
          provide: TaxService,
          useValue: { calculateTax: mockCalculateTax },
        },
        {
          provide: ReportService,
          useValue: { generate: mockGenerate },
        },
        {
          provide: NotificationsService,
          useValue: { create: mockNotificationsCreate },
        },
        {
          provide: UsersDBService,
          useValue: {
            findById: mockUsersFindById,
            findByReferenceId: mockUsersFindByReferenceId,
          },
        },
        {
          provide: EmailService,
          useValue: { sendEmailByType: mockSendEmailByType },
        },
      ],
    }).compile();

    service = module.get<PaymentApiService>(PaymentApiService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // createPayment
  // ============================================================

  describe('createPayment', () => {
    it('DEF-BE-036: debe lanzar ForbiddenException si quien paga no es el dueño del servicio', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(
        buildService({ userId: BASE_USER_ID + 1 }),
      );
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, buildCreatePaymentDto()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('DEF-BE-036: debe lanzar BadRequestException si el profesional no es el asignado al servicio', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK + 1,
      });

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, buildCreatePaymentDto()),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('DEF-BE-034: debe lanzar ConflictException si el servicio no está COMPLETED y no crear nada', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(
        buildService({ status: ServiceStatus.PENDING }),
      );
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, buildCreatePaymentDto()),
      ).rejects.toThrow(ConflictException);
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('debe resolver el servicio por su UUID y calcular el fee del proveedor', async () => {
      // Arrange
      const dto = buildCreatePaymentDto();
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockFindServiceByReferenceId).toHaveBeenCalledWith(
        BASE_SERVICE_REF,
      );
      expect(mockCalculateProviderFee).toHaveBeenCalledWith(
        dto.amount,
        dto.paymentProvider,
      );
    });

    it('debe llamar a feeCalculator.calculatePlatformFee con amount + providerFee', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({ amount: 100 });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockCalculatePlatformFee).toHaveBeenCalledWith(103); // 100 + 3
    });

    it('debe llamar a taxService.calculateTax con la comisión de plataforma calculada', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({ amount: 100 });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockCalculateTax).toHaveBeenCalledWith(10.3);
    });

    it('debe lanzar NotFoundException si el servicio (UUID) no existe', async () => {
      // Arrange
      const dto = buildCreatePaymentDto();
      mockFindServiceByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.createPayment(BASE_USER_ID, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe lanzar NotFoundException si el profesional (UUID) no existe', async () => {
      // Arrange
      const dto = buildCreatePaymentDto();
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.createPayment(BASE_USER_ID, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe lanzar BadRequestException si ya existe un pago para el mismo servicio', async () => {
      // Arrange
      const dto = buildCreatePaymentDto();
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(buildPayment());

      // Act & Assert
      await expect(service.createPayment(BASE_USER_ID, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    // ── Tarea 7 (I-05, platform-hardening-2026-09): rechazar el pago con un medio vencido ──

    it('debe rechazar con errorCode PAYMENT_METHOD_EXPIRED cuando el método guardado ya venció', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({ paymentMethodId: 'pm-ref-1' });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockFindPaymentMethodByReferenceId.mockResolvedValue({
        id: 5,
        referenceId: 'pm-ref-1',
        userId: BASE_USER_ID,
        expiresAt: new Date('2020-01-01'),
      });

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, dto),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_METHOD_EXPIRED' },
      });
      expect(mockFindPaymentMethodByReferenceId).toHaveBeenCalledWith(
        'pm-ref-1',
        BASE_USER_ID,
      );
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando paymentMethodId no resuelve a un método del usuario', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({ paymentMethodId: 'pm-ajeno' });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockFindPaymentMethodByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.createPayment(BASE_USER_ID, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe permitir el pago cuando el método guardado no está vencido', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({ paymentMethodId: 'pm-ref-1' });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockFindPaymentMethodByReferenceId.mockResolvedValue({
        id: 5,
        referenceId: 'pm-ref-1',
        userId: BASE_USER_ID,
        expiresAt: new Date('2099-01-01'),
      });
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, dto),
      ).resolves.toBeDefined();
    });

    it('debe rechazar con errorCode PAYMENT_METHOD_EXPIRED cuando la tarjeta suelta (sin guardar) ya venció', async () => {
      // Arrange — sin paymentMethodId, mes/año vienen en paymentDetails.
      const dto = buildCreatePaymentDto({
        paymentDetails: { cardExpMonth: 1, cardExpYear: 2020 },
      });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, dto),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_METHOD_EXPIRED' },
      });
      expect(mockFindPaymentMethodByReferenceId).not.toHaveBeenCalled();
    });

    it('no debe validar expiración para métodos que no son tarjeta (ej. TRANSFER)', async () => {
      // Arrange
      const dto = buildCreatePaymentDto({
        paymentMethod: PaymentMethod.TRANSFER,
      });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, dto),
      ).resolves.toBeDefined();
    });

    it('debe crear el pago con la PK interna del servicio, fee, platformFee, tax y totalAmount calculados', async () => {
      // Arrange — `platformFee` es la comisión de la plataforma (antes mal guardada en `tax`);
      // `tax` ahora es el IVA real resuelto por `TaxService`, sumado aparte al total.
      const dto = buildCreatePaymentDto({ amount: 100 });
      const fee = 3;
      const platformFee = 10.3;
      const tax = 1.03;
      const expectedTotal = 100 + fee + platformFee + tax;
      const createdPayment = buildPayment({
        fee,
        platformFee,
        tax,
        totalAmount: expectedTotal,
      });

      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(fee);
      mockCalculatePlatformFee.mockResolvedValue(platformFee);
      mockCalculateTax.mockResolvedValue(tax);
      mockCreatePaymentWithTransaction.mockResolvedValue(createdPayment);

      // Act
      const result = await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          fee,
          platformFee,
          tax,
          totalAmount: expectedTotal,
          status: PaymentStatus.PENDING,
          userId: BASE_USER_ID,
          professionalId: BASE_PROFESSIONAL_PK,
          serviceId: BASE_SERVICE_PK,
        }),
        expect.any(String), // uuid generado dinámicamente
      );
      expect(result.totalAmount).toBe(expectedTotal);
      expect(result).not.toHaveProperty('id');
      expect(result.referenceId).toBe(BASE_PAYMENT_REF);
      expect(result.serviceId).toBe(BASE_SERVICE_REF);
    });

    it('debe usar PaymentStatus.PENDING como estado inicial al crear el pago', async () => {
      // Arrange
      const dto = buildCreatePaymentDto();
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(0);
      mockCalculatePlatformFee.mockResolvedValue(0);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ status: PaymentStatus.PENDING }),
        expect.any(String),
      );
    });

    it('debe dar totalAmount igual al comportamiento previo cuando el IVA está deshabilitado (default)', async () => {
      // Arrange — sin TaxConfig cargada, `TaxService.calculateTax` da 0, así que el total sigue
      // siendo `amount + fee + platformFee`, sin cambio de comportamiento respecto a antes de la
      // Fase 0011 (ver openspec/decisions.md).
      const dto = buildCreatePaymentDto({ amount: 100 });
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(3);
      mockCalculatePlatformFee.mockResolvedValue(10.3);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, dto);

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 113.3, tax: 0 }), // 100 + 3 + 10.3 + 0
        expect.any(String),
      );
    });
  });

  // ============================================================
  // createPayment — monto calculado por el servidor (DEF-BE-058)
  // ============================================================

  describe('createPayment (monto del servidor, DEF-BE-058)', () => {
    function arrange(serviceOverrides: Record<string, unknown> = {}) {
      mockFindServiceByReferenceId.mockResolvedValue(
        buildService(serviceOverrides),
      );
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null);
      mockFindAcceptedOfferPrice.mockResolvedValue(null);
      mockCalculateProviderFee.mockResolvedValue(0);
      mockCalculatePlatformFee.mockResolvedValue(0);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());
    }

    it('debe rechazar con 409 PAYMENT_AMOUNT_MISMATCH un amount del cliente distinto al del servidor', async () => {
      // Arrange
      arrange({ finalAmount: 270000 });

      // Act
      const call = service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: 1000 }),
      );

      // Assert
      await expect(call).rejects.toThrow(ConflictException);
      await expect(call).rejects.toMatchObject({
        response: {
          errorCode: 'PAYMENT_AMOUNT_MISMATCH',
          details: { expectedAmount: 270000, receivedAmount: 1000 },
        },
      });
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('debe cobrar el finalAmount del servicio cuando el cliente no manda amount', async () => {
      // Arrange
      arrange({ finalAmount: 270000 });

      // Act
      await service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: undefined }),
      );

      // Assert
      expect(mockCalculateProviderFee).toHaveBeenCalledWith(
        270000,
        PaymentProvider.STRIPE,
      );
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 270000 }),
        expect.any(String),
      );
    });

    it('debe aceptar un amount del cliente que coincide con el del servidor', async () => {
      // Arrange
      arrange({ finalAmount: 270000 });

      // Act
      await service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: 270000 }),
      );

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledTimes(1);
    });

    it('debe usar el precio de la oferta aceptada cuando el servicio no tiene finalAmount', async () => {
      // Arrange
      arrange({ finalAmount: null });
      mockFindAcceptedOfferPrice.mockResolvedValue(150000);

      // Act
      await service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: undefined }),
      );

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 150000 }),
        expect.any(String),
      );
    });

    it('debe caer al fixedPrice y luego al totalAmount del servicio', async () => {
      // Arrange
      arrange({ finalAmount: null, fixedPrice: 80000, totalAmount: 90000 });

      // Act
      await service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: undefined }),
      );

      // Assert
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 80000 }),
        expect.any(String),
      );
    });

    it('debe rechazar con 409 SERVICE_AMOUNT_UNKNOWN si el servicio no tiene ningún monto acordado', async () => {
      // Arrange
      arrange({ finalAmount: null });

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, buildCreatePaymentDto()),
      ).rejects.toMatchObject({
        response: { errorCode: 'SERVICE_AMOUNT_UNKNOWN' },
      });
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });

    it('debe descontar lo que registró la promoción aplicada antes de calcular fee y total', async () => {
      // Arrange
      arrange({ finalAmount: 100000 });
      mockFindPromotionUsageForService.mockResolvedValue({
        originalAmount: 100000,
        discountAmount: 10000,
      });

      // Act
      await service.createPayment(
        BASE_USER_ID,
        buildCreatePaymentDto({ amount: 90000, promotionCode: 'PROMO10' }),
      );

      // Assert
      expect(mockFindPromotionUsageForService).toHaveBeenCalledWith(
        BASE_USER_ID,
        BASE_SERVICE_REF,
        'PROMO10',
      );
      expect(mockCalculateProviderFee).toHaveBeenCalledWith(
        90000,
        PaymentProvider.STRIPE,
      );
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 90000 }),
        expect.any(String),
      );
    });

    it('debe rechazar con PAYMENT_AMOUNT_MISMATCH un amount sin descuento cuando la promo sí aplica', async () => {
      // Arrange
      arrange({ finalAmount: 100000 });
      mockFindPromotionUsageForService.mockResolvedValue({
        originalAmount: 100000,
        discountAmount: 10000,
      });

      // Act & Assert
      await expect(
        service.createPayment(
          BASE_USER_ID,
          buildCreatePaymentDto({ amount: 100000, promotionCode: 'PROMO10' }),
        ),
      ).rejects.toMatchObject({
        response: {
          errorCode: 'PAYMENT_AMOUNT_MISMATCH',
          details: { expectedAmount: 90000 },
        },
      });
    });

    it('debe rechazar con 409 PAYMENT_PROMOTION_NOT_APPLICABLE si la promo no fue aplicada al servicio', async () => {
      // Arrange
      arrange({ finalAmount: 100000 });
      mockFindPromotionUsageForService.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createPayment(
          BASE_USER_ID,
          buildCreatePaymentDto({ amount: undefined, promotionCode: 'NOPE' }),
        ),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_PROMOTION_NOT_APPLICABLE' },
      });
    });

    it('debe rechazar la promo aplicada sobre un precio distinto al vigente del servicio', async () => {
      // Arrange
      arrange({ finalAmount: 100000 });
      mockFindPromotionUsageForService.mockResolvedValue({
        originalAmount: 50000,
        discountAmount: 25000,
      });

      // Act & Assert
      await expect(
        service.createPayment(
          BASE_USER_ID,
          buildCreatePaymentDto({ amount: undefined, promotionCode: 'OLD' }),
        ),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_PROMOTION_NOT_APPLICABLE' },
      });
    });

    it('debe rechazar con 409 PAYMENT_AMOUNT_NOT_PAYABLE si el descuento deja el monto en cero', async () => {
      // Arrange
      arrange({ finalAmount: 100000 });
      mockFindPromotionUsageForService.mockResolvedValue({
        originalAmount: 100000,
        discountAmount: 100000,
      });

      // Act & Assert
      await expect(
        service.createPayment(
          BASE_USER_ID,
          buildCreatePaymentDto({ amount: undefined, promotionCode: 'FREE' }),
        ),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_AMOUNT_NOT_PAYABLE' },
      });
    });
  });

  // ============================================================
  // createPayment — reintento tras un pago terminal sin cobro (DEF-BE-055)
  // ============================================================

  describe('createPayment (reintento, DEF-BE-055)', () => {
    it('debe pedir solo pagos bloqueantes y crear uno nuevo si el previo FAILED/CANCELLED no aparece', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(null); // el db service ya excluye FAILED/CANCELLED
      mockCalculateProviderFee.mockResolvedValue(0);
      mockCalculatePlatformFee.mockResolvedValue(0);
      mockCalculateTax.mockResolvedValue(0);
      mockCreatePaymentWithTransaction.mockResolvedValue(buildPayment());

      // Act
      await service.createPayment(BASE_USER_ID, buildCreatePaymentDto());

      // Assert
      expect(mockFindExistingPayment).toHaveBeenCalledWith(
        BASE_USER_ID,
        BASE_SERVICE_PK,
      );
      expect(mockCreatePaymentWithTransaction).toHaveBeenCalledTimes(1);
    });

    it('debe seguir rechazando con 400 si hay un pago bloqueante (PENDING/PROCESSING/COMPLETED)', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(buildService());
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindExistingPayment.mockResolvedValue(
        buildPayment({ status: PaymentStatus.PROCESSING }),
      );

      // Act & Assert
      await expect(
        service.createPayment(BASE_USER_ID, buildCreatePaymentDto()),
      ).rejects.toThrow(BadRequestException);
      expect(mockCreatePaymentWithTransaction).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // getPaymentById
  // ============================================================

  describe('getPaymentById', () => {
    it('debe resolver el pago por su referenceId y exponer a las partes solo por su referenceId, sin ids internos', async () => {
      // Arrange
      const payment = buildPayment();
      mockFindPaymentByReferenceId.mockResolvedValue(payment);

      // Act
      const result = await service.getPaymentById(BASE_PAYMENT_REF);

      // Assert
      expect(result.referenceId).toBe(BASE_PAYMENT_REF);
      expect(result.serviceId).toBe(BASE_SERVICE_REF);
      expect(result.userReferenceId).toBe(BASE_USER_REF);
      expect(result.professionalReferenceId).toBe(BASE_PROFESSIONAL_REF);
      for (const key of ['id', 'userId', 'professionalId', 'users']) {
        expect(result).not.toHaveProperty(key);
      }
      expect(mockFindPaymentByReferenceId).toHaveBeenCalledWith(
        BASE_PAYMENT_REF,
      );
    });

    it('debe lanzar NotFoundException cuando el pago no existe', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getPaymentById('id-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ============================================================
  // getPaymentByIdForViewer
  // ============================================================

  describe('getPaymentByIdForViewer', () => {
    function buildViewer(overrides: Record<string, unknown> = {}) {
      return {
        id: BASE_USER_ID,
        permissions: [] as string[],
        ...overrides,
      } as unknown as import('@modules/auth/interfaces/user-data-on-jwt.interface').IUserDataOnJwt;
    }

    it('debe retornar el detalle cuando el viewer es el dueño del pago', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());

      // Act
      const result = await service.getPaymentByIdForViewer(
        BASE_PAYMENT_REF,
        buildViewer(),
      );

      // Assert
      expect(result.referenceId).toBe(BASE_PAYMENT_REF);
    });

    it('debe retornar el detalle cuando el viewer tiene payments.audit:read aunque no sea el dueño', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());

      // Act
      const result = await service.getPaymentByIdForViewer(
        BASE_PAYMENT_REF,
        buildViewer({ id: 999, permissions: ['payments.audit:read'] }),
      );

      // Assert
      expect(result.referenceId).toBe(BASE_PAYMENT_REF);
    });

    it('debe retornar el detalle cuando el viewer tiene admin:all aunque no sea el dueño', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());

      // Act
      const result = await service.getPaymentByIdForViewer(
        BASE_PAYMENT_REF,
        buildViewer({ id: 999, permissions: ['admin:all'] }),
      );

      // Assert
      expect(result.referenceId).toBe(BASE_PAYMENT_REF);
    });

    it('debe lanzar ForbiddenException cuando el viewer no es el dueño ni tiene permiso de auditoría', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());

      // Act & Assert
      await expect(
        service.getPaymentByIdForViewer(
          BASE_PAYMENT_REF,
          buildViewer({ id: 999 }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar NotFoundException cuando el pago no existe', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getPaymentByIdForViewer('id-inexistente', buildViewer()),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ============================================================
  // cancelPayment
  // ============================================================

  describe('getPaymentDetailForStaff', () => {
    it('lanza NotFoundException si el pago no existe', async () => {
      // Arrange
      mockFindPaymentDetailForStaff.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getPaymentDetailForStaff(BASE_PAYMENT_REF),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindPaymentDetailForStaff).toHaveBeenCalledWith(
        BASE_PAYMENT_REF,
      );
    });
  });

  describe('updatePayment', () => {
    it('DEF-BE-037: debe lanzar ForbiddenException si quien edita no es el dueño del pago y no escribir', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(
        buildPayment({ userId: 99, status: PaymentStatus.PENDING }),
      );

      // Act & Assert
      await expect(
        service.updatePayment(BASE_PAYMENT_REF, { amount: 1 }, BASE_USER_ID),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUpdatePayment).not.toHaveBeenCalled();
    });

    it('DEF-BE-050: editar amount/fee/total/moneda -> 409 PAYMENT_AMOUNT_IMMUTABLE y no escribe', async () => {
      mockFindPaymentByReferenceId.mockResolvedValue(
        buildPayment({ userId: BASE_USER_ID, status: PaymentStatus.PENDING }),
      );

      const attempt = service.updatePayment(
        BASE_PAYMENT_REF,
        { amount: 1, totalAmount: 5 },
        BASE_USER_ID,
      );

      await expect(attempt).rejects.toThrow(ConflictException);
      await expect(attempt).rejects.toMatchObject({
        response: {
          errorCode: 'PAYMENT_AMOUNT_IMMUTABLE',
          details: { fields: ['amount', 'totalAmount'] },
        },
      });
      expect(mockUpdatePayment).not.toHaveBeenCalled();
    });

    it('DEF-BE-050: editar solo campos no monetarios (description) sigue permitido', async () => {
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.PENDING,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockUpdatePayment.mockResolvedValue(payment);

      await service.updatePayment(
        BASE_PAYMENT_REF,
        { description: 'nuevo' },
        BASE_USER_ID,
      );

      expect(mockUpdatePayment).toHaveBeenCalledWith(payment.id, {
        description: 'nuevo',
      });
    });

    it('H-09: cambiar proveedor, medio, método guardado o cupón -> 409 PAYMENT_FIELD_IMMUTABLE y no escribe', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(
        buildPayment({ userId: BASE_USER_ID, status: PaymentStatus.PENDING }),
      );

      // Act
      const attempt = service.updatePayment(
        BASE_PAYMENT_REF,
        {
          paymentProvider: 'PAYPAL',
          promotionCode: 'PROMO',
        } as never,
        BASE_USER_ID,
      );

      // Assert
      await expect(attempt).rejects.toThrow(ConflictException);
      await expect(attempt).rejects.toMatchObject({
        response: {
          errorCode: 'PAYMENT_FIELD_IMMUTABLE',
          details: { fields: ['paymentProvider', 'promotionCode'] },
        },
      });
      expect(mockUpdatePayment).not.toHaveBeenCalled();
    });

    it('H-09: solo escribe la lista cerrada de campos editables', async () => {
      // Arrange
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.PENDING,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockUpdatePayment.mockResolvedValue(payment);

      // Act
      await service.updatePayment(
        BASE_PAYMENT_REF,
        {
          description: 'd',
          metadata: { a: 1 },
          isRecurring: true,
          recurringInterval: 'monthly',
          extraNoDeclarado: 'x',
        } as never,
        BASE_USER_ID,
      );

      // Assert
      expect(mockUpdatePayment).toHaveBeenCalledWith(payment.id, {
        description: 'd',
        metadata: { a: 1 },
        isRecurring: true,
        recurringInterval: 'monthly',
      });
    });
  });

  describe('cancelPayment', () => {
    it('debe lanzar ForbiddenException si el userId no coincide con el dueño del pago', async () => {
      // Arrange
      const payment = buildPayment({
        userId: 99,
        status: PaymentStatus.PENDING,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);

      // Act & Assert
      await expect(
        service.cancelPayment(BASE_PAYMENT_REF, BASE_USER_ID), // BASE_USER_ID = 42, owner = 99
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar BadRequestException si el pago no está en estado PENDING', async () => {
      // Arrange
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.COMPLETED,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);

      // Act & Assert
      await expect(
        service.cancelPayment(BASE_PAYMENT_REF, BASE_USER_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe cancelar el pago (usando la PK interna) cuando las validaciones pasan', async () => {
      // Arrange
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.PENDING,
      });
      const cancelledPayment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.CANCELLED,
      });
      mockFindPaymentByReferenceId
        .mockResolvedValueOnce(payment)
        .mockResolvedValueOnce(cancelledPayment);
      mockUpdatePaymentConditional.mockResolvedValue(1);

      // Act
      const result = await service.cancelPayment(
        BASE_PAYMENT_REF,
        BASE_USER_ID,
      );

      // Assert
      expect(mockUpdatePaymentConditional).toHaveBeenCalledWith(
        BASE_PAYMENT_PK,
        [PaymentStatus.PENDING],
        { status: PaymentStatus.CANCELLED },
      );
      expect(result.status).toBe(PaymentStatus.CANCELLED);
    });

    it('debe lanzar ConflictException si el estado cambió entre la validación y la escritura (carrera con otro proceso)', async () => {
      // Arrange
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.PENDING,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockUpdatePaymentConditional.mockResolvedValue(0); // otro proceso ya cambió el estado

      // Act & Assert
      await expect(
        service.cancelPayment(BASE_PAYMENT_REF, BASE_USER_ID),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ============================================================
  // confirmManualRefund
  // ============================================================

  describe('confirmManualRefund', () => {
    it.each([
      ['staff externo', { referenceId: 'staff-ref', staffId: 4 }],
      ['usuario', { referenceId: 'user-ref', userId: 9 }],
    ])('registra como autor al %s', async (_caso, actor) => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());
      mockConfirmManualRefund.mockResolvedValue({ id: 1 });

      // Act
      await service.confirmManualRefund(BASE_PAYMENT_REF, 'r', 'ok', actor);

      // Assert
      expect(mockConfirmManualRefund).toHaveBeenCalledWith(
        BASE_PAYMENT_PK,
        'r',
        { actor, note: 'ok' },
      );
    });

    it('avisa al pagador que el reembolso se completó', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());
      mockConfirmManualRefund.mockResolvedValue({ id: 1, amount: 50 });

      // Act
      await service.confirmManualRefund(BASE_PAYMENT_REF, 'r', 'ok', STAFF);

      // Assert
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: t('payments.NOTIFICATION_REFUNDED_TITLE'),
          message: t('payments.NOTIFICATION_REFUNDED_MESSAGE', { amount: 50 }),
          type: NotificationType.PAYMENT_REFUNDED,
          data: { referenceId: BASE_PAYMENT_REF },
        }),
        BASE_USER_ID,
      );
    });

    it('conserva la confirmación aunque falle el aviso', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());
      mockConfirmManualRefund.mockResolvedValue({ id: 1, amount: 50 });
      mockNotificationsCreate.mockRejectedValueOnce(new Error('sin cola'));

      // Act & Assert
      await expect(
        service.confirmManualRefund(BASE_PAYMENT_REF, 'r', 'ok', STAFF),
      ).resolves.toBeDefined();
    });

    it('no avisa si el reembolso ya estaba confirmado', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(buildPayment());
      mockConfirmManualRefund.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.confirmManualRefund(BASE_PAYMENT_REF, 'r', 'ok', STAFF),
      ).rejects.toThrow(ConflictException);
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // refundPayment
  // ============================================================

  describe('refundPayment', () => {
    // La validación de estado/monto disponible ahora vive dentro de
    // PaymentDbService#executeRefund (bajo lock de fila, ver payment-db.service.spec.ts) — acá
    // solo se prueba que el service orquestador haga el 404 rápido y delegue correctamente.

    it('debe lanzar NotFoundException si el pago no existe', async () => {
      // Arrange
      mockFindPaymentByReferenceId.mockResolvedValue(null);
      const dto = buildRefundDto({ amount: 50 });

      // Act & Assert
      await expect(
        service.refundPayment(BASE_PAYMENT_REF, dto, STAFF),
      ).rejects.toThrow(NotFoundException);
      expect(mockReserveRefund).not.toHaveBeenCalled();
    });

    it('DEF-BE-038: el staff puede reembolsar el pago de otro usuario (la autorización la da el permiso, no ser el pagador)', async () => {
      // Arrange
      const payment = buildPayment({
        userId: 99,
        status: PaymentStatus.COMPLETED,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(manualReservation(payment));
      const dto = buildRefundDto({ amount: 50 });

      // Act
      await service.refundPayment(BASE_PAYMENT_REF, dto, STAFF); // staff = 42, pagador = 99

      // Assert
      expect(mockReserveRefund).toHaveBeenCalledWith(
        BASE_PAYMENT_PK,
        50,
        dto.reason,
        { decide: expect.any(Function) as unknown },
      );
    });

    it('debe delegar el reembolso a reserveRefund con la PK interna, monto y motivo', async () => {
      // Arrange
      const completed = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.COMPLETED,
      });
      const partial = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.PARTIAL_REFUNDED,
      });
      mockFindPaymentByReferenceId
        .mockResolvedValueOnce(completed) // 404 + ownership check
        .mockResolvedValueOnce(partial); // re-fetch tras el reembolso
      mockReserveRefund.mockResolvedValue(manualReservation(partial));
      const dto = buildRefundDto({ amount: 50 });

      // Act
      const result = await service.refundPayment(BASE_PAYMENT_REF, dto, STAFF);

      // Assert
      expect(mockReserveRefund).toHaveBeenCalledWith(
        BASE_PAYMENT_PK,
        50,
        dto.reason,
        { decide: expect.any(Function) as unknown },
      );
      expect(result.status).toBe(PaymentStatus.PARTIAL_REFUNDED);
      // Pago sin pasarela -> reembolso MANUAL pendiente, con method y reason en la respuesta
      expect(result.refund).toEqual({
        transactionId: 'tx-ref-1',
        amount: 50,
        method: 'MANUAL',
        reason: 'NOT_PROCESSED_BY_GATEWAY',
        status: 'PENDING_MANUAL',
      });
      // I-05 (#16, IMPRESCINDIBLE): el cliente necesita confirmación del reembolso.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: t('payments.NOTIFICATION_REFUND_PENDING_TITLE'),
          message: t('payments.NOTIFICATION_REFUND_PENDING_MESSAGE', {
            amount: 50,
          }),
          type: NotificationType.PAYMENT_REFUNDED,
          data: { referenceId: BASE_PAYMENT_REF },
        }),
        BASE_USER_ID,
      );
    });

    it('debe conservar el reembolso aunque falle el aviso', async () => {
      // Arrange
      const payment = buildPayment({ status: PaymentStatus.COMPLETED });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(manualReservation(payment));
      mockNotificationsCreate.mockRejectedValue(new Error('sin cola'));

      // Act
      const result = await service.refundPayment(
        BASE_PAYMENT_REF,
        buildRefundDto({ amount: 50 }),
        STAFF,
      );

      // Assert
      expect(result.refund?.status).toBe('PENDING_MANUAL');
    });

    it('debe propagar el BadRequestException que lance executeRefund (ej. monto excede disponible)', async () => {
      // Arrange
      const payment = buildPayment({
        userId: BASE_USER_ID,
        status: PaymentStatus.COMPLETED,
      });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockRejectedValue(
        new BadRequestException(
          'El monto del reembolso excede el monto disponible',
        ),
      );
      const dto = buildRefundDto({ amount: 999 });

      // Act & Assert
      await expect(
        service.refundPayment(BASE_PAYMENT_REF, dto, STAFF),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('refundPayment con pasarela', () => {
    const gatewayReservation = (payment: unknown) => ({
      payment: {
        ...(payment as object),
        gatewayProvider: 'dinelco',
        gatewayOperationNumber: 'OP-1',
      },
      transaction: { id: 9, referenceId: 'tx-ref-1' },
      plan: { method: 'GATEWAY' },
    });

    it('plan GATEWAY: ejecuta gateway.refund con el operationNumber, completa la transacción y responde COMPLETED', async () => {
      const payment = buildPayment({ status: PaymentStatus.COMPLETED });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(gatewayReservation(payment));
      const gwRefund = jest.fn().mockResolvedValue({ reference: 'OP-1' });
      mockRegistryByName.mockReturnValue({ refund: gwRefund });

      const result = await service.refundPayment(
        BASE_PAYMENT_REF,
        buildRefundDto({ amount: 50 }),
        STAFF,
      );

      expect(gwRefund).toHaveBeenCalledWith({
        operationNumber: 'OP-1',
        clientReferenceId: BASE_PAYMENT_REF,
        amount: 50,
      });
      expect(mockCompleteRefundTx).toHaveBeenCalledWith(9, 'OP-1');
      expect(result.refund).toMatchObject({
        method: 'GATEWAY',
        status: 'COMPLETED',
      });
      expect(result.refund).not.toHaveProperty('reason');
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: t('payments.NOTIFICATION_REFUNDED_TITLE'),
        }),
        BASE_USER_ID,
      );
    });

    it('plan GATEWAY con la transacción ya cerrada: 409 y no avisa éxito', async () => {
      // Arrange
      const payment = buildPayment({ status: PaymentStatus.COMPLETED });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(gatewayReservation(payment));
      mockRegistryByName.mockReturnValue({
        refund: jest.fn().mockResolvedValue({ reference: 'OP-1' }),
      });
      mockCompleteRefundTx.mockResolvedValueOnce(false);

      // Act & Assert
      await expect(
        service.refundPayment(
          BASE_PAYMENT_REF,
          buildRefundDto({ amount: 50 }),
          STAFF,
        ),
      ).rejects.toThrow(ConflictException);
      expect(mockRollbackRefund).not.toHaveBeenCalled();
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });

    it('plan GATEWAY con la pasarela caída: revierte la reserva (rollback) y propaga el error', async () => {
      const payment = buildPayment({ status: PaymentStatus.COMPLETED });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(gatewayReservation(payment));
      const boom = new Error('gateway down');
      mockRegistryByName.mockReturnValue({
        refund: jest.fn().mockRejectedValue(boom),
      });

      await expect(
        service.refundPayment(
          BASE_PAYMENT_REF,
          buildRefundDto({ amount: 50 }),
          STAFF,
        ),
      ).rejects.toBe(boom);

      expect(mockRollbackRefund).toHaveBeenCalledWith(
        BASE_PAYMENT_PK,
        9,
        50,
        'gateway down',
      );
      expect(mockCompleteRefundTx).not.toHaveBeenCalled();
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });

    it('si falla completar tras un reembolso ya hecho por la pasarela no revierte la reserva', async () => {
      // Arrange
      const payment = buildPayment({ status: PaymentStatus.COMPLETED });
      mockFindPaymentByReferenceId.mockResolvedValue(payment);
      mockReserveRefund.mockResolvedValue(gatewayReservation(payment));
      mockRegistryByName.mockReturnValue({
        refund: jest.fn().mockResolvedValue({ reference: 'OP-1' }),
      });
      const boom = new Error('base caída');
      mockCompleteRefundTx.mockRejectedValue(boom);

      // Act & Assert
      await expect(
        service.refundPayment(
          BASE_PAYMENT_REF,
          buildRefundDto({ amount: 50 }),
          STAFF,
        ),
      ).rejects.toBe(boom);
      expect(mockRollbackRefund).not.toHaveBeenCalled();
    });
  });

  describe('cobros recibidos', () => {
    const received = buildPayment({
      status: PaymentStatus.COMPLETED,
      userId: 99,
      platformFee: 10,
      tax: 0,
      paidAt: new Date('2026-12-29T10:00:00Z'),
      refundDetails: null,
      tip: null,
      users: { email: 'pagador@x.py' },
    });

    beforeEach(() => mockFindProfessionalIdByUserId.mockResolvedValue(99));

    it('debe listar los cobros sin ningún dato del pagador', async () => {
      // Arrange
      mockFindReceivedPayments.mockResolvedValue({
        data: [received],
        pagination: { total: 1 },
      });

      // Act
      const result = await service.listReceivedPayments(BASE_USER_ID, {});

      // Assert
      expect(mockFindReceivedPayments).toHaveBeenCalledWith(99, {});
      expect(Object.keys(result.data[0]).sort()).toEqual(
        [
          'amount',
          'createdAt',
          'currencyCode',
          'paidAt',
          'platformFee',
          'professionalNetAmount',
          'referenceId',
          'refundedAmount',
          'serviceId',
          'status',
          'tax',
          'tip',
          'totalAmount',
        ].sort(),
      );
      expect(result.data[0]).toMatchObject({
        serviceId: BASE_SERVICE_REF,
        professionalNetAmount: 90,
        refundedAmount: 0,
      });
    });

    it('debe devolver el detalle de un cobro propio', async () => {
      // Arrange
      mockFindReceivedPayment.mockResolvedValue({
        ...received,
        refundDetails: { refundedAmount: 20 },
      });

      // Act
      const result = await service.getReceivedPayment(
        BASE_USER_ID,
        BASE_PAYMENT_REF,
      );

      // Assert
      expect(mockFindReceivedPayment).toHaveBeenCalledWith(
        99,
        BASE_PAYMENT_REF,
      );
      expect(result.refundedAmount).toBe(20);
    });

    it('debe responder 404 sobre un cobro de otro profesional', async () => {
      // Arrange
      mockFindReceivedPayment.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getReceivedPayment(BASE_USER_ID, BASE_PAYMENT_REF),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe responder 403 si el usuario no es profesional', async () => {
      // Arrange
      mockFindProfessionalIdByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.listReceivedPayments(BASE_USER_ID, {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFindReceivedPayments).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // getPayments
  // ============================================================
  describe('getPayments', () => {
    it('acota el listado sin paginar a los pagos más recientes (MAX_UNPAGED_LIST_ROWS)', async () => {
      mockFindAllPayments.mockResolvedValue([buildPayment()]);

      await service.getPayments(1);

      expect(mockFindAllPayments).toHaveBeenCalledWith(
        1,
        undefined,
        undefined,
        MAX_UNPAGED_LIST_ROWS,
      );
    });
  });

  // ============================================================
  // getPaymentsForAdmin
  // ============================================================
  describe('getPaymentsForAdmin', () => {
    it('debe resolver usuario y profesional por referenceId y filtrar el listado por sus ids internos', async () => {
      // Arrange
      mockUsersFindByReferenceId.mockResolvedValue({ id: BASE_USER_ID });
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindAllPayments.mockResolvedValue([buildPayment()]);
      const query: PaymentListQueryDTO = {
        userReferenceId: BASE_USER_REF,
        professionalReferenceId: BASE_PROFESSIONAL_REF,
        status: PaymentStatus.COMPLETED,
      };

      // Act
      const result = await service.getPaymentsForAdmin(query);

      // Assert
      expect(mockUsersFindByReferenceId).toHaveBeenCalledWith(BASE_USER_REF);
      expect(mockFindProfessionalByReferenceId).toHaveBeenCalledWith(
        BASE_PROFESSIONAL_REF,
      );
      expect(mockFindAllPayments).toHaveBeenCalledWith(
        BASE_USER_ID,
        BASE_PROFESSIONAL_PK,
        PaymentStatus.COMPLETED,
        MAX_UNPAGED_LIST_ROWS,
      );
      expect(result[0].userReferenceId).toBe(BASE_USER_REF);
    });

    it('debe listar sin filtros de partes cuando la query no trae referenceIds', async () => {
      // Arrange
      mockFindAllPayments.mockResolvedValue([]);

      // Act
      await service.getPaymentsForAdmin({});

      // Assert
      expect(mockUsersFindByReferenceId).not.toHaveBeenCalled();
      expect(mockFindProfessionalByReferenceId).not.toHaveBeenCalled();
      expect(mockFindAllPayments).toHaveBeenCalledWith(
        undefined,
        undefined,
        undefined,
        MAX_UNPAGED_LIST_ROWS,
      );
    });

    it('debe lanzar NotFoundException cuando el usuario del filtro no existe', async () => {
      // Arrange
      mockUsersFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getPaymentsForAdmin({ userReferenceId: BASE_USER_REF }),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindAllPayments).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando el profesional del filtro no existe', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getPaymentsForAdmin({
          professionalReferenceId: BASE_PROFESSIONAL_REF,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindAllPayments).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // exportToCsv
  // ============================================================
  describe('exportToCsv', () => {
    it('debe resolver los filtros por referenceId y pedir los pagos con sus ids internos, sin paginar', async () => {
      // Arrange
      mockUsersFindByReferenceId.mockResolvedValue({ id: BASE_USER_ID });
      mockFindProfessionalByReferenceId.mockResolvedValue({
        id: BASE_PROFESSIONAL_PK,
      });
      mockFindAllPayments.mockResolvedValue([buildPayment()]);
      mockGenerate.mockResolvedValue(Buffer.from('csv'));
      const query: PaymentListQueryDTO = {
        userReferenceId: BASE_USER_REF,
        professionalReferenceId: BASE_PROFESSIONAL_REF,
        status: PaymentStatus.COMPLETED,
      };

      // Act
      await service.exportToCsv(query);

      // Assert
      expect(mockFindAllPayments).toHaveBeenCalledWith(
        BASE_USER_ID,
        BASE_PROFESSIONAL_PK,
        PaymentStatus.COMPLETED,
      );
    });

    it('debe lanzar NotFoundException sin generar el CSV cuando el usuario del filtro no existe', async () => {
      // Arrange
      mockUsersFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.exportToCsv({ userReferenceId: BASE_USER_REF }),
      ).rejects.toThrow(NotFoundException);
      expect(mockGenerate).not.toHaveBeenCalled();
    });

    it('debe generar un CSV con una fila por pago y devolver el buffer del reportService', async () => {
      // Arrange
      mockFindAllPayments.mockResolvedValue([buildPayment()]);
      const csvBuffer = Buffer.from('csv-content');
      mockGenerate.mockResolvedValue(csvBuffer);

      // Act
      const result = await service.exportToCsv({});

      // Assert
      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            expect.objectContaining({
              referenceId: BASE_PAYMENT_REF,
              userReferenceId: BASE_USER_REF,
              professionalReferenceId: BASE_PROFESSIONAL_REF,
              serviceId: BASE_SERVICE_REF,
            }),
          ],
        }),
        { format: 'csv' },
      );
      expect(result.buffer).toBe(csvBuffer);
      expect(result.format).toBe('csv');
      expect(result.filename).toMatch(/^pagos-\d{4}-\d{2}-\d{2}\.csv$/);
    });
  });

  // ============================================================
  // getPaymentMethods
  // ============================================================

  describe('getPaymentMethods', () => {
    it('debe retornar los métodos de pago del usuario exponiendo solo su referenceId, sin PK ni userId', async () => {
      // Arrange
      const methods = [
        { id: BASE_PM_PK, referenceId: BASE_PM_REF, userId: BASE_USER_ID },
      ];
      mockFindAllPaymentMethods.mockResolvedValue(methods);

      // Act
      const result = await service.getPaymentMethods(BASE_USER_ID);

      // Assert
      expect(mockFindAllPaymentMethods).toHaveBeenCalledWith(BASE_USER_ID);
      expect(result).toHaveLength(1);
      expect(result[0].referenceId).toBe(BASE_PM_REF);
      expect(result[0]).not.toHaveProperty('id');
      expect(result[0]).not.toHaveProperty('userId');
    });
  });

  // ============================================================
  // createPaymentMethod
  // ============================================================

  describe('createPaymentMethod', () => {
    it('debe delegar la creación al dbService y exponer solo el referenceId del método creado', async () => {
      // Arrange
      const dto: CreatePaymentMethodRequestDTO = {
        name: 'Mi tarjeta VISA',
        type: 'CREDIT_CARD',
        provider: PaymentProvider.STRIPE,
        isDefault: false,
        details: { cardLast4: '4242' },
        externalId: 'pm_stripe_001',
      } as unknown as CreatePaymentMethodRequestDTO;
      const createdMethod = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
        ...dto,
      };
      mockCreatePaymentMethod.mockResolvedValue(createdMethod);

      // Act
      const result = await service.createPaymentMethod(BASE_USER_ID, dto);

      // Assert
      expect(mockCreatePaymentMethod).toHaveBeenCalledTimes(1);
      expect(result.referenceId).toBe(BASE_PM_REF);
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('userId');
    });

    it('debe disparar el aviso de alta de medio de pago sin bloquear la respuesta (tarea 6)', async () => {
      // Arrange
      const dto: CreatePaymentMethodRequestDTO = {
        name: 'Mi tarjeta VISA',
        type: 'CREDIT_CARD',
        provider: PaymentProvider.STRIPE,
        isDefault: false,
        details: { cardLast4: '4242' },
        externalId: 'pm_stripe_001',
      } as unknown as CreatePaymentMethodRequestDTO;
      const createdMethod = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
        ...dto,
      };
      const user = { id: BASE_USER_ID, email: 'cliente@example.com' };
      mockCreatePaymentMethod.mockResolvedValue(createdMethod);
      mockUsersFindById.mockResolvedValue(user);
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.createPaymentMethod(BASE_USER_ID, dto);
      // fire-and-forget: encadena un findById antes del sendEmailByType — un solo microtask
      // flush no alcanza, se espera un macrotask (setImmediate) para que ambos hayan corrido.
      await new Promise((resolve) => setImmediate(resolve));

      // Assert
      expect(mockUsersFindById).toHaveBeenCalledWith(BASE_USER_ID);
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        user.email,
        EmailTypeEnum.PAYMENT_METHOD_CREATED,
        user,
        undefined,
        expect.objectContaining({ dto: { methodLabel: dto.name } }),
      );
    });

    it('debe calcular y persistir expiresAt para una tarjeta con mes/año en details (tarea 7)', async () => {
      // Arrange
      const dto: CreatePaymentMethodRequestDTO = {
        name: 'Mi tarjeta VISA',
        type: 'CREDIT_CARD',
        provider: PaymentProvider.STRIPE,
        details: { cardLast4: '4242', cardExpMonth: 12, cardExpYear: 2030 },
      } as unknown as CreatePaymentMethodRequestDTO;
      mockCreatePaymentMethod.mockResolvedValue({
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
        ...dto,
      });
      mockUsersFindById.mockResolvedValue(null);

      // Act
      await service.createPaymentMethod(BASE_USER_ID, dto);

      // Assert — vence el 1° de enero de 2031 (último día válido: 31/12/2030).
      expect(mockCreatePaymentMethod).toHaveBeenCalledWith(
        expect.objectContaining({ expiresAt: new Date(2030, 12, 1) }),
      );
    });

    it('no debe calcular expiresAt para un método que no es tarjeta', async () => {
      // Arrange
      const dto: CreatePaymentMethodRequestDTO = {
        name: 'Transferencia bancaria',
        type: 'TRANSFER',
        provider: PaymentProvider.STRIPE,
        details: { bankName: 'Banco X' },
      } as unknown as CreatePaymentMethodRequestDTO;
      mockCreatePaymentMethod.mockResolvedValue({
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
        ...dto,
      });
      mockUsersFindById.mockResolvedValue(null);

      // Act
      await service.createPaymentMethod(BASE_USER_ID, dto);

      // Assert
      expect(mockCreatePaymentMethod).toHaveBeenCalledWith(
        expect.objectContaining({ expiresAt: null }),
      );
    });

    it('no debe fallar la creación ni intentar enviar el email cuando el usuario no se encuentra', async () => {
      // Arrange
      const dto: CreatePaymentMethodRequestDTO = {
        name: 'Mi tarjeta VISA',
        type: 'CREDIT_CARD',
        provider: PaymentProvider.STRIPE,
      } as unknown as CreatePaymentMethodRequestDTO;
      mockCreatePaymentMethod.mockResolvedValue({
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
        ...dto,
      });
      mockUsersFindById.mockResolvedValue(null);

      // Act
      const result = await service.createPaymentMethod(BASE_USER_ID, dto);
      await new Promise((resolve) => setImmediate(resolve));

      // Assert
      expect(result.referenceId).toBe(BASE_PM_REF);
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // updatePaymentMethod
  // ============================================================

  describe('updatePaymentMethod', () => {
    it('debe lanzar NotFoundException si el método de pago no existe', async () => {
      // Arrange
      mockFindPaymentMethodByReferenceId.mockResolvedValue(null);
      const dto: UpdatePaymentMethodDto = {
        name: 'Nuevo nombre',
      };

      // Act & Assert
      await expect(
        service.updatePaymentMethod('pm-inexistente', BASE_USER_ID, dto),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe marcar como default de forma atómica (clear+set) cuando isDefault es true', async () => {
      // Arrange
      const method = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
      };
      mockFindPaymentMethodByReferenceId.mockResolvedValue(method);
      mockSetPaymentMethodAsDefault.mockResolvedValue({
        ...method,
        isDefault: true,
      });
      const dto: UpdatePaymentMethodDto = {
        isDefault: true,
      };

      // Act
      await service.updatePaymentMethod(BASE_PM_REF, BASE_USER_ID, dto);

      // Assert
      expect(mockSetPaymentMethodAsDefault).toHaveBeenCalledWith(
        BASE_PM_PK,
        BASE_USER_ID,
        expect.objectContaining({ isDefault: true }),
      );
      expect(mockUpdatePaymentMethod).not.toHaveBeenCalled();
    });

    it('debe usar la actualización simple (sin tocar el default de otros) si isDefault es false', async () => {
      // Arrange
      const method = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
      };
      mockFindPaymentMethodByReferenceId.mockResolvedValue(method);
      mockUpdatePaymentMethod.mockResolvedValue({
        ...method,
        name: 'Actualizado',
      });
      const dto: UpdatePaymentMethodDto = {
        isDefault: false,
      };

      // Act
      await service.updatePaymentMethod(BASE_PM_REF, BASE_USER_ID, dto);

      // Assert
      expect(mockSetPaymentMethodAsDefault).not.toHaveBeenCalled();
      expect(mockUpdatePaymentMethod).toHaveBeenCalledWith(BASE_PM_PK, dto);
    });
  });

  // ============================================================
  // deletePaymentMethod
  // ============================================================

  describe('deletePaymentMethod', () => {
    it('debe lanzar NotFoundException si el método de pago no existe', async () => {
      // Arrange
      mockFindPaymentMethodByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.deletePaymentMethod('pm-inexistente', BASE_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe lanzar BadRequestException si es el único método activo', async () => {
      // Arrange
      const method = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
      };
      mockFindPaymentMethodByReferenceId.mockResolvedValue(method);
      mockDeactivatePaymentMethodIfNotLast.mockResolvedValue(false);

      // Act & Assert
      await expect(
        service.deletePaymentMethod(BASE_PM_REF, BASE_USER_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe desactivar el método (por su PK interna) cuando existen otros métodos activos', async () => {
      // Arrange
      const method = {
        id: BASE_PM_PK,
        referenceId: BASE_PM_REF,
        userId: BASE_USER_ID,
      };
      mockFindPaymentMethodByReferenceId.mockResolvedValue(method);
      mockDeactivatePaymentMethodIfNotLast.mockResolvedValue(true);

      // Act
      await service.deletePaymentMethod(BASE_PM_REF, BASE_USER_ID);

      // Assert
      expect(mockDeactivatePaymentMethodIfNotLast).toHaveBeenCalledWith(
        BASE_PM_PK,
        BASE_USER_ID,
      );
    });
  });

  // ============================================================
  // getMetricsSummary
  // ============================================================

  describe('getMetricsSummary', () => {
    it('debe calcular successRate correctamente como porcentaje redondeado', async () => {
      // Arrange
      mockGetPaymentSummary.mockResolvedValue({
        totalPayments: 120,
        successfulPayments: 98,
        failedPayments: 10,
        pendingPayments: 12,
        totalAmount: 15600000,
      });

      mockUsersFindByReferenceId.mockResolvedValue({ id: BASE_USER_ID });

      // Act
      const result = await service.getMetricsSummary({
        userReferenceId: BASE_USER_REF,
      });

      // Assert
      expect(result.successRate).toBe(81.67);
      expect(mockGetPaymentSummary).toHaveBeenCalledWith(
        BASE_USER_ID,
        undefined,
      );
    });

    it('debe retornar successRate 0 cuando no hay pagos', async () => {
      // Arrange
      mockGetPaymentSummary.mockResolvedValue({
        totalPayments: 0,
        successfulPayments: 0,
        failedPayments: 0,
        pendingPayments: 0,
        totalAmount: 0,
      });

      // Act
      const result = await service.getMetricsSummary({});

      // Assert
      expect(result.successRate).toBe(0);
      expect(result.averageAmount).toBe(0);
    });

    it('debe calcular averageAmount correctamente', async () => {
      // Arrange
      mockGetPaymentSummary.mockResolvedValue({
        totalPayments: 4,
        successfulPayments: 4,
        failedPayments: 0,
        pendingPayments: 0,
        totalAmount: 400,
      });

      // Act
      const result = await service.getMetricsSummary({});

      // Assert
      expect(result.averageAmount).toBe(100);
    });

    it('debe lanzar NotFoundException cuando el profesional del filtro no existe', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getMetricsSummary({
          professionalReferenceId: BASE_PROFESSIONAL_REF,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockGetPaymentSummary).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // getMetricsTrends
  // ============================================================

  describe('getMetricsTrends', () => {
    it('debe retornar objeto { trends, days } envolviendo el resultado del DB service', async () => {
      // Arrange
      const rawTrends = [
        {
          date: '2026-01-01',
          totalPayments: 5,
          totalAmount: 500,
          successfulPayments: 4,
          failedPayments: 1,
        },
        {
          date: '2026-01-02',
          totalPayments: 3,
          totalAmount: 300,
          successfulPayments: 3,
          failedPayments: 0,
        },
      ];
      const days = 30;
      mockGetPaymentTrends.mockResolvedValue(rawTrends);
      mockUsersFindByReferenceId.mockResolvedValue({ id: BASE_USER_ID });

      // Act
      const result = await service.getMetricsTrends(days, BASE_USER_REF);

      // Assert
      expect(result).toEqual({ trends: rawTrends, days });
      expect(mockGetPaymentTrends).toHaveBeenCalledWith(days, BASE_USER_ID);
    });

    it('debe pasar el usuario como undefined al dbService cuando no se filtra por uno', async () => {
      // Arrange
      mockGetPaymentTrends.mockResolvedValue([]);

      // Act
      await service.getMetricsTrends(7);

      // Assert
      expect(mockGetPaymentTrends).toHaveBeenCalledWith(7, undefined);
    });

    it('debe lanzar NotFoundException cuando el usuario del filtro no existe', async () => {
      // Arrange
      mockUsersFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getMetricsTrends(7, BASE_USER_REF)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockGetPaymentTrends).not.toHaveBeenCalled();
    });

    it('debe preservar el valor de days en la respuesta', async () => {
      // Arrange
      const days = 90;
      mockGetPaymentTrends.mockResolvedValue([]);

      // Act
      const result = await service.getMetricsTrends(days);

      // Assert
      expect(result.days).toBe(days);
    });
  });
});
