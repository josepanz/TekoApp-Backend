import { UnauthorizedException } from '@nestjs/common';
import { t } from '@common/i18n/i18n.helper';

export const INVALID_CREDENTIALS_CODE = 'INVALID_CREDENTIALS';

/**
 * El mismo 401 para correo inexistente, contraseña incorrecta y cuenta sin credencial: si alguno
 * respondiera distinto, permitiría averiguar qué correos tienen cuenta.
 */
export class InvalidCredentialsException extends UnauthorizedException {
  constructor() {
    super({
      message: t('auth.INVALID_CREDENTIALS'),
      errorCode: INVALID_CREDENTIALS_CODE,
    });
  }
}
