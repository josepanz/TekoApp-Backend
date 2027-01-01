/**
 * Suite: verificación del captcha contra el `siteverify`
 * Casos: CP-BE-CAP-001..008 (ver test/qa/casos/CP-CAP.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: `siteverify` falso en 127.0.0.1; nunca se llama a un servicio real
 * Trazabilidad: AUTH-1 (captcha), openspec/decisions.md
 */
import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo } from 'net';
import { Logger } from '@nestjs/common';

import { CaptchaService } from './captcha.service';
import { CaptchaConfig } from '@modules/captcha/constants/captcha.constants';

type Handler = (body: Record<string, unknown>, res: ServerResponse) => void;

const reply =
  (status: number, body: unknown): Handler =>
  (_received, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };

const ok = { success: true, hostname: 'app.example.com', action: 'login' };

describe('CaptchaService', () => {
  let server: Server;
  let url: string;
  let handler: Handler;
  let received: Record<string, unknown>[];
  let logs: string[];

  beforeAll((done) => {
    server = createServer((req: IncomingMessage, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        const body = JSON.parse(raw) as Record<string, unknown>;
        received.push(body);
        handler(body, res);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/captcha/v1/siteverify`;
      done();
    });
  });
  afterAll((done) => {
    server.closeAllConnections();
    server.close(done);
  });

  beforeEach(() => {
    received = [];
    logs = [];
    handler = reply(200, ok);
    for (const level of ['log', 'warn', 'error'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((message: unknown) => {
          logs.push(message as string);
        });
    }
  });
  afterEach(() => jest.restoreAllMocks());

  const service = (overrides: Partial<CaptchaConfig> = {}): CaptchaService =>
    new CaptchaService({
      captcha: {
        mode: 'enforce',
        actionModes: { payment: 'off', service_create: 'off' },
        siteverifyUrl: url,
        secret: 'secreto-de-prueba',
        siteKey: 'sitekey',
        issuer: 'https://auth.example.com',
        allowedHostnames: [],
        timeoutMs: 500,
        ...overrides,
      },
    } as never);

  const verify = (s = service(), token: unknown = 'token-de-prueba') =>
    s.verify({ token, action: 'login', remoteIp: '203.0.113.10' });

  // CP-BE-CAP-001
  it('acepta un token válido y manda secreto, token e IP del cliente', async () => {
    await expect(verify()).resolves.toEqual({ status: 'ok' });
    expect(received).toEqual([
      {
        secret: 'secreto-de-prueba',
        response: 'token-de-prueba',
        remoteip: '203.0.113.10',
      },
    ]);
  });

  // CP-BE-CAP-002
  it.each([undefined, '', '   ', ['a'], 'x'.repeat(4097)])(
    'rechaza sin llamar al verificador un token ausente o mal formado (%#)',
    async (token) => {
      await expect(verify(service(), token ?? null)).resolves.toMatchObject({
        status: 'invalid',
      });
      expect(received).toHaveLength(0);
    },
  );

  // CP-BE-CAP-003
  it('rechaza un token que el verificador no acepta', async () => {
    handler = reply(200, {
      success: false,
      'error-codes': ['timeout-or-duplicate'],
    });
    await expect(verify()).resolves.toEqual({
      status: 'invalid',
      reason: 'timeout-or-duplicate',
    });
  });

  // CP-BE-CAP-004
  it('rechaza una acción distinta y acepta que no venga', async () => {
    handler = reply(200, { ...ok, action: 'register' });
    await expect(verify()).resolves.toEqual({
      status: 'invalid',
      reason: 'action-mismatch',
    });
    handler = reply(200, { success: true, action: '' });
    await expect(verify()).resolves.toEqual({ status: 'ok' });
  });

  // CP-BE-CAP-005
  it('con lista de hostnames exige uno de ellos, sin distinguir mayúsculas', async () => {
    const s = service({ allowedHostnames: ['app.example.com'] });
    handler = reply(200, { ...ok, hostname: 'APP.example.com' });
    await expect(verify(s)).resolves.toEqual({ status: 'ok' });
    for (const hostname of ['otro.example.com', undefined]) {
      handler = reply(200, { ...ok, hostname });
      await expect(verify(s)).resolves.toEqual({
        status: 'invalid',
        reason: 'hostname-mismatch',
      });
    }
  });

  // CP-BE-CAP-006
  it.each([
    ['5xx', reply(500, {})],
    ['429', reply(429, {})],
    ['cuerpo ilegible', reply(200, '<html>')],
    ['cuerpo sin success', reply(200, {})],
    [
      'secreto rechazado',
      reply(200, {
        success: false,
        'error-codes': ['invalid-input-secret'],
      }),
    ],
    [
      'error interno',
      reply(200, { success: false, 'error-codes': ['internal-error'] }),
    ],
    [
      'redirección',
      ((_body, res) => {
        res.writeHead(307, { location: 'http://127.0.0.1:1/' });
        res.end();
      }) satisfies Handler,
    ],
  ])('informa no disponible ante %s', async (_name, broken) => {
    handler = broken;
    await expect(verify()).resolves.toMatchObject({ status: 'unavailable' });
  });

  // CP-BE-CAP-007
  it('corta por timeout y también si no hay quien escuche', async () => {
    handler = () => undefined;
    await expect(verify(service({ timeoutMs: 50 }))).resolves.toEqual({
      status: 'unavailable',
      reason: 'timeout',
    });
    await expect(
      verify(service({ siteverifyUrl: 'http://127.0.0.1:1/' })),
    ).resolves.toMatchObject({ status: 'unavailable' });
  });

  // CP-BE-CAP-008
  it('publica la configuración sin secretos y nula si está apagado', () => {
    const actions = {
      login: 'login',
      register: 'register',
      reset: 'reset',
      email: 'email',
      payment: 'payment',
      service_create: 'service_create',
    };
    const actionModes = { payment: 'off', service_create: 'off' };
    expect(service({ mode: 'shadow' }).publicConfig()).toEqual({
      mode: 'shadow',
      actionModes,
      siteKey: 'sitekey',
      issuer: 'https://auth.example.com',
      actions,
    });
    expect(service({ mode: 'off' }).publicConfig()).toEqual({
      mode: 'off',
      actionModes,
      siteKey: null,
      issuer: null,
      actions,
    });
  });

  // CP-BE-CAP-040
  it('cada acción con sesión usa su modo y las de cuenta el general', () => {
    const scoped = service({
      mode: 'off',
      actionModes: { payment: 'shadow', service_create: 'enforce' },
    });

    expect(scoped.modeFor('login')).toBe('off');
    expect(scoped.modeFor('payment')).toBe('shadow');
    expect(scoped.modeFor('service_create')).toBe('enforce');
    // Con una acción activa la sitekey se publica aunque las cuentas estén apagadas.
    expect(scoped.publicConfig()).toMatchObject({
      mode: 'off',
      siteKey: 'sitekey',
    });
  });
});
