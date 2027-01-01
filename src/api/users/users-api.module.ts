import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { UploadsModule } from '@api/uploads/uploads.module';

import { EmailRulesModule } from '@modules/email-rules/email-rules.module';
import { AdminUsersController } from '@api/users/controllers/admin-users.controller';
import { AdminMfaController } from '@api/users/controllers/admin-mfa.controller';
import { UsersMfaSupportService } from '@api/users/services/users-mfa-support.service';
import { AuthModule } from '@modules/auth/auth.module';
import { EmailModule } from '@modules/email/email.module';
import { UserMfaDbModule } from '@modules/user-mfa-db/user-mfa-db.module';
import { UsersApiService } from '@api/users/services/users-api.service';

import { UserRolesDBService } from '@modules/users-db/services/user-roles-db.service';

@Module({
  imports: [
    DatabaseModule,
    UsersDBModule,
    UploadsModule,
    EmailRulesModule,
    AuthModule,
    EmailModule,
    UserMfaDbModule,
  ],
  controllers: [AdminUsersController, AdminMfaController],
  providers: [UsersApiService, UserRolesDBService, UsersMfaSupportService],
  exports: [UsersApiService],
})
export class UsersApiModule {}
