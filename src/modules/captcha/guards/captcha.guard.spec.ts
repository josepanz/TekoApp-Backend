/**
 * Suite: guard de captcha según el modo
 * Casos: CP-BE-CAP-009..013 (ver test/qa/casos/CP-CAP.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: CaptchaService simulado
 * Trazabilidad: AUTH-1 (captcha), openspec/decisions.md
 */
import { ExecutionContext, HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { CaptchaGuard } from './captcha.guard';
import { CaptchaAction } from '@modules/captcha/decorators/captcha-action.decorator';
import { CaptchaService } from '@modules/captcha/services/captcha.service';
import {
  CaptchaMode,
  CaptchaResult,
} from '@modules/captcha/constants/captcha.constants';

class Routes {
  @CaptchaAction('login')
  login(): void {}
}

describe('CaptchaGuard', () => {
  const verify = jest.fn();
  let logs: string[];

  const context = (): ExecutionContext =>
    ({
      getHandler: (): unknown => Reflect.get(Routes.prototype, 'login'),
      switchToHttp: () => ({
        getRequest: () => ({
          headers: { 'x-captcha-token': 'token-secreto' },
          clientIp: '::ffff:203.0.113.10',
        }),
      }),
    }) as unknown as ExecutionContext;

  const run = (mode: CaptchaMode, result?: CaptchaResult) => {
    verify.mockResolvedValue(result);
    const guard = new CaptchaGuard(new Reflector(), {
      modeFor: () => mode,
      verify,
    } as unknown as CaptchaService);
    return guard.canActivate(context());
  };

  const failureOf = async (promise: Promise<boolean>) => {
    const error: HttpException = await promise.then(
      (): HttpException => undefined,
      (e: unknown) => e as HttpException,
    );
    const body = error?.getResponse() as Record<string, unknown>;
    return { status: error?.getStatus(), body };
  };

  beforeEach(() => {
    logs = [];
    for (const level of ['log', 'warn', 'error'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((message: unknown) => {
          logs.push(message as string);
        });
    }
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  // CP-BE-CAP-009
  it('apagado no verifica nada', async () => {
    await expect(run('off')).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  // CP-BE-CAP-010
  it('en enforce verifica la acción de la ruta con la IP del cliente', async () => {
    await expect(run('enforce', { status: 'ok' })).resolves.toBe(true);
    expect(verify).toHaveBeenCalledWith({
      token: 'token-secreto',
      action: 'login',
      remoteIp: '203.0.113.10',
    });
  });

  // CP-BE-CAP-011
  it('en enforce responde el mismo 403 para cualquier motivo de rechazo', async () => {
    const bodies = [];
    for (const reason of ['missing-token', 'action-mismatch', 'duplicate']) {
      const { status, body } = await failureOf(
        run('enforce', { status: 'invalid', reason }),
      );
      expect(status).toBe(403);
      expect(body.errorCode).toBe('CAPTCHA_REQUIRED');
      bodies.push(body);
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });

  // CP-BE-CAP-012
  it('en enforce responde 503 si no se pudo verificar', async () => {
    const { status, body } = await failureOf(
      run('enforce', { status: 'unavailable', reason: 'timeout' }),
    );
    expect(status).toBe(503);
    expect(body.errorCode).toBe('CAPTCHA_UNAVAILABLE');
  });

  // CP-BE-CAP-013
  it.each<CaptchaResult>([
    { status: 'ok' },
    { status: 'invalid', reason: 'missing-token' },
    { status: 'unavailable', reason: 'timeout' },
  ])('en shadow deja pasar y registra el resultado (%#)', async (result) => {
    await expect(run('shadow', result)).resolves.toBe(true);
    expect(logs.join('\n')).toContain(`resultado=${result.status}`);
    expect(logs.join('\n')).toContain('acción=login');
    expect(logs.join('\n')).not.toContain('token-secreto');
  });
});
