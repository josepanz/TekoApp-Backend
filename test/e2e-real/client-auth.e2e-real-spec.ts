/**
 * Suite: autenticación de las aplicaciones cliente contra un guardian real
 * Casos: CP-BE-M2M-001..008 (ver test/qa/casos/CP-M2M.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: stack e2e arriba con guardian aprovisionado (`pnpm e2e:up`)
 */
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  getNonce,
  getPublicKey,
  login,
  machineToken,
  PREFIX,
  rsaEncrypt,
  unwrap,
} from './helpers/e2e-app';

const AUDIENCE = 'urn:tekoapp:api';

describe('Clientes de las rutas previas a la sesión (e2e real)', () => {
  let ctx: E2eApp;

  const publicKey = () => ctx.http.get(`${PREFIX}/auth/public-key`);

  const rejection = (errorCode: string) => ({ error: { errorCode } });

  beforeAll(async () => {
    ctx = await bootApp();
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // CP-BE-M2M-001
  it('acepta el token de máquina del BFF', async () => {
    const token = await machineToken('bff', AUDIENCE);
    await publicKey().set(bearer(token)).expect(200);
  });

  // CP-BE-M2M-002
  it('rechaza sin identificación, con Basic o con un token falso -> 401', async () => {
    const missing = await publicKey().expect(401);
    await publicKey().auth('tekoapp-web', 'e2e-web-secret').expect(401);
    const fake = await publicKey().set(bearer('no-es-un-token')).expect(401);

    expect(missing.body).toMatchObject(rejection('CLIENT_UNAUTHORIZED'));
    expect(fake.body).toMatchObject(rejection('CLIENT_UNAUTHORIZED'));
  });

  // CP-BE-M2M-003
  it('rechaza un token con la firma alterada -> 401', async () => {
    const token = await machineToken('bff', AUDIENCE);
    const [header, payload, signature] = token.split('.');
    const forged = `${signature.startsWith('A') ? 'B' : 'A'}${signature.slice(1)}`;
    await publicKey()
      .set(bearer(`${header}.${payload}.${forged}`))
      .expect(401);
  });

  // CP-BE-M2M-004
  it('rechaza un token emitido para otra audiencia -> 401', async () => {
    const token = await machineToken('otherAudience');
    await publicKey().set(bearer(token)).expect(401);
  });

  // CP-BE-M2M-005
  it('rechaza un token sin el scope de la ruta -> 403', async () => {
    const token = await machineToken('noScope', AUDIENCE);
    const res = await publicKey().set(bearer(token)).expect(403);

    expect(res.body).toMatchObject(rejection('CLIENT_SCOPE_MISSING'));
  });

  // CP-BE-M2M-015
  it('rechaza un cliente fuera de la lista de confianza -> 401', async () => {
    const token = await machineToken('untrusted', AUDIENCE);
    await publicKey().set(bearer(token)).expect(401);
  });

  // CP-BE-M2M-006
  it('acepta un cliente público de la lista y rechaza el resto', async () => {
    await asClient(publicKey()).expect(200);
    await asClient(publicKey(), 'cliente-desconocido').expect(401);
  });

  // CP-BE-M2M-007
  it('un token de usuario no identifica a una aplicación -> 401', async () => {
    const session = await login(
      ctx.http,
      FIXTURE.clienteA.email,
      FIXTURE.clienteA.password,
    );
    await publicKey().set(bearer(session.accessToken)).expect(401);
  });

  // CP-BE-M2M-008
  it('rechaza un token vencido -> 401', async () => {
    const token = await machineToken('bff', AUDIENCE);
    await publicKey().set(bearer(token)).expect(200);
    const { exp } = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    ) as { exp: number };
    // Solo se adelanta el reloj (los temporizadores siguen reales): guardian no emite tokens de
    // menos de 300 s.
    jest.useFakeTimers({
      now: (exp + 60) * 1000,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    try {
      await publicKey().set(bearer(token)).expect(401);
    } finally {
      jest.useRealTimers();
    }
  });
});

// CP-BE-M2M-009
describe('IP reenviada por un BFF (e2e real)', () => {
  let ctx: E2eApp;

  /** Abre una sesión declarando una IP y devuelve la que quedó registrada en ella. */
  const sessionIp = async (
    headers: Record<string, string>,
  ): Promise<string | null> => {
    const { email, password } = FIXTURE.clienteB;
    const pem = await getPublicKey(ctx.http);
    const nonce = await getNonce(ctx.http);
    const res = await asClient(ctx.http.post(`${PREFIX}/auth/login`))
      .set(headers)
      .send({
        email,
        encryptedPassword: rsaEncrypt(pem, JSON.stringify({ password, nonce })),
      });
    expect([200, 201]).toContain(res.status);
    const sessions = await ctx.http
      .get(`${PREFIX}/auth/sessions`)
      .set(bearer((unwrap(res.body) as { accessToken: string }).accessToken))
      .expect(200);
    const current = (
      unwrap(sessions.body) as { ip: string | null; current: boolean }[]
    ).find((session) => session.current);
    return current?.ip ?? null;
  };

  beforeAll(async () => {
    ctx = await bootApp();
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('usa la IP declarada con un token que tiene ip.forward', async () => {
    const token = await machineToken('bff', AUDIENCE);

    const ip = await sessionIp({
      'X-Teko-Client-Token': token,
      'X-Teko-Client-Ip': '203.0.113.7',
    });

    expect(ip).toBe('203.0.113.7');
  });

  it.each<[string, () => Promise<Record<string, string>>]>([
    ['sin token', () => Promise.resolve({})],
    [
      'con un token falso',
      () => Promise.resolve({ 'X-Teko-Client-Token': 'falso' }),
    ],
    [
      'con un token sin ip.forward',
      async () => ({
        'X-Teko-Client-Token': await machineToken('noForward', AUDIENCE),
      }),
    ],
    [
      'con un token de un cliente fuera de la lista',
      async () => ({
        'X-Teko-Client-Token': await machineToken('untrusted', AUDIENCE),
      }),
    ],
    [
      'con un token de otra audiencia',
      async () => ({
        'X-Teko-Client-Token': await machineToken('otherAudience'),
      }),
    ],
  ])('ignora la IP declarada %s', async (_case, extra) => {
    const ip = await sessionIp({
      ...(await extra()),
      'X-Teko-Client-Ip': '203.0.113.8',
    });

    expect(ip).not.toBe('203.0.113.8');
  });
});
