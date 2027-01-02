import {
  INestApplication,
  ValidationPipe,
  ClassSerializerInterceptor,
} from '@nestjs/common';
import { ConfigService, ConfigType } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { Express } from 'express';
import { RateLimitConfig } from './rate-limit.config';
import { APP_CONFIG, AppConfigType } from './config-loader';
import { RealtimeIoAdapter } from '../adapters/realtime-io.adapter';
import { ValidationConfig } from './validation.config';
import { TransformInterceptor } from '../interceptors/transform.interceptor';
import { ObservabilityInterceptor } from '@/core/interceptors/observability.interceptor';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ValidationExceptionFilter } from '../../common/filters/validation-exception.filter';
import {
  createClientIpMiddleware,
  resolveTrustProxy,
} from '@common/helpers/client-ip.helper';
import { ClientTokenVerifier } from '@modules/auth/client/client-token.verifier';
import { AllExceptionsFilter } from '@/core/filters/http-exception.filter';
import { permissionsPolicyMiddleware } from '@/core/middlewares/permissions-policy.middleware';

export class MiddlewareConfig {
  static setup(app: INestApplication, configService: ConfigService): void {
    // 0. IP real del cliente: antes de todo lo que la lea (limitadores, logs, auditoría)
    (app.getHttpAdapter().getInstance() as Express).set(
      'trust proxy',
      resolveTrustProxy(
        configService.get<string>('NODE_ENV'),
        configService.get<string>('TRUST_PROXY_HOPS'),
      ),
    );
    const clientTokens = app.get(ClientTokenVerifier);
    app.use(createClientIpMiddleware((token) => clientTokens.verify(token)));

    // Cookies de sesión (`refreshToken`, `accessToken`): sin esto `req.cookies` queda vacío y el
    // refresh y el logout responden 401. Los e2e usan este mismo setup, no uno propio.
    app.use(cookieParser());

    // 1. Inyección de cabeceras de seguridad extrema (Helmet)
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https:'],
          },
        },
      }),
    );
    // Helmet no envía Permissions-Policy.
    app.use(permissionsPolicyMiddleware);

    // 2. Compresión gzip/deflate para respuestas de la API
    app.use(compression());

    // 3. Configuración centralizada de CORS
    const allowedOrigins = configService
      .get<string>(
        'ALLOWED_ORIGINS',
        'http://localhost:3000,http://localhost:3001',
      )
      .split(',');
    app.enableCors({
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Requested-With',
        'X-Captcha-Token',
        'X-Client-Id',
      ],
    });

    // CORS del WebSocket (el origen es la web, igual que en los links de correo).
    app.useWebSocketAdapter(
      new RealtimeIoAdapter(
        app,
        app.get<ConfigType<AppConfigType>>(APP_CONFIG.KEY).frontendUrl,
      ),
    );

    // 4. Rate Limiting corporativo respaldado en tu Singleton de Redis
    const limiters = RateLimitConfig.createLimiter(configService);
    app.use(limiters.general);

    // 5. Tubería de validación global unificada (utiliza la configuración limpia y estricta)
    app.useGlobalPipes(
      new ValidationPipe(ValidationConfig.getValidationOptions()),
    );

    // 6. Interceptores Globales en orden secuencial de ejecución
    app.useGlobalInterceptors(
      new ClassSerializerInterceptor(app.get(Reflector)),
      new TransformInterceptor(),
      app.get(ObservabilityInterceptor),
    );

    // 7. Filtros globales interceptores de excepciones catastróficas o de negocio
    //
    // `AllExceptionsFilter` se resuelve vía DI (`app.get`, no `new`) porque desde H-01 depende de
    // `SentryReporterService` — ver `ObservabilityModule`, que es donde ahora se provee/exporta.
    app.useGlobalFilters(
      app.get(AllExceptionsFilter),
      new HttpExceptionFilter(),
      new ValidationExceptionFilter(),
    );
  }
}
