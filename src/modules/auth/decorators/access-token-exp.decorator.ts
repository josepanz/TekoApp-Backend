import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { decode } from 'jsonwebtoken';
import { Request } from 'express';
import { t } from '@common/i18n/i18n.helper';

/**
 * `exp` (segundos) del Bearer de la petición. Solo usar detrás de `JwtAuthGuard`: acá se decodifica
 * sin verificar porque la firma y la vigencia ya las validó el guard.
 */
export function accessTokenExp(
  _data: unknown,
  context: ExecutionContext,
): number {
  const request = context.switchToHttp().getRequest<Request>();
  const token = request.headers.authorization?.replace(/^Bearer /i, '') ?? '';
  const payload = decode(token) as { exp?: number } | null;
  if (!payload?.exp) {
    throw new UnauthorizedException(t('auth.INVALID_ACCESS_TOKEN'));
  }
  return payload.exp;
}

export const AccessTokenExp = createParamDecorator(accessTokenExp);
