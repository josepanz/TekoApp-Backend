import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';

import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class UserRolesDBService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async getUserRoleIds(userId: number): Promise<number[]> {
    const userRoles = await this.prisma.extended.userRoles.findMany({
      where: { userId, isActive: true, role: { isActive: true } },
      select: { roleId: true },
    });
    return userRoles.map((ur) => ur.roleId);
  }

  async replaceUserRoles(
    userId: number,
    roleReferenceIds: string[],
    changedBy: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    if (roleReferenceIds.length === 0) {
      throw new BadRequestException(t('users.AT_LEAST_ONE_ROLE_REQUIRED'));
    }

    if (roleReferenceIds.length > 1) {
      throw new BadRequestException(t('users.ONLY_ONE_ROLE_ALLOWED'));
    }

    const client = tx ?? this.prisma.extended;
    // El cliente manda el rol por `referenceId`; la relación guarda el id interno.
    const role = await client.roles.findFirst({
      where: { referenceId: roleReferenceIds[0], isActive: true },
      select: { id: true },
    });
    if (!role) {
      throw new BadRequestException(t('users.ROLE_NOT_FOUND'));
    }

    // Desactiva todos los roles actuales
    await client.userRoles.updateMany({
      where: { userId, isActive: true },
      data: {
        isActive: false,
        lastChangedBy: changedBy,
        lastChangedAt: new Date(),
      },
    });

    // Upsert: reactivar si ya existía el par userId+roleId, crear si no
    await client.userRoles.upsert({
      where: {
        userId_roleId: { userId, roleId: role.id },
      },
      update: {
        isActive: true,
        lastChangedBy: changedBy,
        lastChangedAt: new Date(),
      },
      create: {
        userId,
        roleId: role.id,
        createdBy: changedBy,
        isActive: true,
      },
    });
  }

  async getAllAvailableRoles(): Promise<
    {
      id: number;
      referenceId: string;
      name: string;
      displayName: string | null;
      description: string | null;
    }[]
  > {
    return this.prisma.extended.roles.findMany({
      where: { isActive: true },
      select: {
        id: true,
        referenceId: true,
        name: true,
        displayName: true,
        description: true,
      },
      orderBy: { name: 'asc' },
    });
  }
}
