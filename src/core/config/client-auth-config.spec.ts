/**
 * Suite: variables de clientes de máquina, reglas de email y TLS del correo.
 * Casos: CP-BE-M2M-013 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P1
 */
import { APP_CONFIG } from './config-loader';
import { configSchema } from './config-schema';

const KEYS = [
  'NODE_ENV',
  'GUARDIAN_ISSUER',
  'GUARDIAN_API_AUDIENCE',
  'PUBLIC_CLIENT_IDS',
  'EMAIL_RULES_MODE',
  'EMAIL_RULES_RULESET',
  'EMAIL_REQUIRE_TLS',
];

const invalidKeys = (env: Record<string, string>): string[] =>
  configSchema
    .validate(env, { abortEarly: false, allowUnknown: true })
    .error?.details.map((detail) => String(detail.context?.key)) ?? [];

describe('configuración de clientes y reglas de email', () => {
  const previous = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

  beforeEach(() => KEYS.forEach((key) => delete process.env[key]));

  afterAll(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('debe usar los valores por defecto sin variables', () => {
    const config = APP_CONFIG();

    expect(config.clientAuth).toMatchObject({
      audience: 'urn:tekoapp:api',
      publicClientIds: [],
    });
    expect(config.emailRules).toMatchObject({
      mode: 'off',
      ruleset: 'tekoapp-registro',
    });
  });

  it('debe leer la lista de clientes públicos y quitar la barra del emisor', () => {
    process.env.PUBLIC_CLIENT_IDS = 'tekoapp-mobile, otra-app,';
    process.env.GUARDIAN_ISSUER = 'https://guardian.test/';

    const config = APP_CONFIG();

    expect(config.clientAuth.publicClientIds).toEqual([
      'tekoapp-mobile',
      'otra-app',
    ]);
    expect(config.emailRules.issuer).toBe('https://guardian.test');
  });

  it.each<[string, string | undefined, boolean]>([
    ['production', undefined, true],
    ['develop', undefined, true],
    ['local', undefined, false],
    ['test', undefined, false],
    ['production', 'false', false],
    ['local', 'true', true],
  ])(
    'debe resolver requireTls con NODE_ENV=%s y EMAIL_REQUIRE_TLS=%s',
    (nodeEnv, value, expected) => {
      process.env.NODE_ENV = nodeEnv;
      if (value) process.env.EMAIL_REQUIRE_TLS = value;

      expect(APP_CONFIG().email.requireTls).toBe(expected);
    },
  );

  it('debe exigir emisor y credencial con las reglas activas', () => {
    expect(invalidKeys({ EMAIL_RULES_MODE: 'enforce' })).toEqual(
      expect.arrayContaining([
        'GUARDIAN_ISSUER',
        'GUARDIAN_M2M_CLIENT_ID',
        'GUARDIAN_M2M_CLIENT_SECRET',
      ]),
    );
  });

  it('no debe exigirlos con las reglas apagadas', () => {
    expect(invalidKeys({ EMAIL_RULES_MODE: 'off' })).not.toContain(
      'GUARDIAN_M2M_CLIENT_ID',
    );
  });

  it('debe rechazar un modo desconocido', () => {
    expect(invalidKeys({ EMAIL_RULES_MODE: 'bloquear' })).toContain(
      'EMAIL_RULES_MODE',
    );
  });
});
