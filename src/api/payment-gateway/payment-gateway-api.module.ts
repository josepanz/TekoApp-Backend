import { Module } from '@nestjs/common';
import { PaymentsModule } from '@api/payments/payments.module';
import { PaymentGatewayModule } from '@modules/payment-gateway/payment-gateway.module';
import { PaymentGatewayCallbackController } from './controllers/payment-gateway-callback.controller';
import {
  FakeGatewayController,
  FakeGatewayEnabledGuard,
} from './controllers/fake-gateway.controller';

@Module({
  imports: [PaymentsModule, PaymentGatewayModule],
  controllers: [PaymentGatewayCallbackController, FakeGatewayController],
  providers: [FakeGatewayEnabledGuard],
})
export class PaymentGatewayApiModule {}
