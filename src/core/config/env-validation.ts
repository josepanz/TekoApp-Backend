import { Logger } from '@nestjs/common';
import { registerAs } from '@nestjs/config';
import { configSchema } from './config-schema';

/** Sin estas la aplicación no puede arrancar ni operar. */
export const REQUIRED_ENV_KEYS = [
  'NODE_ENV',
  'JWT_PRIVATE_KEY',
  'JWT_PUBLIC_KEY',
  'DATABASE_URL',
  'AUDIT_SECRET_PEPPER',
  'MONGODB_URI',
  'REDIS_HOST',
  'REDIS_PORT',
] as const;

/** Opcionales cuya ausencia conviene avisar: qué deja de funcionar o qué valor se usa. */
const OPTIONAL_ENV_EFFECTS: Record<string, string> = {
  PROJECT_NAME: 'se usa el nombre de package.json',
  PROJECT_DESCRIPTION: 'se usa la descripción de package.json',
  BASE_URL: 'los callbacks de pago apuntan a localhost',
  PORT: 'se escucha en el puerto 3000',
  ALLOWED_ORIGINS: 'CORS HTTP solo admite localhost',
  FRONTEND_URL: 'los links de correo y el CORS del socket apuntan a localhost',
  ACCESS_TOKEN_EXPIRES: 'se usa 15m',
  REFRESH_TOKEN_EXPIRES: 'se usa 7d',
  REFRESH_TOKEN_SHORT_EXPIRES: 'se usa 12h',
  DATABASE_CONNECTION_STRING: 'sin efecto, se usa DATABASE_URL',
  EMAIL_HOST: 'no se envían correos',
  EMAIL_PORT: 'se usa el puerto 25',
  EMAIL_USER: 'no se envían correos',
  EMAIL_PASSWORD: 'no se envían correos',
  EMAIL_DIR: 'los correos salen sin remitente válido',
  S3_ACCESS_KEY_ID: 'fallan las subidas y descargas de archivos',
  S3_SECRET_ACCESS_KEY: 'fallan las subidas y descargas de archivos',
  S3_BUCKET_NAME: 'fallan las subidas y descargas de archivos',
  S3_REGION: 'fallan las subidas y descargas de archivos',
  GOOGLE_MAPS_API_KEY: 'integración de Google Maps sin configurar',
  FIREBASE_PROJECT_ID: 'push móvil deshabilitado',
  FIREBASE_PRIVATE_KEY: 'push móvil deshabilitado',
  FIREBASE_CLIENT_EMAIL: 'push móvil deshabilitado',
  VAPID_PUBLIC_KEY: 'Web Push deshabilitado',
  VAPID_PRIVATE_KEY: 'Web Push deshabilitado',
  VAPID_SUBJECT: 'Web Push deshabilitado',
  STRIPE_SECRET_KEY: 'integración de Stripe sin configurar',
  STRIPE_WEBHOOK_SECRET: 'integración de Stripe sin configurar',
  TWILIO_ACCOUNT_SID: 'integración de SMS sin configurar',
  TWILIO_AUTH_TOKEN: 'integración de SMS sin configurar',
  TWILIO_PHONE_NUMBER: 'integración de SMS sin configurar',
};

const DINELCO_KEYS = [
  'DINELCO_CHECKOUT_BASE_URL',
  'DINELCO_CHECKOUT_API_KEY',
  'DINELCO_CHECKOUT_FORM_ACTION',
  'DINELCO_CHECKOUT_ORIGIN',
];

type Env = Record<string, string | undefined>;

function missingWarnings(env: Env): string[] {
  const effects = Object.entries(OPTIONAL_ENV_EFFECTS);
  if (env.SEQ_ENABLED === 'true') {
    effects.push(['SEQ_URL', 'los logs no llegan a Seq']);
  }
  if (env.PAYMENT_GATEWAY_PROVIDER?.toLowerCase() === 'dinelco') {
    DINELCO_KEYS.forEach((key) =>
      effects.push([key, 'fallan los cobros con Dinelco']),
    );
  }
  return effects
    .filter(([key]) => env[key] === undefined)
    .map(([key, effect]) => `${key} no está definida: ${effect}`);
}

/**
 * Valida el entorno contra el schema. No modifica `env` ni convierte valores (la app sigue
 * leyendo los strings originales) y nunca incluye valores en los mensajes.
 * Una variable vacía (`CLAVE=`) cuenta como no definida.
 */
export function validateEnv(env: Env): { warnings: string[] } {
  const defined: Env = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value?.trim()),
  );
  const { error } = configSchema.validate(defined, {
    abortEarly: false,
    allowUnknown: true,
  });

  if (error) {
    const problems = error.details.map(({ type, context }) => {
      const key = String(context?.key);
      if (type === 'any.required') return `falta ${key}`;
      const valids = context?.valids as string[] | undefined;
      return valids
        ? `${key} debe ser uno de: ${valids.join(', ')}`
        : `${key} tiene un formato inválido (${type})`;
    });
    throw new Error(`Configuración inválida: ${problems.join('; ')}`);
  }

  return { warnings: missingWarnings(defined) };
}

/**
 * Se registra como loader de `ConfigModule` en lugar de `validationSchema`: con esta última,
 * `ConfigService.get` devuelve una copia convertida del entorno tomada al importar el módulo.
 */
export const ENV_VALIDATION = registerAs('envValidation', () => {
  const logger = new Logger('EnvValidation');
  validateEnv(process.env).warnings.forEach((warning) => logger.warn(warning));
  return {};
});
