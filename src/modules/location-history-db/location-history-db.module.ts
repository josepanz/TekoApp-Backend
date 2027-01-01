import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { LocationHistoryDbService } from './services/location-history-db.service';

@Module({
  imports: [DatabaseModule],
  providers: [LocationHistoryDbService],
  exports: [LocationHistoryDbService],
})
export class LocationHistoryDbModule {}
