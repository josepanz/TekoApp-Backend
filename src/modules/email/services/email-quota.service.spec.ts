/**
 * Suite: cupo de correos por dirección de destino
 * Casos: CP-BE-ENUM-001 (ver test/qa/casos/CP-ENUM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Redis mockeado
 * Trazabilidad: AUTH-1 (anti enumeración)
 */
import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { EmailQuotaService } from './email-quota.service';

const mockEval = jest.fn();
const mockConnect = jest.fn();
const mockDisconnect = jest.fn();
const settings: Record<string, string> = {};

const redis = {
  eval: mockEval,
  connect: mockConnect,
  disconnect: mockDisconnect,
};

describe('EmailQuotaService', () => {
  const build = () =>
    new EmailQuotaService(
      redis as never,
      {
        get: (key: string) => settings[key],
      } as unknown as ConfigService,
    );

  afterEach(() => {
    jest.clearAllMocks();
    for (const key of Object.keys(settings)) delete settings[key];
  });

  it('debe permitir el envío mientras no se supera el cupo por dirección', async () => {
    mockEval.mockResolvedValue(3);

    await expect(build().tryAcquire('a@test.com')).resolves.toBe(true);
  });

  it('debe descartar el envío que supera el cupo', async () => {
    mockEval.mockResolvedValue(4);

    await expect(build().tryAcquire('a@test.com')).resolves.toBe(false);
  });

  it('debe contar la dirección sin distinguir mayúsculas y sin guardarla en claro', async () => {
    mockEval.mockResolvedValue(1);

    await build().tryAcquire('  A@Test.com ');

    const hash = createHash('sha256').update('a@test.com').digest('hex');
    expect(mockEval).toHaveBeenCalledWith(
      expect.any(String),
      1,
      `email-quota:${hash}`,
      3600,
    );
  });

  it('debe respetar el límite, la ventana y el multiplicador configurados', async () => {
    settings.EMAIL_RECIPIENT_LIMIT = '2';
    settings.EMAIL_RECIPIENT_WINDOW_MINUTES = '10';
    settings.RATE_LIMIT_MULTIPLIER = '10';
    mockEval.mockResolvedValue(20);

    await expect(build().tryAcquire('a@test.com')).resolves.toBe(true);
    expect(mockEval.mock.calls[0]).toContain(600);
  });

  it('debe conectar al iniciar y no romper el arranque si Redis falla', async () => {
    mockConnect.mockRejectedValue(new Error('sin redis'));

    await expect(build().onModuleInit()).resolves.toBeUndefined();
    build().onModuleDestroy();

    expect(mockDisconnect).toHaveBeenCalled();
  });
});
