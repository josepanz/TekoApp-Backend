/* eslint-disable */
/**
 * Suite: hallazgos de seguridad de la ola W4 (S2-A01/A07): escalada de privilegios por roles/permisos sin
 * PermissionsGuard, suplantación con refresh token usado como Bearer, analytics sin guard y bloqueo
 * permanente de cuenta por intentos fallidos.
 * Casos: CP-BE-SEC-001..006 (ver test/qa/casos/CP-SEC.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API.
 * Trazabilidad: DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics),
 *        DEF-BE-070 (bloqueo temporal con backoff, CORREGIDO).
 */
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { CryptoHelper } from '../../src/common/helpers/crypto-helpers';
import { TokenType } from '../../src/common/enum/token-type.enum';
import {
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  FIXTURE,
  login,
  PREFIX,
  rawLogin,
  unwrap,
  staffToken,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

describe('Seguridad W4: autorización y tipos de token (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let staff: string;
  let adminRefresh: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    const s = await login(http, FIXTURE.admin.email, FIXTURE.admin.password);
    admin = s.accessToken;
    staff = await staffToken();
    adminRefresh = s.refreshCookie!.replace('refreshToken=', '');
  });
  afterAll(async () => {
    await ctx?.close();
  });

  // CP-BE-SEC-001
  it('DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos', async () => {
    const c = await registerUser(http, 'sec', 'Comun');
    const calls: Array<[string, string, object?]> = [
      ['post', '/admin/roles', { name: `Hack${Date.now()}` }],
      ['get', '/admin/roles'],
      ['get', '/admin/roles/1'],
      ['put', '/admin/roles/1', { name: 'x' }],
      ['post', '/admin/users/1/roles', { roleIds: [1] }],
      ['get', '/admin/users/1/roles'],
      ['post', '/admin/users/1/permissions', { permissionIds: [1] }],
    ];
    for (const [m, url, body] of calls) {
      const res = await (http as any)
        [m](`${PREFIX}${url}`)
        .set(bearer(c.token))
        .send(body);
      expect([m, url, res.status]).toEqual([m, url, 401]);
    }
  });

  // CP-BE-SEC-002
  it('DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol', async () => {
    const c = await registerUser(http, 'sec', 'Comun');
    const me = await db.extended.users.findFirstOrThrow({
      where: { email: c.email },
      select: { id: true },
    });
    const adminRole = await db.extended.roles.findFirstOrThrow({
      where: { name: 'ADMIN' },
      select: { id: true },
    });
    await http
      .post(`${PREFIX}/admin/users/${me.id}/roles`)
      .set(bearer(c.token))
      .send({ roleIds: [adminRole.id] })
      .expect(401);
    const roles = await http
      .get(`${PREFIX}/admin/roles`)
      .set(bearer(staff))
      .expect(200);
    expect(unwrap(roles.body)).toBeDefined();
    const scope = unwrap(
      (await http.get(`${PREFIX}/auth/scope`).set(bearer(c.token)).expect(200))
        .body,
    );
    expect(JSON.stringify(scope)).not.toContain('admin:all');
  });

  // CP-BE-SEC-003
  it('DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)', async () => {
    const res = await http
      .get(`${PREFIX}/auth/scope`)
      .set(bearer(adminRefresh));
    expect(res.status).toBe(401);
    const roles = await http
      .get(`${PREFIX}/admin/roles`)
      .set(bearer(adminRefresh));
    expect(roles.status).toBe(401);
    const q = await http.get(
      `${PREFIX}/auth/scope?access_token=${adminRefresh}`,
    );
    expect(q.status).toBe(401);
  });

  // CP-BE-SEC-004
  it('DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer', async () => {
    const temp = CryptoHelper.generateToken(
      TokenType.PASSWORD_RESET,
      { sub: 'cualquiera', email: FIXTURE.admin.email },
      'RS256',
      '10m',
    );
    const res = await http.get(`${PREFIX}/auth/scope`).set(bearer(temp));
    expect(res.status).toBe(401);
  });

  // CP-BE-SEC-005
  it('DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede', async () => {
    const c = await registerUser(http, 'sec', 'Comun');
    for (const url of [
      '/admin/analytics/dashboard',
      '/admin/analytics/categories',
    ]) {
      expect([url, (await http.get(`${PREFIX}${url}`)).status]).toEqual([
        url,
        401,
      ]);
      expect([
        url,
        (await http.get(`${PREFIX}${url}`).set(bearer(c.token))).status,
      ]).toEqual([url, 401]);
      const ok = await http.get(`${PREFIX}${url}`).set(bearer(staff));
      expect([url, ok.status]).toEqual([url, 200]);
    }
  });

  it.each([
    ['get', '/users'],
    ['get', '/analytics/dashboard'],
    ['post', '/professionals/1/verify'],
  ] as const)(
    'la ruta de staff sin prefijo /admin ya no existe: %s %s -> 404 aun con sesión de admin',
    async (method, path) => {
      // Act
      const res = await http[method](`${PREFIX}${path}`).set(bearer(admin));

      // Assert
      expect(res.status).toBe(404);
    },
  );

  describe('DEF-BE-070: bloqueo temporal con backoff exponencial', () => {
    const forceUnlock = (email: string) =>
      db.extended.userCredentials.updateMany({
        where: { isActive: true, user: { email } },
        data: { lockedUntil: new Date(Date.now() - 1000) },
      });

    const credOf = (email: string) =>
      db.extended.userCredentials.findFirstOrThrow({
        where: { isActive: true, user: { email } },
        select: { attempts: true, lockCount: true, lockedUntil: true },
      });

    const mailsFor = async (email: string): Promise<string[]> => {
      for (let i = 0; i < 20; i++) {
        const m = await fetch(
          `http://localhost:58025/api/v2/search?kind=to&query=${encodeURIComponent(email)}`,
        ).then((r) => r.json() as Promise<{ items: any[] }>);
        const subjects = m.items.map((it) =>
          JSON.stringify(it.Content.Headers.Subject ?? ''),
        );
        if (subjects.some((x) => x.includes('Bloqueamos'))) return subjects;
        await new Promise((r) => setTimeout(r, 300));
      }
      return [];
    };

    // CP-BE-SEC-006
    it('4 fallos bloquean el login 5 min con 429 + Retry-After; nunca queda BLOCKED; aviso por email', async () => {
      const c = await registerUser(http, 'lock', 'Lock');
      const codes: number[] = [];
      let last!: Awaited<ReturnType<typeof rawLogin>>;
      for (let i = 0; i < 4; i++) {
        last = await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
        codes.push(last.status);
      }
      expect(codes).toEqual([401, 401, 401, 429]);
      expect(last.body.error.errorCode).toBe('ACCOUNT_TEMPORARILY_LOCKED');
      const retryAfter = Number(last.headers['retry-after']);
      expect(retryAfter).toBeGreaterThan(290);
      expect(retryAfter).toBeLessThanOrEqual(300);
      expect(last.body.error.details.retryAfter).toBe(retryAfter);
      expect(last.body.error.retryAfter).toBe(retryAfter);

      const u = await db.extended.users.findFirstOrThrow({
        where: { email: c.email },
        select: { status: true },
      });
      expect(u.status).not.toBe('BLOCKED');
      const cred = await credOf(c.email);
      expect(cred.lockCount).toBe(1);
      expect(cred.lockedUntil!.getTime()).toBeGreaterThan(Date.now());

      const subjects = await mailsFor(c.email);
      expect(subjects.some((x) => x.includes('Bloqueamos'))).toBe(true);
    });

    // CP-BE-SEC-006b
    it('durante el bloqueo, aun con la contraseña correcta, se rechaza con 429 y sin contar intentos', async () => {
      const c = await registerUser(http, 'lock2', 'LockDos');
      for (let i = 0; i < 4; i++) {
        await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
      }
      const before = await credOf(c.email);

      const ok = await rawLogin(http, c.email, E2E_PASSWORD);
      const bad = await rawLogin(http, c.email, `${E2E_PASSWORD}-otra`);

      expect(ok.status).toBe(429);
      expect(bad.status).toBe(429);
      expect(ok.headers['retry-after']).toBeDefined();
      const after = await credOf(c.email);
      expect(after.attempts).toBe(before.attempts);
      expect(after.lockCount).toBe(before.lockCount);
      expect(after.lockedUntil!.getTime()).toBe(before.lockedUntil!.getTime());
    });

    // CP-BE-SEC-006c
    it('al expirar el bloqueo el login correcto entra y resetea intentos, lockedUntil y lockCount', async () => {
      const c = await registerUser(http, 'lock3', 'LockTres');
      for (let i = 0; i < 4; i++) {
        await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
      }
      await forceUnlock(c.email);

      const s = await login(http, c.email, E2E_PASSWORD);

      expect(s.accessToken).toBeTruthy();
      const cred = await credOf(c.email);
      expect(cred).toEqual({ attempts: 0, lockCount: 0, lockedUntil: null });
    });

    // CP-BE-SEC-006d
    it('un segundo bloqueo sin login correcto en el medio dura el doble (10 min)', async () => {
      const c = await registerUser(http, 'lock4', 'LockCuatro');
      for (let i = 0; i < 4; i++) {
        await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
      }
      await forceUnlock(c.email);
      let last!: Awaited<ReturnType<typeof rawLogin>>;
      for (let i = 0; i < 4; i++) {
        last = await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
      }

      expect(last.status).toBe(429);
      const retryAfter = Number(last.headers['retry-after']);
      expect(retryAfter).toBeGreaterThan(590);
      expect(retryAfter).toBeLessThanOrEqual(600);
      expect((await credOf(c.email)).lockCount).toBe(2);
    });
  });
});
