import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SessionRevocationReason } from '@prisma/client';

import * as DTO from '@api/auth/dtos';
import { t } from '@common/i18n/i18n.helper';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

/**
 * Sesiones (dispositivos) del propio usuario. Cerrar una sesión impide renovarla; como el access
 * token es stateless, los ya emitidos siguen valiendo hasta vencer en el resto de la API, pero no
 * en `/auth/sessions` (ver `ActiveSessionGuard`).
 */
@Injectable()
export class AuthSessionsApiService {
  constructor(private readonly sessions: UserSessionsDbService) {}

  async list(
    userId: number,
    currentSid: string | undefined,
  ): Promise<DTO.SessionResponseDTO[]> {
    const sessions = await this.sessions.findActiveByUserId(userId);
    return sessions.map((session) => ({
      id: session.referenceId,
      userAgent: session.userAgent,
      ip: session.ipAddress,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      expiresAt: session.expiresAt,
      current: session.familyId === currentSid,
    }));
  }

  /** Mismo 404 para inexistente, ajena o no vigente: no revela cuál es. */
  async revoke(userId: number, sessionId: string): Promise<void> {
    const count = await this.sessions.revokeByReferenceId(
      userId,
      sessionId,
      SessionRevocationReason.USER_REVOKED,
    );
    if (count === 0) {
      throw new NotFoundException(t('auth.SESSION_NOT_FOUND'));
    }
  }

  async revokeOthers(
    userId: number,
    currentSid: string | undefined,
  ): Promise<DTO.RevokedSessionsResponseDTO> {
    // Sin `sid` no se sabe cuál conservar (y `not: undefined` revocaría todas).
    if (!currentSid) {
      throw new ConflictException({
        message: t('auth.CURRENT_SESSION_UNKNOWN'),
        errorCode: 'CURRENT_SESSION_UNKNOWN',
      });
    }
    const revoked = await this.sessions.revokeOthers(
      userId,
      currentSid,
      SessionRevocationReason.USER_REVOKED,
    );
    return { revoked };
  }
}
