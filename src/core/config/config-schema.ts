// src/config/config-schema.ts
import * as Joi from 'joi';

/** Duración de un link: número positivo con unidad (ej. `30m`, `24h`). */
const linkTtl = Joi.string().pattern(/^[1-9]\d*[smhd]$/);

const httpUrl = Joi.string().uri({ scheme: ['http', 'https'] });

/** Exige la clave solo con las reglas de email activas; apagadas se ignora. */
const whenEmailRulesActive = (schema: Joi.Schema) =>
  Joi.any().when('EMAIL_RULES_MODE', {
    is: Joi.valid('shadow', 'enforce').required(),
    then: schema,
  });

/**
 * Valida la clave solo cuando algo la necesita: el captcha de cuenta activo o una acción con sesión
 * en `enforce`. En cualquier otro caso se ignora.
 */
const whenCaptchaActive = (schema: Joi.Schema) =>
  Joi.any()
    .when('CAPTCHA_MODE', {
      is: Joi.valid('shadow', 'enforce').required(),
      then: schema,
    })
    .when('CAPTCHA_PAYMENT_MODE', {
      is: Joi.valid('enforce').required(),
      then: schema,
    })
    .when('CAPTCHA_SERVICE_CREATE_MODE', {
      is: Joi.valid('enforce').required(),
      then: schema,
    });

const scopedCaptchaMode = Joi.string()
  .valid('off', 'shadow', 'enforce')
  .empty('')
  .default('shadow');

export const configSchema = Joi.object({
  PROJECT_NAME: Joi.string().optional(),
  PROJECT_DESCRIPTION: Joi.string().optional(),
  BASE_URL: Joi.string().uri().optional(),
  PORT: Joi.number().optional(),
  NODE_ENV: Joi.string()
    .required()
    .valid('local', 'develop', 'qa', 'production', 'test'),
  ALLOWED_ORIGINS: Joi.string().optional(),
  FRONTEND_URL: Joi.string().uri().allow('').optional(),

  JWT_PRIVATE_KEY: Joi.string().required(),
  JWT_PUBLIC_KEY: Joi.string().required(),
  ACCESS_TOKEN_EXPIRES: Joi.string().optional(),
  LINK_TTL_EMAIL_VERIFICATION: linkTtl.default('24h'),
  LINK_TTL_PASSWORD_RESET: linkTtl.default('1h'),
  LINK_TTL_PASSWORD_CREATE: linkTtl.default('24h'),
  LINK_TOKEN_FORMAT: Joi.string().valid('jwt', 'opaque').default('jwt'),
  REFRESH_TOKEN_EXPIRES: Joi.string().optional(),
  REFRESH_TOKEN_SHORT_EXPIRES: Joi.string().optional(),
  // Segundos en los que el refresh token recién rotado sigue dando access token (peticiones
  // paralelas); pasado ese margen, reusarlo revoca la sesión.
  REFRESH_REUSE_GRACE_SECONDS: Joi.number()
    .integer()
    .min(0)
    .max(300)
    .default(30),

  // Clave de cifrado del MFA (32 bytes en base64). Sin valor, el MFA no está disponible.
  MFA_ENCRYPTION_KEY: Joi.string()
    .base64()
    .custom((value: string, helpers) =>
      Buffer.from(value, 'base64').length === 32
        ? value
        : helpers.error('any.invalid'),
    )
    .allow('')
    .optional(),
  // Claves anteriores (separadas por coma): descifran mientras se recifra con la vigente.
  MFA_ENCRYPTION_KEYS_PREVIOUS: Joi.string()
    .custom((value: string, helpers) =>
      value
        .split(',')
        .map((key) => key.trim())
        .filter(Boolean)
        .every((key) => Buffer.from(key, 'base64').length === 32)
        ? value
        : helpers.error('any.invalid'),
    )
    .allow('')
    .optional(),

  // Captcha de las rutas públicas de cuenta (ver modules/captcha).
  CAPTCHA_MODE: Joi.string().valid('off', 'shadow', 'enforce').default('off'),
  CAPTCHA_PAYMENT_MODE: scopedCaptchaMode,
  CAPTCHA_SERVICE_CREATE_MODE: scopedCaptchaMode,
  CAPTCHA_SITEVERIFY_URL: whenCaptchaActive(httpUrl.required()),
  CAPTCHA_SECRET: whenCaptchaActive(Joi.string().required()),
  CAPTCHA_SITE_KEY: whenCaptchaActive(Joi.string().required()),
  CAPTCHA_ISSUER: whenCaptchaActive(httpUrl.required()),
  CAPTCHA_ALLOWED_HOSTNAMES: Joi.string().allow('').optional(),
  CAPTCHA_TIMEOUT_MS: whenCaptchaActive(Joi.number().integer().min(1)),

  // Rutas `/admin/*`: emisor externo de staff. Sin issuer queda apagado; con issuer, el JWKS es
  // obligatorio.
  GUARDIAN_ISSUER: Joi.string()
    .uri()
    .allow('')
    .optional()
    .when('EMAIL_RULES_MODE', {
      is: Joi.valid('shadow', 'enforce').required(),
      then: Joi.string().uri().required(),
    }),
  GUARDIAN_JWKS_URI: Joi.string()
    .uri()
    .allow('')
    .when('GUARDIAN_ISSUER', {
      is: Joi.string().min(1).required(),
      then: Joi.string().uri().required(),
    }),
  // Tenant de guardian cuyos tokens se aceptan (claim `tid`): el emisor es común a todos los
  // tenants, así que con issuer es obligatorio.
  GUARDIAN_TENANT_ID: Joi.string()
    .allow('')
    .when('GUARDIAN_ISSUER', {
      is: Joi.string().min(1).required(),
      then: Joi.string().required(),
    }),
  GUARDIAN_AUDIENCE: Joi.string().allow('').default('urn:tekoapp:admin'),
  GUARDIAN_MIN_ACR: Joi.string()
    .pattern(/\d+$/)
    .allow('')
    .default('urn:guardian:acr:2'),
  // `act.sub` de los tokens de staff canjeados (BFF del backoffice), separados por coma.
  TRUSTED_ADMIN_ACTORS: Joi.string().allow('').optional(),
  ADMIN_LEGACY_STAFF_TOKENS: Joi.boolean()
    .truthy('1')
    .falsy('0')
    .empty('')
    .default(true),

  // Expiración de contraseña en días. Opcional; sin setear o `0` = expiración indefinida
  // (default ya decidido). Si es > 0, al rotar la contraseña se calcula `expiredAt = ahora + N días`.
  PASSWORD_EXPIRATION_DAYS: Joi.number().integer().min(0).default(0),
  // Cantidad de contraseñas históricas contra las que se valida el reuso al rotar. Default 5.
  PASSWORD_HISTORY_LIMIT: Joi.number().integer().min(1).default(5),

  // Solo E2E local; se ignora en NODE_ENV=production (ver RateLimitConfig.resolveMultiplier).
  RATE_LIMIT_MULTIPLIER: Joi.number().min(1).optional(),
  // Proxies de confianza delante del backend. Sin valor: 1 en production, loopback en el resto.
  TRUST_PROXY_HOPS: Joi.number().integer().min(0).max(5).optional(),
  // Aplicaciones cliente de las rutas previas a la sesión. El emisor es `GUARDIAN_ISSUER`.
  GUARDIAN_API_AUDIENCE: Joi.string().allow('').default('urn:tekoapp:api'),
  // `client_id` de los clientes de máquina aceptados, separados por coma. Vacío: ninguno.
  TRUSTED_CLIENT_IDS: Joi.string().allow('').optional(),
  // Ids de clientes públicos (apps sin secreto), separados por coma.
  PUBLIC_CLIENT_IDS: Joi.string().allow('').optional(),
  // Reglas de email de guardian. Activas exigen emisor y credencial de máquina propia.
  EMAIL_RULES_MODE: Joi.string()
    .valid('off', 'shadow', 'enforce')
    .default('off'),
  EMAIL_RULES_RULESET: Joi.string().allow('').default('tekoapp-registro'),
  GUARDIAN_M2M_CLIENT_ID: whenEmailRulesActive(Joi.string().required()),
  GUARDIAN_M2M_CLIENT_SECRET: whenEmailRulesActive(Joi.string().required()),
  // Límites de uso (ver RateLimitConfig).
  AUTH_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(5),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: Joi.number().integer().min(1).default(15),
  EMAIL_RECIPIENT_LIMIT: Joi.number().integer().min(1).default(3),
  EMAIL_RECIPIENT_WINDOW_MINUTES: Joi.number().integer().min(1).default(60),
  SEARCH_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(30),
  LISTING_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(60),
  SERVICE_CREATE_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(10),
  SERVICE_CREATE_RATE_LIMIT_WINDOW_MINUTES: Joi.number()
    .integer()
    .min(1)
    .default(60),
  SERVICE_ACCEPT_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(30),
  SERVICE_ACCEPT_RATE_LIMIT_WINDOW_MINUTES: Joi.number()
    .integer()
    .min(1)
    .default(60),
  USER_GLOBAL_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(300),
  USER_GLOBAL_RATE_LIMIT_WINDOW_MINUTES: Joi.number()
    .integer()
    .min(1)
    .default(15),
  ADMIN_EXPORT_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(10),
  ADMIN_EXPORT_RATE_LIMIT_WINDOW_MINUTES: Joi.number()
    .integer()
    .min(1)
    .default(60),
  // Reportes de calificaciones por usuario en 24 h.
  RATING_REPORT_DAILY_LIMIT: Joi.number().integer().min(1).default(10),
  GATEWAY_CALLBACK_IP_LIMIT: Joi.number().integer().min(1).default(60),
  GATEWAY_CALLBACK_REF_LIMIT: Joi.number().integer().min(1).default(10),
  // Swagger y Compodoc. Sin valor: prendidos solo con NODE_ENV local o test.
  SWAGGER_ENABLED: Joi.boolean().optional(),
  // Tope de tamaño por contexto de subida, en MB (ver common/uploads/upload-limits.ts).
  UPLOAD_MAX_MB_AVATAR: Joi.number().min(1).max(9).default(3),
  UPLOAD_MAX_MB_IMAGE: Joi.number().min(1).max(9).default(5),
  UPLOAD_MAX_MB_DOCUMENT: Joi.number().min(1).max(9).default(8),
  UPLOAD_MAX_MB_PROFESSIONAL_DOCUMENT: Joi.number().min(1).max(9).default(8),
  UPLOAD_MAX_MB_PORTFOLIO: Joi.number().min(1).max(9).default(8),
  UPLOAD_MAX_MB_IDENTITY_DOCUMENT: Joi.number().min(1).max(9).default(5),
  SEQ_ENABLED: Joi.boolean().default(false),
  SEQ_URL: Joi.string().when('SEQ_ENABLED', {
    is: true,
    then: Joi.string().uri(),
  }),

  // H-01: DSN de GlitchTip (mismo protocolo que Sentry, @sentry/nestjs). Opcional a propósito — si
  // falta, el SDK queda desactivado y la app arranca igual (ver observability/services/sentry-reporter.service.ts).
  GLITCHTIP_DSN: Joi.string().uri().allow('').optional(),

  DATABASE_URL: Joi.string().required(),
  DATABASE_CONNECTION_STRING: Joi.string().optional(),
  AUDIT_SECRET_PEPPER: Joi.string().required(),

  MONGODB_URI: Joi.string().required(),
  MONGODB_MAX_POOL_SIZE: Joi.number().integer().default(10),

  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().integer().required(),
  REDIS_PASSWORD: Joi.string().allow('').optional(),
  REDIS_DB: Joi.number().integer().default(0),

  EMAIL_HOST: Joi.string().optional(),
  EMAIL_PORT: Joi.number().optional(),
  EMAIL_USER: Joi.string().optional(),
  EMAIL_PASSWORD: Joi.string().optional(),
  // STARTTLS obligatorio al enviar. Sin valor: apagado en local/test, prendido en el resto.
  EMAIL_REQUIRE_TLS: Joi.boolean().truthy('1').falsy('0').empty('').optional(),
  // Remitente de los correos; sin `.email()` porque admite formatos que no lo son.
  EMAIL_DIR: Joi.string().optional(),

  S3_ACCESS_KEY_ID: Joi.string().optional(),
  S3_SECRET_ACCESS_KEY: Joi.string().optional(),
  S3_BUCKET_NAME: Joi.string().optional(),
  S3_REGION: Joi.string().optional(),
  // Solo para proveedores S3-compatibles (MinIO, R2).
  S3_ENDPOINT: Joi.string().uri().optional(),
  S3_FORCE_PATH_STYLE: Joi.boolean().default(false),
  S3_MAX_CONCURRENCY: Joi.number().integer().default(5),
  S3_RETRY_ATTEMPTS: Joi.number().integer().default(0),
  S3_RETRY_DELAY_MS: Joi.number().integer().default(250),
  S3_PRESIGNED_URL_EXPIRES_IN: Joi.number().integer().default(300),

  GOOGLE_MAPS_API_KEY: Joi.string().optional(),
  DEFAULT_RADIUS_KM: Joi.number().integer().default(10),
  MAX_RADIUS_KM: Joi.number().integer().default(50),
  // Semilla de la ofuscación de posiciones publicadas. Sin valor se deriva de la clave JWT.
  LOCATION_OBFUSCATION_SECRET: Joi.string().optional(),
  // Almacenamiento de ubicación (ver openspec/decisions.md).
  LOCATION_LIVE_TTL_SEC: Joi.number().integer().min(1).default(300),
  LOCATION_HISTORY_RETENTION_DAYS: Joi.number().integer().min(1).default(90),
  LOCATION_HISTORY_MIN_INTERVAL_SEC: Joi.number().integer().min(1).default(30),
  LOCATION_DB_WRITE_INTERVAL_SEC: Joi.number().integer().min(1).default(60),

  // Socket `/locations` y tickets de realtime.
  REALTIME_TICKET_TTL_SEC: Joi.number().integer().min(10).max(300).default(60),
  WS_LOCATION_MIN_INTERVAL_MS: Joi.number().integer().min(0).default(3000),
  WS_APPROX_BROADCAST_INTERVAL_MS: Joi.number().integer().min(0).default(15000),
  WS_SUBSCRIBER_RECHECK_MS: Joi.number().integer().min(0).default(30000),

  FIREBASE_PROJECT_ID: Joi.string().optional(),
  FIREBASE_PRIVATE_KEY: Joi.string().optional(),
  FIREBASE_CLIENT_EMAIL: Joi.string().optional(),

  VAPID_PUBLIC_KEY: Joi.string().optional(),
  VAPID_PRIVATE_KEY: Joi.string().optional(),
  VAPID_SUBJECT: Joi.string().optional(),

  STRIPE_SECRET_KEY: Joi.string().optional(),
  STRIPE_WEBHOOK_SECRET: Joi.string().optional(),
  PAYMENT_CURRENCY: Joi.string().default('PYG'),
  PAYMENT_MIN_AMOUNT: Joi.number().integer().default(10000),
  PAYMENT_MAX_AMOUNT: Joi.number().integer().default(1000000),

  TWILIO_ACCOUNT_SID: Joi.string().optional(),
  TWILIO_AUTH_TOKEN: Joi.string().optional(),
  TWILIO_PHONE_NUMBER: Joi.string().optional(),

  // Pasarela de pagos (ver modules/payment-gateway). Sin proveedor el checkout responde 503.
  PAYMENT_GATEWAY_PROVIDER: Joi.string()
    .valid('dinelco', 'fake')
    .insensitive()
    .optional(),
  PAYMENT_GATEWAY_CALLBACK_URL: Joi.string().uri().optional(),
  PAYMENT_GATEWAY_TARGET_ORIGIN: Joi.string().optional(),
  PAYMENT_GATEWAY_TIMEOUT_MS: Joi.number().integer().min(1).default(10000),
  PAYMENT_RECONCILE_ENABLED: Joi.boolean().default(true),
  PAYMENT_GATEWAY_FAKE_PROFILE: Joi.string()
    .valid('dinelco', 'permissive')
    .default('dinelco'),
  DINELCO_CHECKOUT_BASE_URL: Joi.string().uri().optional(),
  DINELCO_CHECKOUT_API_KEY: Joi.string().optional(),
  DINELCO_MERCHANT_CODE: Joi.string().optional(),
  DINELCO_BRANCH_CODE: Joi.string().optional(),
  DINELCO_CHECKOUT_FORM_ACTION: Joi.string().uri().optional(),
  DINELCO_CHECKOUT_ORIGIN: Joi.string().uri().optional(),

  PROGRESS_LOG_MAX_IMAGES_PER_ENTRY: Joi.number().integer().min(1).default(6),
  PROGRESS_LOG_EDIT_WINDOW_MINUTES: Joi.number().integer().min(1).default(15),
  PROGRESS_LOG_REQUIRE_NOTE_OR_IMAGE: Joi.boolean().default(true),

  ACCOUNT_DELETION_GRACE_PERIOD_DAYS: Joi.number().integer().min(1).default(14),

  NOTIFICATIONS_MAX_RETRY_ATTEMPTS: Joi.number().integer().min(1).default(3),

  // Exige el deslinde de contenido de usuario (USER_CONTENT_LIABILITY_DISCLAIMER) al crear
  // servicios y calificaciones. Por defecto activo; `false` lo desactiva sin tocar código.
  CONSENT_USER_CONTENT_LIABILITY_REQUIRED: Joi.boolean().default(true),
});
