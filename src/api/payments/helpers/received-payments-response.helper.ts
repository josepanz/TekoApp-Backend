import { ReceivedPaymentWithRelations } from '@modules/payments-db/services/payment-db.service';
import { mapTipToResponse } from '@api/tips/helpers/tips-response.helper';
import { ReceivedPaymentResponseDTO } from '../dtos/response';
import { calculateProfessionalNetAmount } from './professional-net-amount.helper';

/** Campos explícitos a propósito: esparcir la fila expondría datos del pagador. */
export function mapReceivedPayment(
  payment: ReceivedPaymentWithRelations,
): ReceivedPaymentResponseDTO {
  const amounts = {
    amount: Number(payment.amount),
    platformFee: Number(payment.platformFee),
    tax: Number(payment.tax),
    totalAmount: Number(payment.totalAmount),
  };
  const refunded = (
    payment.refundDetails as { refundedAmount?: unknown } | null
  )?.refundedAmount;
  return {
    referenceId: payment.referenceId,
    serviceId: payment.service.referenceId,
    ...amounts,
    professionalNetAmount: calculateProfessionalNetAmount({
      ...amounts,
      refundDetails: payment.refundDetails,
    }),
    currencyCode: payment.currencyCode,
    status: payment.status,
    paidAt: payment.paidAt,
    tip: payment.tip ? mapTipToResponse(payment.tip) : null,
    refundedAmount: typeof refunded === 'number' ? refunded : 0,
    createdAt: payment.createdAt,
  };
}
