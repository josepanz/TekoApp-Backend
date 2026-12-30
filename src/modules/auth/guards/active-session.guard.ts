import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { t } from '@common/i18n/i18n.helper';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

/**
 * Exige que la sesión del access token siga vigente, para que un dispositivo ya cerrado no pueda
 * administrar las sesiones mientras su token no vence. Va después de `JwtAuthGuard`. Responde igual
 * que un token expirado: el cliente intenta renovar, falla y cierra sesión. Los tokens sin `sid`
 * pasan.
 */
@Injectable()
export class ActiveSessionGuard implements CanActivate {
  constructor(private readonly sessions: UserSessionsDbService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user: IUserDataOnJwt }>();
    if (!user.sid) return true;

    const session = await this.sessions.findByFamilyId(user.sid);
    if (
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: t('auth.ACCESS_TOKEN_EXPIRED'),
        error: 'Unauthorized',
        code: 'TOKEN_EXPIRED',
      });
    }
    return true;
  }
}
