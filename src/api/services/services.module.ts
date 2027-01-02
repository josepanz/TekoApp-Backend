import { StorageAccessDbModule } from '@modules/storage-access-db/storage-access-db.module';
import { Module } from '@nestjs/common';
import { ServicesDbModule } from '@modules/services-db/services-db.module';
import { ServiceProgressDbModule } from '@modules/service-progress-db/service-progress-db.module';
import { BudgetsDbModule } from '@modules/budgets-db/budgets-db.module';
import { LegalConsentsDbModule } from '@modules/legal-consents-db/legal-consents-db.module';
import { NotificationsApiModule } from '@api/notifications/notifications.module';

import { CaptchaModule } from '@modules/captcha/captcha.module';
import { UserRateLimitGuard } from '@common/guards/user-rate-limit.guard';

import { ServicesController } from './controllers/services.controller';
import { ServicesService } from './services/services.service';

@Module({
  imports: [
    ServicesDbModule,
    ServiceProgressDbModule,
    BudgetsDbModule,
    NotificationsApiModule,
    LegalConsentsDbModule,
    CaptchaModule,
    StorageAccessDbModule,
  ],
  controllers: [ServicesController],
  providers: [ServicesService, UserRateLimitGuard],
  exports: [ServicesService],
})
export class ServicesModule {}
