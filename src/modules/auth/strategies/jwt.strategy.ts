import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { ConfigType } from '@nestjs/config';
import { IJwtPayload } from '@api/auth/interfaces';
import { UserWithSecuritiesExtended } from '../types/user.types';
import { IUserDataOnJwt } from '../interfaces/user-data-on-jwt.interface';
import { TokenType } from '@common/enum/token-type.enum';
import { JWT_AUDIENCE, JWT_ISSUER } from '@common/constants/jwt.constants';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly usersService: UsersDBService,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {
    super({
      // Solo el header: un token en la URL termina en logs e historiales. El SSE de la Web pasa
      // por el BFF, que agrega el header.
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.authentication.publicKey,
      algorithms: ['RS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  }

  async validate(payload: IJwtPayload): Promise<IUserDataOnJwt> {
    // Solo los tokens de acceso autentican peticiones: un refresh token o un token temporal
    // (verificación de correo, recuperación de contraseña) válidos y firmados NO sirven de Bearer.
    if (payload.tokenType !== TokenType.ACCESS) {
      throw new UnauthorizedException();
    }
    const user: UserWithSecuritiesExtended | null =
      await this.usersService.findActiveUserByEmailWithPermissions(
        payload.email,
      );

    if (!user) {
      throw new UnauthorizedException();
    }

    const directPermissions = user.permissions
      .map((p) => p.permission?.name)
      .filter(Boolean);

    const rolePermissions = user.roles
      .flatMap(
        (ur) =>
          ur.role?.rolePermissions?.map((rp) => rp.permission?.name) || [],
      )
      .filter(Boolean);

    const permissions = [
      ...new Set([...directPermissions, ...rolePermissions]),
    ];

    return {
      id: user.id,
      referenceId: user.referenceId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      accessLevelId: user.accessLevelId,
      userStatus: user.status,
      profileStatus: user.profileStatus,
      permissions: permissions,
      roles: user.roles.map((ur) => ur.role?.name).filter(Boolean),
      sid: payload.sid,
    };
  }
}
