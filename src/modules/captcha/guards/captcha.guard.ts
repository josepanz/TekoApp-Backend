import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

import { getClientIp } from '@common/helpers/client-ip.helper';
import {
  CAPTCHA_TOKEN_HEADER,
  CaptchaActionName,
} from '@modules/captcha/constants/captcha.constants';
import { CAPTCHA_ACTION_KEY } from '@modules/captcha/decorators/captcha-action.decorator';
import {
  CaptchaRequiredException,
  CaptchaUnavailableException,
} from '@modules/captcha/exceptions/captcha.exceptions';
import { CaptchaService } from '@modules/captcha/services/captcha.service';

/**
 * Corre antes de que la ruta busque el correo: el resultado del captcha nunca depende de la cuenta.
 * En `shadow` solo registra.
 */
@Injectable()
export class CaptchaGuard implements CanActivate {
  private readonly logger = new Logger(CaptchaGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly captchaService: CaptchaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const action = this.reflector.get<CaptchaActionName | undefined>(
      CAPTCHA_ACTION_KEY,
      context.getHandler(),
    );
    if (!action) return true;
    const mode = this.captchaService.modeFor(action);
    if (mode === 'off') return true;

    const request = context.switchToHttp().getRequest<Request>();
    const result = await this.captchaService.verify({
      token: request.headers[CAPTCHA_TOKEN_HEADER],
      action,
      remoteIp: getClientIp(request),
    });

    const reason = result.status === 'ok' ? '' : ` motivo=${result.reason}`;
    const line = `Captcha modo=${mode} acción=${action} resultado=${result.status}${reason}`;
    if (result.status === 'unavailable') this.logger.warn(line);
    else if (mode === 'shadow' || result.status !== 'ok') this.logger.log(line);

    if (mode === 'shadow' || result.status === 'ok') return true;
    if (result.status === 'invalid') throw new CaptchaRequiredException();
    throw new CaptchaUnavailableException();
  }
}
