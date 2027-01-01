import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import {
  PaymentGatewayName,
  PaymentGatewayProvider,
} from '../interfaces/payment-gateway-provider.interface';
import { PaymentGatewayError } from '../interfaces/payment-gateway.error';
import { DinelcoProvider } from '../providers/dinelco.provider';
import { FakeProvider } from '../providers/fake.provider';
import { PaymentGatewayConfig } from './payment-gateway.config';

/** Resuelve el provider por nombre o el activo según `PAYMENT_GATEWAY_PROVIDER`. */
@Injectable()
export class PaymentGatewayRegistry implements OnModuleInit {
  constructor(
    private readonly cfg: PaymentGatewayConfig,
    private readonly dinelco: DinelcoProvider,
    private readonly fake: FakeProvider,
  ) {}

  onModuleInit(): void {
    if (this.cfg.isProduction && this.cfg.providerName === 'fake') {
      throw new Error(
        'PAYMENT_GATEWAY_PROVIDER=fake no está permitido con NODE_ENV=production',
      );
    }
  }

  /** Provider activo; 503 PAYMENT_GATEWAY_NOT_CONFIGURED si no hay ninguno. */
  current(): PaymentGatewayProvider {
    const name = this.cfg.providerName;
    if (!name) {
      throw new PaymentGatewayError(
        'PAYMENT_GATEWAY_NOT_CONFIGURED',
        'No hay una pasarela de pagos configurada',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return this.byName(name);
  }

  byName(name: string): PaymentGatewayProvider {
    if (name === 'dinelco') return this.dinelco;
    if (name === 'fake' && !this.cfg.isProduction) return this.fake;
    throw new PaymentGatewayError(
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
      'Pasarela desconocida o no habilitada',
      HttpStatus.NOT_FOUND,
    );
  }

  isName(name: string): name is PaymentGatewayName {
    return name === 'dinelco' || name === 'fake';
  }
}
