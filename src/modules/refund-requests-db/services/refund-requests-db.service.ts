import { ConflictException, Injectable, Logger } from '@nestjs/common';
import {
  Payments,
  PaymentTransaction,
  Prisma,
  RefundRequestStatus,
} from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PrismaPaginationUtil } from '@common/utils/prisma-pagination.util';
import {
  PaginationQueryDTO,
  PaginationResponseDTO,
} from '@common/dtos/pagination.dto';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';
import { t } from '@common/i18n/i18n.helper';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import {
  RefundDecisionContext,
  RefundPlan,
} from '@modules/payments-db/helpers/refund-plan.helper';

const refundRequestInclude = {
  payment: {
    select: {
      referenceId: true,
      userId: true,
      totalAmount: true,
      currencyCode: true,
      status: true,
      refundDetails: true,
    },
  },
  requestedBy: {
    select: { referenceId: true, firstName: true, lastName: true },
  },
} satisfies Prisma.RefundRequestsInclude;

export type RefundRequestWithRelations = Prisma.RefundRequestsGetPayload<{
  include: typeof refundRequestInclude;
}>;

export interface CreateRefundRequestInput {
  paymentId: number;
  requestedByUserId: number;
  amount?: number;
  reason: string;
  createdBy: string;
}

export interface RefundDecision {
  decisionReason: string;
  decidedBy: string;
}

export interface ReserveForRequestInput extends RefundDecision {
  requestId: number;
  paymentId: number;
  amount: number;
  decide: (ctx: RefundDecisionContext) => RefundPlan;
}

/** Solo una solicitud pendiente y sin reembolso en curso admite una decisión. */
const open = (id: number) => ({
  id,
  status: RefundRequestStatus.PENDING,
  processingAt: null,
});

@Injectable()
export class RefundRequestsDbService {
  private readonly logger = new Logger(RefundRequestsDbService.name);

  constructor(
    private readonly prisma: PrismaDatasource,
    private readonly paymentDb: PaymentDbService,
  ) {}

  /** `null` si el pago ya tiene una solicitud PENDING (índice único parcial). */
  async create(
    input: CreateRefundRequestInput,
  ): Promise<RefundRequestWithRelations | null> {
    try {
      return await this.prisma.extended.refundRequests.create({
        data: input,
        include: refundRequestInclude,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === String(PrismaErrorCodes.UniqueConstraintFailed)
      ) {
        return null;
      }
      throw error;
    }
  }

  async findByReferenceId(
    referenceId: string,
  ): Promise<RefundRequestWithRelations | null> {
    return this.prisma.extended.refundRequests.findUnique({
      where: { referenceId },
      include: refundRequestInclude,
    });
  }

  async hasPendingForPayment(paymentId: number): Promise<boolean> {
    const count = await this.prisma.extended.refundRequests.count({
      where: { paymentId, status: RefundRequestStatus.PENDING },
    });
    return count > 0;
  }

  async findPaginated(
    query: PaginationQueryDTO & Record<string, unknown>,
    requestedByUserId?: number,
  ): Promise<{
    data: RefundRequestWithRelations[];
    pagination: PaginationResponseDTO;
  }> {
    const { paymentReferenceId } = query;
    return PrismaPaginationUtil.paginate<RefundRequestWithRelations>(
      this.prisma.extended.refundRequests,
      query,
      {
        defaultOrderByField: 'createdAt',
        include: refundRequestInclude,
        // No es columna de la tabla: se filtra por la relación y el util la ignora.
        fieldMapping: { paymentReferenceId: '' },
        where: {
          ...(requestedByUserId !== undefined ? { requestedByUserId } : {}),
          ...(typeof paymentReferenceId === 'string' && paymentReferenceId
            ? { payment: { referenceId: paymentReferenceId } }
            : {}),
        },
      },
    );
  }

  async cancel(id: number, requestedByUserId: number): Promise<number> {
    const result = await this.prisma.extended.refundRequests.updateMany({
      where: { ...open(id), requestedByUserId },
      data: { status: RefundRequestStatus.CANCELLED },
    });
    return result.count;
  }

  async reject(id: number, decision: RefundDecision): Promise<number> {
    const result = await this.prisma.extended.refundRequests.updateMany({
      where: open(id),
      data: {
        status: RefundRequestStatus.REJECTED,
        ...decision,
        decidedAt: new Date(),
      },
    });
    return result.count;
  }

  /**
   * Toma la solicitud y reserva el reembolso en una sola transacción: si la reserva falla, la
   * solicitud queda como estaba. Un reembolso MANUAL queda APPROVED acá mismo; uno por pasarela
   * sigue PENDING (con `processingAt`) hasta `completeApproval` o `releaseApproval`.
   */
  async reserveForRequest(input: ReserveForRequestInput): Promise<{
    payment: Payments;
    transaction: PaymentTransaction;
    plan: RefundPlan;
  }> {
    const { requestId, paymentId, amount, decide } = input;
    const { decisionReason, decidedBy } = input;
    return this.prisma.extended.$transaction(async (client) => {
      const tx = client as unknown as Prisma.TransactionClient;
      const claimed = await tx.refundRequests.updateMany({
        where: open(requestId),
        data: { processingAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new ConflictException(t('refund-requests.NOT_PENDING'));
      }
      const reserved = await this.paymentDb.reserveRefund(
        paymentId,
        amount,
        decisionReason,
        { tx, decide },
      );
      await tx.refundRequests.update({
        where: { id: requestId },
        data: {
          refundTransactionRef: reserved.transaction.referenceId,
          ...(reserved.plan.method === 'MANUAL'
            ? this.approved({ decisionReason, decidedBy })
            : {}),
        },
      });
      return reserved;
    });
  }

  async completeApproval(
    requestId: number,
    transactionId: number,
    gatewayReference: string,
    decision: RefundDecision,
  ): Promise<boolean> {
    return this.prisma.extended.$transaction(async (client) => {
      const tx = client as unknown as Prisma.TransactionClient;
      const completed = await this.paymentDb.completeRefundTransaction(
        transactionId,
        gatewayReference,
        tx,
      );
      if (!completed) {
        this.logger.warn(
          `Transacción ${transactionId} ya cerrada: la solicitud ${requestId} no cambia`,
        );
        return false;
      }
      await tx.refundRequests.updateMany({
        where: { id: requestId, status: RefundRequestStatus.PENDING },
        data: this.approved(decision),
      });
      return true;
    });
  }

  /** La pasarela falló: devuelve el saldo y libera la solicitud, que sigue PENDING. */
  async releaseApproval(input: {
    requestId: number;
    paymentId: number;
    transactionId: number;
    amount: number;
    failureReason: string;
  }): Promise<void> {
    await this.prisma.extended.$transaction(async (client) => {
      const tx = client as unknown as Prisma.TransactionClient;
      const rolledBack = await this.paymentDb.rollbackRefund(
        input.paymentId,
        input.transactionId,
        input.amount,
        input.failureReason,
        tx,
      );
      if (!rolledBack) {
        this.logger.warn(
          `Transacción ${input.transactionId} ya cerrada: la solicitud ${input.requestId} no cambia`,
        );
        return;
      }
      await tx.refundRequests.updateMany({
        where: { id: input.requestId, status: RefundRequestStatus.PENDING },
        data: { processingAt: null, refundTransactionRef: null },
      });
    });
  }

  private approved(decision: RefundDecision) {
    return {
      status: RefundRequestStatus.APPROVED,
      ...decision,
      decidedAt: new Date(),
      processingAt: null,
    };
  }
}
