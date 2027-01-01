import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { t } from '@common/i18n/i18n.helper';
import { ALLOW_PUBLIC_CLIENT_KEY } from './allow-public-client.decorator';
import {
  CLIENT_AUTH_ERROR_CODES,
  CLIENT_ID_HEADER,
} from './client-auth.constants';
import { IClientPrincipal } from './client-principal';
import { ClientTokenVerifier } from './client-token.verifier';
import { JwksUnavailableError } from './jwks-key-resolver';
import { CLIENT_SCOPE_KEY } from './require-client-scope.decorator';

/**
 * Identifica a la aplicación que llama a las rutas previas a la sesión: token `client_credentials`
 * de guardian (BFF) o, donde la ruta lo permite, `X-Client-Id` de la lista de clientes públicos.
 * Con `Authorization` presente solo vale el token: no hay caída al modo público.
 */
@Injectable()
export class ClientAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: ClientTokenVerifier,
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const targets = [context.getHandler(), context.getClass()];
    const authorization = request.headers.authorization;

    request.apiClient = authorization
      ? await this.confidential(
          authorization,
          this.reflector.getAllAndOverride<string>(CLIENT_SCOPE_KEY, targets),
        )
      : this.publicClient(
          request.headers[CLIENT_ID_HEADER],
          this.reflector.getAllAndOverride<boolean>(
            ALLOW_PUBLIC_CLIENT_KEY,
            targets,
          ),
        );
    return true;
  }

  private async confidential(
    authorization: string,
    requiredScope: string | undefined,
  ): Promise<IClientPrincipal> {
    const token = /^Bearer (\S+)$/i.exec(authorization)?.[1];
    if (!token) {
      throw this.unauthorized(t('auth.CLIENT_AUTH_REQUIRED'));
    }

    let principal: IClientPrincipal;
    try {
      principal = await this.verifier.verify(token);
    } catch (error) {
      if (error instanceof JwksUnavailableError) {
        throw new ServiceUnavailableException({
          message: t('auth.AUTH_PROVIDER_UNAVAILABLE'),
          errorCode: CLIENT_AUTH_ERROR_CODES.UNAVAILABLE,
        });
      }
      throw this.unauthorized(t('auth.INVALID_CLIENT_TOKEN'));
    }

    // Sin scope declarado en la ruta, falla cerrado.
    if (!requiredScope || !principal.scopes.includes(requiredScope)) {
      throw new ForbiddenException({
        message: t('auth.CLIENT_SCOPE_REQUIRED'),
        errorCode: CLIENT_AUTH_ERROR_CODES.SCOPE_MISSING,
      });
    }
    return principal;
  }

  private publicClient(
    clientId: string | string[] | undefined,
    allowed: boolean | undefined,
  ): IClientPrincipal {
    if (
      !allowed ||
      typeof clientId !== 'string' ||
      !this.config.clientAuth.publicClientIds.includes(clientId)
    ) {
      throw this.unauthorized(t('auth.CLIENT_AUTH_REQUIRED'));
    }
    return { id: clientId, kind: 'public', scopes: [] };
  }

  private unauthorized(message: string): UnauthorizedException {
    return new UnauthorizedException({
      message,
      errorCode: CLIENT_AUTH_ERROR_CODES.UNAUTHORIZED,
    });
  }
}
