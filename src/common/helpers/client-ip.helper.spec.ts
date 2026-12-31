/**
 * Suite: resolución de la IP del cliente detrás del proxy y del BFF web
 * Casos: CP-BE-SEC-IP-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: ninguna (verificador de tokens simulado)
 */
import { Request, Response } from 'express';
import {
  CLIENT_IP_HEADER,
  createClientIpMiddleware,
  getClientIp,
  resolveTrustProxy,
} from './client-ip.helper';
import { CLIENT_TOKEN_HEADER } from '@modules/auth/client/client-auth.constants';

const mockVerify = jest.fn();

const run = async (headers: Record<string, string>): Promise<Request> => {
  const req = {
    ip: '10.0.0.1',
    headers: { ...headers },
    rawHeaders: Object.entries(headers).flat(),
  } as unknown as Request;
  await new Promise<void>((resolve) =>
    createClientIpMiddleware(mockVerify)(req, {} as Response, () => resolve()),
  );
  return req;
};

const withScopes = (...scopes: string[]) =>
  mockVerify.mockResolvedValue({ id: 'cl_bff', kind: 'confidential', scopes });

describe('client-ip.helper', () => {
  afterEach(() => jest.clearAllMocks());

  describe('createClientIpMiddleware', () => {
    it.each<[string, Record<string, string>]>([
      ['en su header propio', { [CLIENT_TOKEN_HEADER]: 't' }],
      ['en Authorization', { authorization: 'Bearer t' }],
    ])(
      'debe usar la IP reenviada con un token con ip.forward %s',
      async (_case, token) => {
        withScopes('tekoapp:ip.forward');

        const req = await run({
          ...token,
          [CLIENT_IP_HEADER]: '203.0.113.7',
        });

        expect(getClientIp(req)).toBe('203.0.113.7');
        expect(mockVerify).toHaveBeenCalledWith('t');
      },
    );

    it('debe preferir el header propio sobre el token del usuario', async () => {
      withScopes('tekoapp:ip.forward');

      await run({
        authorization: 'Bearer usuario',
        [CLIENT_TOKEN_HEADER]: 'maquina',
        [CLIENT_IP_HEADER]: '203.0.113.7',
      });

      expect(mockVerify).toHaveBeenCalledWith('maquina');
    });

    it('debe quedarse con req.ip si el token no tiene ip.forward', async () => {
      withScopes('tekoapp:auth.public');

      const req = await run({
        [CLIENT_TOKEN_HEADER]: 't',
        [CLIENT_IP_HEADER]: '203.0.113.7',
      });

      expect(getClientIp(req)).toBe('10.0.0.1');
    });

    it('debe quedarse con req.ip si el token no se puede verificar', async () => {
      mockVerify.mockRejectedValue(new Error('inválido'));

      const req = await run({
        [CLIENT_TOKEN_HEADER]: 't',
        [CLIENT_IP_HEADER]: '203.0.113.7',
      });

      expect(getClientIp(req)).toBe('10.0.0.1');
    });

    it.each<[string, Record<string, string>]>([
      ['no llega token', { [CLIENT_IP_HEADER]: '203.0.113.7' }],
      [
        'la IP no es válida',
        { [CLIENT_TOKEN_HEADER]: 't', [CLIENT_IP_HEADER]: 'no-es-ip' },
      ],
      [
        'llega una lista de IPs',
        {
          [CLIENT_TOKEN_HEADER]: 't',
          [CLIENT_IP_HEADER]: '203.0.113.7, 1.1.1.1',
        },
      ],
      ['no se reenvía IP', { [CLIENT_TOKEN_HEADER]: 't' }],
    ])('no debe ni verificar si %s', async (_case, headers) => {
      const req = await run(headers);

      expect(getClientIp(req)).toBe('10.0.0.1');
      expect(mockVerify).not.toHaveBeenCalled();
    });

    it('debe quitar los headers reenviados antes de seguir', async () => {
      const req = await run({
        [CLIENT_TOKEN_HEADER]: 't',
        [CLIENT_IP_HEADER]: 'x',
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
