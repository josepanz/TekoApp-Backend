/**
 * Suite: cupo global por usuario autenticado (S2-API4)
 * Tipo: unitaria   Prioridad: P1
 */
import { CallHandler, ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { lastValueFrom, of } from 'rxjs';

import { RateLimitConfig } from '@core/config/rate-limit.config';
import { UserGlobalRateLimitInterceptor } from './user-global-rate-limit.interceptor';

type Next = (error?: unknown) => void;

describe('UserGlobalRateLimitInterceptor', () => {
  const limiter = jest.fn();
  const handle = jest.fn(() => of('ok'));
  const handler: CallHandler = { handle };

  const ctx = (user: unknown, type = 'http'): ExecutionContext =>
    ({
      getType: () => type,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
        getResponse: () => ({}),
      }),
    }) as unknown as ExecutionContext;

  let interceptor: UserGlobalRateLimitInterceptor;
  let createUserLimiter: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    createUserLimiter = jest
      .spyOn(RateLimitConfig, 'createUserLimiter')
      .mockReturnValue(limiter as never);
    interceptor = new UserGlobalRateLimitInterceptor({} as ConfigService);
  });

  it('usa el limitador por usuario "user-global"', () => {
    expect(createUserLimiter).toHaveBeenCalledWith(
      expect.anything(),
      'user-global',
    );
  });

  it('sin sesión no consume el cupo por usuario', async () => {
    await expect(
      lastValueFrom(interceptor.intercept(ctx(undefined), handler)),
    ).resolves.toBe('ok');
    expect(limiter).not.toHaveBeenCalled();
  });

  it('con sesión consume el cupo y sigue al handler', async () => {
    limiter.mockImplementation((_req, _res, next: Next) => next());

    await expect(
      lastValueFrom(interceptor.intercept(ctx({ id: 7 }), handler)),
    ).resolves.toBe('ok');
    expect(limiter).toHaveBeenCalledTimes(1);
  });

  it('cupo agotado: propaga el 429 y no ejecuta el handler', async () => {
    limiter.mockImplementation((_req, _res, next: Next) =>
      next(new HttpException('Too Many Requests', 429)),
    );

    await expect(
      lastValueFrom(interceptor.intercept(ctx({ id: 7 }), handler)),
    ).rejects.toMatchObject({ status: 429 });
    expect(handle).not.toHaveBeenCalled();
  });

  it('no aplica fuera de HTTP (WebSocket)', async () => {
    await lastValueFrom(interceptor.intercept(ctx({ id: 7 }, 'ws'), handler));
    expect(limiter).not.toHaveBeenCalled();
  });
});
