import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { PaymentsDbModule } from '@modules/payments-db/payments-db.module';
import { RefundRequestsDbService } from './services/refund-requests-db.service';

@Module({
  imports: [DatabaseModule, PaymentsDbModule],
  providers: [RefundRequestsDbService],
  exports: [RefundRequestsDbService],
})
export class RefundRequestsDbModule {}
