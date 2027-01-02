import { Injectable } from '@nestjs/common';
import { Prisma, SessionRevocationReason, UserMfa } from '@prisma/client';

import { PrismaDatasource } from '@core/database/services/prisma.service';
import {
  MfaRecoveryCodeWriter,
  mfaResetTargetSelect,
} from '@modules/user-mfa-db/types/user-mfa-db.type';
import {
  IEnableMfa,
  IMfaResetTarget,
  IMfaSecretRow,
  ISupportResetMfa,
} from '@modules/user-mfa-db/interfaces/user-mfa-db.interface';

@Injectable()
export class UserMfaDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async findByUserId(userId: number): Promise<UserMfa | null> {
    return await this.prisma.extended.userMfa.findUnique({ where: { userId } });
  }

  async countUnusedRecoveryCodes(mfaId: number): Promise<number> {
    return await this.prisma.extended.userMfaRecoveryCode.count({
      where: { mfaId, usedAt: null },
    });
  }

  /** Crea o reemplaza el alta pendiente. `false` = el MFA ya está activo y no se toca. */
  async savePending(userId: number, secretEncrypted: string): Promise<boolean> {
    try {
      return await this.writePending(userId, secretEncrypted);
    } catch (error) {
      // Dos altas simultáneas: la que perdió el `create` reemplaza la fila ya creada.
      if ((error as Prisma.PrismaClientKnownRequestError).code !== 'P2002') {
        throw error;
      }
      return await this.writePending(userId, secretEncrypted);
    }
  }

  /** Activa el alta pendiente y guarda sus códigos de recuperación. */
  async enable({
    mfaId,
    secretEncrypted,
    step,
    codeHashes,
    recoveryKeyId,
  }: IEnableMfa): Promise<boolean> {
    return await this.prisma.extended.$transaction(async (tx) => {
      const { count } = await tx.userMfa.updateMany({
        where: { id: mfaId, enabledAt: null, secretEncrypted },
        data: { enabledAt: new Date(), lastUsedStep: step, recoveryKeyId },
      });
      if (count === 0) return false;
      await this.writeCodes(tx, mfaId, codeHashes);
      return true;
    });
  }

  async replaceRecoveryCodes(
    mfaId: number,
    codeHashes: string[],
    recoveryKeyId: string,
  ): Promise<void> {
    await this.prisma.extended.$transaction(async (tx) => {
      await this.writeCodes(tx, mfaId, codeHashes);
      await tx.userMfa.updateMany({
        where: { id: mfaId },
        data: { recoveryKeyId },
      });
    });
  }

  /** Recifrado: solo escribe si el secreto sigue siendo el leído (un alta nueva no se pisa). */
  async replaceSecret(
    mfaId: number,
    expected: string,
    secretEncrypted: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.extended.userMfa.updateMany({
      where: { id: mfaId, secretEncrypted: expected },
      data: { secretEncrypted },
    });
    return count === 1;
  }

  /** Lote por `id` ascendente, para recorrer la tabla sin cargarla entera. */
  async findSecrets(afterId: number, take: number): Promise<IMfaSecretRow[]> {
    return await this.prisma.extended.userMfa.findMany({
      where: { id: { gt: afterId } },
      orderBy: { id: 'asc' },
      take,
      select: { id: true, secretEncrypted: true },
    });
  }

  /** Cuentas con códigos de recuperación sin usar generados con otra clave. */
  async countStaleRecoveryCodeOwners(keyId: string): Promise<number> {
    return await this.prisma.extended.userMfa.count({
      where: {
        enabledAt: { not: null },
        OR: [{ recoveryKeyId: null }, { recoveryKeyId: { not: keyId } }],
        recoveryCodes: { some: { usedAt: null } },
      },
    });
  }

  /** Datos de la cuenta que soporte va a restablecer. */
  async findResetTarget(referenceId: string): Promise<IMfaResetTarget | null> {
    return await this.prisma.extended.users.findUnique({
      where: { referenceId },
      select: mfaResetTargetSelect,
    });
  }

  /**
   * Baja del MFA pedida a soporte, con cierre de sesiones, en una sola transacción. El motivo se
   * escribe en la fila antes de borrarla: `audit_logs` deja quién (actor de la petición), a quién
   * (`user_id` de la fila) y por qué.
   */
  async supportReset({
    mfaId,
    userId,
    actor,
    reason,
  }: ISupportResetMfa): Promise<number> {
    return await this.prisma.extended.$transaction(async (tx) => {
      await tx.userMfa.updateMany({
        where: { id: mfaId },
        data: { changedReason: reason, lastChangedBy: actor },
      });
      await tx.userMfaRecoveryCode.deleteMany({ where: { mfaId } });
      await tx.userMfa.deleteMany({ where: { id: mfaId } });
      const { count } = await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: {
          revokedAt: new Date(),
          revokedReason: SessionRevocationReason.ADMIN,
          lastChangedBy: actor,
        },
      });
      return count;
    });
  }

  /** Anti replay atómico: `false` si ese paso (o uno posterior) ya se usó. */
  async advanceStep(mfaId: number, step: number): Promise<boolean> {
    const { count } = await this.prisma.extended.userMfa.updateMany({
      where: {
        id: mfaId,
        OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }],
      },
      data: { lastUsedStep: step },
    });
    return count === 1;
  }

  /** Marca el código como usado en una sola sentencia; queda en `audit_logs` con su motivo. */
  async consumeRecoveryCode(
    mfaId: number,
    codeHashes: string[],
    actor: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.extended.userMfaRecoveryCode.updateMany(
      {
        where: { mfaId, codeHash: { in: codeHashes }, usedAt: null },
        data: {
          usedAt: new Date(),
          lastChangedBy: actor,
          changedReason: 'MFA_RECOVERY_CODE_USED',
        },
      },
    );
    return count === 1;
  }

  async delete(mfaId: number): Promise<void> {
    await this.prisma.extended.$transaction(async (tx) => {
      await tx.userMfaRecoveryCode.deleteMany({ where: { mfaId } });
      await tx.userMfa.deleteMany({ where: { id: mfaId } });
    });
  }

  private async writePending(
    userId: number,
    secretEncrypted: string,
  ): Promise<boolean> {
    return await this.prisma.extended.$transaction(async (tx) => {
      const { count } = await tx.userMfa.updateMany({
        where: { userId, enabledAt: null },
        data: { secretEncrypted, lastUsedStep: null },
      });
      if (count === 1) return true;
      if (await tx.userMfa.findUnique({ where: { userId } })) return false;
      await tx.userMfa.create({ data: { userId, secretEncrypted } });
      return true;
    });
  }

  private async writeCodes(
    tx: MfaRecoveryCodeWriter,
    mfaId: number,
    codeHashes: string[],
  ): Promise<void> {
    await tx.userMfaRecoveryCode.deleteMany({ where: { mfaId } });
    await tx.userMfaRecoveryCode.createMany({
      data: codeHashes.map((codeHash) => ({ mfaId, codeHash })),
    });
  }
}
