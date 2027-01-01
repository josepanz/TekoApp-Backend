import { HttpException, HttpStatus } from '@nestjs/common';

export type PaymentGatewayErrorCode =
  | 'PAYMENT_GATEWAY_NOT_CONFIGURED'
  | 'PAYMENT_GATEWAY_UNAUTHORIZED'
  | 'PAYMENT_GATEWAY_REJECTED_REQUEST'
  | 'PAYMENT_GATEWAY_NOT_FOUND'
  | 'PAYMENT_GATEWAY_TIMEOUT'
  | 'PAYMENT_GATEWAY_UNAVAILABLE';

/** Error de pasarela ya mapeado al envelope uniforme (errorCode + status HTTP propio). */
export class PaymentGatewayError extends HttpException {
  constructor(
    readonly errorCode: PaymentGatewayErrorCode,
    message: string,
    status: HttpStatus,
    readonly providerCode?: string,
  ) {
    super(
      {
        message,
        errorCode,
        ...(providerCode ? { details: { providerCode } } : {}),
      },
      status,
    );
  }
}
