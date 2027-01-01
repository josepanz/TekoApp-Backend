import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';

import { CAPTCHA_TOKEN_HEADER } from '@modules/captcha/constants/captcha.constants';
import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';

/** Tiempo en el que el captcha del alta del pago cubre su primera sesión de checkout. */
export const FRESH_PAYMENT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Captcha de `POST /payments/:id/checkout-session`. El token es de un solo uso y pagar son dos
 * llamadas seguidas (crear el pago y abrir el checkout): el captcha del alta cubre la primera sesión
 * de un pago propio recién creado. Toda otra sesión (reintento, pago pendiente) pide token.
 */
@Injectable()
export class CheckoutSessionCaptchaGuard implements CanActivate {
  constructor(
    private readonly captchaGuard: CaptchaGuard,
    private readonly paymentDb: PaymentDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: IUserDataOnJwt }>();
    if (await this.coveredByCreation(request)) return true;
    return this.captchaGuard.canActivate(context);
  }

  private async coveredByCreation(
    request: Request & { user?: IUserDataOnJwt },
  ): Promise<boolean> {
    const { id } = request.params;
    // Con token no hace falta la excepción; sin él se mira el pago.
    if (request.headers[CAPTCHA_TOKEN_HEADER] || typeof id !== 'string') {
      return false;
    }
    const payment = await this.paymentDb.findPaymentByReferenceId(id);
    return (
      !!payment &&
      payment.userId === request.user?.id &&
      !payment.gatewaySessionId &&
      Date.now() - payment.createdAt.getTime() < FRESH_PAYMENT_WINDOW_MS
    );
  }
}
