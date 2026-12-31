import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import Redis from 'ioredis';

import {
  MFA_CHALLENGE_ATTEMPTS,
  MFA_CHALLENGE_KEY_PREFIX,
  MFA_CHALLENGE_TTL_SECONDS,
  MFA_USER_CHALLENGE_KEY_PREFIX,
  NONCE_REDIS_CLIENT,
} from '@modules/auth/constants';
import { IMfaChallenge } from '@modules/auth/interfaces/mfa.interface';

/**
 * Guarda el desafío nuevo y borra el anterior del usuario. KEYS: puntero del usuario, desafío.
 * ARGV: datos (JSON), intentos, TTL (s), prefijo del cliente (ioredis no lo aplica dentro del script).
 */
const CREATE_SCRIPT = `
local previous = redis.call('get', KEYS[1])
if previous then
  redis.call('del', ARGV[4] .. previous)
end
redis.call('hset', KEYS[2], 'data', ARGV[1], 'remaining', ARGV[2])
redis.call('expire', KEYS[2], ARGV[3])
redis.call('set', KEYS[1], string.sub(KEYS[2], string.len(ARGV[4]) + 1), 'EX', ARGV[3])
return 1`;

/** Gasta un intento antes de verificar, así los pedidos en paralelo no superan el máximo. */
const TAKE_ATTEMPT_SCRIPT = `
if redis.call('exists', KEYS[1]) == 0 then
  return false
end
local remaining = redis.call('hincrby', KEYS[1], 'remaining', -1)
if remaining < 0 then
  redis.call('del', KEYS[1])
  return false
end
return {redis.call('hget', KEYS[1], 'data'), remaining}`;

/**
 * Desafíos MFA en Redis: token opaco (solo se guarda su hash), TTL corto, intentos limitados y uno
 * solo vigente por usuario, para que abrir varios no multiplique los intentos.
 */
@Injectable()
export class MfaChallengeRepository {
  constructor(@Inject(NONCE_REDIS_CLIENT) private readonly redis: Redis) {}

  async create(challenge: IMfaChallenge): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.redis.eval(
      CREATE_SCRIPT,
      2,
      `${MFA_USER_CHALLENGE_KEY_PREFIX}${challenge.userId}`,
      this.key(token),
      JSON.stringify(challenge),
      MFA_CHALLENGE_ATTEMPTS,
      MFA_CHALLENGE_TTL_SECONDS,
      this.redis.options.keyPrefix ?? '',
    );
    return token;
  }

  /** `remaining` = intentos que quedan después de este; `null` si no existe o ya venció. */
  async takeAttempt(
    token: string,
  ): Promise<(IMfaChallenge & { remaining: number }) | null> {
    const result = (await this.redis.eval(
      TAKE_ATTEMPT_SCRIPT,
      1,
      this.key(token),
    )) as [string, number] | null;
    if (!result) return null;
    const [data, remaining] = result;
    return { ...(JSON.parse(data) as IMfaChallenge), remaining };
  }

  /** `true` solo para quien lo borró: el desafío abre una única sesión. */
  async consume(token: string): Promise<boolean> {
    return (await this.redis.del(this.key(token))) === 1;
  }

  private key(token: string): string {
    const hash = createHash('sha256').update(token).digest('hex');
    return `${MFA_CHALLENGE_KEY_PREFIX}${hash}`;
  }
}
