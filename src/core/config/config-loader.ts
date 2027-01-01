// src/config/config-loader.ts
import { registerAs } from '@nestjs/config';
import * as path from 'path';
import { AiDisclosureEntityType } from '@prisma/client';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pkg = require(path.join(process.cwd(), 'package.json')) as {
  name?: string;
  description?: string;
  version?: string;
};

/**
 * Modo de las acciones con sesión (`shadow` si no se declara). Sin las claves del captcha no hay
 * nada que verificar, así que quedan apagadas; `enforce` sin claves lo rechaza el schema.
 */
const scopedCaptchaMode = (
  value: string | undefined,
): 'off' | 'shadow' | 'enforce' => {
  const configured = [
    process.env.CAPTCHA_SITEVERIFY_URL,
    process.env.CAPTCHA_SECRET,
    process.env.CAPTCHA_SITE_KEY,
    process.env.CAPTCHA_ISSUER,
  ].every(Boolean);
  if (!configured) return 'off';
  return (value || 'shadow') as 'off' | 'shadow' | 'enforce';
};

export const APP_CONFIG = registerAs('config', () => {
  return {
    env: process.env.NODE_ENV,
    baseUrl: process.env.BASE_URL,
    // Origen de la web: destino de los links de los correos (BASE_URL es la URL de esta API).
    frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:3001').replace(
      /\/+$/,
      '',
    ),
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') ?? [],
    apiconfig: {
      port: Number(process.env.PORT),
    },
    logger: {
      seqUrl: process.env.SEQ_URL,
      seqEnabled: process.env.SEQ_ENABLED === 'true',
    },
    // H-01: GlitchTip (implementa el protocolo de Sentry). `glitchtipDsn` queda `undefined` si la
    // env var no está seteada o viene vacía — ese es el estado normal hoy, sin cuenta creada
    // todavía. `SentryReporterService` no inicializa el SDK sin este valor.
    observability: {
      glitchtipDsn: process.env.GLITCHTIP_DSN || undefined,
    },
    project: {
      name: process.env.PROJECT_NAME ?? pkg?.name,
      description: process.env.PROJECT_DESCRIPTION ?? pkg?.description,
      version: pkg?.version ?? '1',
    },
    authentication: {
      privateKey: process.env.JWT_PRIVATE_KEY?.replace(/\\n/g, '\n') ?? '',
      publicKey: process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') ?? '',
      accessTokenExpires: process.env.ACCESS_TOKEN_EXPIRES ?? '15m',
      // Vigencia de cada link de correo.
      linkTtl: {
        emailVerification: process.env.LINK_TTL_EMAIL_VERIFICATION ?? '24h',
        passwordReset: process.env.LINK_TTL_PASSWORD_RESET ?? '1h',
        passwordCreate: process.env.LINK_TTL_PASSWORD_CREATE ?? '24h',
      },
      // Formato por defecto de los links de un solo uso: 'jwt' u 'opaque' (más corto, para SMS).
      linkTokenFormat:
        process.env.LINK_TOKEN_FORMAT === 'opaque'
          ? ('opaque' as const)
          : ('jwt' as const),
      refreshTokenExpires: process.env.REFRESH_TOKEN_EXPIRES ?? '7d',
      shortRefreshTokenExpires:
        process.env.REFRESH_TOKEN_SHORT_EXPIRES ?? '12h',
      refreshReuseGraceSeconds: Number(
        process.env.REFRESH_REUSE_GRACE_SECONDS || 30,
      ),
      // AES-256 del secreto TOTP; `undefined` = MFA no disponible.
      mfaEncryptionKey: process.env.MFA_ENCRYPTION_KEY || undefined,
      // Claves ya rotadas: solo descifran. Ver README, "Rotación de la clave de MFA".
      mfaPreviousEncryptionKeys: (
        process.env.MFA_ENCRYPTION_KEYS_PREVIOUS ?? ''
      )
        .split(',')
        .map((key) => key.trim())
        .filter(Boolean),
      // 0 (o sin setear) = expiración indefinida.
      passwordExpirationDays: process.env.PASSWORD_EXPIRATION_DAYS
        ? parseInt(process.env.PASSWORD_EXPIRATION_DAYS)
        : 0,
      passwordHistoryLimit: process.env.PASSWORD_HISTORY_LIMIT
        ? parseInt(process.env.PASSWORD_HISTORY_LIMIT)
        : 5,
    },
    // Captcha de las rutas públicas de cuenta. El schema ya rechazó otros valores de modo.
    captcha: {
      mode: (process.env.CAPTCHA_MODE || 'off') as 'off' | 'shadow' | 'enforce',
      actionModes: {
        payment: scopedCaptchaMode(process.env.CAPTCHA_PAYMENT_MODE),
        service_create: scopedCaptchaMode(
          process.env.CAPTCHA_SERVICE_CREATE_MODE,
        ),
      },
      siteverifyUrl: process.env.CAPTCHA_SITEVERIFY_URL ?? '',
      secret: process.env.CAPTCHA_SECRET ?? '',
      siteKey: process.env.CAPTCHA_SITE_KEY ?? '',
      issuer: (process.env.CAPTCHA_ISSUER ?? '').replace(/\/+$/, ''),
      allowedHostnames: (process.env.CAPTCHA_ALLOWED_HOSTNAMES ?? '')
        .split(',')
        .map((hostname) => hostname.trim().toLowerCase())
        .filter(Boolean),
      timeoutMs: Number(process.env.CAPTCHA_TIMEOUT_MS || 3000),
    },
    // Autenticación de las rutas `/admin/*` (ver openspec/decisions.md). Sin `GUARDIAN_ISSUER` el
    // emisor externo queda apagado.
    adminAuth: {
      guardian: {
        issuer: process.env.GUARDIAN_ISSUER || undefined,
        jwksUri: process.env.GUARDIAN_JWKS_URI || undefined,
        tenantId: process.env.GUARDIAN_TENANT_ID || undefined,
        audience: process.env.GUARDIAN_AUDIENCE || 'urn:tekoapp:admin',
        minAcr: process.env.GUARDIAN_MIN_ACR || 'urn:guardian:acr:2',
        // Servicios que pueden canjear tokens de staff (`act.sub`); vacío = ninguno.
        trustedActors: (process.env.TRUSTED_ADMIN_ACTORS ?? '')
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      },
      // Transición: acepta en `/admin/*` el JWT propio de un usuario con permisos de staff.
      // Mismos valores que acepta el schema: `true/false/1/0`, sin distinguir mayúsculas.
      legacyStaffTokens: !['false', '0'].includes(
        process.env.ADMIN_LEGACY_STAFF_TOKENS?.toLowerCase() ?? '',
      ),
    },
    // Aplicaciones que llaman a las rutas previas a la sesión (ver modules/auth/client).
    clientAuth: {
      issuer: process.env.GUARDIAN_ISSUER || undefined,
      jwksUri: process.env.GUARDIAN_JWKS_URI || undefined,
      tenantId: process.env.GUARDIAN_TENANT_ID || undefined,
      audience: process.env.GUARDIAN_API_AUDIENCE || 'urn:tekoapp:api',
      // Únicos `client_id` cuyos tokens se aceptan; vacío = ninguno.
      trustedClientIds: (process.env.TRUSTED_CLIENT_IDS ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
      publicClientIds: (process.env.PUBLIC_CLIENT_IDS ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    },
    // Reglas de email de guardian (dominios descartables, etc.) en el alta y el cambio de email.
    emailRules: {
      mode: (process.env.EMAIL_RULES_MODE || 'off') as
        'off' | 'shadow' | 'enforce',
      ruleset: process.env.EMAIL_RULES_RULESET || 'tekoapp-registro',
      issuer: (process.env.GUARDIAN_ISSUER ?? '').replace(/\/+$/, ''),
      clientId: process.env.GUARDIAN_M2M_CLIENT_ID ?? '',
      clientSecret: process.env.GUARDIAN_M2M_CLIENT_SECRET ?? '',
    },
    email: {
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT ? parseInt(process.env.EMAIL_PORT) : 25,
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASSWORD,
      dir: process.env.EMAIL_DIR,
      // STARTTLS obligatorio salvo en local/test; MailHog (e2e) no lo ofrece y lo desactiva.
      requireTls: process.env.EMAIL_REQUIRE_TLS
        ? !['false', '0'].includes(process.env.EMAIL_REQUIRE_TLS.toLowerCase())
        : !['local', 'test'].includes(process.env.NODE_ENV ?? ''),
    },
    database: {
      connectionString: process.env.DATABASE_CONNECTION_STRING,
      url: process.env.DATABASE_URL,
      auditSecretPepper: process.env.AUDIT_SECRET_PEPPER,
      // Configuración unificada para MongoDB
      mongodbUri: process.env.MONGODB_URI,
      mongodbMaxPoolSize: process.env.MONGODB_MAX_POOL_SIZE
        ? parseInt(process.env.MONGODB_MAX_POOL_SIZE)
        : 10,
    },
    redis: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT) : 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: process.env.REDIS_DB ? parseInt(process.env.REDIS_DB) : 0,
    },
    s3: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      bucketName: process.env.S3_BUCKET_NAME,
      region: process.env.S3_REGION,
      // Solo para proveedores S3-compatibles que no son AWS real (MinIO local, Cloudflare R2,
      // etc.) — sin setear, el SDK resuelve el endpoint real de AWS por `region` como siempre.
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      maxConcurrency: process.env.S3_MAX_CONCURRENCY
        ? parseInt(process.env.S3_MAX_CONCURRENCY)
        : 5,
      retryAttempts: process.env.S3_RETRY_ATTEMPTS
        ? parseInt(process.env.S3_RETRY_ATTEMPTS)
        : 0,
      retryDelayMs: process.env.S3_RETRY_DELAY_MS
        ? parseInt(process.env.S3_RETRY_DELAY_MS)
        : 250,
      // Tope de 5 minutos aunque el entorno pida más: la URL es un bearer del archivo (DEF-BE-024).
      presignedUrlExpiresInSeconds: Math.min(
        process.env.S3_PRESIGNED_URL_EXPIRES_IN
          ? parseInt(process.env.S3_PRESIGNED_URL_EXPIRES_IN)
          : 300,
        300,
      ),
    },
    geolocation: {
      googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
      defaultRadiusKm: process.env.DEFAULT_RADIUS_KM
        ? parseInt(process.env.DEFAULT_RADIUS_KM)
        : 10,
      maxRadiusKm: process.env.MAX_RADIUS_KM
        ? parseInt(process.env.MAX_RADIUS_KM)
        : 50,
      // Posición viva (Redis): sin señal en este lapso, deja de publicarse.
      locationLiveTtlSec: parseInt(process.env.LOCATION_LIVE_TTL_SEC || '300'),
      // Histórico (Mongo time-series): retención y muestreo por profesional.
      locationHistoryRetentionDays: parseInt(
        process.env.LOCATION_HISTORY_RETENTION_DAYS || '90',
      ),
      locationHistoryMinIntervalSec: parseInt(
        process.env.LOCATION_HISTORY_MIN_INTERVAL_SEC || '30',
      ),
      // Última posición durable (Postgres): como mucho una escritura por intervalo.
      locationDbWriteIntervalSec: parseInt(
        process.env.LOCATION_DB_WRITE_INTERVAL_SEC || '60',
      ),
    },
    // Socket `/locations` y tickets de realtime (ver openspec/decisions.md).
    realtime: {
      ticketTtlSec: parseInt(process.env.REALTIME_TICKET_TTL_SEC || '60'),
      locationMinIntervalMs: parseInt(
        process.env.WS_LOCATION_MIN_INTERVAL_MS || '3000',
      ),
      approxBroadcastIntervalMs: parseInt(
        process.env.WS_APPROX_BROADCAST_INTERVAL_MS || '15000',
      ),
      subscriberRecheckMs: parseInt(
        process.env.WS_SUBSCRIBER_RECHECK_MS || '30000',
      ),
    },
    firebase: {
      projectId: process.env.FIREBASE_PROJECT_ID,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') ?? '',
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    },
    webPush: {
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
      vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? '',
      vapidSubject: process.env.VAPID_SUBJECT ?? '',
    },
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
      currency: process.env.PAYMENT_CURRENCY ?? 'PYG',
      minAmount: process.env.PAYMENT_MIN_AMOUNT
        ? parseInt(process.env.PAYMENT_MIN_AMOUNT)
        : 10000,
      maxAmount: process.env.PAYMENT_MAX_AMOUNT
        ? parseInt(process.env.PAYMENT_MAX_AMOUNT)
        : 1000000,
    },
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      authToken: process.env.TWILIO_AUTH_TOKEN,
      phoneNumber: process.env.TWILIO_PHONE_NUMBER,
    },
    // Qué tipos de contenido admiten auto-declaración de IA por parte del usuario dueño — agregar
    // un tipo nuevo acá es config, no código (ver openspec/specs/ai-content-disclosure.md). Lista
    // fija (no viene de env var): son valores de negocio, no secretos de infraestructura.
    aiDisclosure: {
      userDeclarableTypes: [
        AiDisclosureEntityType.SERVICE_DESCRIPTION,
        AiDisclosureEntityType.PROFESSIONAL_DESCRIPTION,
      ] as AiDisclosureEntityType[],
    },
    progressLog: {
      maxImagesPerEntry: process.env.PROGRESS_LOG_MAX_IMAGES_PER_ENTRY
        ? parseInt(process.env.PROGRESS_LOG_MAX_IMAGES_PER_ENTRY)
        : 6,
      editWindowMinutes: process.env.PROGRESS_LOG_EDIT_WINDOW_MINUTES
        ? parseInt(process.env.PROGRESS_LOG_EDIT_WINDOW_MINUTES)
        : 15,
      requireNoteOrImage:
        process.env.PROGRESS_LOG_REQUIRE_NOTE_OR_IMAGE !== 'false',
    },
    accountDeletion: {
      // Ventana de gracia (I-01): días entre pedir el borrado y la anonimización efectiva.
      // Propuesta sin medir, no un número legal obligatorio — ver
      // openspec/changes/platform-hardening-2026-09/I-01-account-deletion.md.
      gracePeriodDays: process.env.ACCOUNT_DELETION_GRACE_PERIOD_DAYS
        ? parseInt(process.env.ACCOUNT_DELETION_GRACE_PERIOD_DAYS)
        : 14,
    },
    consents: {
      // Decisión de José (2026-12-21): el deslinde de contenido de usuario se exige por defecto
      // (`403 CONSENT_REQUIRED` al crear servicios y calificaciones). Desactivable con
      // `CONSENT_USER_CONTENT_LIABILITY_REQUIRED=false`. No se usa una tabla editable por admin:
      // no existe una tabla genérica de parámetros del sistema (`TipConfig`/`TaxConfig` son
      // específicas de dominio) y esto es un interruptor de despliegue, no un dato de negocio.
      userContentLiabilityRequired:
        process.env.CONSENT_USER_CONTENT_LIABILITY_REQUIRED !== 'false',
    },
    notifications: {
      // Tarea 5 (I-05, platform-hardening-2026-09): reintentos del job `send-notification` de
      // la cola `notifications` — decisión de José, "hasta N, 3 por defecto, configurable".
      // Se pasa como `attempts` al encolar (`NotificationsService.create`/`createBulk`), no en
      // `defaultJobOptions` de `BullModule.registerQueue`, porque ese registro es síncrono y
      // este valor viene de `APP_CONFIG` (inyectado, no `process.env` directo fuera de acá).
      maxRetryAttempts: process.env.NOTIFICATIONS_MAX_RETRY_ATTEMPTS
        ? parseInt(process.env.NOTIFICATIONS_MAX_RETRY_ATTEMPTS)
        : 3,
    },
  };
});

export type AppConfigType = typeof APP_CONFIG;
