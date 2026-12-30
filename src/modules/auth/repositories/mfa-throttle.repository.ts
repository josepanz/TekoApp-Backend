import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';

import {
  MFA_MANAGE_KEY_PREFIX,
  MFA_MANAGE_WINDOW_SECONDS,
  NONCE_REDIS_CLIENT,
} from '@modules/auth/constants';

const COUNT_SCRIPT = `
local count = redis.call('incr', KEYS[1])
if count == 1 then
  redis.call('expire', KEYS[1], ARGV[1])
end
return {count, redis.call('ttl', KEYS[1])}`;

/** Contador por usuario de intentos al administrar su MFA; se borra al acertar. */
@Injectable()
export class MfaThrottleRepository {
  constructor(@Inject(NONCE_REDIS_CLIENT) private readonly redis: Redis) {}

  async register(
    userId: number,
  ): Promise<{ count: number; retryAfterSeconds: number }> {
    const [count, ttl] = (await this.redis.eval(
      COUNT_SCRIPT,
      1,
      `${MFA_MANAGE_KEY_PREFIX}${userId}`,
      MFA_MANAGE_WINDOW_SECONDS,
    )) as [number, number];
    return { count, retryAfterSeconds: Math.max(1, ttl) };
  }

  async clear(userId: number): Promise<void> {
    await this.redis.del(`${MFA_MANAGE_KEY_PREFIX}${userId}`);
  }
}
