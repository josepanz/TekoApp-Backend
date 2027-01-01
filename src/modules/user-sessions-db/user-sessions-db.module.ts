import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { UserSessionsDbService } from './services/user-sessions-db.service';

@Module({
  imports: [DatabaseModule],
  providers: [UserSessionsDbService],
  exports: [UserSessionsDbService],
})
export class UserSessionsDbModule {}
