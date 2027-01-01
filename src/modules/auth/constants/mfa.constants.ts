/** Emisor y etiqueta que muestra la app autenticadora. */
export const MFA_ISSUER = 'TekoApp';

export const TOTP_DIGITS = 6;
export const TOTP_STEP_SECONDS = 30;
/** Pasos aceptados antes y después del actual (desfase de reloj). */
export const TOTP_WINDOW_STEPS = 1;
/** 160 bits, el tamaño recomendado para HMAC-SHA1. */
export const TOTP_SECRET_BYTES = 20;

export const RECOVERY_CODE_COUNT = 10;
/** Caracteres base32 por código (50 bits), mostrados como `xxxxx-xxxxx`. */
export const RECOVERY_CODE_LENGTH = 10;

export const MFA_CHALLENGE_TTL_SECONDS = 5 * 60;
export const MFA_CHALLENGE_ATTEMPTS = 5;
export const MFA_CHALLENGE_KEY_PREFIX = 'mfa:challenge:';
export const MFA_USER_CHALLENGE_KEY_PREFIX = 'mfa:user-challenge:';

/** Fallos al administrar el MFA propio antes de responder 429. */
export const MFA_MANAGE_MAX_FAILURES = 5;
export const MFA_MANAGE_WINDOW_SECONDS = 15 * 60;
export const MFA_MANAGE_KEY_PREFIX = 'mfa:failures:';

export const MFA_UNAVAILABLE_CODE = 'MFA_UNAVAILABLE';
export const MFA_INVALID_CODE = 'MFA_INVALID_CODE';
export const MFA_CHALLENGE_EXPIRED_CODE = 'MFA_CHALLENGE_EXPIRED';
export const MFA_ALREADY_ENABLED_CODE = 'MFA_ALREADY_ENABLED';
export const MFA_NOT_PENDING_CODE = 'MFA_NOT_PENDING';
export const MFA_NOT_ENABLED_CODE = 'MFA_NOT_ENABLED';
export const MFA_INVALID_CREDENTIALS_CODE = 'MFA_INVALID_CREDENTIALS';
export const MFA_TOO_MANY_ATTEMPTS_CODE = 'MFA_TOO_MANY_ATTEMPTS';
