import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { UserMfaDbService } from './services/user-mfa-db.service';

@Module({
  imports: [DatabaseModule],
  providers: [UserMfaDbService],
  exports: [UserMfaDbService],
})
export class UserMfaDbModule {}
