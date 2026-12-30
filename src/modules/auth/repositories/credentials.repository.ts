import { Injectable } from '@nestjs/common';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { SessionRevocationReason, UserCredentials } from '@prisma/client';

@Injectable()
export class CredentialsRepository {
  constructor(private readonly prisma: PrismaDatasource) {}

  /**
   * Busca la credencial activa más reciente de un usuario.
   */
  async findByUserId(userId: number): Promise<UserCredentials | null> {
    return await this.prisma.extended.userCredentials.findFirst({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Devuelve las últimas `limit` credenciales del usuario (activas + inactivas),
   * ordenadas de la más reciente a la más antigua. Se usa para validar el reuso
   * de contraseñas contra el histórico.
   */
  async findRecentByUserId(
    userId: number,
    limit: number,
  ): Promise<UserCredentials[]> {
    return await this.prisma.extended.userCredentials.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Rota la contraseña de un usuario manteniendo el histórico:
   * desactiva TODAS las credenciales activas actuales (`updateMany`, patrón
   * TOCTOU-safe) e inserta una nueva fila activa con la contraseña nueva. Todo
   * dentro de una única transacción para que login/consultas siempre encuentren
   * exactamente una credencial activa.
   *
   * `expiredAt` de la nueva fila se recibe ya calculado por el servicio (a partir
   * de `PASSWORD_EXPIRATION_DAYS`): `null` = expiración indefinida (default), lo
   * que además "limpia" cualquier expiración previa; una fecha = expira en ese
   * instante.
   *
   * En la misma transacción revoca todas las sesiones del usuario (`revokedReason`): no puede quedar
   * la contraseña cambiada con sesiones anteriores vivas.
   */
  async rotatePassword(
    userId: number,
    passwordHash: string,
    expiredAt: Date | null,
    revokedReason: SessionRevocationReason,
  ): Promise<UserCredentials> {
    return await this.prisma.extended.$transaction(async (tx) => {
      await tx.userCredentials.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason },
      });

      return await tx.userCredentials.create({
        data: {
          userId,
          passwordHash,
          attempts: 0,
          isActive: true,
          expiredAt,
        },
      });
    });
  }

  /**
   * Crea nuevas credenciales
   */
  async create(data: {
    userId: number;
    passwordHash: string;
    attempts?: number;
    isActive?: boolean;
  }): Promise<UserCredentials> {
    return await this.prisma.extended.userCredentials.create({
      data: {
        userId: data.userId,
        passwordHash: data.passwordHash,
        attempts: data.attempts ?? 0,
        isActive: data.isActive ?? true,
      },
    });
  }

  /**
   * Actualiza credenciales
   */
  async update(
    id: number,
    data: {
      passwordHash?: string;
      attempts?: number;
      isActive?: boolean;
    },
  ): Promise<UserCredentials> {
    return await this.prisma.extended.userCredentials.update({
      where: { id },
      data,
    });
  }

  /**
   * Actualiza solo los intentos
   */
  async updateAttempts(id: number, attempts: number): Promise<void> {
    await this.prisma.extended.userCredentials.update({
      where: { id },
      data: { attempts },
    });
  }

  /**
   * Registra un intento fallido y decide el bloqueo de forma ATÓMICA (sin TOCTOU):
   * dentro de una transacción, el `updateMany` condicional (solo si no hay bloqueo vigente)
   * toma el lock de fila, así que dos fallos concurrentes se serializan. Si ya había un
   * bloqueo vigente el intento NO se cuenta. Al llegar a `threshold` fallos se fija
   * `lockedUntil` (duración según `lockCount` nuevo, vía `computeLockMs`) y se reinicia `attempts`.
   */
  async registerFailedAttempt(
    id: number,
    threshold: number,
    computeLockMs: (lockCount: number) => number,
    now: Date,
  ): Promise<{ lockedUntil: Date | null; newlyLocked: boolean }> {
    return await this.prisma.extended.$transaction(async (tx) => {
      const counted = await tx.userCredentials.updateMany({
        where: {
          id,
          OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
        },
        data: { attempts: { increment: 1 } },
      });

      const current = await tx.userCredentials.findUniqueOrThrow({
        where: { id },
        select: { attempts: true, lockCount: true, lockedUntil: true },
      });

      if (counted.count === 0) {
        return { lockedUntil: current.lockedUntil, newlyLocked: false };
      }

      if (current.attempts < threshold) {
        return { lockedUntil: null, newlyLocked: false };
      }

      const lockCount = current.lockCount + 1;
      const lockedUntil = new Date(now.getTime() + computeLockMs(lockCount));
      await tx.userCredentials.update({
        where: { id },
        data: { attempts: 0, lockCount, lockedUntil },
      });
      return { lockedUntil, newlyLocked: true };
    });
  }

  /**
   * Limpia intentos, bloqueo y contador de bloqueos (login correcto).
   */
  async clearLockout(id: number): Promise<void> {
    await this.prisma.extended.userCredentials.update({
      where: { id },
      data: { attempts: 0, lockedUntil: null, lockCount: 0 },
    });
  }
}
