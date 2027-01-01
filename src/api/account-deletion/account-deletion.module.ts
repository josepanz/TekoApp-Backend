import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { AccountDeletionDbModule } from '@modules/account-deletion-db/account-deletion-db.module';
import { ProfessionalsDbModule } from '@modules/professionals-db/professionals-db.module';
import { ServicesDbModule } from '@modules/services-db/services-db.module';
import { PaymentsDbModule } from '@modules/payments-db/payments-db.module';
import { ContractsDbModule } from '@modules/contracts-db/contracts-db.module';
import { PaymentDisputesDbModule } from '@modules/payment-disputes-db/payment-disputes-db.module';
import { StorageModule } from '@modules/storage/storage.module';
import { NotificationsDbModule } from '@modules/notifications-db/notifications-db.module';
import { LivePositionDbModule } from '@modules/live-position-db/live-position-db.module';
import { LocationHistoryDbModule } from '@modules/location-history-db/location-history-db.module';
import { NotificationsApiModule } from '@api/notifications/notifications.module';
import { AccountDeletionController } from './controllers/account-deletion.controller';
import { AccountDeletionService } from './services/account-deletion.service';
import { AccountDeletionAnonymizationJob } from './jobs/account-deletion-anonymization.job';
import {
  ACCOUNT_PURGE_QUEUE,
  AccountPurgeService,
} from './services/account-purge.service';
import { AccountPurgeProcessor } from './processors/account-purge.processor';

@Module({
  imports: [
    AccountDeletionDbModule,
    ProfessionalsDbModule,
    ServicesDbModule,
    PaymentsDbModule,
    ContractsDbModule,
    PaymentDisputesDbModule,
    StorageModule,
    NotificationsApiModule,
    NotificationsDbModule,
    LivePositionDbModule,
    LocationHistoryDbModule,
    BullModule.registerQueue({ name: ACCOUNT_PURGE_QUEUE }),
  ],
  controllers: [AccountDeletionController],
  providers: [
    AccountDeletionService,
    AccountDeletionAnonymizationJob,
    AccountPurgeService,
    AccountPurgeProcessor,
  ],
})
export class AccountDeletionModule {}
