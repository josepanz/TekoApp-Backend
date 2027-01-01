import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentGatewayName } from '../interfaces/payment-gateway-provider.interface';

/** Lectura centralizada de las variables PAYMENT_GATEWAY_* / DINELCO_* (nunca se loguean). */
@Injectable()
export class PaymentGatewayConfig {
  constructor(private readonly config: ConfigService) {}

  private get(key: string): string | undefined {
    const v = this.config.get<string>(key);
    return v && v.trim() !== '' ? v.trim() : undefined;
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  /** undefined = ninguna pasarela configurada (el checkout responde 503). */
  get providerName(): PaymentGatewayName | undefined {
    const v = this.get('PAYMENT_GATEWAY_PROVIDER')?.toLowerCase();
    return v === 'dinelco' || v === 'fake' ? v : undefined;
  }

  /** Las rutas fake solo existen fuera de producción y con provider=fake. */
  get fakeEnabled(): boolean {
    return !this.isProduction && this.providerName === 'fake';
  }

  /** URL pública base del callback, SIN el provider (se le agrega `/<provider>`). */
  get callbackBaseUrl(): string {
    return (
      this.get('PAYMENT_GATEWAY_CALLBACK_URL') ??
      `${this.get('BASE_URL') ?? 'http://localhost:3000'}/tekoapp-backend/api/v1/payment-gateway/callback`
    ).replace(/\/+$/, '');
  }

  get targetOrigin(): string {
    return (
      this.get('PAYMENT_GATEWAY_TARGET_ORIGIN') ??
      this.get('FRONTEND_URL') ??
      'http://localhost:3001'
    );
  }

  get reconcileEnabled(): boolean {
    return this.get('PAYMENT_RECONCILE_ENABLED') !== 'false';
  }

  get timeoutMs(): number {
    return Number(this.get('PAYMENT_GATEWAY_TIMEOUT_MS') ?? 10000);
  }

  get dinelco() {
    return {
      baseUrl: this.get('DINELCO_CHECKOUT_BASE_URL'),
      apiKey: this.get('DINELCO_CHECKOUT_API_KEY'),
      merchantCode: this.get('DINELCO_MERCHANT_CODE'),
      branchCode: this.get('DINELCO_BRANCH_CODE'),
      formAction: this.get('DINELCO_CHECKOUT_FORM_ACTION'),
      origin: this.get('DINELCO_CHECKOUT_ORIGIN'),
    };
  }

  /** Perfil de capacidades del fake: `dinelco` (default, restrictivo) o `permissive`. */
  get fakeProfile(): 'dinelco' | 'permissive' {
    return this.get('PAYMENT_GATEWAY_FAKE_PROFILE') === 'permissive'
      ? 'permissive'
      : 'dinelco';
  }

  get fakeEmbedUrl(): string {
    const base = this.get('BASE_URL') ?? 'http://localhost:3000';
    return `${base}/tekoapp-backend/api/v1/payment-gateway/fake/embed`;
  }
}
