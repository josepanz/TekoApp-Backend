import { timingSafeEqual } from 'crypto';
import { isIP } from 'net';
import { NextFunction, Request, RequestHandler, Response } from 'express';

/** Headers que solo un BFF propio puede usar para reenviar la IP del navegador. */
export const BFF_KEY_HEADER = 'x-teko-bff-key';
export const CLIENT_IP_HEADER = 'x-teko-client-ip';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** IP del cliente ya resuelta por `createClientIpMiddleware`. */
      clientIp?: string;
    }
  }
}

const IPV4_MAPPED_PREFIX = /^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i;

/** Único punto de lectura de la IP del cliente (rate limit, logs y auditoría). */
export function getClientIp(req: {
  clientIp?: string;
  ip?: string;
}): string | undefined {
  return (req.clientIp ?? req.ip)?.replace(IPV4_MAPPED_PREFIX, '');
}

const matchesSecret = (candidate: string, secret: string): boolean => {
  const a = Buffer.from(candidate);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

/** Claves de `BFF_FORWARD_SECRET`, una por BFF, separadas por coma. */
export const parseBffSecrets = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((secret) => secret.trim())
    .filter(Boolean);

/** Compara contra todas, sin cortar en la primera que coincide. */
const matchesAnySecret = (candidate: string, secrets: string[]): boolean =>
  secrets.reduce(
    (found, secret) => matchesSecret(candidate, secret) || found,
    false,
  );

const removeHeaders = (req: Request): void => {
  delete req.headers[BFF_KEY_HEADER];
  delete req.headers[CLIENT_IP_HEADER];
  const raw = req.rawHeaders ?? [];
  for (let i = raw.length - 2; i >= 0; i -= 2) {
    const name = raw[i].toLowerCase();
    if (name === BFF_KEY_HEADER || name === CLIENT_IP_HEADER) raw.splice(i, 2);
  }
};

/**
 * Debe montarse antes de los limitadores. Sin secreto configurado el header reenviado se ignora
 * siempre. Los dos headers se eliminan para que no lleguen a controllers ni logs.
 */
export function createClientIpMiddleware(
  secret: string | undefined,
): RequestHandler {
  const secrets = parseBffSecrets(secret);
  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.headers[BFF_KEY_HEADER];
    const forwarded = req.headers[CLIENT_IP_HEADER];
    removeHeaders(req);
    req.clientIp =
      typeof key === 'string' &&
      typeof forwarded === 'string' &&
      matchesAnySecret(key, secrets) &&
      isIP(forwarded)
        ? forwarded
        : req.ip;
    next();
  };
}

/** Valor para `app.set('trust proxy', …)`: en producción hay un único salto (balanceador). */
export function resolveTrustProxy(
  nodeEnv: string | undefined,
  hops: string | number | undefined,
): number | 'loopback' {
  if (hops !== undefined && hops !== '') return Number(hops);
  return nodeEnv === 'production' ? 1 : 'loopback';
}
