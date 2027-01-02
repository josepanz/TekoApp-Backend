import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import * as RequestDTO from '@api/roles-permission/dtos/request';
import * as ResponseDTO from '@api/roles-permission/dtos/response';

import { RolesDBService } from '@modules/roles-permission-db/services/roles-db.service';
import { PermissionsDBService } from '@modules/roles-permission-db/services/permissions-db.service';
import { UserRolesDBService } from '@modules/roles-permission-db/services/user-roles-db.service';
import { UserPermissionsDBService } from '@modules/roles-permission-db/services/user-permissions-db.service';
import { RolesPermissionsMapper } from '@api/roles-permission/helpers';

import { UsersDBService } from '@modules/users-db/services/users-db.service';

import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class RolesApiService {
  private readonly logger = new Logger(RolesApiService.name);

  constructor(
    private readonly rolesDBService: RolesDBService,
    private readonly permissionsDBService: PermissionsDBService,
    private readonly userRolesDBService: UserRolesDBService,
    private readonly userPermissionsDBService: UserPermissionsDBService,
    private readonly usersDBService: UsersDBService,
    private readonly mapper: RolesPermissionsMapper,
  ) {}

  // ==================== ROLES ====================

  async createRole(
    dto: RequestDTO.CreateRoleRequestDTO,
    createdBy: string,
  ): Promise<ResponseDTO.RoleResponseDTO> {
    this.logger.log(
      `Usuario [${createdBy}] solicita crear el rol: "${dto.name}"`,
    );
    const role = await this.rolesDBService.createRole({
      name: dto.name,
      description: dto.description,
      createdBy,
    });
    return this.mapper.roleToResponse(role);
  }

  /** Usuario por su `referenceId`; 404 si no existe. */
  private async findUserOrFail(userReferenceId: string) {
    const user = await this.usersDBService.findByReferenceId(userReferenceId);
    if (!user)
      throw new NotFoundException(
        t('roles-permission.USER_ID_NOT_EXISTS', { userId: userReferenceId }),
      );
    return user;
  }

  async getRoleById(
    referenceId: string,
  ): Promise<ResponseDTO.RoleWithPermissionsResponseDTO> {
    this.logger.log(`Obteniendo rol ${referenceId}`);
    const id = await this.rolesDBService.findIdByReferenceId(referenceId);
    const role = await this.rolesDBService.getRoleWithPermissions(id);
    return this.mapper.roleWithPermissionsToResponse(role);
  }

  async getAllRoles(
    query: RequestDTO.GetRoleListQueryDTO,
  ): Promise<ResponseDTO.RoleListResponseDTO> {
    this.logger.log('Listando roles');
    const roles = await this.rolesDBService.getAllRoles(query);
    const stats = await this.rolesDBService.getRolesStats();

    return {
      roles: roles.map((role) => this.mapper.roleToResponse(role)),
      total: stats.total,
      active: stats.active,
      inactive: stats.inactive,
    };
  }

  async updateRole(
    referenceId: string,
    dto: RequestDTO.UpdateRoleRequestDTO,
    updatedBy: string,
  ): Promise<ResponseDTO.RoleResponseDTO> {
    this.logger.log(`Actualizando rol ${referenceId}`);
    const id = await this.rolesDBService.findIdByReferenceId(referenceId);
    const role = await this.rolesDBService.updateRole(id, {
      name: dto.name,
      description: dto.description,
      isActive: dto.isActive,
      lastChangedBy: updatedBy,
    });
    return this.mapper.roleToResponse(role);
  }

  // ==================== USER ROLES ====================

  async assignRolesToUser(
    userReferenceId: string,
    dto: RequestDTO.AssignRolesToUserRequestDTO,
    assignedBy: string,
  ): Promise<ResponseDTO.UserRoleAssignmentResponseDTO> {
    this.logger.log(`Asignando roles al usuario ${userReferenceId}`);
    const user = await this.findUserOrFail(userReferenceId);
    const userId = user.id;

    const roleIds = await this.rolesDBService.findActiveIdsByReferenceIds([
      ...new Set(dto.roles.map((r) => r.referenceId)),
    ]);

    await this.userRolesDBService.assignRolesToUserWithValidation({
      userId,
      roleIds,
      createdBy: assignedBy,
    });

    const updatedUserRoles = await this.userRolesDBService.getUserRoles(userId);

    return {
      success: true,
      userReferenceId: user.referenceId,
      userEmail: user.email,
      userName: `${user.firstName} ${user.lastName}`,
      roles: updatedUserRoles.map((ur) => ({
        referenceId: ur.role.referenceId,
        name: ur.role.name,
        displayName: ur.role?.displayName ?? '',
        assigned: true,
        message: t('roles-permission.ROLE_ACTIVE_IN_USER_PROFILE'),
      })),
      totalProcessed: roleIds.length,
      successfulAssignments: updatedUserRoles.length,
      failedAssignments: 0,
      assignedAt: new Date(),
      assignedBy,
    };
  }

  async getUserWithRoles(
    userReferenceId: string,
  ): Promise<ResponseDTO.UserWithRolesResponseDTO> {
    this.logger.log(`Obteniendo roles del usuario ${userReferenceId}`);
    const user = await this.findUserOrFail(userReferenceId);
    const userId = user.id;

    const userRoles = await this.userRolesDBService.getUserRoles(userId);
    const directPermissions =
      await this.userPermissionsDBService.getUserPermissions(userId);

    const roleIds = userRoles.map((ur) => ur.role.id);
    const rolePermissionsData =
      await this.usersDBService.getRolePermissions(roleIds);

    const allPermissionsMap = new Map<
      string,
      { name: string; source: string }
    >();

    rolePermissionsData.forEach((perm) => {
      const roleSource =
        userRoles.find((ur) => ur.role.id === roleIds.find((id) => id))?.role
          .name || 'rol';
      allPermissionsMap.set(perm.name, { name: perm.name, source: roleSource });
    });

    directPermissions.forEach((dp) => {
      allPermissionsMap.set(dp.permission.name, {
        name: dp.permission.name,
        source: 'directo',
      });
    });

    return {
      userReferenceId: user.referenceId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: userRoles.map((ur) => ({
        referenceId: ur.role.referenceId,
        name: ur.role.name,
        displayName: ur.role?.displayName ?? '',
        description: ur.role.description,
        isActive: true,
      })),
      directPermissions: directPermissions.map((dp) => ({
        name: dp.permission.name,
        displayName: dp?.permission?.displayName ?? '',
        source: 'directo',
      })),
      allPermissions: Array.from(allPermissionsMap.values()).map((p) => ({
        name: p.name,
        displayName: p?.name ?? '',
        source: p.source,
      })),
      rolesCount: userRoles.length,
      permissionsCount: allPermissionsMap.size,
    };
  }

  // ==================== USER PERMISSIONS ====================

  async assignPermissionsToUser(
    userReferenceId: string,
    dto: RequestDTO.AssignPermissionsToUserRequestDTO,
    assignedBy: string,
  ): Promise<ResponseDTO.UserPermissionAssignmentResponseDTO> {
    this.logger.log(
      `Asignando permisos directos al usuario ${userReferenceId}`,
    );
    const user = await this.findUserOrFail(userReferenceId);
    const userId = user.id;

    const validatedPermissions =
      await this.permissionsDBService.validatePermissionsByName([
        ...new Set(dto.permissions.map((p) => p.name)),
      ]);
    const permissionIds = validatedPermissions.map((p) => p.id);

    await this.userPermissionsDBService.assignPermissionsToUserWithValidation({
      userId,
      permissionIds,
      createdBy: assignedBy,
    });

    return {
      success: true,
      userReferenceId: user.referenceId,
      userEmail: user.email,
      userName: `${user.firstName} ${user.lastName}`,
      permissions: validatedPermissions.map((p) => ({
        name: p.name,
        displayName: p?.displayName ?? '',
        assigned: true,
        message: t('roles-permission.DIRECT_PERMISSION_ASSIGNED'),
      })),
      totalProcessed: permissionIds.length,
      successfulAssignments: permissionIds.length,
      failedAssignments: 0,
      assignedAt: new Date(),
      assignedBy,
    };
  }
}
