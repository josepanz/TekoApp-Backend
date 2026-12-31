/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
/**
 * Suite: captcha en las rutas públicas de cuenta, en los tres modos.
 * Casos: CP-BE-CAP-020..032 (ver test/qa/casos/CP-CAP.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed. El `siteverify` es uno falso que levanta este archivo en
 *        127.0.0.1; nunca se llama a guardian ni a otro servicio remoto.
 * Trazabilidad: AUTH-1 (captcha), openspec/decisions.md
 */
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  getNonce,
  getPublicKey,
  login,
  PREFIX,
  rsaEncrypt,
  uniqueSuffix,
  unwrap,
} from './helpers/e2e-app';

const HEADER = 'X-Captcha-Token';
const STRONG_PASSWORD = 'E2e-Passw0rd!';
const ACTIONS = {
  login: 'login',
  register: 'register',
  reset: 'reset',
  email: 'email',
  payment: 'payment',
  service_create: 'service_create',
};

/**
 * `siteverify` falso. El token es `<accion>.<sufijo>`, sirve una sola vez y `bad.*` se rechaza.
 */
interface SiteverifyCall {
  secret: string;
  response: string;
  remoteip?: string;
}

interface SiteverifyStub {
  server?: Server;
  url: string;
  mode: 'ok' | 'error' | 'hang';
  calls: SiteverifyCall[];
  used: Set<string>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

const stub: SiteverifyStub = {
  url: '',
  mode: 'ok',
  calls: [],
  used: new Set<string>(),
  async start() {
    const server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        const body = JSON.parse(raw) as SiteverifyCall;
        stub.calls.push(body);
        if (stub.mode === 'hang') return;
        if (stub.mode === 'error') return void res.writeHead(500).end();
        const [action] = String(body.response).split('.');
        const success = action !== 'bad' && !stub.used.has(body.response);
        stub.used.add(body.response);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify(
            success
              ? { success, action, hostname: 'localhost', 'error-codes': [] }
              : { success, 'error-codes': ['timeout-or-duplicate'] },
          ),
        );
      });
    });
    stub.server = server;
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    stub.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/captcha/v1/siteverify`;
  },
  async stop() {
    stub.server?.closeAllConnections();
    await new Promise((done) => stub.server?.close(done));
  },
};

const token = (action: string) => `${action}.${uniqueSuffix()}`;
const newEmail = () => `captcha_${uniqueSuffix()}@e2e.tekoapp.local`;

/** Arranca la app con el captcha en `mode` y restaura el entorno al terminar. */
function appWithCaptcha(
  mode: 'off' | 'shadow' | 'enforce',
  actionMode: 'off' | 'shadow' | 'enforce' = mode,
) {
  const ctx = {} as { app: E2eApp; http: E2eApp['http']; pem: string };
  const previous: Record<string, string | undefined> = {};

  beforeAll(async () => {
    await stub.start();
    const env: Record<string, string> = {
      CAPTCHA_MODE: mode,
      CAPTCHA_PAYMENT_MODE: actionMode,
      CAPTCHA_SERVICE_CREATE_MODE: actionMode,
      CAPTCHA_SITEVERIFY_URL: stub.url,
      CAPTCHA_SECRET: 'e2e-captcha-secret',
      CAPTCHA_SITE_KEY: 'e2e-sitekey',
      CAPTCHA_ISSUER: 'http://localhost:4000',
      CAPTCHA_ALLOWED_HOSTNAMES: 'localhost',
      CAPTCHA_TIMEOUT_MS: '500',
    };
    for (const [key, value] of Object.entries(env)) {
      previous[key] = process.env[key];
      process.env[key] = value;
    }
    ctx.app = await bootApp();
    ctx.http = ctx.app.http;
    ctx.pem = await getPublicKey(ctx.http);
  });
  afterAll(async () => {
    await ctx.app?.close();
    await stub.stop();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  beforeEach(() => {
    stub.mode = 'ok';
    stub.calls.length = 0;
  });
  return ctx;
}

type Ctx = ReturnType<typeof appWithCaptcha>;

const send = (ctx: Ctx, route: string, body: object, captcha?: string) => {
  const method = route === 'auth/change-expired-password' ? 'put' : 'post';
  const req = asClient(ctx.http[method](`${PREFIX}/${route}`));
  if (captcha) req.set(HEADER, captcha);
  return req.send(body);
};

const loginBody = async (ctx: Ctx, email: string, password: string) => ({
  email,
  encryptedPassword: rsaEncrypt(
    ctx.pem,
    JSON.stringify({ password, nonce: await getNonce(ctx.http) }),
  ),
});

const loginFixture = async (ctx: Ctx, captcha?: string) =>
  send(
    ctx,
    'auth/login',
    await loginBody(ctx, FIXTURE.clienteA.email, FIXTURE.clienteA.password),
    captcha,
  );

const registration = (ctx: Ctx, email: string) => {
  const encrypted = rsaEncrypt(ctx.pem, STRONG_PASSWORD);
  return {
    firstName: 'Cap',
    lastName: 'E2e',
    email,
    phoneNumber: `+5959${Math.floor(10000000 + Math.random() * 89999999)}`,
    password: encrypted,
    confirmPassword: encrypted,
    acceptTerms: true,
  };
};

const emailRoutes = [
  ['auth/email/send-password-reset', 'reset'],
  ['auth/email/send-verification', 'email'],
  ['auth/email/send-create-password', 'email'],
] as const;

/** Cuerpo de error sin el instante ni la ruta. */
const errorShape = (res: { status: number; body: any }) => ({
  status: res.status,
  ...res.body.error,
  timestamp: undefined,
  path: undefined,
});

describe('Captcha en modo enforce (e2e real)', () => {
  const ctx = appWithCaptcha('enforce');

  // CP-BE-CAP-020
  it('publica la configuración solo a un cliente autenticado', async () => {
    const res = await asClient(
      ctx.http.get(`${PREFIX}/auth/captcha-config`),
    ).expect(200);
    expect(unwrap(res.body)).toEqual({
      mode: 'enforce',
      siteKey: 'e2e-sitekey',
      issuer: 'http://localhost:4000',
      actions: ACTIONS,
      actionModes: { payment: 'enforce', service_create: 'enforce' },
    });
    expect(JSON.stringify(res.body)).not.toContain('e2e-captcha-secret');
    await ctx.http.get(`${PREFIX}/auth/captcha-config`).expect(401);
  });

  // CP-BE-CAP-021
  it('login sin token, con token inválido o de otra acción: el mismo 403', async () => {
    const missing = await loginFixture(ctx);
    const rejected = await loginFixture(ctx, token('bad'));
    const wrongAction = await loginFixture(ctx, token('register'));
    expect(errorShape(missing)).toMatchObject({
      status: 403,
      errorCode: 'CAPTCHA_REQUIRED',
    });
    expect(errorShape(rejected)).toEqual(errorShape(missing));
    expect(errorShape(wrongAction)).toEqual(errorShape(missing));
  });

  // CP-BE-CAP-022
  it('login con token válido abre sesión y el token no se reutiliza', async () => {
    const captcha = token('login');
    const res = await loginFixture(ctx, captcha);
    expect(res.status).toBe(200);
    expect(unwrap(res.body).accessToken).toEqual(expect.any(String));
    expect(stub.calls).toEqual([
      expect.objectContaining({
        secret: 'e2e-captcha-secret',
        response: captcha,
        remoteip: expect.stringMatching(/127\.0\.0\.1|::1/),
      }),
    ]);
    expect((await loginFixture(ctx, captcha)).status).toBe(403);
  });

  // CP-BE-CAP-023
  it('sin token responde igual exista o no el correo', async () => {
    const unknown = newEmail();
    for (const [route] of emailRoutes) {
      const existing = await send(ctx, route, {
        email: FIXTURE.clienteA.email,
      });
      const missing = await send(ctx, route, { email: unknown });
      expect(existing.status).toBe(403);
      expect(errorShape(missing)).toEqual(errorShape(existing));
    }
    const existing = await send(
      ctx,
      'auth/login',
      await loginBody(ctx, FIXTURE.clienteA.email, 'Mala-Passw0rd!'),
    );
    const missing = await send(
      ctx,
      'auth/login',
      await loginBody(ctx, unknown, 'Mala-Passw0rd!'),
    );
    expect(errorShape(missing)).toEqual(errorShape(existing));
  });

  // CP-BE-CAP-024
  it.each(emailRoutes)('%s exige la acción %s', async (route, action) => {
    const body = { email: newEmail() };
    expect((await send(ctx, route, body)).status).toBe(403);
    expect((await send(ctx, route, body, token('login'))).status).toBe(403);
    expect((await send(ctx, route, body, token(action))).status).toBe(202);
  });

  // CP-BE-CAP-025
  it('registro: sin token no crea la cuenta y con token sí', async () => {
    const email = newEmail();
    const db = ctx.app.app.get(PrismaDatasource);
    const count = () => db.extended.users.count({ where: { email } });

    const blocked = await send(ctx, 'onboarding', registration(ctx, email));
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.errorCode).toBe('CAPTCHA_REQUIRED');
    expect(await count()).toBe(0);

    await send(
      ctx,
      'onboarding',
      registration(ctx, email),
      token('register'),
    ).expect(202);
    expect(await count()).toBe(1);
  });

  // CP-BE-CAP-026
  it('change-expired-password exige la acción login', async () => {
    const body = {
      email: newEmail(),
      oldPassword: rsaEncrypt(ctx.pem, STRONG_PASSWORD),
      newPassword: rsaEncrypt(ctx.pem, 'Otra-Passw0rd!'),
      confirmPassword: rsaEncrypt(ctx.pem, 'Otra-Passw0rd!'),
    };
    const blocked = await send(ctx, 'auth/change-expired-password', body);
    expect(blocked.body.error.errorCode).toBe('CAPTCHA_REQUIRED');
    const passed = await send(
      ctx,
      'auth/change-expired-password',
      body,
      token('login'),
    );
    expect(passed.body.error?.errorCode).not.toBe('CAPTCHA_REQUIRED');
    expect(passed.status).not.toBe(403);
  });

  // CP-BE-CAP-027
  it('sin credenciales de cliente responde 401 y no consulta al verificador', async () => {
    await ctx.http
      .post(`${PREFIX}/auth/email/send-password-reset`)
      .set(HEADER, token('reset'))
      .send({ email: newEmail() })
      .expect(401);
    expect(stub.calls).toHaveLength(0);
  });

  // CP-BE-CAP-028
  it.each(['error', 'hang'] as const)(
    'responde 503 si el verificador falla (%s)',
    async (mode) => {
      stub.mode = mode;
      const res = await loginFixture(ctx, token('login'));
      expect(errorShape(res)).toMatchObject({
        status: 503,
        errorCode: 'CAPTCHA_UNAVAILABLE',
      });
    },
  );

  // CP-BE-CAP-029
  it('permite la cabecera del token en el preflight de CORS', async () => {
    const res = await ctx.http
      .options(`${PREFIX}/auth/login`)
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'x-captcha-token');
    expect(res.headers['access-control-allow-headers']).toContain(HEADER);
  });
});

describe('Captcha en modo shadow (e2e real)', () => {
  const ctx = appWithCaptcha('shadow');

  // CP-BE-CAP-030
  it('verifica pero no bloquea, con token malo o ausente', async () => {
    expect((await loginFixture(ctx)).status).toBe(200);
    expect(stub.calls).toHaveLength(0);
    expect((await loginFixture(ctx, token('bad'))).status).toBe(200);
    expect(stub.calls).toHaveLength(1);
  });

  // CP-BE-CAP-031
  it('deja pasar si el verificador no responde', async () => {
    stub.mode = 'hang';
    expect((await loginFixture(ctx, token('login'))).status).toBe(200);
  });
});

describe('Captcha apagado (e2e real)', () => {
  const ctx = appWithCaptcha('off');

  // CP-BE-CAP-032
  it('no verifica nada y publica la configuración vacía', async () => {
    const res = await asClient(
      ctx.http.get(`${PREFIX}/auth/captcha-config`),
    ).expect(200);
    expect(unwrap(res.body)).toEqual({
      mode: 'off',
      siteKey: null,
      issuer: null,
      actions: ACTIONS,
      actionModes: { payment: 'off', service_create: 'off' },
    });
    expect((await loginFixture(ctx, token('bad'))).status).toBe(200);
    await send(ctx, 'auth/email/send-password-reset', {
      email: newEmail(),
    }).expect(202);
    expect(stub.calls).toHaveLength(0);
  });
});

describe('Captcha de acciones con sesión, con las cuentas apagadas (e2e real)', () => {
  const ctx = appWithCaptcha('off', 'enforce');

  // CP-BE-CAP-045
  it.each([
    ['services', 'service_create'],
    ['payments', 'payment'],
  ])('POST /%s exige el token de su acción', async (route, action) => {
    const { accessToken } = await login(
      ctx.http,
      FIXTURE.clienteA.email,
      FIXTURE.clienteA.password,
    );
    const post = (captcha?: string) => {
      const req = ctx.http.post(`${PREFIX}/${route}`).set(bearer(accessToken));
      if (captcha) req.set(HEADER, captcha);
      return req.send({});
    };

    expect((await post()).body.error.errorCode).toBe('CAPTCHA_REQUIRED');
    expect((await post(token('login'))).status).toBe(403);
    // Con el token correcto pasa el guard y responde la validación del body.
    expect((await post(token(action))).status).toBe(400);
  });
});
