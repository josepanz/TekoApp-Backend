import { HttpStatus, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, randomUUID } from 'crypto';
import {
  CreateEmbeddedSessionInput,
  EmbeddedSession,
  GatewayClientConfig,
  GatewayRefundInput,
  GatewayRefundResult,
  GatewaySessionInfo,
  PaymentGatewayCapabilities,
  PaymentGatewayProvider,
} from '../interfaces/payment-gateway-provider.interface';
import { PaymentGatewayError } from '../interfaces/payment-gateway.error';
import { PaymentGatewayConfig } from '../services/payment-gateway.config';

export interface FakeSessionState {
  sessionId: string;
  status: GatewaySessionInfo['status'];
  amount: number;
  currency: string;
  clientReferenceId: string;
  callbackUrl: string;
  targetOrigin: string;
  expiresAt: Date;
  operationNumber?: string;
  authorizationCode?: string;
  transactionDate?: string;
  /** Solo tests: monto que la "pasarela" informa si difiere del pedido. */
  reportedAmount?: number;
  refunds: number[];
}

/**
 * Provider falso para e2e y desarrollo local. Estado en memoria del proceso (un solo backend).
 * Por defecto replica las capacidades de Dinelco (reversa total única en 24 h) para que los e2e
 * ejerciten tanto el camino GATEWAY como el MANUAL; `PAYMENT_GATEWAY_FAKE_PROFILE=permissive`
 * habilita parciales/múltiples. Nunca se usa en producción (ver PaymentGatewayRegistry).
 */
@Injectable()
export class FakeProvider extends PaymentGatewayProvider {
  readonly name = 'fake' as const;
  private readonly sessions = new Map<string, FakeSessionState>();
  private readonly secret = randomBytes(32);

  constructor(private readonly cfg: PaymentGatewayConfig) {
    super();
  }

  get capabilities(): PaymentGatewayCapabilities {
    return this.cfg.fakeProfile === 'permissive'
      ? {
          fullRefund: true,
          partialRefund: true,
          refundWindowHours: null,
          multipleRefunds: true,
        }
      : {
          fullRefund: true,
          partialRefund: false,
          refundWindowHours: 24,
          multipleRefunds: false,
        };
  }

  clientConfig(): GatewayClientConfig {
    const url = this.cfg.fakeEmbedUrl;
    return { checkoutFormAction: url, checkoutOrigin: new URL(url).origin };
  }

  createEmbeddedSession(
    input: CreateEmbeddedSessionInput,
  ): Promise<EmbeddedSession> {
    const sessionId = `fake_${randomUUID()}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    this.sessions.set(sessionId, {
      sessionId,
      status: 'PROCESSING',
      amount: input.amount,
      currency: input.currency,
      clientReferenceId: input.clientReferenceId,
      callbackUrl: input.callbackUrl,
      targetOrigin: input.targetOrigin,
      expiresAt,
      refunds: [],
    });
    return Promise.resolve({
      sessionId,
      integrityToken: this.sign(sessionId),
      expirationDate: expiresAt.toISOString(),
    });
  }

  getSession(sessionId: string): Promise<GatewaySessionInfo> {
    const s = this.sessions.get(sessionId);
    if (!s) {
      return Promise.reject(
        new PaymentGatewayError(
          'PAYMENT_GATEWAY_NOT_FOUND',
          'Sesión no encontrada en la pasarela',
          HttpStatus.NOT_FOUND,
        ),
      );
    }
    return Promise.resolve({
      sessionId: s.sessionId,
      status: s.status,
      clientReferenceId: s.clientReferenceId,
      amount: s.reportedAmount ?? s.amount,
      currency: s.currency,
      operationNumber: s.operationNumber,
      authorizationCode: s.authorizationCode,
      transactionDate: s.transactionDate,
      merchantName: 'TekoApp (fake)',
    });
  }

  refund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const s = [...this.sessions.values()].find(
      (x) => x.operationNumber === input.operationNumber,
    );
    if (!s) {
      return Promise.reject(
        new PaymentGatewayError(
          'PAYMENT_GATEWAY_REJECTED_REQUEST',
          'APPROVED_PAYMENT_NOT_FOUND_FOR_REVERSAL',
          HttpStatus.BAD_GATEWAY,
          'APPROVED_PAYMENT_NOT_FOUND_FOR_REVERSAL',
        ),
      );
    }
    s.refunds.push(input.amount);
    return Promise.resolve({ reference: `fake-refund-${s.refunds.length}` });
  }

  // ---- solo fake ----

  private sign(sessionId: string): string {
    const mac = createHmac('sha256', this.secret)
      .update(sessionId)
      .digest('base64url');
    return `fake.${sessionId}.${mac}`;
  }

  /** Valida el integrityToken y devuelve la sesión; null si es inválido. */
  resolveToken(token: string | undefined): FakeSessionState | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== 'fake') return null;
    const sessionId = parts[1];
    if (this.sign(sessionId) !== token) return null;
    return this.sessions.get(sessionId) ?? null;
  }

  /** Simula la decisión del cliente en el iframe. Idempotente: una sesión ya resuelta no cambia. */
  decide(
    session: FakeSessionState,
    decision: 'APPROVED' | 'REJECTED',
    opts: { reportedAmount?: number } = {},
  ): FakeSessionState {
    if (session.status === 'PROCESSING') {
      session.status = decision;
      session.transactionDate = new Date().toISOString();
      if (decision === 'APPROVED') {
        session.operationNumber = String(
          Math.floor(1e11 + Math.random() * 9e11),
        );
        session.authorizationCode = String(
          Math.floor(1e5 + Math.random() * 9e5),
        );
      }
      if (opts.reportedAmount !== undefined) {
        session.reportedAmount = opts.reportedAmount;
      }
    }
    return session;
  }
}
