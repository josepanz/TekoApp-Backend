/**
 * Redacción centralizada de datos sensibles para TODO lo que sale del proceso hacia logs, Seq o
 * GlitchTip (OBS-W4-04). Cualquier punto que registre un body, una query string, una URL, un
 * header o un mensaje de error debe pasar por acá — no sanitizar a mano en cada sitio.
 *
 * Cubre: contraseñas, access/refresh tokens, tokens de reset/verificación/temporales, cabeceras
 * `Authorization`/`Cookie`/`Set-Cookie`, claves/secretos, OTP, datos de tarjeta, y cualquier cadena
 * con forma de JWT o `Bearer <algo>` aunque viaje en un campo con otro nombre.
 */

export const REDACTED = '***REDACTED***';

/** Claves (normalizadas: minúsculas, sin `_`/`-`/espacios) cuyo valor nunca se registra. */
const SENSITIVE_KEY_FRAGMENTS = [
  'password',
  'passwd',
  'token',
  'secret',
  'authorization',
  'cookie',
  'apikey',
  'privatekey',
  'credential',
  'cvv',
  'cvc',
  'cardnumber',
  'signature',
  // MFA: códigos de recuperación y URI con el secreto TOTP.
  'recoverycode',
  'otpauth',
  // Datos personales
  'phone',
  'address',
  'documentnumber',
  'birth',
  'email',
  'firstname',
  'lastname',
  'fullname',
  'username',
  'cardholder',
  // Ubicación exacta
  'latitude',
  'longitude',
];

/**
 * Claves que solo son sensibles si coinciden exactamente (evita falsos positivos). `code` a secas
 * NO est�: en esta API es un dato p�blico (c�digo de promoci�n, de idioma, de tipo de documento).
 */
const SENSITIVE_KEY_EXACT = new Set([
  'otp',
  'pin',
  'pan',
  'verificationcode',
  'smscode',
  'passcode',
  // Documento de identidad y contacto (exactas: `documentType` no es sensible)
  'document',
  'cedula',
  'ci',
  'dni',
  'ruc',
  'taxid',
  'nationalid',
  'mobile',
  'msisdn',
  // Coordenadas abreviadas e IP dentro de un body
  'lat',
  'lng',
  'lon',
  'ip',
  'ipaddress',
  'clientip',
  'remoteip',
]);

const EMAIL_PATTERN =
  /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g;
const BEARER_PATTERN = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;

const MAX_DEPTH = 8;

export function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[\s_-]/g, '');
  return (
    SENSITIVE_KEY_EXACT.has(normalized) ||
    SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment))
  );
}

/** Tapa JWTs, `Bearer/Basic xxx` y correos embebidos en un texto libre (mensajes de error, URLs…). */
export function redactString(text: string): string {
  return text
    .replace(JWT_PATTERN, REDACTED)
    .replace(BEARER_PATTERN, `$1 ${REDACTED}`)
    .replace(EMAIL_PATTERN, '$1***@$2');
}

/**
 * Correo para un mensaje de log: primera letra y dominio (`j***@dominio.com`). Alcanza para
 * diagnosticar entregas sin registrar la dirección.
 */
export function maskEmail(email: string | undefined | null): string {
  if (!email) return '-';
  const at = email.lastIndexOf('@');
  if (at <= 0) return REDACTED;
  return `${email[0]}***@${email.slice(at + 1)}`;
}

/** Copia profunda (no muta el original) con los valores sensibles reemplazados. */
export function redactSensitive(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return redactString(value);
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (depth >= MAX_DEPTH) return '[Max depth]';

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }

  const result: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    result[key] = isSensitiveKey(key)
      ? REDACTED
      : redactSensitive(inner, depth + 1);
  }
  return result;
}

const MFA_PATH = /\/auth\/(login\/mfa|mfa)(\/|\?|$)/;

/**
 * En las rutas de MFA el campo `code` del cuerpo es el TOTP (en el resto de la API es un dato
 * público, por eso no está en las claves sensibles).
 */
export function redactMfaBody(url: string | undefined, body: unknown): unknown {
  if (!url || !MFA_PATH.test(url)) return body;
  if (typeof body !== 'object' || body === null || !('code' in body)) {
    return body;
  }
  return { ...body, code: REDACTED };
}

/**
 * Tapa los valores sensibles de la query string de una URL (`?token=...&code=...`) y cualquier
 * JWT/Bearer embebido en la ruta. Devuelve la URL con la misma forma, sin lanzar nunca.
 */
export function redactUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  const queryStart = url.indexOf('?');
  if (queryStart === -1) return redactString(url);

  const path = url.slice(0, queryStart);
  const hashStart = url.indexOf('#', queryStart);
  const query = url.slice(
    queryStart + 1,
    hashStart === -1 ? undefined : hashStart,
  );
  const hash = hashStart === -1 ? '' : url.slice(hashStart);

  const redactedQuery = query
    .split('&')
    .map((pair) => {
      const separator = pair.indexOf('=');
      if (separator === -1) return redactString(pair);
      const rawKey = pair.slice(0, separator);
      let key = rawKey;
      try {
        key = decodeURIComponent(rawKey);
      } catch {
        // clave con encoding inválido: se evalúa tal cual
      }
      return isSensitiveKey(key) ? `${rawKey}=${REDACTED}` : redactString(pair);
    })
    .join('&');

  return `${redactString(path)}?${redactedQuery}${hash}`;
}

/** Cabeceras HTTP con `authorization`, `cookie`, `set-cookie` y similares tapadas. */
export function redactHeaders(
  headers: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!headers) return headers;
  return redactSensitive(headers) as Record<string, unknown>;
}
