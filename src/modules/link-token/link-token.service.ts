import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'crypto';
import Redis from 'ioredis';

import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { TokenType } from '@common/enum/token-type.enum';
import { t } from '@common/i18n/i18n.helper';
import {
  LINK_CURRENT_KEY_PREFIX,
  LINK_OPAQUE_KEY_PREFIX,
  LINK_OPAQUE_RANDOM_BYTES,
  LINK_TOKEN_REDIS_CLIENT,
} from './link-token.constants';

export type LinkTokenType =
  | TokenType.EMAIL_VERIFICATION
  | TokenType.PASSWORD_CREATE
  | TokenType.PASSWORD_RESET;

export type LinkTokenFormat = 'jwt' | 'opaque';

export interface IConsumedLinkToken {
  sub: string;
  /** Devuelve el link a su estado vigente (la operación que habilitaba no se completó). */
  restore: () => Promise<void>;
}

interface IOpaqueRecord {
  type: LinkTokenType;
  sub: string;
  exp: number;
  usedAt: string | null;
}

interface ILinkClaim {
  type: LinkTokenType;
  sub: string;
  id: string;
  exp: number;
  opaque?: IOpaqueRecord;
}

/** Borra la clave solo si todavía apunta a este token: hace atómico el uso único. */
const CLAIM_SCRIPT = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0`;

const OPAQUE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const TTL_UNITS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

/**
 * Emisión y consumo de los tokens que viajan en links (verificación de correo, creación y
 * recuperación de contraseña). Son de un solo uso y solo vale el último emitido por tipo y usuario.
 *
 * Estado en Redis (sin Redis no se consume nada: falla cerrado):
 * - `link:current:<tipo>:<sub>` -> identificador vigente (`jti` o hash del token opaco).
 * - `link:opaque:<sha256>` -> `{type, sub, exp, usedAt}`; el valor en claro nunca se guarda.
 */
@Injectable()
export class LinkTokenService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LinkTokenService.name);

  constructor(
    @Inject(LINK_TOKEN_REDIS_CLIENT) private readonly redis: Redis,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {
    CryptoHelper.initConfigService(configService);
  }

  async onModuleInit(): Promise<void> {
    // Mismo motivo que `NonceService`: con `lazyConnect` y sin cola offline, el primer comando
    // tras el arranque fallaría.
    try {
      await this.redis.connect();
    } catch (error) {
      this.logger.error(
        `No se pudo conectar el cliente Redis de links: ${String(error)}`,
      );
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }

  async issue(
    type: LinkTokenType,
    sub: string,
    ttl: string,
    options: { format?: LinkTokenFormat } = {},
  ): Promise<string> {
    const format =
      options.format ?? this.configService.authentication.linkTokenFormat;
    const seconds = this.toSeconds(ttl);
    let token: string;
    let id: string;

    if (format === 'opaque') {
      token = randomBytes(LINK_OPAQUE_RANDOM_BYTES).toString('base64url');
      id = this.hash(token);
      const record: IOpaqueRecord = {
        type,
        sub,
        exp: Math.floor(Date.now() / 1000) + seconds,
        usedAt: null,
      };
      await this.redis.set(
        `${LINK_OPAQUE_KEY_PREFIX}${id}`,
        JSON.stringify(record),
        'EX',
        seconds,
      );
    } else {
      id = randomUUID();
      token = CryptoHelper.generateToken(
        type,
        { sub, jti: id },
        'RS256',
        `${seconds}s`,
      );
    }

    // Pisa el vigente anterior: los links viejos del mismo tipo dejan de servir.
    await this.redis.set(this.currentKey(type, sub), id, 'EX', seconds);
    return token;
  }

  /** Valida tipo y vigencia y quema el link. Cualquier falla responde el mismo 401. */
  async consume(
    type: LinkTokenType,
    token: string,
  ): Promise<IConsumedLinkToken> {
    const claim = token.includes('.')
      ? this.readJwt(type, token)
      : await this.failClosed(() => this.readOpaque(type, token));

    const claimed = await this.failClosed(() =>
      this.redis.eval(
        CLAIM_SCRIPT,
        1,
        this.currentKey(type, claim.sub),
        claim.id,
      ),
    );
    if (claimed !== 1) throw this.invalid();

    if (claim.opaque) {
      await this.failClosed(() =>
        this.saveUsedAt(claim, new Date().toISOString()),
      );
    }

    return { sub: claim.sub, restore: () => this.restore(claim) };
  }

  /**
   * Consume el link mientras corre `action`; si la operación falla (contraseña rechazada, correo
   * que no coincide) el link vuelve a quedar disponible.
   */
  async redeem<T>(
    type: LinkTokenType,
    token: string,
    action: (sub: string) => Promise<T>,
  ): Promise<T> {
    const { sub, restore } = await this.consume(type, token);
    try {
      return await action(sub);
    } catch (error) {
      await restore();
      throw error;
    }
  }

  private readJwt(type: LinkTokenType, token: string): ILinkClaim {
    const payload = CryptoHelper.verifyJwt<{
      sub?: string;
      jti?: string;
      tokenType?: TokenType;
      exp: number;
    }>(token);
    if (payload.tokenType !== type || !payload.sub || !payload.jti) {
      throw this.invalid();
    }
    return { type, sub: payload.sub, id: payload.jti, exp: payload.exp };
  }

  private async readOpaque(
    type: LinkTokenType,
    token: string,
  ): Promise<ILinkClaim> {
    if (!OPAQUE_PATTERN.test(token)) throw this.invalid();
    const id = this.hash(token);
    const raw = await this.redis.get(`${LINK_OPAQUE_KEY_PREFIX}${id}`);
    if (!raw) throw this.invalid();
    const record = JSON.parse(raw) as IOpaqueRecord;
    if (record.type !== type || record.exp * 1000 <= Date.now()) {
      throw this.invalid();
    }
    return { type, sub: record.sub, id, exp: record.exp, opaque: record };
  }

  private async restore(claim: ILinkClaim): Promise<void> {
    const remaining = claim.exp - Math.floor(Date.now() / 1000);
    if (remaining <= 0) return;
    try {
      // NX: si mientras tanto se pidió otro link, el nuevo manda.
      await this.redis.set(
        this.currentKey(claim.type, claim.sub),
        claim.id,
        'EX',
        remaining,
        'NX',
      );
      if (claim.opaque) await this.saveUsedAt(claim, null);
    } catch (error) {
      // No se tapa el error original de la operación; el usuario puede pedir otro link.
      this.logger.warn(`No se pudo restaurar el link: ${String(error)}`);
    }
  }

  private async saveUsedAt(
    claim: ILinkClaim,
    usedAt: string | null,
  ): Promise<void> {
    await this.redis.set(
      `${LINK_OPAQUE_KEY_PREFIX}${claim.id}`,
      JSON.stringify({ ...claim.opaque, usedAt }),
      'KEEPTTL',
    );
  }

  private async failClosed<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) {
        this.logger.error(`No se pudo validar el link: ${String(error)}`);
      }
      throw this.invalid();
    }
  }

  private invalid(): UnauthorizedException {
    return new UnauthorizedException(t('auth.INVALID_OR_EXPIRED_TOKEN'));
  }

  private currentKey(type: LinkTokenType, sub: string): string {
    return `${LINK_CURRENT_KEY_PREFIX}${type}:${sub}`;
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toSeconds(ttl: string): number {
    const match = /^(\d+)([smhd])?$/.exec(ttl.trim());
    const seconds = match ? Number(match[1]) * TTL_UNITS[match[2] ?? 's'] : 0;
    if (seconds <= 0) throw new Error(`TTL de link inválido: ${ttl}`);
    return seconds;
  }
}
