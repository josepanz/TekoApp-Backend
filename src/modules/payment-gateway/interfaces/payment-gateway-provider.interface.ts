/**
 * Contrato agnóstico de pasarela de pagos. La lógica de negocio (checkout, callback, reembolsos)
 * depende SOLO de esta interfaz y de `capabilities`: nunca pregunta "¿es Dinelco?".
 */

export type PaymentGatewayName = 'dinelco' | 'fake';

export interface PaymentGatewayCapabilities {
  /** Puede reembolsar el 100 % del cobro. */
  fullRefund: boolean;
  /** Puede reembolsar un monto menor al cobrado. */
  partialRefund: boolean;
  /** Ventana (horas desde la aprobación) en la que acepta reembolsos; null = sin límite. */
  refundWindowHours: number | null;
  /** Acepta más de un reembolso sobre el mismo cobro. */
  multipleRefunds: boolean;
}

export interface GatewayCustomer {
  customerId?: string;
  name?: string;
  lastname?: string;
  email?: string;
  phone?: string;
}

export interface CreateEmbeddedSessionInput {
  /** Entero en la moneda (PYG no tiene decimales). */
  amount: number;
  currency: string;
  /** Origen(es) del frontend, separados por coma. */
  targetOrigin: string;
  /** Referencia propia del pago (el callback la devuelve). */
  clientReferenceId: string;
  callbackUrl: string;
  returnUrl?: string;
  metadata?: Record<string, unknown>;
  customer?: GatewayCustomer;
}

export interface EmbeddedSession {
  sessionId: string;
  /** No se cachea ni se reutiliza: se entrega al frontend una sola vez. */
  integrityToken: string;
  /** ISO 8601. */
  expirationDate: string;
}

export type GatewayPaymentStatus =
  | 'PROCESSING'
  | 'APPROVED'
  | 'REJECTED'
  | 'VOIDED';

export interface GatewaySessionInfo {
  sessionId: string;
  status: GatewayPaymentStatus;
  clientReferenceId?: string;
  amount?: number;
  currency?: string;
  operationNumber?: string;
  authorizationCode?: string;
  transactionDate?: string;
  merchantName?: string;
}

export interface GatewayRefundInput {
  operationNumber: string;
  clientReferenceId?: string;
  /** Monto a devolver (informativo: los providers sin parciales lo ignoran y reversan el total). */
  amount: number;
}

export interface GatewayRefundResult {
  reference: string;
}

/** Configuración que el frontend necesita para montar el iframe/form. */
export interface GatewayClientConfig {
  checkoutFormAction: string;
  checkoutOrigin: string;
}

export abstract class PaymentGatewayProvider {
  abstract readonly name: PaymentGatewayName;
  abstract readonly capabilities: PaymentGatewayCapabilities;
  abstract clientConfig(): GatewayClientConfig;
  abstract createEmbeddedSession(
    input: CreateEmbeddedSessionInput,
  ): Promise<EmbeddedSession>;
  abstract getSession(sessionId: string): Promise<GatewaySessionInfo>;
  abstract refund(input: GatewayRefundInput): Promise<GatewayRefundResult>;
}
