/**
 * Suite: detalle de pago para staff (CP-BE-ADM-040..041, ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ninguna (función pura).
 */
import { PaymentStatus, TransactionStatus } from '@prisma/client';
import { StaffPaymentDetail } from '@modules/payments-db/services/payment-db.service';
import { mapAdminPaymentDetail } from './admin-payment-detail.helper';

const createdAt = new Date('2026-01-10T12:00:00Z');

const payment = (overrides: Record<string, unknown> = {}) =>
  ({
    id: 9,
    referenceId: 'pay-ref',
    userId: 3,
    status: PaymentStatus.PARTIAL_REFUNDED,
    totalAmount: 1000,
    amount: 900,
    refundDetails: { refundedAmount: 250 },
    paymentDetails: { cardLast4: '1111' },
    service: { referenceId: 'service-ref' },
    users: {
      id: 3,
      referenceId: 'user-ref',
      firstName: 'Ana',
      lastName: 'Paz',
      email: 'ana@e2e.local',
      phoneNumber: '0981000000',
    },
    professionals: {
      id: 4,
      referenceId: 'pro-ref',
      user: { firstName: 'Luis', lastName: 'Rey' },
    },
    transactions: [
      {
        id: 1,
        referenceId: 'refund-ref',
        amount: 250,
        status: TransactionStatus.PENDING,
        createdAt,
        processedAt: null,
        failureReason: null,
        transactionDetails: { method: 'MANUAL', refundReason: 'fraud' },
      },
    ],
    ...overrides,
  }) as unknown as StaffPaymentDetail;

describe('mapAdminPaymentDetail', () => {
  it('expone referencias, saldo reembolsable y reembolsos sin ids internos', () => {
    const detail = mapAdminPaymentDetail(payment());

    expect(detail).toMatchObject({
      referenceId: 'pay-ref',
      serviceReferenceId: 'service-ref',
      payer: { referenceId: 'user-ref', firstName: 'Ana', lastName: 'Paz' },
      professional: { referenceId: 'pro-ref', firstName: 'Luis' },
      refundedAmount: 250,
      refundableAmount: 750,
      refunds: [
        {
          transactionId: 'refund-ref',
          amount: 250,
          status: TransactionStatus.PENDING,
          method: 'MANUAL',
          refundReason: 'fraud',
        },
      ],
    });
    expect(detail).not.toHaveProperty('id');
    expect(detail).not.toHaveProperty('userId');
    expect(detail).not.toHaveProperty('paymentDetails');
    expect(detail.payer).not.toHaveProperty('phoneNumber');
  });

  it.each([PaymentStatus.PENDING, PaymentStatus.REFUNDED])(
    'no deja saldo reembolsable en un pago %s',
    (status) => {
      const detail = mapAdminPaymentDetail(
        payment({ status, refundDetails: null, transactions: [] }),
      );

      expect(detail.refundableAmount).toBe(0);
      expect(detail.refundedAmount).toBe(0);
    },
  );
});
