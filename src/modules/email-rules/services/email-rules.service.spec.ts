/**
 * Suite: reglas de email de guardian.
 * Casos: CP-BE-EML-005 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P1
 */
import { Logger } from '@nestjs/common';
import {
  clientCredentials,
  createEmailRulesClient,
} from '@josepanz/guardian-client';
import { EmailRulesService } from './email-rules.service';

jest.mock('@josepanz/guardian-client', () => ({
  clientCredentials: jest.fn(() => 'auth'),
  createEmailRulesClient: jest.fn(),
}));

const mockEvaluate = jest.fn();
const mockWarn = jest.fn();

const build = (mode: string, issuer = 'https://guardian.test') =>
  new EmailRulesService({
    emailRules: {
      mode,
      issuer,
      ruleset: 'tekoapp-registro',
      clientId: 'ac_1',
      clientSecret: 'secreto',
    },
  } as never);

describe('EmailRulesService', () => {
  beforeEach(() => {
    jest
      .mocked(createEmailRulesClient)
      .mockReturnValue({ evaluate: mockEvaluate } as never);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(mockWarn);
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.clearAllMocks());

  it('debe permitir todo sin consultar en modo off', async () => {
    const service = build('off');

    await expect(service.isAllowed('a@b.com', 'onboarding')).resolves.toBe(
      true,
    );
    expect(createEmailRulesClient).not.toHaveBeenCalled();
  });

  it('debe crear el cliente con falla abierta y el scope de evaluación', () => {
    build('enforce');

    expect(clientCredentials).toHaveBeenCalledWith(
      expect.objectContaining({
        tokenUrl: 'https://guardian.test/oauth2/token',
        scope: 'email-rules:evaluate',
        allowInsecureHttp: false,
      }),
    );
    expect(createEmailRulesClient).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'enforce', failMode: 'open' }),
    );
  });

  it('debe admitir http solo cuando el emisor es http (entorno local)', () => {
    build('shadow', 'http://localhost:58090');

    expect(clientCredentials).toHaveBeenCalledWith(
      expect.objectContaining({ allowInsecureHttp: true }),
    );
  });

  it.each([true, false])(
    'debe devolver la decisión de guardian (allowed=%s)',
    async (allowed) => {
      mockEvaluate.mockResolvedValue({ allowed, reason: 'rule', version: 1 });

      await expect(
        build('enforce').isAllowed('a@b.com', 'onboarding'),
      ).resolves.toBe(allowed);
      expect(mockEvaluate).toHaveBeenCalledWith('tekoapp-registro', 'a@b.com');
    },
  );

  it('no debe registrar el email al rechazar', async () => {
    mockEvaluate.mockResolvedValue({
      allowed: false,
      reason: 'rule',
      version: 1,
    });

    await build('enforce').isAllowed('secreto@yopmail.com', 'email-change');

    expect(JSON.stringify(mockWarn.mock.calls)).not.toContain('secreto@');
  });

  it('debe permitir si la evaluación lanza', async () => {
    mockEvaluate.mockRejectedValue(new Error('caído'));

    await expect(
      build('enforce').isAllowed('a@b.com', 'onboarding'),
    ).resolves.toBe(true);
  });
});
