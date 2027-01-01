import { Payments, PaymentTransaction } from '@prisma/client';
import {
  ManualRefundReason,
  RefundDecisionContext,
  RefundMethod,
  RefundPlan,
} from '@modules/payments-db/helpers/refund-plan.helper';

export interface ReservedRefund {
  payment: Payments;
  transaction: PaymentTransaction;
  plan: RefundPlan;
}

/** Escrituras de un reembolso; quien lo dispara decide qué más va en cada transacción. */
export interface RefundSteps {
  reserve: (
    decide: (ctx: RefundDecisionContext) => RefundPlan,
  ) => Promise<ReservedRefund>;
  /** `false` si la transacción ya no estaba en proceso y no se registró nada. */
  complete: (
    transactionId: number,
    gatewayReference: string,
  ) => Promise<boolean>;
  rollback: (transactionId: number, failureReason: string) => Promise<unknown>;
}

export interface RefundOutcome {
  /** referenceId de la transacción REFUND. */
  transactionId: string;
  method: RefundMethod;
  reason?: ManualRefundReason;
  status: 'COMPLETED' | 'PENDING_MANUAL';
}
