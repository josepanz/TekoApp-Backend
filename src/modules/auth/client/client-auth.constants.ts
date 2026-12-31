/** Autenticación de la aplicación que llama (no del usuario). */
export const CLIENT_ID_HEADER = 'x-client-id';
/** Token de cliente cuando `Authorization` ya lleva el del usuario (reenvío de IP). */
export const CLIENT_TOKEN_HEADER = 'x-teko-client-token';

export const CLIENT_SCOPES = {
  /** Rutas previas a la sesión (login, registro, correos, renovación). */
  AUTH_PUBLIC: 'tekoapp:auth.public',
  /** Permite informar la IP del navegador en `X-Teko-Client-Ip`. */
  IP_FORWARD: 'tekoapp:ip.forward',
} as const;

export type ClientScope = (typeof CLIENT_SCOPES)[keyof typeof CLIENT_SCOPES];

/** `errorCode` estables de los rechazos de `ClientAuthGuard`. */
export const CLIENT_AUTH_ERROR_CODES = {
  UNAUTHORIZED: 'CLIENT_UNAUTHORIZED',
  SCOPE_MISSING: 'CLIENT_SCOPE_MISSING',
  UNAVAILABLE: 'CLIENT_AUTH_UNAVAILABLE',
} as const;
