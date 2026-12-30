import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import Redis from 'ioredis';
import {
  LOGIN_ATTEMPTS_KEY_PREFIX,
  LOGIN_ATTEMPTS_TTL_SECONDS,
  LOGIN_LOCKOUT_BASE_MS,
  LOGIN_LOCKOUT_MAX_MS,
  LOGIN_LOCKOUT_THRESHOLD,
  NONCE_REDIS_CLIENT,
} from '@modules/auth/constants';

/**
 * Mismo conteo y backoff que `CredentialsRepository.registerFailedAttempt` +
 * `LoginLockoutHelper.computeDurationMs`, atómico en Redis.
 * ARGV: ahora, umbral, duración base, duración máxima (ms), TTL (s). Devuelve {lockedUntil, nuevo}.
 */
const REGISTER_FAILURE_SCRIPT = `
local now = tonumber(ARGV[1])
local lockedUntil = tonumber(redis.call('hget', KEYS[1], 'lockedUntil') or '0')
if lockedUntil > now then
  return {lockedUntil, 0}
end
redis.call('expire', KEYS[1], ARGV[5])
if redis.call('hincrby', KEYS[1], 'attempts', 1) < tonumber(ARGV[2]) then
  return {0, 0}
end
local lockCount = redis.call('hincrby', KEYS[1], 'lockCount', 1)
local duration = math.min(tonumber(ARGV[3]) * 2 ^ math.min(lockCount - 1, 30), tonumber(ARGV[4]))
redis.call('hset', KEYS[1], 'attempts', 0, 'lockedUntil', now + duration)
return {now + duration, 1}`;

/**
 * Intentos fallidos de los correos sin credencial (inexistentes o sin contraseña). Las cuentas con
 * contraseña llevan el contador en `user_credentials`; sin este, solo ellas llegarían a bloquearse.
 *
 * La clave usa el correo tal como lo busca la base (distingue mayúsculas): agrupar variantes que
 * la base trata como distintas volvería a diferenciar las cuentas reales.
 */
@Injectable()
export class LoginAttemptsRepository {
  constructor(@Inject(NONCE_REDIS_CLIENT) private readonly redis: Redis) {}

  async findLockedUntil(email: string): Promise<Date | null> {
    const value = await this.redis.hget(this.key(email), 'lockedUntil');
    return value ? new Date(Number(value)) : null;
  }

  async registerFailedAttempt(
    email: string,
    now: Date,
  ): Promise<{ lockedUntil: Date | null; newlyLocked: boolean }> {
    const [lockedUntil, newlyLocked] = (await this.redis.eval(
      REGISTER_FAILURE_SCRIPT,
      1,
      this.key(email),
      now.getTime(),
      LOGIN_LOCKOUT_THRESHOLD,
      LOGIN_LOCKOUT_BASE_MS,
      LOGIN_LOCKOUT_MAX_MS,
      LOGIN_ATTEMPTS_TTL_SECONDS,
    )) as [number, number];

    return {
      lockedUntil: lockedUntil ? new Date(lockedUntil) : null,
      newlyLocked: newlyLocked === 1,
    };
  }

  private key(email: string): string {
    const hash = createHash('sha256').update(email).digest('hex');
    return `${LOGIN_ATTEMPTS_KEY_PREFIX}${hash}`;
  }
}
