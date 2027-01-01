import { RefundRequestWithRelations } from '@modules/refund-requests-db/services/refund-requests-db.service';
import {
  AdminRefundRequestResponseDTO,
  RefundRequestResponseDTO,
} from '../dtos/response';
import { refundableAmount } from './refundable.helper';

/** Vista del pagador: sin la identidad del staff que decidió. */
export function mapRefundRequest(
  request: RefundRequestWithRelations,
): RefundRequestResponseDTO {
  return {
    referenceId: request.referenceId,
    paymentReferenceId: request.payment.referenceId,
    amount: request.amount === null ? null : Number(request.amount),
    currencyCode: request.payment.currencyCode,
    reason: request.reason,
    status: request.status,
    decisionReason: request.decisionReason,
    decidedAt: request.decidedAt,
    createdAt: request.createdAt,
  };
}

export function mapAdminRefundRequest(
  request: RefundRequestWithRelations,
): AdminRefundRequestResponseDTO {
  return {
    ...mapRefundRequest(request),
    requestedBy: {
      referenceId: request.requestedBy.referenceId,
      firstName: request.requestedBy.firstName,
      lastName: request.requestedBy.lastName,
    },
    decidedBy: request.decidedBy,
    refundTransactionRef: request.refundTransactionRef,
    processingAt: request.processingAt,
    paymentStatus: request.payment.status,
    paymentTotalAmount: Number(request.payment.totalAmount),
    refundableAmount: refundableAmount(request.payment),
  };
}
