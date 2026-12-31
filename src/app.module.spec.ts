import { ConfigService } from '@nestjs/config';
import {
  INestApplication,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RequestHandler } from 'express';
import { Server } from 'http';
import request from 'supertest';
import { AppModule } from './app.module';
import { TraceIdMiddleware } from '@/core/middlewares/trace-id.middleware';
import { RateLimitConfig } from '@core/config/rate-limit.config';

// ── Mocks a nivel de módulo ────────────────────────────────────────────────
// RateLimitConfig.createLimiter abre una conexión ioredis real — en este test unitario de
// wiring de rutas no queremos ni necesitamos Redis, solo verificar qué RouteInfo recibe cada
// limitador vía forRoutes.
const mockAuthLimiter = jest.fn();
const mockUploadLimiter = jest.fn();
const mockPaymentLimiter = jest.fn();
const mockSearchLimiter = jest.fn();
const mockGeneralLimiter = jest.fn();
const mockListingLimiter = jest.fn();

jest.mock('@core/config/rate-limit.config', () => ({
  RateLimitConfig: { createLimiter: jest.fn() },
}));

const mockConfigService = {} as ConfigService;

// ── Helper: MiddlewareConsumer falso que registra cada `apply(...).forRoutes(...)` ─────────
interface RecordedApply {
  middleware: unknown;
  routes: unknown[];
}

function buildFakeConsumer(): {
  consumer: MiddlewareConsumer;
  calls: RecordedApply[];
} {
  const calls: RecordedApply[] = [];
  const consumer = {
    apply: jest.fn((middleware: unknown) => {
      const call: RecordedApply = { middleware, routes: [] };
      calls.push(call);
      return {
        forRoutes: jest.fn((...routes: unknown[]) => {
          call.routes = routes;
        }),
      };
    }),
  } as unknown as MiddlewareConsumer;
  return { consumer, calls };
}

describe('AppModule', () => {
  let appModule: AppModule;

  beforeEach(() => {
    jest.clearAllMocks();
    (RateLimitConfig.createLimiter as jest.Mock).mockReturnValue({
      general: mockGeneralLimiter,
      auth: mockAuthLimiter,
      upload: mockUploadLimiter,
      payment: mockPaymentLimiter,
      search: mockSearchLimiter,
      listing: mockListingLimiter,
    });
    appModule = new AppModule(mockConfigService);
  });

  describe('configure', () => {
    it('debe aplicar TraceIdMiddleware a todas las rutas', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const traceCall = calls.find((c) => c.middleware === TraceIdMiddleware);
      expect(traceCall).toBeDefined();
      expect(traceCall?.routes).toEqual(['*']);
    });

    it('debe aplicar el limitador auth a login, nonce, refresh-token y recuperación de contraseña', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const authCall = calls.find((c) => c.middleware === mockAuthLimiter);
      expect(authCall).toBeDefined();
      expect(authCall?.routes).toEqual(
        expect.arrayContaining([
          { path: 'auth/login', method: RequestMethod.POST, version: '1' },
          { path: 'auth/nonce', method: RequestMethod.POST, version: '1' },
          {
            path: 'auth/refresh-token',
            method: RequestMethod.POST,
            version: '1',
          },
          {
            path: 'auth/forgot-password',
            method: RequestMethod.PUT,
            version: '1',
          },
        ]),
      );
    });

    it('debe aplicar el limitador payment solo a las rutas que mutan (no a lecturas)', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const paymentCall = calls.find(
        (c) => c.middleware === mockPaymentLimiter,
      );
      expect(paymentCall).toBeDefined();
      expect(paymentCall?.routes).toEqual(
        expect.arrayContaining([
          { path: 'payments', method: RequestMethod.POST, version: '1' },
          { path: 'payments/:id', method: RequestMethod.PUT, version: '1' },
          {
            path: 'payments/:id/cancel',
            method: RequestMethod.POST,
            version: '1',
          },
          {
            path: 'admin/payments/:id/refund',
            method: RequestMethod.POST,
            version: '1',
          },
        ]),
      );
      expect(paymentCall?.routes).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ method: RequestMethod.GET }),
        ]),
      );
    });

    it('debe aplicar el limitador upload a uploads/* y a los endpoints multipart de documentos/portafolio', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const uploadCall = calls.find((c) => c.middleware === mockUploadLimiter);
      expect(uploadCall).toBeDefined();
      expect(uploadCall?.routes).toEqual(
        expect.arrayContaining([
          { path: 'uploads/image', method: RequestMethod.POST, version: '1' },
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
        ]),
      );
    });

    it('debe aplicar el limitador search a las búsquedas, sin rutas de admin', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const searchCall = calls.find((c) => c.middleware === mockSearchLimiter);
      expect(searchCall).toBeDefined();
      expect(
        (searchCall?.routes as { path: string }[]).map((r) => r.path),
      ).toEqual([
        'locations/nearby',
        'locations/area',
        'professionals',
        'professionals/nearby',
        'professionals/search/skills',
        'services',
        'services/nearby',
        'categories/search',
      ]);
      const listingCall = calls.find(
        (c) => c.middleware === mockListingLimiter,
      );
      expect(
        (listingCall?.routes as { path: string }[]).filter((r) =>
          r.path.startsWith('admin'),
        ),
      ).toEqual([]);
    });

    it('no debe aplicar el limitador general a ninguna ruta específica (queda global en middleware.config.ts)', () => {
      // Arrange
      const { consumer, calls } = buildFakeConsumer();

      // Act
      appModule.configure(consumer);

      // Assert
      const generalCall = calls.find(
        (c) => c.middleware === mockGeneralLimiter,
      );
      expect(generalCall).toBeUndefined();
    });
  });

  // El enrutado real de Nest: sin `version` el limitador queda montado en una URL sin `/v1`.
  describe('enrutado de los limitadores', () => {
    const hits: string[] = [];
    let app: INestApplication;

    const marker =
      (name: string): RequestHandler =>
      (_req, res) => {
        hits.push(name);
        res.status(429).end();
      };
    const pass: RequestHandler = (_req, _res, next) => next();

    beforeAll(async () => {
      (RateLimitConfig.createLimiter as jest.Mock).mockReturnValue({
        auth: pass,
        emailRecipient: pass,
        gatewayCallbackIp: pass,
        gatewayCallbackRef: pass,
        payment: marker('payment'),
        upload: marker('upload'),
        search: marker('search'),
        listing: marker('listing'),
      });

      @Module({})
      class Probe implements NestModule {
        configure(consumer: MiddlewareConsumer) {
          new AppModule(mockConfigService).configure(consumer);
        }
      }
      const moduleRef = await Test.createTestingModule({
        imports: [Probe],
      }).compile();
      app = moduleRef.createNestApplication();
      app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
      app.setGlobalPrefix('/tekoapp-backend/api');
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    beforeEach(() => hits.splice(0));

    it.each<['get' | 'post', string, string]>([
      ['post', 'admin/payments/abc/refund', 'payment'],
      ['post', 'payments', 'payment'],
      ['post', 'payments/abc/checkout-session', 'payment'],
      ['post', 'uploads/image', 'upload'],
      ['post', 'professionals/me/portfolio', 'upload'],
      ['get', 'locations/nearby', 'search'],
      ['get', 'professionals', 'search'],
      ['get', 'services/nearby', 'search'],
      ['get', 'categories', 'listing'],
      ['get', 'professionals/abc/reviews', 'listing'],
    ])('%s %s pasa por el limitador %s', async (verb, path, limiter) => {
      await request(app.getHttpServer() as Server)
        [verb](`/tekoapp-backend/api/v1/${path}`)
        .expect(429);

      expect(hits).toEqual([limiter]);
    });

    it.each(['admin/categories/all', 'services/abc', 'professionals/me'])(
      'la lectura %s no pasa por los limitadores de búsqueda',
      async (path) => {
        await request(app.getHttpServer() as Server).get(
          `/tekoapp-backend/api/v1/${path}`,
        );

        expect(hits).toEqual([]);
      },
    );

    it.each(['uploads/presigned-url', 'uploads/info/foto.png'])(
      'la lectura %s no consume el cupo de subidas',
      async (path) => {
        await request(app.getHttpServer() as Server).get(
          `/tekoapp-backend/api/v1/${path}`,
        );

        expect(hits).toEqual([]);
      },
    );
  });
});
