import { Module } from '@nestjs/common';
import { PaymentsDbModule } from '@modules/payments-db/payments-db.module';
import { RefundRequestsDbModule } from '@modules/refund-requests-db/refund-requests-db.module';
import { PaymentsModule } from '@api/payments/payments.module';
import { NotificationsApiModule } from '@api/notifications/notifications.module';
import { RefundRequestsController } from './controllers/refund-requests.controller';
import { AdminRefundRequestsController } from './controllers/admin-refund-requests.controller';
import { RefundRequestsService } from './services/refund-requests.service';

@Module({
  imports: [
    PaymentsDbModule,
    RefundRequestsDbModule,
    PaymentsModule,
    NotificationsApiModule,
  ],
  controllers: [RefundRequestsController, AdminRefundRequestsController],
  providers: [RefundRequestsService],
})
export class RefundRequestsModule {}
