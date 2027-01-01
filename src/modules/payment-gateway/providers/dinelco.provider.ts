import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import {
  CreateEmbeddedSessionInput,
  EmbeddedSession,
  GatewayClientConfig,
  GatewayPaymentStatus,
  GatewayRefundInput,
  GatewayRefundResult,
  GatewaySessionInfo,
  PaymentGatewayCapabilities,
  PaymentGatewayProvider,
} from '../interfaces/payment-gateway-provider.interface';
import { PaymentGatewayError } from '../interfaces/payment-gateway.error';
import { PaymentGatewayConfig } from '../services/payment-gateway.config';

interface DinelcoSessionResponse {
  sessionId?: string | number;
  clientReferenceId?: string;
  payment?: {
    status?: string;
    operationNumber?: string;
    authorizationCode?: string;
    amount?: number;
    currency?: string;
    transactionDate?: string;
  };
  merchantInfo?: { name?: string };
}

/** Estados de pago de Dinelco -> estados del contrato agnóstico. Desconocido = PROCESSING. */
export function mapDinelcoStatus(
  status: string | undefined,
): GatewayPaymentStatus {
  switch (status?.toUpperCase()) {
    case 'APPROVED':
      return 'APPROVED';
    case 'REJECTED':
      return 'REJECTED';
    case 'VOIDED':
      return 'VOIDED';
    default:
      return 'PROCESSING';
  }
}

/**
 * Adaptador de Dinelco Checkout v2 (checkout embebido). Implementación propia basada en la doc
 * pública (ver openspec/ecosystem/dinelco-checkout-spec.md). Los logs NUNCA incluyen el Bearer, el integrityToken ni
 * datos de tarjeta: solo ids de sesión, referencias propias y códigos de estado.
 */
@Injectable()
export class DinelcoProvider extends PaymentGatewayProvider {
  readonly name = 'dinelco' as const;
  /** Reversa total, solo APPROVED, dentro de 24 h, una sola vez. */
  readonly capabilities: PaymentGatewayCapabilities = {
    fullRefund: true,
    partialRefund: false,
    refundWindowHours: 24,
    multipleRefunds: false,
  };
  private readonly logger = new Logger(DinelcoProvider.name);

  constructor(
    private readonly http: HttpService,
    private readonly cfg: PaymentGatewayConfig,
  ) {
    super();
  }

  clientConfig(): GatewayClientConfig {
    const { formAction, origin } = this.cfg.dinelco;
    if (!formAction || !origin) throw this.notConfigured();
    return { checkoutFormAction: formAction, checkoutOrigin: origin };
  }

  async createEmbeddedSession(
    input: CreateEmbeddedSessionInput,
  ): Promise<EmbeddedSession> {
    const body = {
      amount: input.amount,
      currency: input.currency,
      targetOrigin: input.targetOrigin,
      clientReferenceId: input.clientReferenceId,
      callbackUrl: input.callbackUrl,
      ...(input.returnUrl ? { returnUrl: input.returnUrl } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
      ...(input.customer ? { customer: input.customer } : {}),
    };
    const data = await this.call<{
      sessionId: string | number;
      integrityToken: string;
      expirationDate: string;
    }>('post', '/checkout-session', body, input.clientReferenceId);
    if (!data?.sessionId || !data?.integrityToken) {
      throw new PaymentGatewayError(
        'PAYMENT_GATEWAY_UNAVAILABLE',
        'Respuesta inválida de la pasarela',
        HttpStatus.BAD_GATEWAY,
      );
    }
    this.logger.log(
      `Sesión creada sessionId=${data.sessionId} ref=${input.clientReferenceId}`,
    );
    return {
      sessionId: String(data.sessionId),
      integrityToken: data.integrityToken,
      expirationDate: data.expirationDate,
    };
  }

  async getSession(sessionId: string): Promise<GatewaySessionInfo> {
    const data = await this.call<DinelcoSessionResponse>(
      'get',
      `/checkout-session/${encodeURIComponent(sessionId)}`,
      undefined,
      sessionId,
    );
    return {
      sessionId: String(data.sessionId ?? sessionId),
      status: mapDinelcoStatus(data.payment?.status),
      clientReferenceId: data.clientReferenceId,
      amount: data.payment?.amount,
      currency: data.payment?.currency,
      operationNumber: data.payment?.operationNumber,
      authorizationCode: data.payment?.authorizationCode,
      transactionDate: data.payment?.transactionDate,
      merchantName: data.merchantInfo?.name,
    };
  }

  async refund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    await this.call(
      'post',
      '/payment/reversal',
      {
        operationNumber: input.operationNumber,
        ...(input.clientReferenceId
          ? { clientReferenceId: input.clientReferenceId }
          : {}),
      },
      input.clientReferenceId ?? input.operationNumber,
    );
    this.logger.log(`Reversa ejecutada ref=${input.clientReferenceId ?? '-'}`);
    return { reference: input.operationNumber };
  }

  // ---- internos ----

  private notConfigured(): PaymentGatewayError {
    return new PaymentGatewayError(
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
      'La pasarela Dinelco no está configurada',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  /** `x-merchant` solo en modo integrador (ambos códigos definidos). */
  buildHeaders(): Record<string, string> {
    const { apiKey, merchantCode, branchCode } = this.cfg.dinelco;
    if (!apiKey) throw this.notConfigured();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (merchantCode && branchCode) {
      headers['x-merchant'] = Buffer.from(
        JSON.stringify({ riCode: merchantCode, sucCode: branchCode }),
      ).toString('base64');
    }
    return headers;
  }

  private async call<T>(
    method: 'get' | 'post',
    path: string,
    body: unknown,
    logRef: string,
  ): Promise<T> {
    const { baseUrl } = this.cfg.dinelco;
    if (!baseUrl) throw this.notConfigured();
    const url = `${baseUrl.replace(/\/+$/, '')}${path}`;
    const config = {
      headers: this.buildHeaders(),
      timeout: this.cfg.timeoutMs,
    };
    try {
      const res = await firstValueFrom(
        method === 'get'
          ? this.http.get<T>(url, config)
          : this.http.post<T>(url, body, config),
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error, `${method.toUpperCase()} ${path}`, logRef);
    }
  }

  private mapError(
    error: unknown,
    op: string,
    logRef: string,
  ): PaymentGatewayError {
    if (error instanceof PaymentGatewayError) return error;
    const err = error as AxiosError<{ errorCode?: string; code?: string }>;
    const status = err.response?.status;
    const providerCode =
      err.response?.data?.errorCode ?? err.response?.data?.code;
    this.logger.warn(
      `Dinelco ${op} falló ref=${logRef} status=${status ?? err.code ?? 'sin-respuesta'} providerCode=${providerCode ?? '-'}`,
    );
    if (!err.response) {
      const timedOut = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
      return new PaymentGatewayError(
        timedOut ? 'PAYMENT_GATEWAY_TIMEOUT' : 'PAYMENT_GATEWAY_UNAVAILABLE',
        timedOut
          ? 'La pasarela no respondió a tiempo'
          : 'No se pudo contactar a la pasarela',
        timedOut ? HttpStatus.GATEWAY_TIMEOUT : HttpStatus.BAD_GATEWAY,
      );
    }
    if (status === 401 || status === 403) {
      return new PaymentGatewayError(
        'PAYMENT_GATEWAY_UNAUTHORIZED',
        'Credenciales de la pasarela inválidas o sin permiso',
        HttpStatus.BAD_GATEWAY,
        providerCode,
      );
    }
    if (status === 404) {
      return new PaymentGatewayError(
        'PAYMENT_GATEWAY_NOT_FOUND',
        'Sesión no encontrada en la pasarela',
        HttpStatus.NOT_FOUND,
        providerCode,
      );
    }
    if (status && status >= 400 && status < 500) {
      return new PaymentGatewayError(
        'PAYMENT_GATEWAY_REJECTED_REQUEST',
        'La pasarela rechazó la solicitud',
        HttpStatus.BAD_GATEWAY,
        providerCode,
      );
    }
    return new PaymentGatewayError(
      'PAYMENT_GATEWAY_UNAVAILABLE',
      'La pasarela devolvió un error',
      HttpStatus.BAD_GATEWAY,
      providerCode,
    );
  }
}
