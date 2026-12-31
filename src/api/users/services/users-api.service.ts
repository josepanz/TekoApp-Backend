import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { UpdateUserRequestDTO } from '@api/users/dtos/request/update-user.request.dto';
import { ListUsersRequestDTO } from '@api/users/dtos/request/list-users.request.dto';
import { BlockUserRequestDTO } from '@api/users/dtos/request/block-user.request.dto';
import { UnblockUserRequestDTO } from '@api/users/dtos/request/unblock-user.request.dto';
import { UpdateEditContextRequestDTO } from '@api/users/dtos/request/edit-context.request.dto';
import {
  UserResponseDTO,
  UserDetailResponseDTO,
  UsersListResponseDTO,
} from '@api/users/dtos/response/user.response.dto';
import {
  EditContextRoleDTO,
  GetEditContextResponseDTO,
  UpdateEditContextResponseDTO,
} from '@api/users/dtos/response/edit-context.response.dto';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { UserRolesDBService } from '@modules/users-db/services/user-roles-db.service';
import { EmailRulesService } from '@modules/email-rules/services/email-rules.service';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { UserHelper } from '../helpers/user.helper';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class UsersApiService {
  constructor(
    private readonly usersService: UsersDBService,
    private readonly userRolesDBService: UserRolesDBService,
    private readonly uploadsService: UploadsService,
    private readonly emailRules: EmailRulesService,
  ) {}

  /** Las reglas solo aplican cuando la dirección cambia. */
  private async assertNewEmailAllowed(
    currentEmail: string,
    newEmail: string | undefined,
  ): Promise<void> {
    if (!newEmail || newEmail.toLowerCase() === currentEmail.toLowerCase()) {
      return;
    }
    if (await this.emailRules.isAllowed(newEmail, 'email-change')) return;
    throw new UnprocessableEntityException({
      message: t('users.EMAIL_NOT_ALLOWED'),
      errorCode: 'EMAIL_NOT_ALLOWED',
    });
  }

  /**
   * `UserHelper.mapUserToResponse()` deja en `avatarUrl` la key cruda de S3 (no puede resolver la
   * URL presignada, es estático/sync) — acá se resuelve la URL real antes de devolver la
   * respuesta al cliente. Nunca se persiste esta URL resuelta, se recalcula en cada request.
   */
  private async resolveAvatarUrl<T extends { avatarUrl?: string | null }>(
    dto: T,
  ): Promise<T> {
    if (!dto.avatarUrl) return dto;
    return {
      ...dto,
      avatarUrl: await this.uploadsService.getPresignedUrl(dto.avatarUrl),
    };
  }

  private async resolveAvatarUrls<T extends { avatarUrl?: string | null }>(
    dtos: T[],
  ): Promise<T[]> {
    return Promise.all(dtos.map((dto) => this.resolveAvatarUrl(dto)));
  }

  async findAll(
    dto: ListUsersRequestDTO,
    user: IUserDataOnJwt,
  ): Promise<UsersListResponseDTO> {
    const page = Number(dto.page ?? 1);
    const pageSize = Number(dto.pageSize ?? 10);
    const orderBy = String(dto.orderBy ?? 'createdAt');
    const orderDir: 'asc' | 'desc' = dto.orderDir ?? 'desc';

    const { data, total } = await this.usersService.findAllUsers({
      page,
      pageSize,
      orderBy,
      orderDir,
      startDate: dto.startDate,
      endDate: dto.endDate,
      name: dto.name,
      email: dto.email,
      documentNumber: dto.documentNumber,
      status: dto.status,
      operatorReferenceId: user.referenceId,
    });

    return {
      data: await this.resolveAvatarUrls(
        data.map((user) => UserHelper.mapUserToResponse(user)),
      ),
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: number): Promise<UserDetailResponseDTO> {
    const user = await this.usersService.findUserByIdWithDetail(id);

    return this.resolveAvatarUrl(UserHelper.mapUserToDetailResponse(user));
  }

  async findOneByReference(
    referenceId: string,
  ): Promise<UserDetailResponseDTO> {
    const user =
      await this.usersService.findUserByReferenceIdWithDetail(referenceId);

    return this.resolveAvatarUrl(UserHelper.mapUserToDetailResponse(user));
  }

  async getEditContext(
    referenceId: string,
  ): Promise<GetEditContextResponseDTO> {
    const user =
      await this.usersService.findUserByReferenceIdWithDetail(referenceId);

    const [assignedRoleIds, availableRoles] = await Promise.all([
      this.userRolesDBService.getUserRoleIds(user.id),
      this.userRolesDBService.getAllAvailableRoles(),
    ]);

    const assignedRoles: EditContextRoleDTO[] = availableRoles
      .filter((r) => assignedRoleIds.includes(r.id))
      .map((r) => ({
        id: r.id,
        name: r.name,
        displayName: r.displayName,
        description: r.description,
      }));

    const unassignedRoles: EditContextRoleDTO[] = availableRoles
      .filter((r) => !assignedRoleIds.includes(r.id))
      .map((r) => ({
        id: r.id,
        name: r.name,
        displayName: r.displayName,
        description: r.description,
      }));

    return {
      user: {
        id: user.id,
        referenceId: user.referenceId,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        documentNumber: user.documentNumber,
        phoneNumber: user.phoneNumber,
        status: user.status,
        isEmployee: user.isEmployee,
        isLdap: user.isLdap,
        changedReason: user.changedReason,
      },
      roles: {
        assigned: assignedRoles,
        available: unassignedRoles,
      },
    };
  }

  async updateEditContext(
    referenceId: string,
    dto: UpdateEditContextRequestDTO,
    operatorUser: { referenceId: string },
  ): Promise<UpdateEditContextResponseDTO> {
    const user =
      await this.usersService.findUserByReferenceIdWithDetail(referenceId);

    await this.assertNewEmailAllowed(user.email, dto.user?.email);
    await this.usersService.updateUserWithContext(
      user,
      dto,
      operatorUser.referenceId,
    );
    return { message: t('users.UPDATED') };
  }

  async update(
    id: number,
    dto: UpdateUserRequestDTO,
    updatedBy: string,
  ): Promise<UserResponseDTO> {
    if (dto.email) {
      const current = await this.usersService.findUserById(id);
      await this.assertNewEmailAllowed(current.email, dto.email);
    }
    const user = await this.usersService.updateUser(
      id,
      {
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        documentNumber: dto.documentNumber,
        phoneNumber: dto.phoneNumber,
        avatarKey: dto.avatarKey,
        isEmployee: dto.isEmployee,
        isLdap: dto.isLdap,
        status: dto.status,
        changedReason: dto.changedReason,
      },
      updatedBy,
    );

    return this.resolveAvatarUrl(UserHelper.mapUserToResponse(user));
  }

  async updateByReference(
    referenceId: string,
    dto: UpdateUserRequestDTO,
    updatedBy: string,
  ): Promise<UserResponseDTO> {
    const user = await this.usersService.findUserByReferenceId(referenceId);

    await this.assertNewEmailAllowed(user.email, dto.email);

    const updated = await this.usersService.updateUser(
      user.id,
      {
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        documentNumber: dto.documentNumber,
        phoneNumber: dto.phoneNumber,
        avatarKey: dto.avatarKey,
        isEmployee: dto.isEmployee,
        isLdap: dto.isLdap,
        status: dto.status,
        changedReason: dto.changedReason,
      },
      updatedBy,
    );

    return this.resolveAvatarUrl(UserHelper.mapUserToResponse(updated));
  }

  async deleteByReference(
    referenceId: string,
    deletedBy: string,
  ): Promise<void> {
    const user = await this.usersService.findUserByReferenceId(referenceId);
    await this.usersService.inactivateUser(user.id, deletedBy);
  }

  async block(
    id: number,
    dto: BlockUserRequestDTO,
    updatedBy: string,
  ): Promise<UserResponseDTO> {
    const user = await this.usersService.updateUser(
      id,
      {
        status: UserStatus.BLOCKED,
        changedReason: dto.reason,
      },
      updatedBy,
    );

    return this.resolveAvatarUrl(UserHelper.mapUserToResponse(user));
  }

  async unblock(
    id: number,
    dto: UnblockUserRequestDTO,
    updatedBy: string,
  ): Promise<UserResponseDTO> {
    const user = await this.usersService.updateUser(
      id,
      {
        status: UserStatus.ACTIVE,
        changedReason: dto.reason,
      },
      updatedBy,
    );

    return this.resolveAvatarUrl(UserHelper.mapUserToResponse(user));
  }
}
