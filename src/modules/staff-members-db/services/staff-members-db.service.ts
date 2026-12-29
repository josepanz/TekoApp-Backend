import { Injectable } from '@nestjs/common';
import { Prisma, StaffMembers, StaffMemberStatus } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';

/** Cada cuánto, como máximo, se refresca `lastSeenAt` (cada escritura genera una fila de auditoría). */
export const STAFF_LAST_SEEN_REFRESH_MS = 5 * 60 * 1000;

export interface StaffIdentity {
  guardianSub: string;
  email?: string;
  displayName?: string;
}

type ProfileLoader = () => Promise<
  Pick<StaffIdentity, 'email' | 'displayName'>
>;

const CREATED_BY = 'guardian-jit';

@Injectable()
export class StaffMembersDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  /**
   * Devuelve el staff de `guardianSub`, dándolo de alta la primera vez. Dos primeras requests
   * simultáneas no crean dos filas: la que pierde recibe P2002 y relee. Devuelve también los
   * deshabilitados (quien llama decide); a esos no se les actualiza `lastSeenAt`.
   */
  async resolveOnAccess(
    identity: StaffIdentity,
    loadProfile?: ProfileLoader,
  ): Promise<StaffMembers> {
    const existing = await this.findByGuardianSub(identity.guardianSub);
    if (existing) return this.touch(existing, identity, loadProfile);

    // Solo en el alta y si el token no trae email.
    const profile =
      !identity.email && loadProfile ? await loadProfile() : undefined;

    try {
      return await this.prisma.extended.staffMembers.create({
        data: {
          guardianSub: identity.guardianSub,
          email: identity.email ?? profile?.email,
          displayName: identity.displayName ?? profile?.displayName,
          lastSeenAt: new Date(),
          createdBy: CREATED_BY,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === String(PrismaErrorCodes.UniqueConstraintFailed)
      ) {
        const winner = await this.findByGuardianSub(identity.guardianSub);
        if (winner) return winner;
      }
      throw error;
    }
  }

  private findByGuardianSub(guardianSub: string): Promise<StaffMembers | null> {
    return this.prisma.extended.staffMembers.findUnique({
      where: { guardianSub },
    });
  }

  private async touch(
    staff: StaffMembers,
    identity: StaffIdentity,
    loadProfile?: ProfileLoader,
  ): Promise<StaffMembers> {
    const fresh =
      staff.lastSeenAt &&
      Date.now() - staff.lastSeenAt.getTime() < STAFF_LAST_SEEN_REFRESH_MS;
    if (fresh || staff.status !== StaffMemberStatus.ACTIVE) return staff;

    // Completa lo que falte en la fila y el token tampoco traiga.
    const incomplete =
      !(staff.email || identity.email) ||
      !(staff.displayName || identity.displayName);
    const profile = incomplete ? await loadProfile?.() : undefined;

    return this.prisma.extended.staffMembers.update({
      where: { id: staff.id },
      data: {
        email: identity.email ?? (staff.email ? undefined : profile?.email),
        displayName:
          identity.displayName ??
          (staff.displayName ? undefined : profile?.displayName),
        lastSeenAt: new Date(),
        lastChangedBy: staff.referenceId,
      },
    });
  }
}
