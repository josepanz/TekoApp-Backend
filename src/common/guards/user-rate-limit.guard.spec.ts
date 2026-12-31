/**
 * Suite: límite de peticiones por usuario
 * Casos: CP-BE-RL-001..003 (ver test/qa/casos/CP-LIM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Redis simulado; el contador vive en memoria
 */
import {
  CanActivate,
  Controller,
  ExecutionContext,
  INestApplication,
  Logger,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Server } from 'http';
import request from 'supertest';

import { HttpExceptionFilter } from '@common/filters/http-exception.filter';
import { UserRateLimit } from '@common/decorators/user-rate-limit.decorator';
import { UserRateLimitGuard } from './user-rate-limit.guard';

jest.mock('ioredis', () => ({
  __esModule: true,
  default: jest.fn(() => ({ call: jest.fn(), quit: jest.fn() })),
}));
jest.mock('rate-limit-redis', () => ({
  __esModule: true,
  default: jest.fn(() => {
    const { MemoryStore } =
      jest.requireActual<typeof import('express-rate-limit')>(
        'express-rate-limit',
      );
    return new MemoryStore();
  }),
}));

class FakeAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user?: unknown }>();
    req.user = { id: req.headers['x-user'] };
    return true;
  }
}

@Controller('probe')
@UseGuards(FakeAuthGuard)
class ProbeController {
  @Post('create')
  @UseGuards(UserRateLimitGuard)
  @UserRateLimit('service-create')
  create(): string {
    return 'ok';
  }

  @Post('free')
  @UseGuards(UserRateLimitGuard)
  free(): string {
    return 'ok';
  }
}

describe('UserRateLimitGuard', () => {
  const env: Record<string, unknown> = {
    SERVICE_CREATE_RATE_LIMIT_MAX: 2,
    SERVICE_CREATE_RATE_LIMIT_WINDOW_MINUTES: 10,
  };
  let app: INestApplication;

  const post = (route: string, user: string) =>
    request(app.getHttpServer() as Server)
      .post(`/probe/${route}`)
      .set('x-user', user);

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
      providers: [
        UserRateLimitGuard,
        {
          provide: ConfigService,
          useValue: { get: (key: string) => env[key] },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  // CP-BE-RL-001
  it('al superar el cupo responde 429 con Retry-After', async () => {
    await post('create', 'u1').expect(201);
    await post('create', 'u1').expect(201);

    const res = await post('create', 'u1').expect(429);

    expect(res.headers['retry-after']).toBe('600');
    expect(res.body).toMatchObject({
      success: false,
      error: { code: 429, retryAfter: 600, error: 'Too Many Requests' },
    });
    expect(
      (res.body as { error: { message: string } }).error.message,
    ).toContain('10 minutos');
  });

  // CP-BE-RL-002
  it('cuenta por usuario, no por IP', async () => {
    await post('create', 'u2').expect(201);
  });

  // CP-BE-RL-003
  it('una ruta sin límite declarado no se limita', async () => {
    for (let i = 0; i < 4; i += 1) await post('free', 'u1').expect(201);
  });
});
