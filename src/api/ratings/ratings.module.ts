import { Module } from '@nestjs/common';
import { LegalConsentsDbModule } from '@modules/legal-consents-db/legal-consents-db.module';
import { RatingsDbModule } from '@modules/ratings-db/ratings-db.module';

import { RatingsController } from './controllers/ratings.controller';
import { AdminRatingsController } from './controllers/admin-ratings.controller';
import { RatingsService } from './services/ratings.service';

@Module({
  imports: [RatingsDbModule, LegalConsentsDbModule],
  controllers: [RatingsController, AdminRatingsController],
  providers: [RatingsService],
  exports: [RatingsService],
})
export class RatingsModule {}
