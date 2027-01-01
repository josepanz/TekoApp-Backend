/**
 * Suite: arranque del registro de pasarelas según el entorno
 * Casos: CP-BE-SEC-GW-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P0
 */
import { ConfigService } from '@nestjs/config';
import { PaymentGatewayConfig } from './payment-gateway.config';
import { PaymentGatewayRegistry } from './payment-gateway.registry';

const registry = (env: Record<string, string>): PaymentGatewayRegistry =>
  new PaymentGatewayRegistry(
    new PaymentGatewayConfig({
      get: (key: string) => env[key],
    } as unknown as ConfigService),
    {} as never,
    {} as never,
  );

describe('PaymentGatewayRegistry.onModuleInit', () => {
  it('no arranca con el provider fake en production', () => {
    const subject = registry({
      NODE_ENV: 'production',
      PAYMENT_GATEWAY_PROVIDER: 'fake',
    });

    expect(() => subject.onModuleInit()).toThrow(/fake/);
  });

  it('arranca con el provider fake fuera de production', () => {
    const subject = registry({
      NODE_ENV: 'local',
      PAYMENT_GATEWAY_PROVIDER: 'fake',
    });

    expect(() => subject.onModuleInit()).not.toThrow();
  });
});
