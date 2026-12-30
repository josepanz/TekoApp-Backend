import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import Redis from 'ioredis';
import { RateLimitConfig } from '@core/config/rate-limit.config';
import {
  EMAIL_QUOTA_KEY_PREFIX,
  EMAIL_QUOTA_REDIS_CLIENT,
} from '@modules/email/constants/email-quota.constants';

/** Incrementa el contador y fija la ventana en el primer envío, en una sola operación. */
const COUNT_SCRIPT = `
local count = redis.call('incr', KEYS[1])
if count == 1 then
  redis.call('expire', KEYS[1], ARGV[1])
end
return count`;

/**
 * Cupo de correos por dirección de destino para los envíos que el usuario no ve fallar: al
 * superarlo el correo se descarta en silencio en lugar de responder 429, que delataría cuentas.
 * Usa los mismos `EMAIL_RECIPIENT_*` que el limitador HTTP de `onboarding`.
 */
@Injectable()
export class EmailQuotaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailQuotaService.name);

  constructor(
    @Inject(EMAIL_QUOTA_REDIS_CLIENT) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Con `lazyConnect` y sin cola offline, el primer comando tras el arranque fallaría.
    try {
      await this.redis.connect();
    } catch (error) {
      this.logger.error(
        `No se pudo conectar el cliente Redis de cupos de correo: ${String(error)}`,
      );
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }

  /** Cuenta un envío a `email` (exista o no la cuenta); `false` si ya superó el cupo. */
  async tryAcquire(email: string): Promise<boolean> {
    const windowSeconds =
      this.setting('EMAIL_RECIPIENT_WINDOW_MINUTES', 60) * 60;
    const limit = Math.ceil(
      this.setting('EMAIL_RECIPIENT_LIMIT', 3) *
        RateLimitConfig.resolveMultiplier(this.configService),
    );
    const hash = createHash('sha256')
      .update(email.trim().toLowerCase())
      .digest('hex');
    const count = (await this.redis.eval(
      COUNT_SCRIPT,
      1,
      `${EMAIL_QUOTA_KEY_PREFIX}${hash}`,
      windowSeconds,
    )) as number;
    return count <= limit;
  }

  private setting(name: string, fallback: number): number {
    const value = Number(this.configService.get<string | number>(name));
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }
}
