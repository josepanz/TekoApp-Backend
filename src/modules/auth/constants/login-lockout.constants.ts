/** Código máquina-legible de la respuesta 429 cuando el login está bloqueado temporalmente. */
export const ACCOUNT_TEMPORARILY_LOCKED_CODE = 'ACCOUNT_TEMPORARILY_LOCKED';

/** Fallos consecutivos que disparan un bloqueo temporal del login. */
export const LOGIN_LOCKOUT_THRESHOLD = 4;

/** Duración del primer bloqueo (5 min); se duplica en cada bloqueo sucesivo. */
export const LOGIN_LOCKOUT_BASE_MS = 5 * 60 * 1000;

/** Tope de duración de un bloqueo (24 h). */
export const LOGIN_LOCKOUT_MAX_MS = 24 * 60 * 60 * 1000;

/** Contador en Redis de los intentos de correos sin credencial. */
export const LOGIN_ATTEMPTS_KEY_PREFIX = 'login-attempts:';

/** Sin fallos nuevos en este plazo, el contador de un correo sin credencial se descarta. */
export const LOGIN_ATTEMPTS_TTL_SECONDS = 30 * 24 * 60 * 60;
