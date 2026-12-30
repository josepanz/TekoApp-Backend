import { Injectable } from '@nestjs/common';
import { Prisma, SessionRevocationReason, UserSession } from '@prisma/client';

import { PrismaDatasource } from '@core/database/services/prisma.service';
import { IRotateSession } from '@modules/user-sessions-db/interfaces/user-sessions-db.interface';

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
}
