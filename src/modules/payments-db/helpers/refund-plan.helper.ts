import { PaymentGatewayCapabilities } from '@modules/payment-gateway/interfaces/payment-gateway-provider.interface';

export type RefundMethod = 'GATEWAY' | 'MANUAL';

/**
 * Razones por las que un reembolso se registra como MANUAL. Las tres primeras vienen de las
 * capacidades del provider (decisión de José, openspec/ecosystem/dinelco-checkout-spec.md); el resto son casos del
 * propio flujo.
 */
export type ManualRefundReason =
  | 'PROVIDER_NO_PARTIAL'
  | 'PROVIDER_NO_FULL_REFUND'
  | 'PROVIDER_NO_MULTIPLE'
  | 'OUTSIDE_REFUND_WINDOW'
  | 'NOT_PROCESSED_BY_GATEWAY'
  | 'MISSING_GATEWAY_REFERENCE'
  | 'DISPUTE_RESOLUTION';

export interface RefundPlan {
  method: RefundMethod;
  reason?: ManualRefundReason;
}

export interface RefundDecisionContext {
  amount: number;
  totalAmount: number;
  alreadyRefunded: number;
  /** Aprobación del cobro (paidAt, o processedAt como respaldo). */
  paidAt: Date | null;
  gatewayProvider: string | null;
  hasOperationNumber: boolean;
  now?: Date;
}

/**
 * Decide si un reembolso puede ejecutarlo la pasarela o debe registrarse como manual. Función pura:
 * pregunta solo por capacidades, nunca por el nombre del provider.
 */
export function decideRefundPlan(
  capabilities: PaymentGatewayCapabilities | null,
  ctx: RefundDecisionContext,
): RefundPlan {
  const manual = (reason: ManualRefundReason): RefundPlan => ({
    method: 'MANUAL',
    reason,
  });
  if (!capabilities || !ctx.gatewayProvider) {
    return manual('NOT_PROCESSED_BY_GATEWAY');
  }
  if (!ctx.hasOperationNumber) return manual('MISSING_GATEWAY_REFERENCE');

  if (capabilities.refundWindowHours !== null) {
    const now = ctx.now ?? new Date();
    const limit = capabilities.refundWindowHours * 3_600_000;
    if (!ctx.paidAt || now.getTime() - ctx.paidAt.getTime() > limit) {
      return manual('OUTSIDE_REFUND_WINDOW');
    }
  }

  const isFull = ctx.alreadyRefunded === 0 && ctx.amount >= ctx.totalAmount;
  if (isFull) {
    return capabilities.fullRefund
      ? { method: 'GATEWAY' }
      : manual('PROVIDER_NO_FULL_REFUND');
  }
  if (ctx.alreadyRefunded > 0 && !capabilities.multipleRefunds) {
    return manual('PROVIDER_NO_MULTIPLE');
  }
  if (!capabilities.partialRefund) return manual('PROVIDER_NO_PARTIAL');
  return { method: 'GATEWAY' };
}
