import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { errors, jwtVerify, JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { IClientPrincipal } from './client-principal';

/** Resolvedor de claves del emisor para tokens de cliente; `null` = sin emisor configurado. */
export const CLIENT_KEY_RESOLVER = Symbol('CLIENT_KEY_RESOLVER');

const ALGORITHM = 'ES256';
const TOKEN_TYPE = 'at+jwt';
const CLOCK_TOLERANCE_SEC = 5;

/** Verificación local de los access token `client_credentials` emitidos por guardian. */
@Injectable()
export class ClientTokenVerifier implements OnModuleInit {
  private readonly logger = new Logger(ClientTokenVerifier.name);

  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
    @Inject(CLIENT_KEY_RESOLVER)
    private readonly keys: JWTVerifyGetKey | null,
  ) {}

  onModuleInit(): void {
    const { issuer, trustedClientIds } = this.config.clientAuth;
    if (issuer && trustedClientIds.length === 0) {
      this.logger.warn(
        'TRUSTED_CLIENT_IDS vacía: se rechaza todo token de cliente de máquina',
      );
    }
  }

  /** Lanza si el token no es un token de máquina válido para esta API. */
  async verify(token: string): Promise<IClientPrincipal> {
    const { issuer, audience, tenantId, trustedClientIds } =
      this.config.clientAuth;
    if (!issuer || !this.keys) throw new errors.JWTInvalid('issuer disabled');

    const { payload } = await jwtVerify(token, this.keys, {
      issuer,
      audience,
      algorithms: [ALGORITHM],
      typ: TOKEN_TYPE,
      clockTolerance: CLOCK_TOLERANCE_SEC,
      requiredClaims: ['exp', 'sub'],
    });

    // En `client_credentials` el sujeto es el propio cliente: descarta tokens de usuario.
    const clientId = payload['client_id'];
    if (typeof clientId !== 'string' || !clientId || payload.sub !== clientId) {
      throw new errors.JWTClaimValidationFailed(
        'client_id',
        payload,
        'client_id',
      );
    }

    // Otro tenant del mismo emisor puede registrar clientes con esta audiencia y estos scopes.
    if (!tenantId || payload['tid'] !== tenantId) {
      throw new errors.JWTClaimValidationFailed('tid', payload, 'tid');
    }
    if (!trustedClientIds.includes(clientId)) {
      throw new errors.JWTClaimValidationFailed(
        'client_id',
        payload,
        'client_id',
      );
    }

    const scope = payload['scope'];
    return {
      id: clientId,
      kind: 'confidential',
      scopes: typeof scope === 'string' ? scope.split(' ').filter(Boolean) : [],
    };
  }
}
