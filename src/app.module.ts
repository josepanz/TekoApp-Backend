import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { configOptions } from '@core/config/config-options';
import { ScheduleModule } from '@nestjs/schedule';
import { I18nModule } from 'nestjs-i18n';

import { I18nConfig } from '@core/config/i18n.config';
import { DatabaseModule } from '@core/database/database.module';
import { ObservabilityInterceptor } from '@/core/interceptors/observability.interceptor';
import { TraceIdMiddleware } from '@/core/middlewares/trace-id.middleware';
import { RateLimitConfig } from '@core/config/rate-limit.config';
import { ObservabilityModule } from '@/modules/observability/observability.module';
import { ApiModule } from '@/api/api.module';
import { HealthModule } from './modules/health/health.module';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { UserGlobalRateLimitInterceptor } from '@common/interceptors/user-global-rate-limit.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot(configOptions),
    I18nModule.forRoot(I18nConfig.getOptions()),
    HealthModule,
    ScheduleModule.forRoot(),
    DatabaseModule,
    ApiModule,
    ObservabilityModule,
  ],
  controllers: [],
  providers: [
    ObservabilityInterceptor,
    { provide: APP_INTERCEPTOR, useClass: UserGlobalRateLimitInterceptor },
  ],
})
export class AppModule implements NestModule {
  constructor(private readonly configService: ConfigService) {}

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TraceIdMiddleware).forRoutes('*');

    // D-02 (openspec/changes/platform-hardening-2026-09/WORKPLAN.md): los limitadores `auth`,
    // `payment`, `upload` y `search` ya existían en RateLimitConfig pero nunca se aplicaban —
    // solo `general` corría (ver middleware.config.ts). El general SUMA, no reemplaza: un login
    // consume cupo de `general` (100/15min) Y de `auth` (5/15min); el más estricto es el que
    // efectivamente corta.
    //
    // Se cablea acá (vía MiddlewareConsumer.forRoutes) y no en middleware.config.ts porque ese
    // archivo es transversal a toda la API y no debe conocer rutas de dominio.
    const limiters = RateLimitConfig.createLimiter(this.configService);

    consumer.apply(limiters.auth).forRoutes(
      // Login y emisión de nonce/refresh son el blanco directo de fuerza bruta.
      { path: 'auth/login', method: RequestMethod.POST, version: '1' },
      { path: 'auth/login/mfa', method: RequestMethod.POST, version: '1' },
      { path: 'auth/nonce', method: RequestMethod.POST, version: '1' },
      { path: 'auth/refresh-token', method: RequestMethod.POST, version: '1' },
      // Recuperación de contraseña: mismo limitador estricto, mismo motivo (permite enumerar
      // emails / probar tokens si no se limita).
      { path: 'auth/forgot-password', method: RequestMethod.PUT, version: '1' },
      { path: 'auth/email/verify', method: RequestMethod.POST, version: '1' },
      {
        path: 'auth/create-password',
        method: RequestMethod.POST,
        version: '1',
      },
      {
        path: 'auth/change-expired-password',
        method: RequestMethod.PUT,
        version: '1',
      },
      {
        path: 'auth/email/send-password-reset',
        method: RequestMethod.POST,
        version: '1',
      },
      // Alta y consultas/envíos previos a la sesión: permiten enumerar cuentas.
      { path: 'onboarding', method: RequestMethod.POST, version: '1' },
      {
        path: 'auth/email/send-verification',
        method: RequestMethod.POST,
        version: '1',
      },
      {
        path: 'auth/email/send-create-password',
        method: RequestMethod.POST,
        version: '1',
      },
    );

    // Tope de correos por dirección de destino, venga de la IP que venga. Los `auth/email/send-*`
    // lo aplican en silencio con `EmailQuotaService`: un 429 solo para ellos delataría cuentas.
    consumer.apply(limiters.emailRecipient).forRoutes({
      path: 'onboarding',
      method: RequestMethod.POST,
      version: '1',
    });

    consumer
      .apply(limiters.gatewayCallbackIp, limiters.gatewayCallbackRef)
      .forRoutes({
        path: 'payment-gateway/callback/:provider',
        method: RequestMethod.POST,
        version: '1',
      });

    // Toda ruta declara `version`: sin ella Nest monta el limitador en una URL sin `/v1` y no corre.
    // Rutas enumeradas explícitamente (nada de comodín `*`): este stack usa Express 5, cuyo
    // `path-to-regexp` v8 exige comodines con nombre (`*splat`) y Nest resuelve `forRoutes()` con
    // su propio matcher interno — mezclar versiones de comodín es justo el tipo de discrepancia
    // silenciosa que esta tarea busca eliminar, no reintroducir.
    consumer.apply(limiters.payment).forRoutes(
      // El árbol de payments/* que muta (creación, transición de estado, métodos de pago,
      // propinas). Las lecturas (GET) quedan fuera: 20/hora sería demasiado estricto para
      // listados/consultas.
      { path: 'payments', method: RequestMethod.POST, version: '1' },
      {
        path: 'payments/:id/checkout-session',
        method: RequestMethod.POST,
        version: '1',
      },
      { path: 'payments/:id', method: RequestMethod.PUT, version: '1' },
      { path: 'payments/:id/cancel', method: RequestMethod.POST, version: '1' },
      {
        path: 'admin/payments/:id/refund',
        method: RequestMethod.POST,
        version: '1',
      },
      { path: 'payments/:id/tip', method: RequestMethod.POST, version: '1' },
      { path: 'payments/methods', method: RequestMethod.POST, version: '1' },
      { path: 'payments/methods/:id', method: RequestMethod.PUT, version: '1' },
      {
        path: 'payments/methods/:id',
        method: RequestMethod.DELETE,
        version: '1',
      },
    );

    // Las lecturas (`uploads/presigned-url`, `uploads/info`) quedan fuera: los clientes piden una URL
    // por imagen mostrada y 10/hora las dejaría sin poder ver archivos.
    consumer.apply(limiters.upload).forRoutes(
      // uploads/* (imagen, documento, avatar, docs de comercio) + los dos endpoints multipart de
      // documentos y portafolio profesional (usan FileInterceptor, no viven bajo /uploads).
      { path: 'uploads/image', method: RequestMethod.POST, version: '1' },
      { path: 'uploads/document', method: RequestMethod.POST, version: '1' },
      { path: 'uploads/avatar', method: RequestMethod.POST, version: '1' },
      {
        path: 'uploads/merchant-docs',
        method: RequestMethod.POST,
        version: '1',
      },
      { path: 'uploads/:filename', method: RequestMethod.DELETE, version: '1' },
      {
        path: 'professionals/me/documents',
        method: RequestMethod.POST,
        version: '1',
      },
      {
        path: 'professionals/me/portfolio',
        method: RequestMethod.POST,
        version: '1',
      },
    );

    const get = (path: string) => ({
      path,
      method: RequestMethod.GET,
      version: '1',
    });

    // Búsquedas y consultas geográficas: comparten un cupo por minuto. Las rutas `admin/*` no entran.
    consumer
      .apply(limiters.search)
      .forRoutes(
        get('locations/nearby'),
        get('locations/area'),
        get('professionals'),
        get('professionals/nearby'),
        get('professionals/search/skills'),
        get('services'),
        get('services/nearby'),
        get('categories/search'),
      );

    // Catálogos y listados de descubrimiento, con cupo propio.
    consumer
      .apply(limiters.listing)
      .forRoutes(
        get('professionals/top-rated'),
        get('professionals/:id/services'),
        get('professionals/:id/reviews'),
        get('categories'),
        get('categories/main'),
        get('categories/subcategories/:parentId'),
        get('countries'),
        get('currencies'),
        get('languages'),
        get('service-types'),
        get('material-catalog'),
        get('promotions'),
        get('promotions/active'),
        get('ratings/recent'),
        get('ratings/top-professionals'),
        get('ratings/professional/:professionalId'),
      );
  }
}
