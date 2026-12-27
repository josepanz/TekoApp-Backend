/**
 * Suite: vigencia por tipo de link (configuración)
 * Casos: CP-BE-AUTH-069 (ver test/qa/casos/CP-AUTH.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: variables de entorno manipuladas en el test
 * Trazabilidad: openspec/specs/user-registration-and-account-emails.md
 */
import { APP_CONFIG } from './config-loader';
import { configSchema } from './config-schema';

const KEYS = [
  'LINK_TTL_EMAIL_VERIFICATION',
  'LINK_TTL_PASSWORD_RESET',
  'LINK_TTL_PASSWORD_CREATE',
] as const;

describe('vigencia de los links', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  const load = () => APP_CONFIG().authentication.linkTtl;

  it('usa 24h para verificar y crear contraseña y 1h para recuperarla', () => {
    KEYS.forEach((key) => delete process.env[key]);

    expect(load()).toEqual({
      emailVerification: '24h',
      passwordReset: '1h',
      passwordCreate: '24h',
    });
  });

  it('toma cada variable por separado', () => {
    process.env.LINK_TTL_EMAIL_VERIFICATION = '7d';
    process.env.LINK_TTL_PASSWORD_RESET = '30m';
    process.env.LINK_TTL_PASSWORD_CREATE = '48h';

    expect(load()).toEqual({
      emailVerification: '7d',
      passwordReset: '30m',
      passwordCreate: '48h',
    });
  });

  describe.each(KEYS)('%s', (key) => {
    const validate = (value: string) =>
      configSchema.extract(key).validate(value).error;

    it.each(['90s', '30m', '1h', '7d'])('acepta %s', (value) => {
      expect(validate(value)).toBeUndefined();
    });

    it.each(['1 day', '60', '0h', 'h', ''])('rechaza "%s"', (value) => {
      expect(validate(value)).toBeDefined();
    });
  });
});
