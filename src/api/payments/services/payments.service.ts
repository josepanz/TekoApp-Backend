// src/api/payments/services/payments.service.ts
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { FeeCalculatorService } from '@modules/payments-db/services/fee-calculator.service';
import { TaxService } from '@api/tax/services/tax.service';
import { PaymentGatewayCapabilities } from '@modules/payment-gateway/interfaces/payment-gateway-provider.interface';
import { PaymentGatewayRegistry } from '@modules/payment-gateway/services/payment-gateway.registry';
import {
  decideRefundPlan,
  RefundDecisionContext,
  RefundPlan,
} from '@modules/payments-db/helpers/refund-plan.helper';
import {
  RefundOutcome,
  RefundSteps,
} from '../interfaces/refund-steps.interface';
import { ReportService } from '@modules/report/services/report.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { EmailService } from '@modules/email/services/email.service';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { IDownloadResponse } from '@core/interceptors/file-download.interceptor';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { StaffActor } from '@modules/auth/staff/staff-principal';
import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ServiceStatus,
} from '@prisma/client';
import { PaymentSummaryResponseDTO } from '../dtos/response/payment-summary.response.dto';
import { PaymentTrendsResponseDTO } from '../dtos/response/payment-trends.response.dto';
import { mapAdminPaymentDetail } from '../helpers/admin-payment-detail.helper';
import {
  AdminPaymentDetailResponseDTO,
  PaymentDetailResponseDTO,
  PaymentMethodDetailResponseDTO,
  PendingManualRefundResponseDTO,
} from '../dtos/response';
import { v4 as uuidv4 } from 'uuid';
import {
  CreatePaymentDto,
  UpdatePaymentDto,
  PAYMENT_IMMUTABLE_FIELDS,
  PAYMENT_CHARGE_FIELDS,
  RefundPaymentDto,
  UpdatePaymentMethodDto,
  CreatePaymentMethodRequestDTO,
  PaymentListQueryDTO,
} from '../dtos/request';
import {
  mapPaymentToResponse,
  mapPaymentsToResponse,
  mapPaymentMethodToResponse,
} from '../helpers/payments-response.helper';
import {
  PAYMENTS_EXPORT_COLUMNS,
  mapPaymentsToExportRows,
} from '../helpers/payments-export.helper';

import { t } from '@common/i18n/i18n.helper';
import { mapReceivedPayment } from '../helpers/received-payments-response.helper';
import { ReceivedPaymentsQueryDTO } from '../dtos/request/received-payments-query.dto';
import {
  ReceivedPaymentResponseDTO,
  ReceivedPaymentsListResponseDTO,
} from '../dtos/response/received-payment.response.dto';
import { MAX_UNPAGED_LIST_ROWS } from '@common/dtos/pagination.dto';

// Tarea 7 (platform-hardening-2026-09): tipos de PaymentMethod que efectivamente vencen — el
// resto (CASH, QR, LINK, TRANSFER, WALLET, MOBILE_WALLET, CRYPTO) no tiene mes/año de expiración.
const CARD_PAYMENT_METHODS = new Set<PaymentMethod>([
  PaymentMethod.CREDIT_CARD,
  PaymentMethod.DEBIT_CARD,
  PaymentMethod.PREPAID_CARD,
]);

@Injectable()
export class PaymentApiService {
  private readonly logger = new Logger(PaymentApiService.name);

  constructor(
    private readonly dbService: PaymentDbService,
    private readonly feeCalculator: FeeCalculatorService,
    private readonly taxService: TaxService,
    private readonly reportService: ReportService,
    private readonly notificationsService: NotificationsService,
    private readonly usersDb: UsersDBService,
    private readonly emailService: EmailService,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
  ) {}

  // ==================== PAGOS ====================

  /**
   * Resuelve el UUID público del pago (recibido en la URL) a la entidad completa con su PK interna
   * (Int). Lanza NotFound si no existe. El id numérico nunca se expone en la respuesta.
   */
  private async getPaymentEntityByRef(referenceId: string) {
    const payment = await this.dbService.findPaymentByReferenceId(referenceId);
    if (!payment) throw new NotFoundException(t('payments.NOT_FOUND'));
    return payment;
  }

  /**
   * Fecha en la que vence una tarjeta a partir del mes/año impreso — válida hasta el último día
   * del mes indicado, así que expira al primer día del mes siguiente (`new Date(year, month, 1)`,
   * `month` en base 1 acá: si `month=12` da el 1° de enero del año siguiente).
   */
  private computeCardExpiresAt(month: unknown, year: unknown): Date | null {
    if (typeof month !== 'number' || typeof year !== 'number') return null;
    if (month < 1 || month > 12) return null;
    return new Date(year, month, 1);
  }

  /**
   * Tarea 7 (platform-hardening-2026-09): decisión de José — el backend rechaza el pago con un
   * medio de pago vencido, con un `errorCode` tipado para que el cliente pueda deshabilitar el
   * método en el selector en vez de mostrar un error genérico. Dos caminos: método guardado
   * (`paymentMethodId`, chequea la columna `expiresAt` ya persistida) o tarjeta suelta sin
   * guardar (`paymentDetails.cardExpMonth/cardExpYear`, calculado al vuelo).
   */
  private async assertPaymentMethodNotExpired(
    userId: number,
    dto: CreatePaymentDto,
  ): Promise<void> {
    const now = new Date();

    if (dto.paymentMethodId) {
      const method = await this.dbService.findPaymentMethodByReferenceId(
        dto.paymentMethodId,
        userId,
      );
      if (!method) throw new NotFoundException(t('payments.METHOD_NOT_FOUND'));

      if (method.expiresAt && method.expiresAt <= now) {
        throw new BadRequestException({
          message: t('payments.PAYMENT_METHOD_EXPIRED'),
          errorCode: 'PAYMENT_METHOD_EXPIRED',
          details: {
            paymentMethodId: dto.paymentMethodId,
            expiresAt: method.expiresAt,
          },
        });
      }
      return;
    }

    if (!CARD_PAYMENT_METHODS.has(dto.paymentMethod)) return;
    const expiresAt = this.computeCardExpiresAt(
      dto.paymentDetails?.cardExpMonth,
      dto.paymentDetails?.cardExpYear,
    );
    if (expiresAt && expiresAt <= now) {
      throw new BadRequestException({
        message: t('payments.PAYMENT_METHOD_EXPIRED'),
        errorCode: 'PAYMENT_METHOD_EXPIRED',
        details: { expiresAt },
      });
    }
  }

  /**
   * DEF-BE-058: monto (sin comisiones ni impuestos) calculado por el servidor.
   *  base = service.finalAmount (tarifa por horas reales u opción de presupuesto elegida)
   *         ?? precio de la oferta aceptada ?? service.fixedPrice ?? service.totalAmount
   *  amount = base - descuento de la promoción (la que registró POST /promotions/apply)
   * Un `dto.amount` que no coincide se rechaza con 409 PAYMENT_AMOUNT_MISMATCH.
   */
  private async resolvePaymentAmount(
    userId: number,
    service: NonNullable<
      Awaited<ReturnType<PaymentDbService['findServiceByReferenceId']>>
    >,
    dto: CreatePaymentDto,
  ): Promise<number> {
    const toNumber = (v: unknown) => (v == null ? null : Number(v));
    const base =
      toNumber(service.finalAmount) ??
      (await this.dbService.findAcceptedOfferPrice(service.id)) ??
      toNumber(service.fixedPrice) ??
      toNumber(service.totalAmount);
    if (base === null || !(base > 0)) {
      throw new ConflictException({
        message: t('payments.SERVICE_AMOUNT_UNKNOWN'),
        errorCode: 'SERVICE_AMOUNT_UNKNOWN',
      });
    }

    let discount = 0;
    if (dto.promotionCode) {
      const usage = await this.dbService.findPromotionUsageForService(
        userId,
        dto.serviceId,
        dto.promotionCode,
      );
      if (!usage || Math.abs(usage.originalAmount - base) > 0.005) {
        throw new ConflictException({
          message: t('payments.PROMOTION_NOT_APPLICABLE'),
          errorCode: 'PAYMENT_PROMOTION_NOT_APPLICABLE',
          details: { promotionCode: dto.promotionCode },
        });
      }
      discount = Math.min(usage.discountAmount, base);
    }

    const amount = Math.round((base - discount) * 100) / 100;
    if (!(amount > 0)) {
      throw new ConflictException({
        message: t('payments.AMOUNT_NOT_PAYABLE'),
        errorCode: 'PAYMENT_AMOUNT_NOT_PAYABLE',
        details: { expectedAmount: amount },
      });
    }
    if (dto.amount !== undefined && Math.abs(dto.amount - amount) > 0.005) {
      throw new ConflictException({
        message: t('payments.AMOUNT_MISMATCH'),
        errorCode: 'PAYMENT_AMOUNT_MISMATCH',
        details: { expectedAmount: amount, receivedAmount: dto.amount },
      });
    }
    return amount;
  }

  async createPayment(
    userId: number,
    dto: CreatePaymentDto,
  ): Promise<PaymentDetailResponseDTO> {
    const service = await this.dbService.findServiceByReferenceId(
      dto.serviceId,
    );
    if (!service) throw new NotFoundException(t('payments.SERVICE_NOT_FOUND'));
    // DEF-BE-034: solo se paga un servicio ya completado (antes se aceptaba un pago sobre un
    // servicio PENDING/ACCEPTED/CANCELLED, con un monto que ni siquiera existía todavía).
    if (service.status !== ServiceStatus.COMPLETED) {
      throw new ConflictException(t('payments.SERVICE_NOT_COMPLETED'));
    }

    const professional = await this.dbService.findProfessionalByReferenceId(
      dto.professionalId,
    );
    if (!professional) {
      throw new NotFoundException(t('payments.PROFESSIONAL_NOT_FOUND'));
    }

    // DEF-BE-036: el pagador tiene que ser el dueño del servicio y el profesional, el asignado
    // (antes cualquier usuario autenticado podía registrar un pago sobre el servicio de otro, o
    // con un profesional que nunca lo prestó).
    if (service.userId !== userId) {
      throw new ForbiddenException(t('payments.NOT_SERVICE_OWNER'));
    }
    if (service.professionalId !== professional.id) {
      throw new BadRequestException(t('payments.PROFESSIONAL_MISMATCH'));
    }

    const existingPayment = await this.dbService.findExistingPayment(
      userId,
      service.id,
    );
    if (existingPayment) {
      throw new BadRequestException(t('payments.ALREADY_EXISTS_FOR_SERVICE'));
    }

    // Tarea 7: rechazo temprano, antes de calcular fees/impuestos o tocar la DB de escritura.
    await this.assertPaymentMethodNotExpired(userId, dto);

    // DEF-BE-058: el monto sale del servidor, nunca del cliente.
    const amount = await this.resolvePaymentAmount(userId, service, dto);

    const fee = await this.feeCalculator.calculateProviderFee(
      amount,
      dto.paymentProvider,
    );
    // `platformFee` es la comisión de la plataforma (antes se guardaba, mal nombrada, en el campo
    // `tax`) — `tax` ahora es el IVA real (`TaxService`), deshabilitado por default hasta contar
    // con una tasa real de asesoría fiscal (ver openspec/decisions.md, Fase 0011).
    const platformFee = await this.feeCalculator.calculatePlatformFee(
      amount + fee,
    );
    const tax = await this.taxService.calculateTax(platformFee);
    const totalAmount = amount + fee + platformFee + tax;

    const transactionId = uuidv4();

    const payment = await this.dbService.createPaymentWithTransaction(
      {
        userId,
        professionalId: professional.id,
        serviceId: service.id,
        currencyCode: dto.currencyCode,
        amount,
        paymentMethod: dto.paymentMethod,
        paymentProvider: dto.paymentProvider,
        fee,
        tax,
        platformFee,
        totalAmount,
        transactionId,
        status: PaymentStatus.PENDING,
      },
      transactionId,
    );
    return mapPaymentToResponse(payment);
  }

  /**
   * Filtros del listado de gestión: el staff manda usuario y profesional por `referenceId`; la
   * consulta usa los ids internos. 404 si alguno no existe.
   */
  private async resolveAdminFilters(query: {
    userReferenceId?: string;
    professionalReferenceId?: string;
  }): Promise<{ userId?: number; professionalId?: number }> {
    const [user, professional] = await Promise.all([
      query.userReferenceId
        ? this.usersDb.findByReferenceId(query.userReferenceId)
        : undefined,
      query.professionalReferenceId
        ? this.dbService.findProfessionalByReferenceId(
            query.professionalReferenceId,
          )
        : undefined,
    ]);
    if (user === null)
      throw new NotFoundException(t('payments.USER_NOT_FOUND'));
    if (professional === null)
      throw new NotFoundException(t('payments.PROFESSIONAL_NOT_FOUND'));
    return { userId: user?.id, professionalId: professional?.id };
  }

  async getPaymentsForAdmin(
    query: PaymentListQueryDTO,
  ): Promise<PaymentDetailResponseDTO[]> {
    const { userId, professionalId } = await this.resolveAdminFilters(query);
    return this.getPayments(userId, professionalId, query.status);
  }

  async getPayments(
    userId?: number,
    professionalId?: number,
    status?: PaymentStatus,
  ): Promise<PaymentDetailResponseDTO[]> {
    const payments = await this.dbService.findAllPayments(
      userId,
      professionalId,
      status,
      MAX_UNPAGED_LIST_ROWS,
    );
    return mapPaymentsToResponse(payments);
  }

  // Mismos filtros y misma fuente de datos que getPayments — sin paginar, el volumen lo
  // controla el filtro que mande el staff, no una página.
  async exportToCsv(query: PaymentListQueryDTO): Promise<IDownloadResponse> {
    const { userId, professionalId } = await this.resolveAdminFilters(query);
    const payments = await this.dbService.findAllPayments(
      userId,
      professionalId,
      query.status,
    );
    const rows = mapPaymentsToExportRows(mapPaymentsToResponse(payments));
    const buffer = await this.reportService.generate(
      {
        metadata: { title: 'Pagos', excelColumns: PAYMENTS_EXPORT_COLUMNS },
        items: rows,
      },
      { format: 'csv' },
    );
    return {
      buffer,
      filename: `pagos-${new Date().toISOString().slice(0, 10)}.csv`,
      format: 'csv',
    };
  }

  async getPaymentById(id: string): Promise<PaymentDetailResponseDTO> {
    const payment = await this.getPaymentEntityByRef(id);
    return mapPaymentToResponse(payment);
  }

  /**
   * Variante de `getPaymentById` para el endpoint expuesto a cualquier usuario autenticado
   * (`GET /payments/:id`) — a diferencia de `getPaymentById` (usado internamente por
   * cancel/refund/update, ya validados por sus propios checks o por ser admin-only), acá hay que
   * verificar que quien pide el pago sea su dueño (`Payments.userId`) o tenga
   * `payments.audit:read`/`admin:all` — sin esto, cualquier usuario logueado podía leer el detalle
   * financiero de un pago ajeno solo conociendo su `referenceId`.
   */
  async getPaymentByIdForViewer(
    id: string,
    user: IUserDataOnJwt,
  ): Promise<PaymentDetailResponseDTO> {
    const payment = await this.getPaymentEntityByRef(id);
    const isPrivileged =
      user.permissions.includes(PERMISSIONS.PAYMENTS.AUDIT_VIEW) ||
      user.permissions.includes(PERMISSIONS.ADMIN.ALL);
    if (!isPrivileged && payment.userId !== user.id) {
      throw new ForbiddenException(t('payments.UNAUTHORIZED_VIEW'));
    }
    return mapPaymentToResponse(payment);
  }

  /** Detalle para staff, con saldo reembolsable y reembolsos. */
  async getPaymentDetailForStaff(
    referenceId: string,
  ): Promise<AdminPaymentDetailResponseDTO> {
    const payment = await this.dbService.findPaymentDetailForStaff(referenceId);
    if (!payment) throw new NotFoundException(t('payments.NOT_FOUND'));
    return mapAdminPaymentDetail(payment);
  }

  /** Cobros del profesional autenticado. Nunca incluye datos del pagador. */
  async listReceivedPayments(
    userId: number,
    query: ReceivedPaymentsQueryDTO,
  ): Promise<ReceivedPaymentsListResponseDTO> {
    const professionalId = await this.requireProfessionalId(userId);
    const { data, pagination } = await this.dbService.findReceivedPayments(
      professionalId,
      query as ReceivedPaymentsQueryDTO & Record<string, unknown>,
    );
    return { data: data.map(mapReceivedPayment), pagination };
  }

  async getReceivedPayment(
    userId: number,
    referenceId: string,
  ): Promise<ReceivedPaymentResponseDTO> {
    const professionalId = await this.requireProfessionalId(userId);
    const payment = await this.dbService.findReceivedPayment(
      professionalId,
      referenceId,
    );
    // Un cobro ajeno responde igual que uno inexistente.
    if (!payment) throw new NotFoundException(t('payments.NOT_FOUND'));
    return mapReceivedPayment(payment);
  }

  private async requireProfessionalId(userId: number): Promise<number> {
    const id = await this.dbService.findProfessionalIdByUserId(userId);
    if (id === null) {
      throw new ForbiddenException(t('services.USER_NOT_PROFESSIONAL'));
    }
    return id;
  }

  async updatePayment(
    id: string,
    dto: UpdatePaymentDto,
    userId: number,
  ): Promise<PaymentDetailResponseDTO> {
    const payment = await this.getPaymentEntityByRef(id);
    // DEF-BE-037: cualquier usuario autenticado podía modificar el pago PENDING de otro con solo
    // conocer su referenceId; ahora solo el pagador (mismo criterio que cancelPayment).
    if (payment.userId !== userId) {
      throw new ForbiddenException(t('payments.UNAUTHORIZED_UPDATE'));
    }
    // DEF-BE-050: el dinero de un pago creado es inmutable (amount, fee, platformFee, tax, total y
    // moneda). Editarlo dejaba el total desfasado; se corrige con reembolso + pago nuevo.
    const attempted = PAYMENT_IMMUTABLE_FIELDS.filter(
      (f) => (dto as Record<string, unknown>)[f] !== undefined,
    );
    if (attempted.length > 0) {
      throw new ConflictException({
        message: t('payments.PAYMENT_AMOUNT_IMMUTABLE'),
        errorCode: 'PAYMENT_AMOUNT_IMMUTABLE',
        details: { fields: attempted },
      });
    }
    const chargeFields = PAYMENT_CHARGE_FIELDS.filter(
      (f) => (dto as Record<string, unknown>)[f] !== undefined,
    );
    if (chargeFields.length > 0) {
      throw new ConflictException({
        message: t('payments.PAYMENT_FIELD_IMMUTABLE'),
        errorCode: 'PAYMENT_FIELD_IMMUTABLE',
        details: { fields: chargeFields },
      });
    }
    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(t('payments.ONLY_PENDING_CAN_BE_UPDATED'));
    }
    // Lista cerrada de campos editables: el DTO nunca llega crudo a la base.
    const data: Prisma.PaymentsUpdateInput = {};
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.metadata !== undefined) {
      data.metadata = dto.metadata as Prisma.InputJsonValue;
    }
    if (dto.paymentDetails !== undefined) {
      data.paymentDetails = { ...dto.paymentDetails };
    }
    if (dto.isRecurring !== undefined) data.isRecurring = dto.isRecurring;
    if (dto.recurringInterval !== undefined) {
      data.recurringInterval = dto.recurringInterval;
    }
    const updated = await this.dbService.updatePayment(payment.id, data);
    return mapPaymentToResponse(updated);
  }

  async cancelPayment(
    id: string,
    userId: number,
  ): Promise<PaymentDetailResponseDTO> {
    const payment = await this.getPaymentEntityByRef(id);
    if (payment.userId !== userId) {
      throw new ForbiddenException(t('payments.UNAUTHORIZED_CANCEL'));
    }
    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(t('payments.CANNOT_BE_CANCELLED'));
    }

    // updateMany + count en vez de update() incondicional: evita que dos escrituras
    // concurrentes (ej. esta cancelación y el webhook de confirmación) pisen el estado sin
    // detectar el conflicto — ver .agents/rules/typescript.md.
    const updatedCount = await this.dbService.updatePaymentConditional(
      payment.id,
      [PaymentStatus.PENDING],
      { status: PaymentStatus.CANCELLED },
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('payments.STATUS_CHANGED_BEFORE_CANCEL'));
    }
    return this.getPaymentById(id);
  }

  async refundPayment(
    id: string,
    dto: RefundPaymentDto,
    actor: StaffActor,
  ): Promise<PaymentDetailResponseDTO> {
    // 404 rápido si el pago no existe. La validación real de estado/monto disponible se hace
    // de forma atómica dentro de executeRefund (bajo lock de fila), no acá — un chequeo previo
    // sin lock sería una condición de carrera si dos reembolsos llegan al mismo tiempo.
    const payment = await this.getPaymentEntityByRef(id);
    // DEF-BE-038: el endpoint ya exige `payments.refund:manage`/`admin:all` (guard del controller), o
    // sea que quien llega acá es staff reembolsando el pago de un cliente. Exigir además
    // `payment.userId === userId` (que el staff fuera el pagador) lo volvía inutilizable: nunca
    // se podía reembolsar el pago de un cliente.
    this.logger.log(
      `Reembolso de ${dto.amount} sobre el pago ${id} solicitado por staff ${actor.referenceId}`,
    );
    const refund = await this.runRefund(payment.referenceId, dto.amount, {
      reserve: (decide) =>
        this.dbService.reserveRefund(payment.id, dto.amount, dto.reason, {
          decide,
        }),
      complete: (transactionId, gatewayReference) =>
        this.dbService.completeRefundTransaction(
          transactionId,
          gatewayReference,
        ),
      rollback: (transactionId, failureReason) =>
        this.dbService.rollbackRefund(
          payment.id,
          transactionId,
          dto.amount,
          failureReason,
        ),
    });

    // I-05 (#16, IMPRESCINDIBLE): movimiento de dinero — el cliente necesita saber del reembolso y
    // por cuánto. Después de que executeRefund ya resolvió (lock de fila liberado, ver comentario
    // de ese método).
    await this.notifyRefund(
      payment,
      dto.amount,
      refund.status === 'PENDING_MANUAL',
    );

    const detail = await this.getPaymentById(id);
    return {
      ...detail,
      refund: {
        transactionId: refund.transactionId,
        amount: dto.amount,
        method: refund.method,
        ...(refund.reason ? { reason: refund.reason } : {}),
        status: refund.status,
      },
    };
  }

  /** Aviso al pagador. El dinero ya se movió o quedó reservado: un fallo acá solo se loguea. */
  private async notifyRefund(
    payment: { referenceId: string; userId: number },
    amount: number,
    pending: boolean,
  ): Promise<void> {
    const key = pending ? 'REFUND_PENDING' : 'REFUNDED';
    try {
      await this.notificationsService.create(
        {
          title: t(`payments.NOTIFICATION_${key}_TITLE`),
          message: t(`payments.NOTIFICATION_${key}_MESSAGE`, { amount }),
          type: NotificationType.PAYMENT_REFUNDED,
          data: { referenceId: payment.referenceId },
          channels: ['in_app', 'push'],
        },
        payment.userId,
      );
    } catch (error) {
      this.logger.error(
        `Notificación de reembolso falló payment=${payment.referenceId}: ${String(error)}`,
      );
    }
  }

  /**
   * Ejecuta un reembolso: reserva el monto bajo lock de fila (que decide GATEWAY/MANUAL con los
   * datos reales del pago) y, si va por pasarela, lo completa o lo revierte. La persistencia la
   * aportan los `steps`, para que otro dominio (solicitudes de reembolso) pueda escribir lo suyo
   * en las mismas transacciones.
   */
  async runRefund(
    paymentReferenceId: string,
    amount: number,
    steps: RefundSteps,
  ): Promise<RefundOutcome> {
    const reserved = await steps.reserve((ctx) => this.decideRefund(ctx));
    let status: RefundOutcome['status'] = 'PENDING_MANUAL';
    if (reserved.plan.method === 'GATEWAY') {
      let gatewayReference: string;
      try {
        const provider = this.gatewayRegistry.byName(
          reserved.payment.gatewayProvider ?? '',
        );
        const res = await provider.refund({
          operationNumber: reserved.payment.gatewayOperationNumber ?? '',
          clientReferenceId: paymentReferenceId,
          amount,
        });
        gatewayReference = res.reference;
      } catch (error) {
        // La pasarela falló después de reservar: se devuelve el saldo reembolsable (no queda un
        // reembolso fantasma) y el error ya mapeado (502/504 + errorCode) llega al cliente.
        await steps.rollback(
          reserved.transaction.id,
          error instanceof Error ? error.message : 'gateway refund failed',
        );
        throw error;
      }
      // El dinero ya se movió: un fallo al registrarlo NO se revierte.
      let closed: boolean;
      try {
        closed = await steps.complete(
          reserved.transaction.id,
          gatewayReference,
        );
      } catch (error) {
        this.logger.error(
          `Reembolso ejecutado en la pasarela sin cerrar: payment=${paymentReferenceId} transaction=${reserved.transaction.referenceId} gatewayReference=${gatewayReference}`,
        );
        throw error;
      }
      if (closed === false) {
        this.logger.error(
          `Reembolso ejecutado en la pasarela sobre una transacción ya cerrada: payment=${paymentReferenceId} transaction=${reserved.transaction.referenceId} gatewayReference=${gatewayReference}`,
        );
        throw new ConflictException({
          message: t('payments.REFUND_TRANSACTION_ALREADY_CLOSED'),
          errorCode: 'REFUND_TRANSACTION_ALREADY_CLOSED',
        });
      }
      status = 'COMPLETED';
    }

    return {
      transactionId: reserved.transaction.referenceId,
      method: reserved.plan.method,
      ...(reserved.plan.reason ? { reason: reserved.plan.reason } : {}),
      status,
    };
  }

  /** Capacidades del provider que cobró el pago (o null si no pasó por una pasarela). */
  private decideRefund(ctx: RefundDecisionContext): RefundPlan {
    let capabilities: PaymentGatewayCapabilities | null = null;
    if (ctx.gatewayProvider) {
      try {
        capabilities = this.gatewayRegistry.byName(
          ctx.gatewayProvider,
        ).capabilities;
      } catch {
        capabilities = null;
      }
    }
    return decideRefundPlan(capabilities, ctx);
  }

  /** Staff confirma un reembolso MANUAL (PENDING_MANUAL -> COMPLETED) con nota y autor. */
  async confirmManualRefund(
    paymentRef: string,
    refundRef: string,
    note: string,
    actor: StaffActor,
  ): Promise<PaymentDetailResponseDTO> {
    const payment = await this.getPaymentEntityByRef(paymentRef);
    const confirmed = await this.dbService.confirmManualRefund(
      payment.id,
      refundRef,
      { actor, note },
    );
    if (!confirmed) {
      throw new ConflictException({
        message: t('payments.REFUND_ALREADY_CONFIRMED'),
        errorCode: 'REFUND_ALREADY_CONFIRMED',
      });
    }
    this.logger.log(
      `Reembolso manual ${refundRef} del pago ${paymentRef} confirmado por staff ${actor.referenceId}`,
    );
    await this.notifyRefund(payment, Number(confirmed.amount), false);
    return this.getPaymentById(paymentRef);
  }

  /** Reembolsos manuales pendientes de confirmación (cola de staff). */
  async listPendingManualRefunds(): Promise<PendingManualRefundResponseDTO[]> {
    const rows = await this.dbService.findPendingManualRefunds();
    return rows.map((r) => ({
      transactionId: r.referenceId,
      paymentId: r.payment.referenceId,
      amount: Number(r.amount),
      reason: (r.transactionDetails as Record<string, unknown> | null)
        ?.reason as string | undefined,
      refundReason: (r.transactionDetails as Record<string, unknown> | null)
        ?.refundReason as string | undefined,
      createdAt: r.createdAt,
    }));
  }

  // ==================== MÉTODOS DE PAGO ====================

  async getPaymentMethods(
    userId: number,
  ): Promise<PaymentMethodDetailResponseDTO[]> {
    const methods = await this.dbService.findAllPaymentMethods(userId);
    return methods.map((method) => mapPaymentMethodToResponse(method));
  }

  async createPaymentMethod(
    userId: number,
    dto: CreatePaymentMethodRequestDTO,
  ): Promise<PaymentMethodDetailResponseDTO> {
    // Tarea 7: persiste `expiresAt` a partir de mes/año de tarjeta en `details` (si vienen) —
    // sin esto la columna quedaba siempre null y el rechazo de `createPayment` nunca podía
    // encontrar un método realmente vencido.
    const expiresAt = CARD_PAYMENT_METHODS.has(dto.type)
      ? this.computeCardExpiresAt(
          dto.details?.cardExpMonth,
          dto.details?.cardExpYear,
        )
      : null;

    const created = await this.dbService.createPaymentMethod({
      userId,
      name: dto.name,
      type: dto.type,
      provider: dto.provider,
      isDefault: dto.isDefault ?? false,
      details: { ...(dto.details ?? {}) },
      externalId: dto.externalId,
      expiresAt,
    });

    // Tarea 6 (platform-hardening-2026-09): alta exitosa de medio de pago — fire-and-forget,
    // un fallo de SMTP (o del lookup de usuario) nunca debe tumbar la respuesta de creación.
    void (async () => {
      try {
        const user = await this.usersDb.findById(userId);
        if (!user) return;
        await this.emailService.sendEmailByType(
          user.email,
          EmailTypeEnum.PAYMENT_METHOD_CREATED,
          user,
          undefined,
          {
            dto: { methodLabel: dto.name },
            description: 'alta de método de pago',
          },
        );
      } catch (error) {
        this.logger.error(
          `Error enviando el aviso de alta de medio de pago a userId=${userId}: ${String(error)}`,
        );
      }
    })();

    return mapPaymentMethodToResponse(created);
  }

  async updatePaymentMethod(
    id: string,
    userId: number,
    dto: UpdatePaymentMethodDto,
  ): Promise<PaymentMethodDetailResponseDTO> {
    const method = await this.dbService.findPaymentMethodByReferenceId(
      id,
      userId,
    );
    if (!method) throw new NotFoundException(t('payments.METHOD_NOT_FOUND'));

    const updated = dto.isDefault
      ? await this.dbService.setPaymentMethodAsDefault(
          method.id,
          userId,
          dto as unknown,
        )
      : await this.dbService.updatePaymentMethod(method.id, dto as unknown);
    return mapPaymentMethodToResponse(updated);
  }

  async deletePaymentMethod(id: string, userId: number): Promise<void> {
    const method = await this.dbService.findPaymentMethodByReferenceId(
      id,
      userId,
    );
    if (!method) throw new NotFoundException(t('payments.METHOD_NOT_FOUND'));

    const deactivated = await this.dbService.deactivatePaymentMethodIfNotLast(
      method.id,
      userId,
    );
    if (!deactivated) {
      throw new BadRequestException(t('payments.CANNOT_DELETE_ONLY_METHOD'));
    }
  }

  // ==================== WEBHOOKS ====================
  //
  // REMOVIDO 2026-09-04 (auditoría de plataforma, Fase A — ver
  // openspec/specs/platform-audit-2026-09.md §2.1).
  //
  // Existía `POST /payments/webhooks/:provider` con un handler de Stripe. Tenía dos problemas:
  //
  //  1. Seguridad: el endpoint tomaba un `externalId` arbitrario del body y flipeaba el estado
  //     del pago/transacción correspondiente, protegido ÚNICAMENTE por `JwtAuthGuard` — que exige
  //     un JWT válido, no un permiso. Cualquier usuario logueado podía marcar cualquier pago como
  //     COMPLETED. Nunca verificó firma: `stripe.webhooks.constructEvent()` no se llamaba en
  //     ningún lado, pese a que `STRIPE_WEBHOOK_SECRET` es `required` en `config-schema.ts`.
  //  2. No servía a nadie: el SDK de Stripe está en `package.json` pero no se importa en todo
  //     `src/` — los pagos son internos/simulados. Ningún cliente (Web ni Mobile) llamaba la ruta.
  //
  // No se re-implementó la verificación de firma de Stripe porque la pasarela definida para
  // Paraguay es **Dinelco Checkout (BEPSA)**, cuyo contrato de callback es distinto. Ver
  // `openspec/changes/0014-dinelco-checkout-integration.md`: ahí va el webhook nuevo, con la
  // verificación de autenticidad que exija Dinelco, como ruta pública explícita y no bajo el
  // guard de sesión.
  //
  // `PaymentDbService.findTransactionByExternalId` se mantiene: es un primitivo genérico, ya
  // testeado, que la integración de Dinelco va a necesitar igual.

  // ==================== ESTADÍSTICAS Y MATEMÁTICA ====================

  async getMetricsSummary(query: {
    userReferenceId?: string;
    professionalReferenceId?: string;
  }): Promise<PaymentSummaryResponseDTO> {
    const { userId, professionalId } = await this.resolveAdminFilters(query);
    const raw = await this.dbService.getPaymentSummary(userId, professionalId);

    const successRate =
      raw.totalPayments > 0
        ? (raw.successfulPayments / raw.totalPayments) * 100
        : 0;
    const averageAmount =
      raw.totalPayments > 0 ? raw.totalAmount / raw.totalPayments : 0;

    return {
      ...raw,
      successRate: Math.round(successRate * 100) / 100,
      averageAmount: Math.round(averageAmount * 100) / 100,
    };
  }

  async getMetricsTrends(
    days: number,
    userReferenceId?: string,
  ): Promise<PaymentTrendsResponseDTO> {
    const { userId } = await this.resolveAdminFilters({ userReferenceId });
    const trends = await this.dbService.getPaymentTrends(days, userId);
    return {
      trends: trends as PaymentTrendsResponseDTO['trends'],
      days,
    };
  }
}
