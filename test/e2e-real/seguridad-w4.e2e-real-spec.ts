/* eslint-disable */
/**
 * Suite: hallazgos de seguridad de la ola W4 (S2-A01/A07): escalada de privilegios por roles/permisos sin
 * PermissionsGuard, suplantación con refresh token usado como Bearer, analytics sin guard y bloqueo
 * permanente de cuenta por intentos fallidos.
 * Casos: CP-BE-SEC-001..006 (ver test/qa/casos/CP-SEC.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API.
 * Trazabilidad: DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics),
 *        DEF-BE-070 (lockout permanente, ABIERTO: decisión de José).
 */
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { CryptoHelper } from '../../src/common/helpers/crypto-helpers';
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
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

describe('Seguridad W4: autorización y tipos de token (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let adminRefresh: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    const s = await login(http, FIXTURE.admin.email, FIXTURE.admin.password);
    admin = s.accessToken;
    adminRefresh = s.refreshCookie!.replace('refreshToken=', '');
  });
  afterAll(async () => {
    await ctx?.close();
  });

  // CP-BE-SEC-001
  it.failing(
    'DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos',
    async () => {
      const c = await registerUser(http, 'sec', 'Comun');
      const calls: Array<[string, string, object?]> = [
        ['post', '/roles', { name: `Hack${Date.now()}` }],
        ['get', '/roles'],
        ['get', '/roles/1'],
        ['put', '/roles/1', { name: 'x' }],
        ['post', '/users/1/roles', { roleIds: [1] }],
        ['get', '/users/1/roles'],
        ['post', '/users/1/permissions', { permissionIds: [1] }],
      ];
      for (const [m, url, body] of calls) {
        const res = await (http as any)
          [m](`${PREFIX}${url}`)
          .set(bearer(c.token))
          .send(body);
        expect([m, url, res.status]).toEqual([m, url, 403]);
      }
    },
  );

  // CP-BE-SEC-002
  it.failing(
    'DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol',
    async () => {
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
        .post(`${PREFIX}/users/${me.id}/roles`)
        .set(bearer(c.token))
        .send({ roleIds: [adminRole.id] })
        .expect(403);
      const roles = await http
        .get(`${PREFIX}/roles`)
        .set(bearer(admin))
        .expect(200);
      expect(unwrap(roles.body)).toBeDefined();
      const scope = unwrap(
        (
          await http
            .get(`${PREFIX}/auth/scope`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      );
      expect(JSON.stringify(scope)).not.toContain('admin:all');
    },
  );

  // CP-BE-SEC-003
  it.failing(
    'DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)',
    async () => {
      const res = await http
        .get(`${PREFIX}/auth/scope`)
        .set(bearer(adminRefresh));
      expect(res.status).toBe(401);
      const roles = await http.get(`${PREFIX}/roles`).set(bearer(adminRefresh));
      expect(roles.status).toBe(401);
      const q = await http.get(
        `${PREFIX}/auth/scope?access_token=${adminRefresh}`,
      );
      expect(q.status).toBe(401);
    },
  );

  // CP-BE-SEC-004
  it.failing(
    'DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer',
    async () => {
      const temp = CryptoHelper.generateToken(
        'tempToken',
        { sub: 'cualquiera', email: FIXTURE.admin.email },
        'RS256',
        '10m',
      );
      const res = await http.get(`${PREFIX}/auth/scope`).set(bearer(temp));
      expect(res.status).toBe(401);
    },
  );

  // CP-BE-SEC-005
  it.failing(
    'DEF-BE-069: /analytics/dashboard y /analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede',
    async () => {
      const c = await registerUser(http, 'sec', 'Comun');
      for (const url of ['/analytics/dashboard', '/analytics/categories']) {
        expect([url, (await http.get(`${PREFIX}${url}`)).status]).toEqual([
          url,
          401,
        ]);
        expect([
          url,
          (await http.get(`${PREFIX}${url}`).set(bearer(c.token))).status,
        ]).toEqual([url, 403]);
        const ok = await http.get(`${PREFIX}${url}`).set(bearer(admin));
        expect([url, ok.status]).toEqual([url, 200]);
      }
    },
  );

  // CP-BE-SEC-006
  it.failing(
    'DEF-BE-070 (ABIERTO, decisión de José): 4 intentos fallidos NO deben dejar la cuenta BLOQUEADA de forma permanente',
    async () => {
      const c = await registerUser(http, 'lock', 'Lock');
      for (let i = 0; i < 4; i++) {
        await rawLogin(http, c.email, `${E2E_PASSWORD}-mala${i}`);
      }
      const u = await db.extended.users.findFirstOrThrow({
        where: { email: c.email },
        select: { status: true },
      });
      // Propuesta: bloqueo temporal con backoff (lockedUntil), no status BLOCKED irreversible.
      expect(u.status).not.toBe('BLOCKED');
    },
  );
});
