import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { PaymentStatus } from '@prisma/client';
import { IDownloadResponse } from '@core/interceptors/file-download.interceptor';
import { AdminPaymentsController } from './admin-payments.controller';
import { PaymentGatewayFlowService } from '../services/payment-gateway-flow.service';
import { PaymentApiService } from '../services/payments.service';
import {
  PaymentIdParamDTO,
  PaymentListQueryDTO,
  PaymentSummaryQueryDTO,
  PaymentTrendsQueryDTO,
  RefundPaymentDto,
} from '../dtos/request';
import { RefundReason } from '../dtos/request/refund-payment.dto';
import {
  PaymentDetailResponseDTO,
  PaymentSummaryResponseDTO,
  PaymentTrendsResponseDTO,
} from '../dtos/response';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { UserRateLimitGuard } from '@common/guards/user-rate-limit.guard';
import { USER_RATE_LIMIT_KEY } from '@common/decorators/user-rate-limit.decorator';

const mockExportToCsv = jest.fn();
const mockGetPaymentDetailForStaff = jest.fn();

const mockConfirmManualRefund = jest.fn();
const mockReconcile = jest.fn();
const mockRefundPayment = jest.fn();
const mockGetMetricsTrends = jest.fn();
const mockGetMetricsSummary = jest.fn();
const mockGetPaymentsForAdmin = jest.fn();

const USER_REF = '3f1c2b7e-8a4d-4c6e-9b2a-1d5e7f9a0b3c';
const PROFESSIONAL_REF = '7b9e4d2a-1c3f-4a5b-8d6e-2f4a6c8e0d1b';

const mockUser = {
  id: 1,
  email: 'test@example.com',
  referenceId: 'ref-uuid',
  firstName: 'Test',
  lastName: 'User',
  accessLevelId: 1,
  userStatus: 'ACTIVE',
  profileStatus: 'COMPLETE',
  permissions: [],
  roles: [],
} as unknown as IUserDataOnJwt;

describe('AdminPaymentsController', () => {
  let controller: AdminPaymentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminPaymentsController],
      providers: [
        {
          provide: PaymentApiService,
          useValue: {
            exportToCsv: mockExportToCsv,
            getPaymentDetailForStaff: mockGetPaymentDetailForStaff,
            getPaymentsForAdmin: mockGetPaymentsForAdmin,
            getMetricsSummary: mockGetMetricsSummary,
            getMetricsTrends: mockGetMetricsTrends,
            refundPayment: mockRefundPayment,
            confirmManualRefund: mockConfirmManualRefund,
          },
        },
        {
          provide: PaymentGatewayFlowService,
          useValue: { reconcilePending: mockReconcile },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(UserRateLimitGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminPaymentsController>(AdminPaymentsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('export', () => {
    it('tiene el límite por usuario de exportaciones (admin-export)', () => {
      const name = new Reflector().get<string>(
        USER_RATE_LIMIT_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        controller.export,
      );
      expect(name).toBe('admin-export');
    });

    it('debe requerir el permiso de auditoría de pagos o admin:all', () => {
      // Arrange & Act
      const requiredPermissions = new Reflector().get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata, nunca se invoca desatado de la instancia
        controller.export,
      );

      // Assert
      expect(requiredPermissions).toEqual([
        PERMISSIONS.PAYMENTS.AUDIT_VIEW,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });

    it('debe delegar el export al service con el query recibido', async () => {
      // Arrange
      const query: PaymentListQueryDTO = { status: PaymentStatus.COMPLETED };
      const expected: IDownloadResponse = {
        buffer: Buffer.from('csv'),
        filename: 'pagos-2026-09-07.csv',
        format: 'csv',
      };
      mockExportToCsv.mockResolvedValue(expected);

      // Act
      const result = await controller.export(query);

      // Assert
      expect(mockExportToCsv).toHaveBeenCalledWith(query);
      expect(result).toBe(expected);
    });
  });

  it('reconcile delega con olderThanMinutes y limit', async () => {
    mockReconcile.mockResolvedValue({ checked: 0 });

    await controller.reconcile({ olderThanMinutes: 5, limit: 10 });

    expect(mockReconcile).toHaveBeenCalledWith(5, 10);
  });

  describe.each([
    [
      'usuario con JWT propio',
      { id: 9, referenceId: 'user-ref' },
      { referenceId: 'user-ref', userId: 9 },
    ],
    [
      'staff del emisor externo',
      { id: -1, staffId: 4, referenceId: 'staff-ref' },
      { referenceId: 'staff-ref', staffId: 4 },
    ],
  ])('actor de reembolsos: %s', (_caso, user, actor) => {
    const req = { user: user as never };

    it('confirmManualRefund pasa la nota y el actor', async () => {
      mockConfirmManualRefund.mockResolvedValue({});

      await controller.confirmManualRefund(
        { id: 'p', refundId: 'r' },
        { note: 'transferencia ok' },
        req,
      );

      expect(mockConfirmManualRefund).toHaveBeenCalledWith(
        'p',
        'r',
        'transferencia ok',
        actor,
      );
    });

    it('refund pasa el actor', async () => {
      const dto = { amount: 10 } as RefundPaymentDto;
      mockRefundPayment.mockResolvedValue({});

      await controller.refund({ id: 'p' }, dto, req);

      expect(mockRefundPayment).toHaveBeenCalledWith('p', dto, actor);
    });
  });

  // ==================== findAll ====================
  describe('findAll', () => {
    it('debe delegar la query (filtros por referenceId) al listado de gestión y retornar sus pagos', async () => {
      // Arrange
      const query: PaymentListQueryDTO = {
        userReferenceId: USER_REF,
        professionalReferenceId: PROFESSIONAL_REF,
        status: PaymentStatus.PENDING,
      };
      const expected: PaymentDetailResponseDTO[] = [
        { referenceId: 'pay-1' },
      ] as unknown as PaymentDetailResponseDTO[];
      mockGetPaymentsForAdmin.mockResolvedValue(expected);

      // Act
      const result = await controller.findAll(query);

      // Assert
      expect(mockGetPaymentsForAdmin).toHaveBeenCalledWith(query);
      expect(result).toBe(expected);
    });
  });

  // ==================== getSummary ====================
  describe('getSummary', () => {
    it('debe retornar el resumen de métricas de pagos', async () => {
      // Arrange
      const query: PaymentSummaryQueryDTO = {
        userReferenceId: USER_REF,
      };
      const expected: PaymentSummaryResponseDTO = {
        totalPayments: 5,
        successfulPayments: 4,
        totalAmount: 500,
        successRate: 80,
        averageAmount: 100,
      } as PaymentSummaryResponseDTO;
      mockGetMetricsSummary.mockResolvedValue(expected);

      // Act
      const result = await controller.getSummary(query);

      // Assert
      expect(mockGetMetricsSummary).toHaveBeenCalledWith(query);
      expect(result).toBe(expected);
    });
  });

  // ==================== getTrends ====================
  describe('getTrends', () => {
    it('debe retornar las tendencias de pagos para los días indicados', async () => {
      // Arrange
      const query: PaymentTrendsQueryDTO = {
        days: 30,
        userReferenceId: USER_REF,
      };
      const expected: PaymentTrendsResponseDTO = {
        trends: [],
        days: 30,
      };
      mockGetMetricsTrends.mockResolvedValue(expected);

      // Act
      const result = await controller.getTrends(query);

      // Assert
      expect(mockGetMetricsTrends).toHaveBeenCalledWith(query.days, USER_REF);
      expect(result).toBe(expected);
    });
  });

  // ==================== refund ====================
  describe('refund', () => {
    it('debe procesar un reembolso acotado al usuario autenticado y retornar el pago actualizado', async () => {
      // Arrange
      const param: PaymentIdParamDTO = { id: 'pay-1' };
      const dto = {
        amount: 50,
        reason: RefundReason.SERVICE_NOT_PROVIDED,
      } as RefundPaymentDto;
      const expected: PaymentDetailResponseDTO = {
        id: 'pay-1',
      } as unknown as PaymentDetailResponseDTO;
      mockRefundPayment.mockResolvedValue(expected);

      // Act
      const result = await controller.refund(param, dto, { user: mockUser });

      // Assert
      expect(mockRefundPayment).toHaveBeenCalledWith(param.id, dto, {
        referenceId: mockUser.referenceId,
        userId: mockUser.id,
      });
      expect(result).toBe(expected);
    });
  });

  describe('permisos de las acciones que mueven dinero', () => {
    const permissionsOf = (handler: keyof AdminPaymentsController) =>
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        (
          AdminPaymentsController.prototype as unknown as Record<string, object>
        )[handler],
      ) as string[];

    it.each<[keyof AdminPaymentsController]>([
      ['refund'],
      ['confirmManualRefund'],
    ])('%s exige el permiso de reembolso, no el de lectura', (handler) => {
      expect(permissionsOf(handler)).toEqual([
        PERMISSIONS.PAYMENTS.REFUND_DECIDE,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });
  });

  describe('findOne', () => {
    it('devuelve el detalle del pago pedido por referenceId', async () => {
      const detail = { referenceId: 'pay-ref' };
      mockGetPaymentDetailForStaff.mockResolvedValue(detail);

      const result = await controller.findOne({ referenceId: 'pay-ref' });

      expect(result).toBe(detail);
      expect(mockGetPaymentDetailForStaff).toHaveBeenCalledWith('pay-ref');
    });
  });
});
