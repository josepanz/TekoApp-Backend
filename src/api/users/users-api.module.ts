import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { UploadsModule } from '@api/uploads/uploads.module';

import { EmailRulesModule } from '@modules/email-rules/email-rules.module';
import { AdminUsersController } from '@api/users/controllers/admin-users.controller';
import { UsersApiService } from '@api/users/services/users-api.service';

import { UserRolesDBService } from '@modules/users-db/services/user-roles-db.service';

@Module({
  imports: [DatabaseModule, UsersDBModule, UploadsModule, EmailRulesModule],
  controllers: [AdminUsersController],
  providers: [UsersApiService, UserRolesDBService],
  exports: [UsersApiService],
})
export class UsersApiModule {}
