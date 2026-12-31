/**
 * Suite: validación de variables de entorno al arrancar
 * Casos: CP-BE-CFG-001..007 (ver test/qa/casos/CP-CFG.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ninguna; cada caso arma su propio objeto de entorno
 * Trazabilidad: openspec/decisions.md "Validación de variables al arrancar"
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseEnv } from '../../../scripts/e2e/env';
import { APP_CONFIG } from './config-loader';
import { configOptions } from './config-options';
import { configSchema } from './config-schema';
import {
  ENV_VALIDATION,
  REQUIRED_ENV_KEYS,
  validateEnv,
} from './env-validation';

const ROOT = resolve(__dirname, '..', '..', '..');

const minimalEnv = (): Record<string, string> => ({
  NODE_ENV: 'production',
  JWT_PRIVATE_KEY: 'clave-privada',
  JWT_PUBLIC_KEY: 'clave-publica',
  DATABASE_URL: 'postgresql://localhost:5432/db',
  AUDIT_SECRET_PEPPER: 'pimienta',
  MONGODB_URI: 'mongodb://localhost:27017/db',
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6379',
});

const readExample = (file: string): Record<string, string> =>
  parseEnv(readFileSync(resolve(ROOT, file), 'utf8'));

const errorOf = (env: Record<string, string | undefined>): string => {
  try {
    validateEnv(env);
  } catch (error) {
    return (error as Error).message;
  }
  return '';
};

describe('validación de variables de entorno', () => {
  // CP-BE-CFG-001
  it('acepta un entorno con solo las imprescindibles', () => {
    expect(() => validateEnv(minimalEnv())).not.toThrow();
    expect(Object.keys(minimalEnv()).sort()).toEqual(
      [...REQUIRED_ENV_KEYS].sort(),
    );
  });

  // CP-BE-CFG-002
  it.each(Object.keys(minimalEnv()))(
    'rechaza el arranque nombrando %s cuando falta',
    (key) => {
      const env = minimalEnv();
      delete env[key];

      expect(errorOf(env)).toContain(key);
    },
  );

  it('trata una imprescindible vacía como faltante', () => {
    expect(errorOf({ ...minimalEnv(), AUDIT_SECRET_PEPPER: '  ' })).toContain(
      'AUDIT_SECRET_PEPPER',
    );
  });

  it('lista todas las faltantes juntas', () => {
    const message = errorOf({});

    REQUIRED_ENV_KEYS.forEach((key) => expect(message).toContain(key));
  });

  // CP-BE-CFG-003
  it('arranca sin una integración opcional y advierte con su nombre', () => {
    const { warnings } = validateEnv(minimalEnv());

    ['STRIPE_SECRET_KEY', 'EMAIL_HOST', 'S3_BUCKET_NAME'].forEach((key) =>
      expect(warnings.some((w) => w.startsWith(key))).toBe(true),
    );
  });

  it('no advierte por una opcional definida', () => {
    const { warnings } = validateEnv({
      ...minimalEnv(),
      STRIPE_SECRET_KEY: 'sk_test',
    });

    expect(warnings.some((w) => w.startsWith('STRIPE_SECRET_KEY'))).toBe(false);
  });

  it('trata una opcional vacía como no definida', () => {
    const env = { ...minimalEnv(), SWAGGER_ENABLED: '', TRUST_PROXY_HOPS: '' };

    expect(() => validateEnv(env)).not.toThrow();
  });

  it('advierte las variables de la pasarela elegida que falten', () => {
    const { warnings } = validateEnv({
      ...minimalEnv(),
      PAYMENT_GATEWAY_PROVIDER: 'dinelco',
    });

    expect(warnings.some((w) => w.startsWith('DINELCO_CHECKOUT_API_KEY'))).toBe(
      true,
    );
  });

  it('advierte SEQ_URL solo cuando Seq está habilitado', () => {
    const has = (env: Record<string, string>) =>
      validateEnv(env).warnings.some((w) => w.startsWith('SEQ_URL'));

    expect(has(minimalEnv())).toBe(false);
    expect(has({ ...minimalEnv(), SEQ_ENABLED: 'true' })).toBe(true);
  });

  // CP-BE-CFG-004
  it.each([
    ['NODE_ENV', 'staging'],
    ['LINK_TOKEN_FORMAT', 'corto'],
    ['PAYMENT_GATEWAY_PROVIDER', 'otra'],
    ['PAYMENT_GATEWAY_FAKE_PROFILE', 'otro'],
  ])('rechaza el valor fuera del enum en %s', (key, value) => {
    expect(errorOf({ ...minimalEnv(), [key]: value })).toContain(key);
  });

  // CP-BE-CFG-005
  it('no incluye el valor recibido en el mensaje de error', () => {
    const message = errorOf({
      ...minimalEnv(),
      LINK_TTL_PASSWORD_RESET: 'valor-sensible',
    });

    expect(message).toContain('LINK_TTL_PASSWORD_RESET');
    expect(message).not.toContain('valor-sensible');
  });

  it('no modifica el entorno que valida', () => {
    const env = { ...minimalEnv(), SWAGGER_ENABLED: '' };

    validateEnv(env);

    expect(env).toEqual({ ...minimalEnv(), SWAGGER_ENABLED: '' });
  });

  // CP-BE-CFG-006
  it('valida .env.example', () => {
    expect(() => validateEnv(readExample('.env.example'))).not.toThrow();
  });

  it('valida .env.e2e.example con las claves que se generan en cada corrida', () => {
    const env = {
      ...readExample('.env.e2e.example'),
      JWT_PRIVATE_KEY: 'generada',
      JWT_PUBLIC_KEY: 'generada',
    };

    expect(() => validateEnv(env)).not.toThrow();
  });

  it('declara en el schema todas las variables que lee config-loader', () => {
    const source = readFileSync(resolve(__dirname, 'config-loader.ts'), 'utf8');
    const read = [...source.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map(
      (match) => match[1],
    );
    const declared = Object.keys(configSchema.describe().keys as object);

    expect(read.filter((key) => !declared.includes(key))).toEqual([]);
  });

  // CP-BE-CFG-007
  it('queda conectada al ConfigModule de la aplicación', () => {
    expect(configOptions.load).toContain(ENV_VALIDATION);
    expect(readFileSync(resolve(ROOT, 'src/app.module.ts'), 'utf8')).toContain(
      'ConfigModule.forRoot(configOptions)',
    );
  });

  // CP-BE-CFG-008
  it.each<[string, boolean]>([
    ['true', true],
    ['TRUE', true],
    ['1', true],
    ['', true],
    ['false', false],
    ['False', false],
    ['0', false],
  ])('ADMIN_LEGACY_STAFF_TOKENS=%j equivale a %s', (value, expected) => {
    const env = { ...minimalEnv(), ADMIN_LEGACY_STAFF_TOKENS: value };
    const previous = process.env.ADMIN_LEGACY_STAFF_TOKENS;
    process.env.ADMIN_LEGACY_STAFF_TOKENS = value;

    expect(errorOf(env)).toBe('');
    expect(APP_CONFIG().adminAuth.legacyStaffTokens).toBe(expected);

    if (previous === undefined) delete process.env.ADMIN_LEGACY_STAFF_TOKENS;
    else process.env.ADMIN_LEGACY_STAFF_TOKENS = previous;
  });

  // CP-BE-CFG-009
  it('rechaza un ADMIN_LEGACY_STAFF_TOKENS que no es booleano', () => {
    const env = { ...minimalEnv(), ADMIN_LEGACY_STAFF_TOKENS: 'si' };

    expect(errorOf(env)).toContain('ADMIN_LEGACY_STAFF_TOKENS');
  });

  // CP-BE-CAP-014
  it.each(['', 'off'])(
    'con CAPTCHA_MODE=%j no valida el resto del captcha',
    (mode) => {
      const env = {
        ...minimalEnv(),
        CAPTCHA_MODE: mode,
        CAPTCHA_SITEVERIFY_URL: 'no es una url',
        CAPTCHA_TIMEOUT_MS: 'x',
      };

      expect(errorOf(env)).toBe('');
    },
  );

  // CP-BE-CAP-041
  it.each(['CAPTCHA_PAYMENT_MODE', 'CAPTCHA_SERVICE_CREATE_MODE'])(
    '%s=enforce exige las claves aunque CAPTCHA_MODE esté apagado',
    (key) => {
      expect(errorOf({ ...minimalEnv(), [key]: 'enforce' })).toContain(
        'CAPTCHA_SECRET',
      );
      expect(errorOf({ ...minimalEnv(), [key]: 'shadow' })).toBe('');
      expect(errorOf({ ...minimalEnv(), [key]: 'on' })).toContain(key);
    },
  );

  // CP-BE-CAP-042
  it('sin declarar el modo, las acciones quedan en shadow con claves y apagadas sin ellas', () => {
    const keys = {
      CAPTCHA_SITEVERIFY_URL: 'http://127.0.0.1:4000/captcha/v1/siteverify',
      CAPTCHA_SECRET: 'secreto',
      CAPTCHA_SITE_KEY: 'sitekey',
      CAPTCHA_ISSUER: 'https://auth.example.com',
    };
    const previous = { ...process.env };
    try {
      for (const key of Object.keys(keys)) delete process.env[key];
      delete process.env.CAPTCHA_PAYMENT_MODE;
      expect(APP_CONFIG().captcha.actionModes.payment).toBe('off');

      Object.assign(process.env, keys);
      expect(APP_CONFIG().captcha.actionModes.payment).toBe('shadow');
    } finally {
      process.env = previous;
    }
  });

  // CP-BE-CAP-015
  it.each(['shadow', 'enforce'])(
    'con CAPTCHA_MODE=%s exige URL, secreto, sitekey e issuer válidos',
    (mode) => {
      const missing = errorOf({ ...minimalEnv(), CAPTCHA_MODE: mode });
      const complete = {
        ...minimalEnv(),
        CAPTCHA_MODE: mode,
        CAPTCHA_SITEVERIFY_URL: 'http://127.0.0.1:4000/captcha/v1/siteverify',
        CAPTCHA_SECRET: 'secreto',
        CAPTCHA_SITE_KEY: 'sitekey',
        CAPTCHA_ISSUER: 'https://auth.example.com',
      };

      for (const key of [
        'CAPTCHA_SITEVERIFY_URL',
        'CAPTCHA_SECRET',
        'CAPTCHA_SITE_KEY',
        'CAPTCHA_ISSUER',
      ]) {
        expect(missing).toContain(`falta ${key}`);
      }
      expect(errorOf(complete)).toBe('');
      expect(errorOf({ ...complete, CAPTCHA_ISSUER: 'auth' })).toContain(
        'CAPTCHA_ISSUER',
      );
      expect(errorOf({ ...complete, CAPTCHA_TIMEOUT_MS: '0' })).toContain(
        'CAPTCHA_TIMEOUT_MS',
      );
    },
  );

  // CP-BE-CAP-016
  it('rechaza un CAPTCHA_MODE desconocido', () => {
    expect(errorOf({ ...minimalEnv(), CAPTCHA_MODE: 'on' })).toContain(
      'CAPTCHA_MODE',
    );
  });
});
