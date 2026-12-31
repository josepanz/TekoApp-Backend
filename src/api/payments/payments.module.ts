import { Module } from '@nestjs/common';
import { PaymentsDbModule } from '@modules/payments-db/payments-db.module';
import { TaxModule } from '@api/tax/tax.module';
import { ReportModule } from '@modules/report/report.module';
import { NotificationsApiModule } from '@api/notifications/notifications.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { EmailModule } from '@modules/email/email.module';
import { CaptchaModule } from '@modules/captcha/captcha.module';
import { CheckoutSessionCaptchaGuard } from './guards/checkout-session-captcha.guard';
import { PaymentController } from './controllers/payments.controller';
import { AdminPaymentsController } from './controllers/admin-payments.controller';
import { PaymentApiService } from './services/payments.service';
import { PaymentGatewayFlowService } from './services/payment-gateway-flow.service';
import { PaymentReconciliationJob } from './jobs/payment-reconciliation.job';
import { PaymentGatewayModule } from '@modules/payment-gateway/payment-gateway.module';

@Module({
  imports: [
    PaymentsDbModule,
    TaxModule,
    ReportModule,
    NotificationsApiModule,
    UsersDBModule,
    EmailModule,
    PaymentGatewayModule,
    CaptchaModule,
  ],
  controllers: [PaymentController, AdminPaymentsController],
  providers: [
    PaymentApiService,
    PaymentGatewayFlowService,
    PaymentReconciliationJob,
    CheckoutSessionCaptchaGuard,
  ],
  exports: [PaymentApiService, PaymentGatewayFlowService],
})
export class PaymentsModule {}
