import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigType } from '@nestjs/config';

import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { IJwtPayload } from '@api/auth/interfaces';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { UserWithSecurities } from '@modules/auth/types/user.types';

import { t } from '@common/i18n/i18n.helper';
import { TokenType } from '@common/enum/token-type.enum';
import { JWT_AUDIENCE, JWT_ISSUER } from '@common/constants/jwt.constants';
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(
    private readonly usersService: UsersDBService,
    @Inject(APP_CONFIG.KEY)
    readonly configService: ConfigType<AppConfigType>,
  ) {
    super({
      jwtFromRequest: (req: Request): string | null => {
        const cookies = req.cookies as Record<string, string> | undefined;
        const token: string | undefined = cookies?.['refreshToken'];
        return token ?? null;
      },
      passReqToCallback: false,
      ignoreExpiration: false,
      secretOrKey: configService.authentication.publicKey,
      algorithms: ['RS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  }

  async validate(payload: IJwtPayload): Promise<UserWithSecurities> {
    if (payload.tokenType !== TokenType.REFRESH) {
      throw new UnauthorizedException(t('auth.INVALID_REFRESH_TOKEN'));
    }
    if (!payload.sub) {
      throw new UnauthorizedException(t('auth.USER_NOT_FOUND_OR_INACTIVE'));
    }

    const user = await this.usersService.findActiveUserByReferenceId(
      payload.sub,
    );

    if (!user) {
      throw new UnauthorizedException(t('auth.USER_NOT_FOUND_OR_INACTIVE'));
    }

    return user;
  }
}
