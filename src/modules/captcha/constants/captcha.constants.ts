export type CaptchaMode = 'off' | 'shadow' | 'enforce';

/** Acción que cada ruta protegida espera; el cliente pide el token con la misma. */
export const CAPTCHA_ACTIONS = {
  login: 'login',
  register: 'register',
  reset: 'reset',
  email: 'email',
  payment: 'payment',
  service_create: 'service_create',
} as const;

export type CaptchaActionName = keyof typeof CAPTCHA_ACTIONS;

export const CAPTCHA_TOKEN_HEADER = 'x-captcha-token';
export const CAPTCHA_TOKEN_MAX_LENGTH = 4096;
export const CAPTCHA_REQUIRED_CODE = 'CAPTCHA_REQUIRED';
export const CAPTCHA_UNAVAILABLE_CODE = 'CAPTCHA_UNAVAILABLE';

/** Acciones de usuarios con sesión: cada una tiene su modo, independiente de `CAPTCHA_MODE`. */
export type CaptchaScopedAction = 'payment' | 'service_create';

export interface CaptchaConfig {
  /** Modo de los formularios de cuenta (login, registro, correos). */
  mode: CaptchaMode;
  actionModes: Record<CaptchaScopedAction, CaptchaMode>;
  siteverifyUrl: string;
  secret: string;
  siteKey: string;
  issuer: string;
  /** En minúsculas. Vacía: no se comprueba el hostname. */
  allowedHostnames: string[];
  timeoutMs: number;
}

export type CaptchaResult =
  { status: 'ok' } | { status: 'invalid' | 'unavailable'; reason: string };
