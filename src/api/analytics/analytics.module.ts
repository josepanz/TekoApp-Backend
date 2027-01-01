// src/api/analytics/analytics.module.ts
import { Module } from '@nestjs/common';
import { AdminAnalyticsController } from './controllers/admin-analytics.controller';
import { AnalyticsApiService } from './services/analytics.service';
import { AnalyticsDbModule } from '@modules/analytics-db/analytics-db.module';

@Module({
  imports: [AnalyticsDbModule],
  controllers: [AdminAnalyticsController],
  providers: [AnalyticsApiService],
})
export class AnalyticsModule {}
