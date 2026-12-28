import { Test, TestingModule } from '@nestjs/testing';
import {
  HealthCheckService,
  MemoryHealthIndicator,
  PrismaHealthIndicator,
  MongooseHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { Connection } from 'mongoose';
import { getConnectionToken } from '@nestjs/mongoose';
import { ServiceUnavailableException } from '@nestjs/common';

import { HealthController } from './health.controller';
import { PrismaDatasource } from '@core/database/services/prisma.service';

// ─── Mocks de dependencias ────────────────────────────────────────────────────

const mockHealthCheck = jest.fn();
const mockPrismaPingCheck = jest.fn();
const mockMongoosePingCheck = jest.fn();
const mockCheckHeap = jest.fn();
const mockCheckStorage = jest.fn();

// ─── Mock de ioredis ──────────────────────────────────────────────────────────

const mockRedisPing = jest.fn();
const mockRedisDisconnect = jest.fn();

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    ping: mockRedisPing,
    quit: jest.fn(),
    disconnect: mockRedisDisconnect,
  }));
});

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: { check: mockHealthCheck },
        },
        {
          provide: PrismaHealthIndicator,
          useValue: { pingCheck: mockPrismaPingCheck },
        },
        {
          provide: MongooseHealthIndicator,
          useValue: { pingCheck: mockMongoosePingCheck },
        },
        {
          provide: MemoryHealthIndicator,
          useValue: { checkHeap: mockCheckHeap },
        },
        {
          provide: DiskHealthIndicator,
          useValue: { checkStorage: mockCheckStorage },
        },
        {
          provide: PrismaDatasource,
          useValue: {},
        },
        {
          provide: getConnectionToken(),
          useValue: { readyState: 1 } as Partial<Connection>,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  afterEach(() => jest.clearAllMocks());

  // ──────────────────────────────────────────────────────────────────────────
  // check
  // ──────────────────────────────────────────────────────────────────────────

  describe('check (público)', () => {
    const resultado = (status: 'ok' | 'error') => ({
      status,
      info: { postgres_database: { status: 'up' } },
      error: {},
      details: {},
    });

    it('debe devolver solo el estado, sin versión ni dependencias', async () => {
      mockHealthCheck.mockResolvedValue(resultado('ok'));

      await expect(controller.check()).resolves.toEqual({ status: 'ok' });
    });

    it('debe responder 503 solo con el estado cuando una dependencia falla', async () => {
      mockHealthCheck.mockRejectedValue(
        new ServiceUnavailableException({
          ...resultado('error'),
          error: { mongodb_database: { status: 'down', message: 'Timeout' } },
        }),
      );

      const error = await controller.check().catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect((error as ServiceUnavailableException).getResponse()).toEqual({
        status: 'error',
      });
    });
  });

  describe('details', () => {
    it('debe incluir dependencias, fecha y versión', async () => {
      const healthResult = {
        status: 'ok',
        info: { postgres_database: { status: 'up' } },
        error: {},
        details: { postgres_database: { status: 'up' } },
      };
      mockHealthCheck.mockResolvedValue(healthResult);

      const result = await controller.details();

      expect(result.info).toEqual(healthResult.info);
      expect(result.details).toEqual(healthResult.details);
      expect(result.date).toBeInstanceOf(Date);
      expect(typeof result.version).toBe('string');
    });

    it('debe ejecutar los 5 indicadores, incluido Redis', async () => {
      mockRedisPing.mockResolvedValue('PONG');
      mockHealthCheck.mockImplementation(
        async (checks: Array<() => Promise<unknown>>) => {
          expect(checks).toHaveLength(5);
          await checks[2]();
          return { status: 'ok', info: {}, error: {}, details: {} };
        },
      );

      await controller.details();

      expect(mockRedisPing).toHaveBeenCalled();
    });

    it('debe exigir sesión y permiso de administrador', () => {
      const handler = Object.getOwnPropertyDescriptor(
        HealthController.prototype,
        'details',
      )?.value as object;

      expect(Reflect.getMetadata('permissions', handler)).toEqual([
        'admin:all',
      ]);
      expect(Reflect.getMetadata('__guards__', handler)).toHaveLength(2);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // onModuleDestroy
  // ──────────────────────────────────────────────────────────────────────────

  describe('onModuleDestroy', () => {
    it('debe desconectar el cliente Redis aislado al destruir el módulo', () => {
      // Act
      controller.onModuleDestroy();

      // Assert
      expect(mockRedisDisconnect).toHaveBeenCalled();
    });
  });
});
