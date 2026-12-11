/**
 * Suite: decisión GATEWAY vs MANUAL de un reembolso según las capacidades del provider.
 * Casos: CP-BE-GW-010..016 (ver test/qa/casos/CP-GW.md)
 * Tipo: unitaria   Prioridad: P0
 * Trazabilidad: openspec/ecosystem/dinelco-checkout-spec.md, sección "Reembolsos agnósticos".
 */
import { PaymentGatewayCapabilities } from '@modules/payment-gateway/interfaces/payment-gateway-provider.interface';
import { decideRefundPlan, RefundDecisionContext } from './refund-plan.helper';

const dinelco: PaymentGatewayCapabilities = {
  fullRefund: true,
  partialRefund: false,
  refundWindowHours: 24,
  multipleRefunds: false,
};
const permissive: PaymentGatewayCapabilities = {
  fullRefund: true,
  partialRefund: true,
  refundWindowHours: null,
  multipleRefunds: true,
};
const now = new Date('2026-11-20T12:00:00Z');
const ctx = (
  o: Partial<RefundDecisionContext> = {},
): RefundDecisionContext => ({
  amount: 1000,
  totalAmount: 1000,
  alreadyRefunded: 0,
  paidAt: new Date('2026-11-20T10:00:00Z'),
  gatewayProvider: 'dinelco',
  hasOperationNumber: true,
  now,
  ...o,
});

describe('decideRefundPlan', () => {
  it('reembolso total, primero y dentro de la ventana -> GATEWAY', () => {
    expect(decideRefundPlan(dinelco, ctx())).toEqual({ method: 'GATEWAY' });
  });

  it('parcial en un provider sin parciales -> MANUAL PROVIDER_NO_PARTIAL', () => {
    expect(decideRefundPlan(dinelco, ctx({ amount: 400 }))).toEqual({
      method: 'MANUAL',
      reason: 'PROVIDER_NO_PARTIAL',
    });
  });

  it('segundo reembolso en un provider sin múltiples -> MANUAL PROVIDER_NO_MULTIPLE (aunque complete el total)', () => {
    expect(
      decideRefundPlan(dinelco, ctx({ amount: 600, alreadyRefunded: 400 })),
    ).toEqual({ method: 'MANUAL', reason: 'PROVIDER_NO_MULTIPLE' });
  });

  it('fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW', () => {
    expect(
      decideRefundPlan(
        dinelco,
        ctx({ paidAt: new Date('2026-11-19T11:59:00Z') }),
      ),
    ).toEqual({ method: 'MANUAL', reason: 'OUTSIDE_REFUND_WINDOW' });
  });

  it('provider permisivo: parciales consecutivos sin ventana -> GATEWAY', () => {
    expect(
      decideRefundPlan(
        permissive,
        ctx({
          amount: 300,
          alreadyRefunded: 300,
          paidAt: new Date('2020-01-01'),
        }),
      ),
    ).toEqual({ method: 'GATEWAY' });
  });

  it('provider sin reembolso total -> MANUAL PROVIDER_NO_FULL_REFUND', () => {
    expect(
      decideRefundPlan({ ...permissive, fullRefund: false }, ctx()),
    ).toEqual({ method: 'MANUAL', reason: 'PROVIDER_NO_FULL_REFUND' });
  });

  it('pago que no pasó por una pasarela, o sin número de operación -> MANUAL', () => {
    expect(decideRefundPlan(null, ctx({ gatewayProvider: null }))).toEqual({
      method: 'MANUAL',
      reason: 'NOT_PROCESSED_BY_GATEWAY',
    });
    expect(
      decideRefundPlan(dinelco, ctx({ hasOperationNumber: false })),
    ).toEqual({ method: 'MANUAL', reason: 'MISSING_GATEWAY_REFERENCE' });
  });
});
