import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { StaffMembersDbService } from './services/staff-members-db.service';

@Module({
  imports: [DatabaseModule],
  providers: [StaffMembersDbService],
  exports: [StaffMembersDbService],
})
export class StaffMembersDbModule {}
