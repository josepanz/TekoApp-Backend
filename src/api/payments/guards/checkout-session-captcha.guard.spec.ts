/**
 * Suite: captcha de la sesión de checkout
 * Casos: CP-BE-CAP-043..044 (ver test/qa/casos/CP-CAP.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: guard de captcha y acceso a pagos simulados
 */
import { ExecutionContext } from '@nestjs/common';

import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import {
  CheckoutSessionCaptchaGuard,
  FRESH_PAYMENT_WINDOW_MS,
} from './checkout-session-captcha.guard';

describe('CheckoutSessionCaptchaGuard', () => {
  const captcha = jest.fn();
  const find = jest.fn();
  const guard = new CheckoutSessionCaptchaGuard(
    { canActivate: captcha } as unknown as CaptchaGuard,
    { findPaymentByReferenceId: find } as unknown as PaymentDbService,
  );

  const context = (headers: Record<string, string> = {}): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          headers,
          params: { id: 'pay-1' },
          user: { id: 7 },
        }),
      }),
    }) as unknown as ExecutionContext;

  const fresh = () => ({
    userId: 7,
    gatewaySessionId: null as string | null,
    createdAt: new Date(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    captcha.mockResolvedValue(true);
  });

  // CP-BE-CAP-043
  it('la primera sesión de un pago propio recién creado no pide otro token', async () => {
    find.mockResolvedValue(fresh());

    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(captcha).not.toHaveBeenCalled();
  });

  // CP-BE-CAP-044
  it.each([
    ['ya tuvo una sesión', { ...fresh(), gatewaySessionId: 's-1' }, {}],
    [
      'no es reciente',
      {
        ...fresh(),
        createdAt: new Date(Date.now() - FRESH_PAYMENT_WINDOW_MS - 1000),
      },
      {},
    ],
    ['es de otro usuario', { ...fresh(), userId: 8 }, {}],
    ['no existe', null, {}],
    ['trae token', fresh(), { 'x-captcha-token': 't' }],
  ])('verifica el captcha si el pago %s', async (_name, payment, headers) => {
    find.mockResolvedValue(payment);

    await guard.canActivate(context(headers));

    expect(captcha).toHaveBeenCalled();
  });
});
