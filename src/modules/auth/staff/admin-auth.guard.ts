import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  StaffMemberStatus,
  UserProfileStatus,
  UserStatus,
} from '@prisma/client';
import { errors } from 'jose';
import { t } from '@common/i18n/i18n.helper';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { StaffMembersDbService } from '@modules/staff-members-db/services/staff-members-db.service';
import { isAdminRoute } from './admin-route.helper';
import {
  GuardianClaims,
  GuardianTokenVerifier,
  GuardianUnavailableError,
} from './guardian-token.verifier';
import { GuardianUserInfoClient } from './guardian-userinfo.client';
import {
  STAFF_PRINCIPAL,
  STAFF_WITHOUT_USER_ID,
  StaffRequest,
} from './staff-principal';

function bearerToken(request: StaffRequest): string | null {
  const header = request.headers['authorization'];
  if (typeof header !== 'string') return null;
  const match = /^bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/**
 * Guard GLOBAL de las rutas `/admin/*`: solo entra staff con un token de guardian canjeado por un
 * servicio de confianza. Al ser global, un controller bajo `admin/` no puede quedar sin autenticar.
 * Fuera de `/admin/*` no hace nada.
 */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  private readonly logger = new Logger(AdminAuthGuard.name);

  constructor(
    private readonly verifier: GuardianTokenVerifier,
    private readonly staffDb: StaffMembersDbService,
    private readonly userInfo: GuardianUserInfoClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!isAdminRoute(context)) return true;

    const request = context.switchToHttp().getRequest<StaffRequest>();
    const token = bearerToken(request);
    if (!token) throw this.invalidToken();

    const principal = await this.authenticateGuardian(token);

    request.user = principal;
    request[STAFF_PRINCIPAL] = principal;
    return true;
  }

  private async authenticateGuardian(token: string): Promise<IUserDataOnJwt> {
    let claims: GuardianClaims;
    try {
      claims = await this.verifier.verify(token);
    } catch (error) {
      if (error instanceof errors.JWTExpired) {
        throw new UnauthorizedException({
          statusCode: 401,
          message: t('auth.ACCESS_TOKEN_EXPIRED'),
          error: 'Unauthorized',
          code: 'TOKEN_EXPIRED',
        });
      }
      if (error instanceof GuardianUnavailableError) {
        this.logger.error(
          `Claves del emisor de staff no disponibles: ${error.message}`,
        );
        throw new ServiceUnavailableException({
          statusCode: 503,
          message: t('auth.AUTH_PROVIDER_UNAVAILABLE'),
          error: 'Service Unavailable',
          errorCode: 'AUTH_PROVIDER_UNAVAILABLE',
        });
      }
      // Solo el código del error: nunca el token.
      this.logger.warn(
        `Token de staff rechazado: ${(error as { code?: string }).code ?? 'ERR'}`,
      );
      throw this.invalidToken();
    }

    const staff = await this.staffDb.resolveOnAccess(
      {
        guardianSub: claims.sub,
        email: claims.email,
        displayName: claims.name,
      },
      () => this.userInfo.fetchProfile(token, claims.sub),
    );
    if (staff.status !== StaffMemberStatus.ACTIVE) {
      throw new ForbiddenException(t('auth.NO_PERMISSIONS_ASSIGNED'));
    }

    return {
      id: STAFF_WITHOUT_USER_ID,
      staffId: staff.id,
      referenceId: staff.referenceId,
      email: staff.email ?? staff.referenceId,
      firstName: staff.displayName ?? '',
      lastName: '',
      accessLevelId: null,
      userStatus: UserStatus.ACTIVE,
      profileStatus: UserProfileStatus.COMPLETE,
      permissions: claims.permissions,
      roles: [],
    };
  }

  private invalidToken(): UnauthorizedException {
    return new UnauthorizedException({
      statusCode: 401,
      message: t('auth.INVALID_ACCESS_TOKEN'),
      error: 'Unauthorized',
      code: 'INVALID_TOKEN',
    });
  }
}
