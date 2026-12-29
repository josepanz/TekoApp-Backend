import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PaymentStatus, RefundRequestStatus } from '@prisma/client';
import { t } from '@common/i18n/i18n.helper';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import {
  RefundDecision,
  RefundRequestsDbService,
  RefundRequestWithRelations,
} from '@modules/refund-requests-db/services/refund-requests-db.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { PaymentApiService } from '@api/payments/services/payments.service';
import {
  CreateRefundRequestDTO,
  RefundRequestsQueryDTO,
} from '../dtos/request';
import {
  AdminRefundRequestResponseDTO,
  AdminRefundRequestsListResponseDTO,
  RefundRequestResponseDTO,
  RefundRequestsListResponseDTO,
} from '../dtos/response';
import {
  mapAdminRefundRequest,
  mapRefundRequest,
} from '../helpers/refund-requests-response.helper';
import { refundableAmount } from '../helpers/refundable.helper';

const REFUNDABLE_STATUSES: PaymentStatus[] = [
  PaymentStatus.COMPLETED,
  PaymentStatus.PARTIAL_REFUNDED,
];

@Injectable()
export class RefundRequestsService {
  private readonly logger = new Logger(RefundRequestsService.name);

  constructor(
    private readonly paymentDb: PaymentDbService,
    private readonly requestsDb: RefundRequestsDbService,
    private readonly payments: PaymentApiService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    paymentReferenceId: string,
    user: { id: number; referenceId: string },
    dto: CreateRefundRequestDTO,
  ): Promise<RefundRequestResponseDTO> {
    const payment =
      await this.paymentDb.findPaymentByReferenceId(paymentReferenceId);
    // Un pago ajeno responde igual que uno inexistente.
    if (!payment || payment.userId !== user.id) {
      throw new NotFoundException(t('payments.NOT_FOUND'));
    }
    if (!REFUNDABLE_STATUSES.includes(payment.status)) {
      throw new BadRequestException(
        t('refund-requests.PAYMENT_NOT_REFUNDABLE'),
      );
    }
    if (await this.requestsDb.hasPendingForPayment(payment.id)) {
      throw new ConflictException(t('refund-requests.ALREADY_PENDING'));
    }
    this.assertWithinRefundable(dto.amount, refundableAmount(payment));

    const created = await this.requestsDb.create({
      paymentId: payment.id,
      requestedByUserId: user.id,
      amount: dto.amount,
      reason: dto.reason,
      createdBy: user.referenceId,
    });
    if (!created) {
      throw new ConflictException(t('refund-requests.ALREADY_PENDING'));
    }
    return mapRefundRequest(created);
  }

  async listMine(
    userId: number,
    query: RefundRequestsQueryDTO,
  ): Promise<RefundRequestsListResponseDTO> {
    const { data, pagination } = await this.requestsDb.findPaginated(
      query as RefundRequestsQueryDTO & Record<string, unknown>,
      userId,
    );
    return { data: data.map(mapRefundRequest), pagination };
  }

  async cancel(
    referenceId: string,
    userId: number,
  ): Promise<RefundRequestResponseDTO> {
    const request = await this.getRequest(referenceId);
    if (request.requestedByUserId !== userId) {
      throw new NotFoundException(t('refund-requests.NOT_FOUND'));
    }
    this.assertChanged(await this.requestsDb.cancel(request.id, userId));
    return mapRefundRequest(await this.getRequest(referenceId));
  }

  async listAll(
    query: RefundRequestsQueryDTO,
  ): Promise<AdminRefundRequestsListResponseDTO> {
    const { data, pagination } = await this.requestsDb.findPaginated(
      query as RefundRequestsQueryDTO & Record<string, unknown>,
    );
    return { data: data.map(mapAdminRefundRequest), pagination };
  }

  async getOne(referenceId: string): Promise<AdminRefundRequestResponseDTO> {
    return mapAdminRefundRequest(await this.getRequest(referenceId));
  }

  async approve(
    referenceId: string,
    decidedBy: string,
    decisionReason: string,
  ): Promise<AdminRefundRequestResponseDTO> {
    const request = await this.getRequest(referenceId);
    if (request.status !== RefundRequestStatus.PENDING) {
      throw new ConflictException(t('refund-requests.NOT_PENDING'));
    }
    const refundable = refundableAmount(request.payment);
    const amount =
      request.amount === null ? refundable : Number(request.amount);
    this.assertWithinRefundable(amount, refundable);

    const decision: RefundDecision = { decisionReason, decidedBy };
    const { id: requestId, paymentId } = request;
    this.logger.log(
      `Solicitud de reembolso ${referenceId} aprobada por staff ${decidedBy}`,
    );
    await this.payments.runRefund(request.payment.referenceId, amount, {
      reserve: (decide) =>
        this.requestsDb.reserveForRequest({
          requestId,
          paymentId,
          amount,
          decide,
          ...decision,
        }),
      complete: (transactionId, gatewayReference) =>
        this.requestsDb.completeApproval(
          requestId,
          transactionId,
          gatewayReference,
          decision,
        ),
      rollback: (transactionId, failureReason) =>
        this.requestsDb.releaseApproval({
          requestId,
          paymentId,
          transactionId,
          amount,
          failureReason,
        }),
    });

    await this.notify(request, {
      title: t('refund-requests.NOTIFICATION_APPROVED_TITLE'),
      message: t('refund-requests.NOTIFICATION_APPROVED_MESSAGE', {
        amount,
        reason: decisionReason,
      }),
      type: NotificationType.REFUND_REQUEST_APPROVED,
    });
    return this.getOne(referenceId);
  }

  async reject(
    referenceId: string,
    decidedBy: string,
    decisionReason: string,
  ): Promise<AdminRefundRequestResponseDTO> {
    const request = await this.getRequest(referenceId);
    this.assertChanged(
      await this.requestsDb.reject(request.id, { decisionReason, decidedBy }),
    );
    await this.notify(request, {
      title: t('refund-requests.NOTIFICATION_REJECTED_TITLE'),
      message: t('refund-requests.NOTIFICATION_REJECTED_MESSAGE', {
        reason: decisionReason,
      }),
      type: NotificationType.REFUND_REQUEST_REJECTED,
    });
    return this.getOne(referenceId);
  }

  private async getRequest(
    referenceId: string,
  ): Promise<RefundRequestWithRelations> {
    const request = await this.requestsDb.findByReferenceId(referenceId);
    if (!request) {
      throw new NotFoundException(t('refund-requests.NOT_FOUND'));
    }
    return request;
  }

  private assertWithinRefundable(
    amount: number | undefined,
    refundable: number,
  ): void {
    if (refundable <= 0 || (amount !== undefined && amount > refundable)) {
      throw new BadRequestException(
        t('refund-requests.AMOUNT_EXCEEDS_REFUNDABLE'),
      );
    }
  }

  private assertChanged(count: number): void {
    if (count === 0) {
      throw new ConflictException(t('refund-requests.NOT_PENDING'));
    }
  }

  /** La decisión ya está persistida: un fallo del aviso se registra y no la deshace. */
  private async notify(
    request: RefundRequestWithRelations,
    content: { title: string; message: string; type: NotificationType },
  ): Promise<void> {
    try {
      await this.notifications.create(
        {
          ...content,
          data: {
            referenceId: request.payment.referenceId,
            refundRequestReferenceId: request.referenceId,
          },
          channels: ['in_app', 'push'],
        },
        request.requestedByUserId,
      );
    } catch (error) {
      this.logger.error(
        `No se pudo notificar la solicitud ${request.referenceId}: ${
          error instanceof Error ? error.message : 'error desconocido'
        }`,
      );
    }
  }
}
