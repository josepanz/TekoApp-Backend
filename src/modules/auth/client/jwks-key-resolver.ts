import { Logger } from '@nestjs/common';
import {
  createLocalJWKSet,
  errors,
  JSONWebKeySet,
  JWTVerifyGetKey,
} from 'jose';

/** No se pudieron obtener las claves del emisor: no dice nada sobre el token. */
export class JwksUnavailableError extends Error {}

export interface IJwksResolverOptions {
  /** Antigüedad a partir de la cual se intenta refrescar. */
  maxAgeMs?: number;
  /** Antigüedad máxima de claves que se siguen usando si el emisor no responde. */
  maxStaleMs?: number;
  /** Espera mínima entre intentos de descarga. */
  cooldownMs?: number;
  timeoutMs?: number;
  now?: () => number;
}

/**
 * JWKS cacheado en memoria que sigue sirviendo las claves conocidas si el emisor está dormido o
 * caído (guardian en plan gratuito). No hay llamada por petición: solo se descarga al vencer la
 * caché o ante un `kid` desconocido.
 */
export function createJwksKeyResolver(
  uri: string,
  options: IJwksResolverOptions = {},
): JWTVerifyGetKey {
  const {
    maxAgeMs = 10 * 60 * 1000,
    maxStaleMs = 24 * 60 * 60 * 1000,
    cooldownMs = 30_000,
    timeoutMs = 5000,
    now = Date.now,
  } = options;
  const logger = new Logger('JwksKeyResolver');

  let keys: JWTVerifyGetKey | undefined;
  let fetchedAt = 0;
  let attemptedAt = Number.NEGATIVE_INFINITY;
  let inFlight: Promise<void> | undefined;

  const download = async (): Promise<void> => {
    attemptedAt = now();
    try {
      const response = await fetch(uri, {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      keys = createLocalJWKSet((await response.json()) as JSONWebKeySet);
      fetchedAt = now();
    } catch (error) {
      logger.warn(`No se pudo descargar el JWKS: ${String(error)}`);
    }
  };

  const refresh = (): Promise<void> => {
    inFlight ??= download().finally(() => {
      inFlight = undefined;
    });
    return inFlight;
  };

  const cooledDown = (): boolean => now() - attemptedAt >= cooldownMs;

  return async (header, token) => {
    // Sin claves se reintenta siempre; con claves vencidas, como mucho una vez por `cooldownMs`.
    if (!keys || (now() - fetchedAt >= maxAgeMs && cooledDown())) {
      await refresh();
    }
    if (!keys || now() - fetchedAt >= maxStaleMs) {
      throw new JwksUnavailableError('JWKS no disponible');
    }
    try {
      return await keys(header, token);
    } catch (error) {
      if (!(error instanceof errors.JWKSNoMatchingKey) || !cooledDown()) {
        throw error;
      }
      const previous = fetchedAt;
      await refresh();
      // Sin poder refrescar no se sabe si la clave es nueva o falsa.
      if (fetchedAt === previous) {
        throw new JwksUnavailableError('JWKS no disponible');
      }
      return keys(header, token);
    }
  };
}
