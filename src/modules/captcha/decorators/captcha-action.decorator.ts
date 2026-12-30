import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiHeader,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

import { CaptchaActionName } from '@modules/captcha/constants/captcha.constants';

export const CAPTCHA_ACTION_KEY = 'captcha:action';

/**
 * Declara la acción de captcha de una ruta y la documenta. La verificación la hace `CaptchaGuard`,
 * que va en `@UseGuards` después de la autenticación del cliente.
 */
export const CaptchaAction = (action: CaptchaActionName) =>
  applyDecorators(
    SetMetadata(CAPTCHA_ACTION_KEY, action),
    ApiHeader({
      name: 'X-Captcha-Token',
      required: false,
      description: `Token de captcha de un solo uso (acción \`${action}\`). Obligatorio con CAPTCHA_MODE=enforce.`,
    }),
    ApiForbiddenResponse({
      description:
        'CAPTCHA_REQUIRED: falta el token, no es válido o es de otra acción.',
    }),
    ApiServiceUnavailableResponse({
      description: 'CAPTCHA_UNAVAILABLE: no se pudo verificar el captcha.',
    }),
  );
