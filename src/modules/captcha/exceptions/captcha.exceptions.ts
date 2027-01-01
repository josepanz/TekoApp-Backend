import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { t } from '@common/i18n/i18n.helper';
import {
  CAPTCHA_REQUIRED_CODE,
  CAPTCHA_UNAVAILABLE_CODE,
} from '@modules/captcha/constants/captcha.constants';

/** Un único 403 para token ausente, inválido o de otra acción. */
export class CaptchaRequiredException extends ForbiddenException {
  constructor() {
    super({
      message: t('auth.CAPTCHA_REQUIRED'),
      error: 'Forbidden',
      errorCode: CAPTCHA_REQUIRED_CODE,
    });
  }
}

export class CaptchaUnavailableException extends ServiceUnavailableException {
  constructor() {
    super({
      message: t('auth.CAPTCHA_UNAVAILABLE'),
      error: 'Service Unavailable',
      errorCode: CAPTCHA_UNAVAILABLE_CODE,
    });
  }
}
