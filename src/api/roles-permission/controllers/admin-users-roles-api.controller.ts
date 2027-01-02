import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import * as RequestDTO from '@api/roles-permission/dtos/request';
import * as ResponseDTO from '@api/roles-permission/dtos/response';

import { RolesApiService } from '@api/roles-permission/services/roles-permission-api.service';
import { UserRolesDocs } from '@api/roles-permission/docs';
import { JwtAuthGuard, PermissionsGuard } from '@modules/auth/guards';
import { GetUser } from '@modules/auth/decorators';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { Permissions } from '@common/decorators/permissions.decorator';

@ApiTags('User Roles & Permissions')
@Controller('admin/users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminUsersRolesApiController {
  constructor(private readonly rolesApiService: RolesApiService) {}

  @Post(':userReferenceId/roles')
  @UserRolesDocs('assignRolesToUser')
  @Permissions(PERMISSIONS.ASSIGNMENT.ROLE_PERMISSION, PERMISSIONS.ADMIN.ALL)
  async assignRolesToUser(
    @Param() paramDTO: RequestDTO.GetUserRoleParamDTO,
    @Body() dto: RequestDTO.AssignRolesToUserRequestDTO,
    @GetUser('referenceId') operatorRef: string,
  ): Promise<ResponseDTO.UserRoleAssignmentResponseDTO> {
    return await this.rolesApiService.assignRolesToUser(
      paramDTO.userReferenceId,
      dto,
      operatorRef,
    );
  }

  @Get(':userReferenceId/roles')
  @UserRolesDocs('getUserWithRoles')
  @Permissions(
    PERMISSIONS.USER.READ,
    PERMISSIONS.ROLE.READ,
    PERMISSIONS.ADMIN.ALL,
  )
  async getUserWithRoles(
    @Param() paramDTO: RequestDTO.GetUserRoleParamDTO,
  ): Promise<ResponseDTO.UserWithRolesResponseDTO> {
    return await this.rolesApiService.getUserWithRoles(
      paramDTO.userReferenceId,
    );
  }

  @Post(':userReferenceId/permissions')
  @UserRolesDocs('assignPermissionsToUser')
  @Permissions(PERMISSIONS.ASSIGNMENT.USER_PERMISSION, PERMISSIONS.ADMIN.ALL)
  async assignPermissionsToUser(
    @Param() paramDTO: RequestDTO.GetUserRoleParamDTO,
    @Body() dto: RequestDTO.AssignPermissionsToUserRequestDTO,
    @GetUser('referenceId') operatorRef: string,
  ): Promise<ResponseDTO.UserPermissionAssignmentResponseDTO> {
    return await this.rolesApiService.assignPermissionsToUser(
      paramDTO.userReferenceId,
      dto,
      operatorRef,
    );
  }
}
