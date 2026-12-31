import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { decodeJwt, errors, jwtVerify, JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';

/** Resolvedor de claves públicas del emisor (JWKS remoto, cacheado por `kid`); `null` = apagado. */
export const GUARDIAN_KEY_RESOLVER = Symbol('GUARDIAN_KEY_RESOLVER');

const ALGORITHM = 'ES256';
const TOKEN_TYPE = 'at+jwt';
const CLOCK_TOLERANCE_SEC = 5;

export interface GuardianClaims {
  sub: string;
  email?: string;
  name?: string;
  permissions: string[];
}

/** No se pudieron obtener las claves del emisor: no dice nada sobre el token. */
export class GuardianUnavailableError extends Error {}

/** Nivel de autenticación: el número final de `acr` (`urn:guardian:acr:2` -> 2). */
export function acrLevel(acr: unknown): number | null {
  const match = typeof acr === 'string' ? /(\d+)$/.exec(acr) : null;
  return match ? Number(match[1]) : null;
}

/**
 * El emisor externo no admite `.` en sus claves: escribe `payments:refund:manage` donde el
 * catálogo propio usa `payments.refund:manage`. Todos los `:` menos el último vuelven a `.`.
 * Solo vale para tokens de ese emisor.
 */
export function normalizeGuardianPermission(code: string): string {
  const parts = code.split(':');
  if (parts.length < 3) return code;
  const action = parts.pop();
  return `${parts.join('.')}:${action}`;
}

const optionalString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

@Injectable()
export class GuardianTokenVerifier implements OnModuleInit {
  private readonly logger = new Logger(GuardianTokenVerifier.name);

  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
    @Inject(GUARDIAN_KEY_RESOLVER)
    private readonly keys: JWTVerifyGetKey | null,
  ) {}

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.warn(
        'GUARDIAN_ISSUER o GUARDIAN_JWKS_URI sin configurar: el emisor de staff externo queda apagado',
      );
    } else if (this.config.adminAuth.guardian.trustedActors.length === 0) {
      this.logger.warn(
        'TRUSTED_ADMIN_ACTORS vacía: se rechaza todo token de staff de guardian',
      );
    }
  }

  get enabled(): boolean {
    return Boolean(this.config.adminAuth.guardian.issuer && this.keys);
  }

  /** `true` si el token DICE ser del emisor externo (sin verificar todavía). */
  claimsToBeIssuer(token: string): boolean {
    if (!this.enabled) return false;
    try {
      return decodeJwt(token).iss === this.config.adminAuth.guardian.issuer;
    } catch {
      return false;
    }
  }

  /** Separa "el token no corresponde a ninguna clave" de "no hay claves para comparar". */
  private readonly resolveKey: JWTVerifyGetKey = async (header, token) => {
    try {
      return await this.keys(header, token);
    } catch (error) {
      if (
        error instanceof errors.JWKSNoMatchingKey ||
        error instanceof errors.JWKSMultipleMatchingKeys
      ) {
        throw error;
      }
      throw new GuardianUnavailableError(
        (error as { code?: string }).code ?? 'ERR',
      );
    }
  };

  /** Verifica firma y claims; lanza si algo no cumple. */
  async verify(token: string): Promise<GuardianClaims> {
    if (!this.enabled) throw new errors.JWTInvalid('issuer disabled');
    const { issuer, audience, minAcr, tenantId, trustedActors } =
      this.config.adminAuth.guardian;

    const { payload } = await jwtVerify(token, this.resolveKey, {
      issuer,
      audience,
      algorithms: [ALGORITHM],
      typ: TOKEN_TYPE,
      clockTolerance: CLOCK_TOLERANCE_SEC,
      requiredClaims: ['exp', 'sub'],
    });

    // El emisor es común a todos los tenants: solo vale el propio.
    if (!tenantId || payload['tid'] !== tenantId) {
      throw new errors.JWTClaimValidationFailed('tid', payload, 'tid');
    }

    // Solo tokens canjeados (RFC 8693) por un servicio de confianza: un token pedido directamente
    // por otro cliente, con los mismos permisos, no abre `/admin/*`.
    const actor = (payload['act'] as { sub?: unknown } | undefined)?.sub;
    if (typeof actor !== 'string' || !trustedActors.includes(actor)) {
      throw new errors.JWTClaimValidationFailed('act', payload, 'act');
    }

    const level = acrLevel(payload['acr']);
    const required = acrLevel(minAcr);
    if (level === null || required === null || level < required) {
      throw new errors.JWTClaimValidationFailed('acr', payload, 'acr');
    }

    const permissions = payload['permissions'];
    if (
      !Array.isArray(permissions) ||
      !permissions.every((code) => typeof code === 'string')
    ) {
      throw new errors.JWTClaimValidationFailed(
        'permissions',
        payload,
        'permissions',
      );
    }
    if (!payload.sub) {
      throw new errors.JWTClaimValidationFailed('sub', payload, 'sub');
    }

    return {
      sub: payload.sub,
      email: optionalString(payload['email']),
      name: optionalString(payload['name']),
      permissions: permissions.map(normalizeGuardianPermission),
    };
  }
}
