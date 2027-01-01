import { Module } from '@nestjs/common';

import { RolesPermissionDBModule } from '@modules/roles-permission-db/roles-permission-db.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { DatabaseModule } from '@core/database/database.module';

import { AdminRolesApiController } from '@api/roles-permission/controllers/admin-roles-api.controller';

import { RolesApiService } from '@api/roles-permission/services/roles-permission-api.service';
import { AdminUsersRolesApiController } from '@api/roles-permission/controllers';
import { RolesPermissionsMapper } from '@api/roles-permission/helpers';

@Module({
  imports: [DatabaseModule, RolesPermissionDBModule, UsersDBModule],
  controllers: [AdminRolesApiController, AdminUsersRolesApiController],
  providers: [RolesApiService, RolesPermissionsMapper],
  exports: [RolesApiService],
})
export class RolesApiModule {}
