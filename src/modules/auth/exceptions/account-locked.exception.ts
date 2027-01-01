import { HttpException, HttpStatus } from '@nestjs/common';
import { Users } from '@prisma/client';
import { t } from '@common/i18n/i18n.helper';
import { ACCOUNT_TEMPORARILY_LOCKED_CODE } from '@modules/auth/constants';

/**
 * 429 por bloqueo temporal del login (DEF-BE-070). El `HttpExceptionFilter` expone
 * `errorCode` + `details.retryAfter` y setea el header `Retry-After`.
 * `newlyLocked` = este intento fue el que disparó el bloqueo (para avisar al dueño por email).
 */
export class AccountLockedException extends HttpException {
  constructor(
    readonly lockedUntil: Date,
    readonly retryAfterSeconds: number,
    readonly newlyLocked: boolean,
    /** Sin valor cuando el correo no tiene credencial: no hay a quién avisar. */
    readonly user?: Users,
  ) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: t('auth.ACCOUNT_TEMPORARILY_LOCKED'),
        error: 'Too Many Requests',
        errorCode: ACCOUNT_TEMPORARILY_LOCKED_CODE,
        details: {
          retryAfter: retryAfterSeconds,
          lockedUntil: lockedUntil.toISOString(),
        },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
