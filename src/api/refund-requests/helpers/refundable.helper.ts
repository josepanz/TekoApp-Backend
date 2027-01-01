/** Saldo que todavía admite reembolso, a 2 decimales. */
export function refundableAmount(payment: {
  totalAmount: unknown;
  refundDetails: unknown;
}): number {
  const details = payment.refundDetails as { refundedAmount?: unknown } | null;
  const refunded =
    typeof details?.refundedAmount === 'number' ? details.refundedAmount : 0;
  return Math.round((Number(payment.totalAmount) - refunded) * 100) / 100;
}
