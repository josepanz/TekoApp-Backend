/**
 * Suite: resolución de la IP del cliente detrás del proxy y del BFF web
 * Casos: CP-BE-SEC-IP-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: ninguna (funciones puras)
 */
import { Request, Response } from 'express';
import {
  BFF_KEY_HEADER,
  CLIENT_IP_HEADER,
  createClientIpMiddleware,
  getClientIp,
  resolveTrustProxy,
} from './client-ip.helper';

const SECRET = 's'.repeat(32);

const run = (
  secret: string | undefined,
  headers: Record<string, string>,
): Request => {
  const req = {
    ip: '10.0.0.1',
    headers: { ...headers },
    rawHeaders: Object.entries(headers).flat(),
  } as unknown as Request;
  createClientIpMiddleware(secret)(req, {} as Response, jest.fn());
  return req;
};

describe('client-ip.helper', () => {
  describe('createClientIpMiddleware', () => {
    it('debe usar la IP reenviada cuando la clave del BFF coincide', () => {
      // Arrange
      const headers = {
        [BFF_KEY_HEADER]: SECRET,
        [CLIENT_IP_HEADER]: '203.0.113.7',
      };

      // Act
      const req = run(SECRET, headers);

      // Assert
      expect(getClientIp(req)).toBe('203.0.113.7');
    });

    it.each([
      ['la primera', 'a'.repeat(32)],
      ['la segunda', 'b'.repeat(32)],
    ])('debe aceptar %s de varias claves separadas por coma', (_caso, key) => {
      const secrets = `${'a'.repeat(32)}, ${'b'.repeat(32)}`;

      const req = run(secrets, {
        [BFF_KEY_HEADER]: key,
        [CLIENT_IP_HEADER]: '203.0.113.7',
      });

      expect(getClientIp(req)).toBe('203.0.113.7');
    });

    it.each(['', ',', `${'a'.repeat(32)},${'b'.repeat(32)}`])(
      'no debe aceptar como clave %j con varias configuradas',
      (key) => {
        const req = run(`${'a'.repeat(32)},,${'b'.repeat(32)}`, {
          [BFF_KEY_HEADER]: key,
          [CLIENT_IP_HEADER]: '203.0.113.7',
        });

        expect(getClientIp(req)).toBe('10.0.0.1');
      },
    );

    it.each([
      ['la clave no coincide', SECRET, 'x'.repeat(32), '203.0.113.7'],
      ['la clave tiene otro largo', SECRET, 'corta', '203.0.113.7'],
      ['no hay secreto configurado', undefined, SECRET, '203.0.113.7'],
      ['la IP no es válida', SECRET, SECRET, 'no-es-ip'],
      ['llega una lista de IPs', SECRET, SECRET, '203.0.113.7, 1.1.1.1'],
    ])('debe quedarse con req.ip si %s', (_caso, secret, key, ip) => {
      const req = run(secret, {
        [BFF_KEY_HEADER]: key,
        [CLIENT_IP_HEADER]: ip,
      });

      expect(getClientIp(req)).toBe('10.0.0.1');
    });

    it('debe quitar ambos headers antes de seguir, coincidan o no', () => {
      const req = run(undefined, {
        [BFF_KEY_HEADER]: SECRET,
        [CLIENT_IP_HEADER]: '203.0.113.7',
        accept: '*/*',
      });

      expect(req.headers).toEqual({ accept: '*/*' });
      expect(req.rawHeaders).toEqual(['accept', '*/*']);
    });

    it('debe normalizar una IPv4 mapeada en IPv6', () => {
      expect(getClientIp({ ip: '::ffff:192.0.2.1' })).toBe('192.0.2.1');
    });
  });

  describe('resolveTrustProxy', () => {
    it('debe confiar en 1 salto por defecto en producción', () => {
      expect(resolveTrustProxy('production', undefined)).toBe(1);
    });

    it('debe confiar solo en loopback por defecto fuera de producción', () => {
      expect(resolveTrustProxy('local', undefined)).toBe('loopback');
    });

    it('debe respetar la cantidad de saltos configurada', () => {
      expect(resolveTrustProxy('production', '2')).toBe(2);
      expect(resolveTrustProxy('local', '0')).toBe(0);
    });
  });
});
