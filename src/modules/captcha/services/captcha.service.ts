import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';

import { APP_CONFIG } from '@core/config/config-loader';
import {
  CAPTCHA_ACTIONS,
  CAPTCHA_TOKEN_MAX_LENGTH,
  CaptchaActionName,
  CaptchaMode,
  CaptchaResult,
} from '@modules/captcha/constants/captcha.constants';

/** Códigos que señalan un fallo nuestro o del verificador, no un token malo del usuario. */
const SERVER_SIDE_ERRORS = [
  'missing-input-secret',
  'invalid-input-secret',
  'internal-error',
];

const unavailable = (reason: string): CaptchaResult => ({
  status: 'unavailable',
  reason,
});
const invalid = (reason: string): CaptchaResult => ({
  status: 'invalid',
  reason,
});

interface SiteverifyResponse {
  success: boolean;
  hostname?: unknown;
  action?: unknown;
  'error-codes'?: unknown;
}

const isSiteverifyResponse = (body: unknown): body is SiteverifyResponse =>
  typeof body === 'object' &&
  body !== null &&
  'success' in body &&
  typeof body.success === 'boolean';

/** Verifica tokens contra un `siteverify` compatible con Turnstile (el de guardian). */
@Injectable()
export class CaptchaService {
  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<typeof APP_CONFIG>,
  ) {}

  /** Modo que rige una acción: el propio si lo tiene, si no el de los formularios de cuenta. */
  modeFor(action: CaptchaActionName): CaptchaMode {
    const { mode, actionModes } = this.config.captcha;
    return action === 'payment' || action === 'service_create'
      ? actionModes[action]
      : mode;
  }

  publicConfig() {
    const { mode, actionModes, siteKey, issuer } = this.config.captcha;
    const off = [mode, ...Object.values(actionModes)].every(
      (value) => value === 'off',
    );
    return {
      mode,
      actionModes,
      siteKey: off ? null : siteKey,
      issuer: off ? null : issuer,
      actions: CAPTCHA_ACTIONS,
    };
  }

  /** Nunca lanza: el llamador decide qué hacer con cada resultado según el modo. */
  async verify(input: {
    token: unknown;
    action: CaptchaActionName;
    remoteIp?: string;
  }): Promise<CaptchaResult> {
    const { siteverifyUrl, secret, timeoutMs } = this.config.captcha;
    const token = typeof input.token === 'string' ? input.token.trim() : '';
    if (!token) return invalid('missing-token');
    if (token.length > CAPTCHA_TOKEN_MAX_LENGTH) return invalid('long-token');

    try {
      const response = await fetch(siteverifyUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          secret,
          response: token,
          remoteip: input.remoteIp,
        }),
        // Una redirección reenviaría el secreto a otro destino.
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) return unavailable(`http-${response.status}`);

      const body: unknown = await response.json();
      if (!isSiteverifyResponse(body)) return unavailable('bad-response');
      return this.evaluate(body, CAPTCHA_ACTIONS[input.action]);
    } catch (error) {
      // `AbortSignal.timeout` lanza un DOMException: se distingue por nombre, no por clase.
      const timedOut = (error as { name?: unknown })?.name === 'TimeoutError';
      return unavailable(timedOut ? 'timeout' : 'request-failed');
    }
  }

  private evaluate(
    body: SiteverifyResponse,
    expectedAction: string,
  ): CaptchaResult {
    if (!body.success) {
      const codes = Array.isArray(body['error-codes'])
        ? body['error-codes'].map(String)
        : [];
      const serverSide = codes.find((code) =>
        SERVER_SIDE_ERRORS.includes(code),
      );
      if (serverSide) return unavailable(serverSide);
      return invalid(codes.join(',') || 'rejected');
    }

    if (body.action && body.action !== expectedAction) {
      return invalid('action-mismatch');
    }

    const { allowedHostnames } = this.config.captcha;
    const hostname =
      typeof body.hostname === 'string' ? body.hostname.toLowerCase() : '';
    if (allowedHostnames.length && !allowedHostnames.includes(hostname)) {
      return invalid('hostname-mismatch');
    }
    return { status: 'ok' };
  }
}
