import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { DinelcoProvider } from './providers/dinelco.provider';
import { FakeProvider } from './providers/fake.provider';
import { PaymentGatewayConfig } from './services/payment-gateway.config';
import { PaymentGatewayRegistry } from './services/payment-gateway.registry';

@Module({
  imports: [HttpModule],
  providers: [
    PaymentGatewayConfig,
    DinelcoProvider,
    FakeProvider,
    PaymentGatewayRegistry,
  ],
  exports: [
    PaymentGatewayConfig,
    FakeProvider,
    DinelcoProvider,
    PaymentGatewayRegistry,
  ],
})
export class PaymentGatewayModule {}
