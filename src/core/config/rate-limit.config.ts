import { HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import rateLimit, {
  ipKeyGenerator,
  Options,
  RateLimitExceededEventHandler,
  RateLimitRequestHandler,
} from 'express-rate-limit';
import RedisStore, { RedisReply } from 'rate-limit-redis';
import Redis from 'ioredis';
import { Request } from 'express';
import { redactUrl } from '@common/helpers/log-redaction.helper';
import { getClientIp } from '@common/helpers/client-ip.helper';
import { t } from '@common/i18n/i18n.helper';

/** Las claves IPv6 agrupan la subred /64 (un mismo cliente rota direcciones dentro de ella). */
const IPV6_SUBNET = 64;

const CALLBACK_PATH = /\/payment-gateway\/callback\/[^/]+\/?$/i;

/** Sondas de salud (Render, Kubernetes): cada pocos segundos desde la misma IP interna. */
const HEALTHCHECK_PATH = /\/api\/healthcheck\/?$/i;

const ipKey = (req: Request): string => {
  const ip = getClientIp(req);
  return ip ? ipKeyGenerator(ip, IPV6_SUBNET) : 'anonymous';
};

const userOrIpKey = (req: Request): string => {
  const user = (
    req as Request & {
      user?: { id: string | number; staffId?: number };
    }
  ).user;
  // Todo el staff externo comparte un `id` centinela: su cupo va por `staffId`.
  if (user?.staffId) return `staff:${user.staffId}`;
  return user?.id ? String(user.id) : ipKey(req);
};

/** Texto de un campo del body o la query, o `undefined` si no vino como string no vacío. */
const requestField = (req: Request, field: string): string | undefined => {
  const body = req.body as Record<string, unknown> | undefined;
  const query = req.query as Record<string, unknown> | undefined;
  const value = body?.[field] ?? query?.[field];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};

/** El dato (correo, referencia) no se guarda en claro como clave de Redis. */
const hashedKey = (value: string): string =>
  createHash('sha256').update(value.toLowerCase()).digest('hex');

/** Limitadores por usuario: nombre (y prefijo de Redis), variables de entorno y valores base. */
export const USER_RATE_LIMITS = {
  'service-create': {
    envPrefix: 'SERVICE_CREATE_RATE_LIMIT',
    max: 10,
    windowMinutes: 60,
  },
  'service-accept': {
    envPrefix: 'SERVICE_ACCEPT_RATE_LIMIT',
    max: 30,
    windowMinutes: 60,
  },
  'mfa-support': {
    envPrefix: 'MFA_SUPPORT_RATE_LIMIT',
    max: 20,
    windowMinutes: 60,
  },
  // Exportaciones CSV del staff: recorren tablas enteras.
  'admin-export': {
    envPrefix: 'ADMIN_EXPORT_RATE_LIMIT',
    max: 10,
    windowMinutes: 60,
  },
  // Cupo global por usuario autenticado, sume las IP que sume (ver UserGlobalRateLimitInterceptor).
  'user-global': {
    envPrefix: 'USER_GLOBAL_RATE_LIMIT',
    max: 300,
    windowMinutes: 15,
  },
} as const;

export type UserRateLimitName = keyof typeof USER_RATE_LIMITS;

interface RateLimitConfigReturn {
  general: RateLimitRequestHandler;
  auth: RateLimitRequestHandler;
  upload: RateLimitRequestHandler;
  payment: RateLimitRequestHandler;
  search: RateLimitRequestHandler;
  listing: RateLimitRequestHandler;
  emailRecipient: RateLimitRequestHandler;
  gatewayCallbackIp: RateLimitRequestHandler;
  gatewayCallbackRef: RateLimitRequestHandler;
  redis: Redis;
}

export class RateLimitConfig {
  // Compartido entre llamadas: `createLimiter()` se invoca desde `middleware.config.ts` (limiter
  // `general`) y desde `AppModule.configure()` (limiters específicos por dominio) — sin este
  // singleton cada llamada abriría su propia conexión ioredis nueva contra el mismo Redis.
  private static redisClient: Redis | undefined;
  private static readonly logger = new Logger(RateLimitConfig.name);

  // `express-rate-limit` responde y corta la cadena ANTES de que corra `nestjs-pino`, así que un
  // 429 nunca llega a loguearse por esa vía (ver WORKPLAN platform-hardening-2026-09, H-03:
  // costó una sesión entera de debugging real — la app fallaba con 429 y el log no tenía ninguna
  // línea de esa request). Este `handler` reemplaza el default de la librería para dejar
  // constancia del rechazo antes de responder. Solo metadatos (ruta, método, IP, limitador que
  // disparó) — NUNCA el body ni headers de auth de la request rechazada.
  private static logRejection(
    limiterName: string,
  ): RateLimitExceededEventHandler {
    return (req, res, _next, optionsUsed) => {
      this.logger.warn(
        `Rechazo por rate limit — limiter=${limiterName} method=${req.method} path=${redactUrl(req.originalUrl)} ip=${getClientIp(req)}`,
      );
      // DEF-BE-005: mismo envelope que el resto de errores de la API
      // ({success:false, error:{code,message,error,timestamp,path}}). `retryAfter` (segundos) se
      // conserva dentro de `error` y el header estándar `Retry-After` lo agrega la librería.
      const raw = optionsUsed.message as unknown;
      const detail =
        typeof raw === 'object' && raw !== null
          ? (raw as { error?: unknown; retryAfter?: unknown })
          : undefined;
      const message =
        typeof raw === 'string'
          ? raw
          : typeof detail?.error === 'string'
            ? detail.error
            : 'Too Many Requests';
      res.status(optionsUsed.statusCode).json({
        success: false,
        error: {
          code: optionsUsed.statusCode,
          message,
          error: 'Too Many Requests',
          ...(typeof detail?.retryAfter === 'number'
            ? { retryAfter: detail.retryAfter }
            : {}),
          timestamp: new Date().toISOString(),
          path: req.originalUrl,
        },
      });
    };
  }

  private static getRedisClient(configService: ConfigService): Redis {
    if (!this.redisClient) {
      this.redisClient = new Redis({
        host: configService.get<string>('REDIS_HOST', 'localhost'),
        port: configService.get<number>('REDIS_PORT', 6379),
        password: configService.get<string>('REDIS_PASSWORD'),
        db: configService.get<number>('REDIS_DB', 0),
        maxRetriesPerRequest: 3,
      });
    }
    return this.redisClient;
  }

  /**
   * Este cliente es un singleton estático a propósito (ver comentario de `redisClient` arriba) y
   * por eso vive fuera de la DI de Nest: nada llama `onModuleDestroy` sobre él porque no es un
   * provider. `middleware.config.ts` y `AppModule.configure()` lo crean vía `createLimiter()`
   * antes de que exista ningún hook de ciclo de vida donde enganchar el cierre, así que el cierre
   * tiene que ser explícito. Usado por `test/app.e2e-spec.ts` (que sí llama esto en su `afterAll`,
   * ya que `app.close()` no lo alcanza) y disponible para un futuro hook de shutdown real de Nest.
   */
  static async closeRedisClient(): Promise<void> {
    if (this.redisClient) {
      await this.redisClient.quit();
      this.redisClient = undefined;
    }
  }

  /**
   * Multiplicador de los `max` de TODOS los limitadores, pensado solo para el entorno E2E local
   * (`RATE_LIMIT_MULTIPLIER` en `.env.e2e`): una suite de smoke hace más de 100 requests o 5
   * logins en 15 min y se bloquearía a sí misma. Se IGNORA por completo si `NODE_ENV=production`
   * (nunca puede aflojar los límites en prod, ni por error de configuración), y también si el
   * valor no es un número finito >= 1 (nunca endurece ni rompe el límite base).
   */
  static resolveMultiplier(configService: ConfigService): number {
    if (configService.get<string>('NODE_ENV') === 'production') return 1;
    const raw = configService.get<string | number>('RATE_LIMIT_MULTIPLIER');
    if (raw === undefined || raw === null || raw === '') return 1;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 1 ? value : 1;
  }

  /** `prefix` distinto por limitador: ver el comentario de `createLimiter`. */
  private static createStore(redis: Redis, prefix: string): RedisStore {
    return new RedisStore({
      prefix,
      sendCommand: async (...args: string[]): Promise<RedisReply> => {
        // Aseguramos que el retorno se devuelva como RedisReply para cumplir el contrato
        return (await redis.call(args[0], ...args.slice(1))) as RedisReply;
      },
    });
  }

  private static setting(
    configService: ConfigService,
    name: string,
    fallback: number,
  ): number {
    const value = Number(configService.get<string | number>(name));
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }

  /**
   * Limitador por usuario para rutas con sesión. Va como guard (ver `UserRateLimitGuard`) y no como
   * middleware porque el middleware corre antes de autenticar y ahí todavía no existe `req.user`.
   * El rechazo sale como `HttpException` 429 por `next`, para que lo formateen los filtros.
   */
  static createUserLimiter(
    configService: ConfigService,
    name: UserRateLimitName,
  ): RateLimitRequestHandler {
    const redis = this.getRedisClient(configService);
    const { envPrefix, max, windowMinutes } = USER_RATE_LIMITS[name];
    const minutes = this.setting(
      configService,
      `${envPrefix}_WINDOW_MINUTES`,
      windowMinutes,
    );
    return rateLimit({
      store: this.createStore(redis, `rl:${name}:`),
      windowMs: minutes * 60 * 1000,
      limit: Math.ceil(
        this.setting(configService, `${envPrefix}_MAX`, max) *
          this.resolveMultiplier(configService),
      ),
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: userOrIpKey,
      handler: (req, _res, next, options) => {
        this.logger.warn(
          `Rechazo por rate limit — limiter=${name} method=${req.method} path=${redactUrl(req.originalUrl)} ip=${getClientIp(req)}`,
        );
        next(
          new HttpException(
            {
              message: t('common.RATE_LIMITED', { minutes }),
              error: 'Too Many Requests',
              details: { retryAfter: minutes * 60 },
            },
            options.statusCode,
          ),
        );
      },
    });
  }

  static createLimiter(configService: ConfigService): RateLimitConfigReturn {
    const redis = this.getRedisClient(configService);
    const multiplier = this.resolveMultiplier(configService);
    const scaled = (base: number): number => Math.ceil(base * multiplier);

    // `prefix` es OBLIGATORIO y distinto por limitador: `rate-limit-redis` usa `rl:` por defecto,
    // así que sin esto los 5 limitadores comparten el MISMO contador por IP en Redis. Con un solo
    // limitador cableado no se notaba; al aplicar los otros cuatro (D-01/D-02 del WORKPLAN
    // platform-hardening-2026-09) la colisión se vuelve un bloqueo real: el contador del limitador
    // general (max 100) lo lee el de auth (max 5), así que 5 requests de CUALQUIER tipo desde una
    // IP dejan a esa IP sin poder loguearse. Verificado contra Redis real el 2026-09-05: una sola
    // clave `rl:::ffff:127.0.0.1 = 32` servía a todos los limitadores a la vez.
    const setting = (name: string, fallback: number): number =>
      this.setting(configService, name, fallback);

    const createLimit = (
      name: string,
      base: number,
      windowSeconds: number,
      message: string,
      keyGenerator: (req: Request) => string,
      extra: Partial<Options> = {},
    ): RateLimitRequestHandler =>
      rateLimit({
        store: this.createStore(redis, `rl:${name}:`),
        windowMs: windowSeconds * 1000,
        limit: scaled(base),
        message: { error: message, retryAfter: windowSeconds },
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator,
        handler: this.logRejection(name),
        ...extra,
      });

    // El callback de la pasarela tiene limitadores propios y el healthcheck lo consultan las sondas de
    // la plataforma cada pocos segundos: ninguno de los dos consume el cupo general.
    const general = createLimit(
      'general',
      100,
      15 * 60,
      'Demasiadas solicitudes desde esta IP, inténtalo de nuevo en 15 minutos.',
      userOrIpKey,
      {
        skip: (req: Request): boolean =>
          (req.method === 'POST' && CALLBACK_PATH.test(req.path)) ||
          (req.method === 'GET' && HEALTHCHECK_PATH.test(req.path)),
      },
    );

    const authWindowMinutes = setting('AUTH_RATE_LIMIT_WINDOW_MINUTES', 15);
    const auth = createLimit(
      'auth',
      setting('AUTH_RATE_LIMIT_MAX', 5),
      authWindowMinutes * 60,
      `Demasiados intentos de autenticación, inténtalo de nuevo en ${authWindowMinutes} minutos.`,
      ipKey,
      { skipSuccessfulRequests: true },
    );

    const upload = createLimit(
      'upload',
      10,
      60 * 60,
      'Demasiadas subidas de archivos, inténtalo de nuevo en 1 hora.',
      userOrIpKey,
    );

    const payment = createLimit(
      'payment',
      20,
      60 * 60,
      'Demasiadas transacciones, inténtalo de nuevo en 1 hora.',
      userOrIpKey,
    );

    const search = createLimit(
      'search',
      setting('SEARCH_RATE_LIMIT_MAX', 30),
      60,
      'Demasiadas búsquedas, inténtalo de nuevo en 1 minuto.',
      userOrIpKey,
    );

    // Catálogos y listados de descubrimiento: cupo aparte para no gastar el de las búsquedas.
    const listing = createLimit(
      'listing',
      setting('LISTING_RATE_LIMIT_MAX', 60),
      60,
      'Demasiadas consultas, inténtalo de nuevo en 1 minuto.',
      userOrIpKey,
    );

    // Envíos de correo: cuenta también los exitosos, por dirección de destino.
    const emailWindowMinutes = setting('EMAIL_RECIPIENT_WINDOW_MINUTES', 60);
    const emailRecipient = createLimit(
      'email',
      setting('EMAIL_RECIPIENT_LIMIT', 3),
      emailWindowMinutes * 60,
      'Ya se enviaron varios correos a esta dirección, inténtalo más tarde.',
      (req) => hashedKey(requestField(req, 'email') ?? ''),
      { skip: (req: Request): boolean => !requestField(req, 'email') },
    );

    const gatewayCallbackIp = createLimit(
      'callback-ip',
      setting('GATEWAY_CALLBACK_IP_LIMIT', 60),
      60,
      'Demasiadas solicitudes, inténtalo más tarde.',
      ipKey,
    );

    const gatewayCallbackRef = createLimit(
      'callback-ref',
      setting('GATEWAY_CALLBACK_REF_LIMIT', 10),
      10 * 60,
      'Demasiadas solicitudes, inténtalo más tarde.',
      (req) => hashedKey(requestField(req, 'clientReferenceId') ?? ''),
      {
        skip: (req: Request): boolean =>
          !requestField(req, 'clientReferenceId'),
      },
    );

    return {
      general,
      auth,
      upload,
      payment,
      search,
      listing,
      emailRecipient,
      gatewayCallbackIp,
      gatewayCallbackRef,
      redis,
    };
  }
}
