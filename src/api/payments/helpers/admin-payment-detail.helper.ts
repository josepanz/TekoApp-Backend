import { PaymentStatus } from '@prisma/client';
import { refundableAmount } from '@api/refund-requests/helpers/refundable.helper';
import { StaffPaymentDetail } from '@modules/payments-db/services/payment-db.service';
import { AdminPaymentDetailResponseDTO } from '../dtos/response';

/** Estados desde los que `reserveRefund` admite un reembolso. */
const REFUNDABLE_STATUSES: string[] = [
  PaymentStatus.COMPLETED,
  PaymentStatus.PARTIAL_REFUNDED,
];

const text = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

/** Detalle para staff: solo lo declarado en el DTO, sin PK internas ni datos del medio de pago. */
export function mapAdminPaymentDetail(
  payment: StaffPaymentDetail,
): AdminPaymentDetailResponseDTO {
  const { users: payer, professionals: professional } = payment;
  const available = refundableAmount(payment);
  const total = Number(payment.totalAmount);

  return {
    referenceId: payment.referenceId,
    serviceReferenceId: payment.service.referenceId,
    payer: {
      referenceId: payer.referenceId,
      firstName: payer.firstName,
      lastName: payer.lastName,
      email: payer.email,
    },
    professional: professional
      ? {
          referenceId: professional.referenceId,
          firstName: professional.user.firstName,
          lastName: professional.user.lastName,
        }
      : null,
    status: payment.status,
    amount: Number(payment.amount),
    fee: Number(payment.fee),
    platformFee: Number(payment.platformFee),
    tax: Number(payment.tax),
    totalAmount: total,
    currencyCode: payment.currencyCode,
    refundedAmount: Math.round((total - available) * 100) / 100,
    refundableAmount: REFUNDABLE_STATUSES.includes(payment.status)
      ? available
      : 0,
    paymentMethod: payment.paymentMethod,
    paymentProvider: payment.paymentProvider,
    gatewayProvider: payment.gatewayProvider,
    transactionId: payment.transactionId,
    description: payment.description,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt,
    paidAt: payment.paidAt,
    processedAt: payment.processedAt,
    failedAt: payment.failedAt,
    refunds: payment.transactions.map((refund) => {
      const details = (refund.transactionDetails ?? {}) as Record<
        string,
        unknown
      >;
      return {
        transactionId: refund.referenceId,
        amount: Number(refund.amount),
        status: refund.status,
        method: text(details.method),
        manualReason: text(details.reason),
        refundReason: text(details.refundReason),
        createdAt: refund.createdAt,
        processedAt: refund.processedAt,
        failureReason: refund.failureReason,
        confirmedBy: text(details.confirmedBy),
        confirmedAt: text(details.confirmedAt),
        confirmationNote: text(details.confirmationNote),
      };
    }),
  };
}
