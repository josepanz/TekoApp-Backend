import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { t } from '@common/i18n/i18n.helper';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { PaymentGatewayError } from '@modules/payment-gateway/interfaces/payment-gateway.error';
import { PaymentGatewayRegistry } from '@modules/payment-gateway/services/payment-gateway.registry';
import { PaymentGatewayConfig } from '@modules/payment-gateway/services/payment-gateway.config';
import {
  GatewaySessionInfo,
  PaymentGatewayProvider,
} from '@modules/payment-gateway/interfaces/payment-gateway-provider.interface';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { EmailService } from '@modules/email/services/email.service';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import {
  CheckoutSessionResponseDTO,
  PaymentStatusResponseDTO,
  ReconcileResponseDTO,
} from '../dtos/response';

type PaymentEntity = NonNullable<
  Awaited<ReturnType<PaymentDbService['findPaymentByReferenceId']>>
>;

type SyncResult = 'COMPLETED' | 'FAILED' | 'UNCHANGED';

const STATUS_REFRESH_THROTTLE_MS = 3000;

/**
 * Flujo de cobro con pasarela agnóstica: sesión de checkout embebido, callback (sin firma, por eso
 * SIEMPRE se verifica contra `getSession`), polling de estado y conciliación. Solo habla con la
 * interfaz `PaymentGatewayProvider`.
 */
@Injectable()
export class PaymentGatewayFlowService {
  private readonly logger = new Logger(PaymentGatewayFlowService.name);
  private readonly lastRefresh = new Map<number, number>();

  constructor(
    private readonly db: PaymentDbService,
    private readonly registry: PaymentGatewayRegistry,
    private readonly cfg: PaymentGatewayConfig,
    private readonly notifications: NotificationsService,
    private readonly usersDb: UsersDBService,
    private readonly emailService: EmailService,
  ) {}

  private async getEntity(referenceId: string): Promise<PaymentEntity> {
    const payment = await this.db.findPaymentByReferenceId(referenceId);
    if (!payment) throw new NotFoundException(t('payments.NOT_FOUND'));
    return payment;
  }

  private isPrivileged(user: IUserDataOnJwt): boolean {
    return (
      user.permissions.includes(PERMISSIONS.PAYMENTS.AUDIT_VIEW) ||
      user.permissions.includes(PERMISSIONS.ADMIN.ALL)
    );
  }

  /** Monto cobrado por la pasarela: el total del pago, entero (PYG no tiene decimales). */
  private gatewayAmount(payment: { totalAmount: unknown }): number {
    return Math.round(Number(payment.totalAmount));
  }

  // ==================== CHECKOUT SESSION ====================

  async createCheckoutSession(
    paymentRef: string,
    user: IUserDataOnJwt,
  ): Promise<CheckoutSessionResponseDTO> {
    const payment = await this.getEntity(paymentRef);
    if (payment.userId !== user.id) {
      throw new ForbiddenException(t('payments.UNAUTHORIZED_VIEW'));
    }
    if (payment.status !== PaymentStatus.PENDING) {
      throw new ConflictException({
        message: t('payments.PAYMENT_NOT_PENDING'),
        errorCode: 'PAYMENT_NOT_PENDING',
        details: { status: payment.status },
      });
    }
    if (payment.currencyCode !== 'PYG') {
      throw new BadRequestException({
        message: t('payments.UNSUPPORTED_CURRENCY'),
        errorCode: 'PAYMENT_GATEWAY_UNSUPPORTED_CURRENCY',
      });
    }

    const provider = this.registry.current();
    const clientCfg = provider.clientConfig();
    // El integrityToken nunca se reutiliza: cada llamada crea una sesión nueva.
    const session = await provider.createEmbeddedSession({
      amount: this.gatewayAmount(payment),
      currency: payment.currencyCode,
      targetOrigin: this.cfg.targetOrigin,
      clientReferenceId: payment.referenceId,
      callbackUrl: `${this.cfg.callbackBaseUrl}/${provider.name}`,
      metadata: {
        paymentReferenceId: payment.referenceId,
        serviceId: payment.service?.referenceId,
      },
      customer: { customerId: user.referenceId },
    });

    const meta = (payment.metadata ?? {}) as Record<string, unknown>;
    const history = Array.isArray(meta.gatewaySessionIds)
      ? (meta.gatewaySessionIds as string[])
      : [];
    await this.db.updatePaymentConditional(
      payment.id,
      [PaymentStatus.PENDING],
      {
        gatewayProvider: provider.name,
        gatewaySessionId: session.sessionId,
        gatewaySessionExpiresAt: new Date(session.expirationDate),
        metadata: {
          ...meta,
          gatewaySessionIds: [...history, session.sessionId].slice(-10),
        },
      },
    );
    this.logger.log(
      `Checkout session sessionId=${session.sessionId} payment=${payment.referenceId} provider=${provider.name}`,
    );
    return {
      integrityToken: session.integrityToken,
      sessionId: session.sessionId,
      expirationDate: session.expirationDate,
      checkoutFormAction: clientCfg.checkoutFormAction,
      checkoutOrigin: clientCfg.checkoutOrigin,
    };
  }

  // ==================== STATUS (polling) ====================

  async getStatus(
    paymentRef: string,
    user: IUserDataOnJwt,
  ): Promise<PaymentStatusResponseDTO> {
    let payment = await this.getEntity(paymentRef);
    if (payment.userId !== user.id && !this.isPrivileged(user)) {
      throw new ForbiddenException(t('payments.UNAUTHORIZED_VIEW'));
    }
    // Sin callback alcanzable (dev local) el polling mismo verifica contra la pasarela, con
    // throttle para no martillarla.
    if (
      payment.status === PaymentStatus.PENDING &&
      payment.gatewaySessionId &&
      payment.gatewayProvider
    ) {
      const last = this.lastRefresh.get(payment.id) ?? 0;
      if (Date.now() - last > STATUS_REFRESH_THROTTLE_MS) {
        this.lastRefresh.set(payment.id, Date.now());
        try {
          const result = await this.syncPayment(payment);
          if (result !== 'UNCHANGED')
            payment = await this.getEntity(paymentRef);
        } catch (error) {
          this.logger.warn(
            `Refresco de estado falló payment=${paymentRef}: ${String(error)}`,
          );
        }
      }
    }
    return {
      referenceId: payment.referenceId,
      status: payment.status,
      paidAt: payment.paidAt ?? null,
      failureReason: payment.failureReason ?? null,
      gatewayProvider: payment.gatewayProvider ?? null,
    };
  }

  // ==================== CALLBACK ====================

  /**
   * Callback de la pasarela (sin firma, sin JWT). Nunca lanza: el endpoint responde 200 siempre y
   * lo que el callback afirma es solo una pista para localizar el pago; el estado real sale de
   * `getSession`.
   */
  async handleCallback(providerName: string, body: unknown): Promise<void> {
    try {
      if (!this.registry.isName(providerName)) {
        this.logger.warn(`Callback de provider desconocido: ${providerName}`);
        return;
      }
      const payload = (body && typeof body === 'object' ? body : {}) as Record<
        string,
        unknown
      >;
      const clientRef =
        typeof payload.clientReferenceId === 'string'
          ? payload.clientReferenceId
          : undefined;
      if (!clientRef) {
        this.logger.warn(`Callback ${providerName} sin clientReferenceId`);
        return;
      }
      const payment = /^[0-9a-f-]{36}$/i.test(clientRef)
        ? await this.db.findPaymentByReferenceId(clientRef)
        : null;
      if (!payment || payment.gatewayProvider !== providerName) {
        this.logger.warn(
          `Callback ${providerName} ignorado: pago inexistente o de otro provider (ref=${clientRef.slice(0, 40)})`,
        );
        return;
      }
      await this.syncPayment(payment);
    } catch (error) {
      this.logger.error(
        `Error procesando callback ${providerName}: ${String(error)}`,
      );
    }
  }

  // ==================== SINCRONIZACIÓN ====================

  /** Consulta la pasarela y aplica el resultado. Idempotente. */
  async syncPayment(payment: PaymentEntity): Promise<SyncResult> {
    if (!payment.gatewayProvider || !payment.gatewaySessionId) {
      return 'UNCHANGED';
    }
    const provider = this.registry.byName(payment.gatewayProvider);

    if (payment.status === PaymentStatus.COMPLETED) {
      const info = await provider.getSession(payment.gatewaySessionId);
      if (info.status === 'VOIDED') {
        await this.db.markPaymentVoided(
          payment.id,
          Number(payment.totalAmount),
        );
      }
      return 'UNCHANGED';
    }
    if (
      payment.status !== PaymentStatus.PENDING &&
      payment.status !== PaymentStatus.PROCESSING
    ) {
      return 'UNCHANGED';
    }

    const meta = (payment.metadata ?? {}) as Record<string, unknown>;
    const history = Array.isArray(meta.gatewaySessionIds)
      ? (meta.gatewaySessionIds as string[])
      : [];
    // Más reciente primero; un APPROVED en cualquier sesión cuenta, un REJECTED solo si es la última.
    const ids = [
      payment.gatewaySessionId,
      ...history.filter((s) => s !== payment.gatewaySessionId).reverse(),
    ];
    let latest: GatewaySessionInfo | null = null;
    for (const [i, sessionId] of ids.entries()) {
      let info: GatewaySessionInfo;
      try {
        info = await provider.getSession(sessionId);
      } catch (error) {
        if (i === 0) throw error;
        continue;
      }
      if (i === 0) latest = info;
      if (info.status === 'APPROVED') {
        return this.applyApproved(payment, provider, info);
      }
    }
    if (latest?.status === 'REJECTED') {
      const changed = await this.db.finalizeGatewayPayment(payment.id, {
        kind: 'REJECTED',
        reason: 'GATEWAY_REJECTED',
      });
      if (changed) {
        this.logger.log(
          `Pago ${payment.referenceId} RECHAZADO por la pasarela`,
        );
      }
      return changed ? 'FAILED' : 'UNCHANGED';
    }
    return 'UNCHANGED';
  }

  private async applyApproved(
    payment: PaymentEntity,
    provider: PaymentGatewayProvider,
    info: GatewaySessionInfo,
  ): Promise<SyncResult> {
    const expectedAmount = this.gatewayAmount(payment);
    const mismatch =
      (info.clientReferenceId !== undefined &&
        info.clientReferenceId !== payment.referenceId) ||
      info.amount === undefined ||
      Math.round(Number(info.amount)) !== expectedAmount ||
      (info.currency ?? payment.currencyCode) !== payment.currencyCode;
    if (mismatch) {
      this.logger.error(
        `Aprobación con datos que no coinciden payment=${payment.referenceId} provider=${provider.name} esperado=${expectedAmount} ${payment.currencyCode} recibido=${String(info.amount)} ${String(info.currency)}: NO se confirma`,
      );
      return 'UNCHANGED';
    }
    const changed = await this.db.finalizeGatewayPayment(payment.id, {
      kind: 'APPROVED',
      operationNumber: info.operationNumber,
      authorizationCode: info.authorizationCode,
      transactionDate: info.transactionDate,
    });
    if (!changed) return 'UNCHANGED';
    this.logger.log(
      `Pago ${payment.referenceId} COMPLETADO (${provider.name})`,
    );
    void this.afterCompleted(payment, info);
    return 'COMPLETED';
  }

  /** Efectos de un pago confirmado: avisos y comprobante por email. Nunca tumba el flujo. */
  private async afterCompleted(
    payment: PaymentEntity,
    info: GatewaySessionInfo,
  ): Promise<void> {
    try {
      await this.notifications.create(
        {
          title: t('payments.NOTIFICATION_PAID_TITLE'),
          message: t('payments.NOTIFICATION_PAID_MESSAGE', {
            amount: this.gatewayAmount(payment),
          }),
          type: NotificationType.PAYMENT_RECEIVED,
          data: { referenceId: payment.referenceId },
          channels: ['in_app', 'push'],
        },
        payment.userId,
      );
    } catch (error) {
      this.logger.error(
        `Notificación de pago falló payment=${payment.referenceId}: ${String(error)}`,
      );
    }
    await this.notifyCollected(payment);
    try {
      const user = await this.usersDb.findById(payment.userId);
      if (!user) return;
      await this.emailService.sendEmailByType(
        user.email,
        EmailTypeEnum.PAYMENT_RECEIPT,
        user,
        undefined,
        {
          dto: {
            operationNumber: info.operationNumber ?? payment.referenceId,
            authorizationCode: info.authorizationCode ?? '-',
            merchantName: info.merchantName ?? 'TekoApp',
            transactionDate: info.transactionDate ?? new Date().toISOString(),
            amount: this.gatewayAmount(payment),
            paymentMethod: 'Tarjeta',
            description: payment.description ?? undefined,
          },
          description: 'comprobante de pago',
        },
      );
    } catch (error) {
      this.logger.error(
        `Comprobante de pago falló payment=${payment.referenceId}: ${String(error)}`,
      );
    }
  }

  /** Aviso de cobro al profesional. */
  private async notifyCollected(payment: PaymentEntity): Promise<void> {
    try {
      const userId = await this.db.findProfessionalUserId(
        payment.professionalId,
      );
      if (userId === null) return;
      await this.notifications.create(
        {
          title: t('payments.NOTIFICATION_COLLECTED_TITLE'),
          message: t('payments.NOTIFICATION_COLLECTED_MESSAGE', {
            amount: Math.round(Number(payment.amount)),
          }),
          type: NotificationType.PAYMENT_COLLECTED,
          data: { referenceId: payment.referenceId },
          channels: ['in_app', 'push'],
        },
        userId,
      );
    } catch (error) {
      this.logger.error(
        `Notificación de cobro falló payment=${payment.referenceId}: ${String(error)}`,
      );
    }
  }

  // ==================== CONCILIACIÓN ====================

  async reconcilePending(
    olderThanMinutes = 15,
    limit = 50,
  ): Promise<ReconcileResponseDTO> {
    const olderThan = new Date(Date.now() - olderThanMinutes * 60_000);
    const pending = await this.db.findPendingGatewayPayments(olderThan, limit);
    const out: ReconcileResponseDTO = {
      checked: pending.length,
      completed: 0,
      failed: 0,
      unchanged: 0,
      errors: 0,
    };
    for (const payment of pending) {
      try {
        const r = await this.syncPayment(payment);
        if (r === 'COMPLETED') out.completed++;
        else if (r === 'FAILED') out.failed++;
        else out.unchanged++;
      } catch (error) {
        // Sesión que la pasarela ya no conoce (vencida/purgada): no es un fallo de la conciliación.
        if (
          error instanceof PaymentGatewayError &&
          error.errorCode === 'PAYMENT_GATEWAY_NOT_FOUND'
        ) {
          out.unchanged++;
          continue;
        }
        out.errors++;
        this.logger.warn(
          `Conciliación falló payment=${payment.referenceId}: ${String(error)}`,
        );
      }
    }
    this.logger.log(`Conciliación: ${JSON.stringify(out)}`);
    return out;
  }
}
