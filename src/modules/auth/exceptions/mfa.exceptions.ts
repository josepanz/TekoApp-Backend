import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { t } from '@common/i18n/i18n.helper';
import {
  MFA_ALREADY_ENABLED_CODE,
  MFA_CHALLENGE_EXPIRED_CODE,
  MFA_INVALID_CODE,
  MFA_INVALID_CREDENTIALS_CODE,
  MFA_NOT_ENABLED_CODE,
  MFA_NOT_PENDING_CODE,
  MFA_TOO_MANY_ATTEMPTS_CODE,
  MFA_UNAVAILABLE_CODE,
} from '@modules/auth/constants/mfa.constants';

/** El servidor no tiene `MFA_ENCRYPTION_KEY`. */
export class MfaUnavailableException extends ServiceUnavailableException {
  constructor() {
    super({
      message: t('auth.MFA_UNAVAILABLE'),
      errorCode: MFA_UNAVAILABLE_CODE,
    });
  }
}

/** Segundo factor incorrecto durante el login. */
export class MfaLoginCodeException extends UnauthorizedException {
  constructor() {
    super({
      message: t('auth.MFA_INVALID_CODE'),
      errorCode: MFA_INVALID_CODE,
    });
  }
}

/** Desafío inexistente, vencido o sin intentos: hay que volver a iniciar sesión. */
export class MfaChallengeExpiredException extends UnauthorizedException {
  constructor() {
    super({
      message: t('auth.MFA_CHALLENGE_EXPIRED'),
      errorCode: MFA_CHALLENGE_EXPIRED_CODE,
    });
  }
}

/** Código incorrecto al administrar el MFA con sesión iniciada (no es un 401: la sesión vale). */
export class MfaInvalidCodeException extends BadRequestException {
  constructor() {
    super({
      message: t('auth.MFA_INVALID_CODE'),
      errorCode: MFA_INVALID_CODE,
    });
  }
}

/** Mismo 400 para contraseña o código incorrectos al desactivar. */
export class MfaInvalidCredentialsException extends BadRequestException {
  constructor() {
    super({
      message: t('auth.MFA_INVALID_CREDENTIALS'),
      errorCode: MFA_INVALID_CREDENTIALS_CODE,
    });
  }
}

export class MfaAlreadyEnabledException extends ConflictException {
  constructor() {
    super({
      message: t('auth.MFA_ALREADY_ENABLED'),
      errorCode: MFA_ALREADY_ENABLED_CODE,
    });
  }
}

export class MfaNotPendingException extends ConflictException {
  constructor() {
    super({
      message: t('auth.MFA_NOT_PENDING'),
      errorCode: MFA_NOT_PENDING_CODE,
    });
  }
}

export class MfaNotEnabledException extends ConflictException {
  constructor() {
    super({
      message: t('auth.MFA_NOT_ENABLED'),
      errorCode: MFA_NOT_ENABLED_CODE,
    });
  }
}

export class MfaTooManyAttemptsException extends HttpException {
  constructor(retryAfterSeconds: number) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: t('auth.MFA_TOO_MANY_ATTEMPTS'),
        error: 'Too Many Requests',
        errorCode: MFA_TOO_MANY_ATTEMPTS_CODE,
        details: { retryAfter: retryAfterSeconds },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
