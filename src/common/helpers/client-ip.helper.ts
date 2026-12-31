import { isIP } from 'net';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  CLIENT_SCOPES,
  CLIENT_TOKEN_HEADER,
} from '@modules/auth/client/client-auth.constants';
import { IClientPrincipal } from '@modules/auth/client/client-principal';

/** Header con el que un BFF propio reenvía la IP del navegador. */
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

const removeHeaders = (req: Request): void => {
  const names = [CLIENT_IP_HEADER, CLIENT_TOKEN_HEADER];
  names.forEach((name) => delete req.headers[name]);
  const raw = req.rawHeaders ?? [];
  for (let i = raw.length - 2; i >= 0; i -= 2) {
    if (names.includes(raw[i].toLowerCase())) raw.splice(i, 2);
  }
};

/** Token de cliente: header propio, o `Authorization` en las rutas sin usuario. */
const clientToken = (req: Request): string | undefined => {
  const own = req.headers[CLIENT_TOKEN_HEADER];
  if (typeof own === 'string') return own;
  return /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
};

/**
 * Debe montarse antes de los limitadores. La IP reenviada solo cuenta con un token de cliente
 * válido que traiga el scope `tekoapp:ip.forward`. Los headers se eliminan para que no lleguen a
 * controllers ni logs.
 */
export function createClientIpMiddleware(
  verify: (token: string) => Promise<IClientPrincipal>,
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const forwarded = req.headers[CLIENT_IP_HEADER];
    const token = clientToken(req);
    removeHeaders(req);
    req.clientIp = req.ip;
    if (typeof forwarded !== 'string' || !token || !isIP(forwarded)) {
      next();
      return;
    }
    // Un token inválido o un emisor inalcanzable solo dejan la IP de la conexión.
    void verify(token)
      .then((principal) => {
        if (principal.scopes.includes(CLIENT_SCOPES.IP_FORWARD)) {
          req.clientIp = forwarded;
        }
      })
      .catch(() => undefined)
      .finally(() => next());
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
