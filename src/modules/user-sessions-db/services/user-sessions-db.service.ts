import { Injectable } from '@nestjs/common';
import { Prisma, SessionRevocationReason, UserSession } from '@prisma/client';

import { PrismaDatasource } from '@core/database/services/prisma.service';
import {
  IRotateSession,
  IUserSessionSummary,
} from '@modules/user-sessions-db/interfaces/user-sessions-db.interface';

@Injectable()
export class UserSessionsDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async create(
    data: Prisma.UserSessionUncheckedCreateInput,
  ): Promise<UserSession> {
    return await this.prisma.extended.userSession.create({ data });
  }

  async findByFamilyId(familyId: string): Promise<UserSession | null> {
    return await this.prisma.extended.userSession.findUnique({
      where: { familyId },
    });
  }

  /**
   * Rotación atómica: el `where` exige que el hash vigente siga siendo el presentado, así que de dos
   * refresh concurrentes solo uno actualiza. `false` = otro se adelantó o la sesión ya no vale.
   */
  async rotate({
    id,
    expectedHash,
    newHash,
  }: IRotateSession): Promise<boolean> {
    return await this.prisma.extended.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.userSession.updateMany({
        where: {
          id,
          currentTokenHash: expectedHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          currentTokenHash: newHash,
          previousTokenHash: expectedHash,
          rotatedAt: now,
          lastUsedAt: now,
        },
      });
      return count === 1;
    });
  }

  /** Idempotente: una sesión ya revocada conserva su motivo original. */
  async revokeByFamilyId(
    familyId: string,
    reason: SessionRevocationReason,
  ): Promise<void> {
    await this.prisma.extended.userSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  /** Sesiones vigentes del usuario, sin hashes de token. */
  async findActiveByUserId(userId: number): Promise<IUserSessionSummary[]> {
    return await this.prisma.extended.userSession.findMany({
      where: this.activeOf(userId),
      orderBy: { lastUsedAt: 'desc' },
      select: {
        referenceId: true,
        familyId: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });
  }

  /** Devuelve 0 si la sesión no existe, no es del usuario o ya no está vigente. */
  async revokeByReferenceId(
    userId: number,
    referenceId: string,
    reason: SessionRevocationReason,
  ): Promise<number> {
    const { count } = await this.prisma.extended.userSession.updateMany({
      where: { ...this.activeOf(userId), referenceId },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return count;
  }

  /** Revoca en una sola sentencia las sesiones vigentes del usuario salvo la indicada. */
  async revokeOthers(
    userId: number,
    currentFamilyId: string,
    reason: SessionRevocationReason,
  ): Promise<number> {
    const { count } = await this.prisma.extended.userSession.updateMany({
      where: {
        ...this.activeOf(userId),
        familyId: { not: currentFamilyId },
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return count;
  }

  private activeOf(userId: number): Prisma.UserSessionWhereInput {
    return { userId, revokedAt: null, expiresAt: { gt: new Date() } };
  }
}
