import { UnauthorizedException } from '@nestjs/common';
import { t } from '@common/i18n/i18n.helper';

export const INVALID_CREDENTIALS_CODE = 'INVALID_CREDENTIALS';

/**
 * El mismo 401 para correo inexistente, contraseña incorrecta, cuenta sin contraseña y correo sin
 * verificar: si alguno respondiera distinto, permitiría averiguar qué correos tienen cuenta.
 */
export class InvalidCredentialsException extends UnauthorizedException {
  constructor() {
    super({
      message: t('auth.INVALID_LOGIN_CREDENTIALS'),
      errorCode: INVALID_CREDENTIALS_CODE,
    });
  }
}

/**
 * Contraseña correcta de un correo sin verificar. La respuesta es idéntica; el tipo solo le indica
 * al llamador que reenvíe la verificación.
 */
export class UnverifiedEmailException extends InvalidCredentialsException {}
