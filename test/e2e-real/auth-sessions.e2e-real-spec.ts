/* eslint-disable */
/**
 * Suite: sesiones de usuario y rotación del refresh token contra el stack real.
 * Casos: CP-BE-SES-020..026 (ver test/qa/casos/CP-SES.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; cada caso registra su propio usuario.
 * Trazabilidad: AUTH-1 (sesiones de usuario y rotación de refresh)
 */
import { randomUUID } from 'crypto';
import { sign } from 'jsonwebtoken';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  basic,
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  getPublicKey,
  login,
  PREFIX,
  rawLogin,
  rsaEncrypt,
  unwrap,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

describe('Sesiones y rotación de refresh (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
  });
  afterAll(async () => {
    await ctx?.close();
  });

  const refresh = (cookie: string) =>
    basic(http.post(`${PREFIX}/auth/refresh-token`)).set('Cookie', cookie);

  const refreshCookieOf = (res: { headers: any }): string | undefined =>
    ((res.headers['set-cookie'] as string[] | undefined) ?? [])
      .map((c) => c.split(';')[0])
      .find((c) => c.startsWith('refreshToken='));

  const claims = (cookie: string) =>
    JSON.parse(
      Buffer.from(cookie.split('.')[1], 'base64url').toString('utf8'),
    ) as { sid: string; jti: string; exp: number };

  const newSession = async () => {
    const user = await registerUser(http, 'ses', 'Sesion');
    const s = await login(http, user.email, E2E_PASSWORD);
    return { ...user, cookie: s.refreshCookie!, accessToken: s.accessToken };
  };

  const sessionOf = (cookie: string) =>
    db.extended.userSession.findUniqueOrThrow({
      where: { familyId: claims(cookie).sid },
    });

  /** Simula que la rotación ocurrió hace más que la ventana de gracia. */
  const expireGrace = (cookie: string) =>
    db.extended.userSession.update({
      where: { familyId: claims(cookie).sid },
      data: { rotatedAt: new Date(Date.now() - 10 * 60_000) },
    });

  // CP-BE-SES-020
  it('login crea la sesión y el refresh rota la cookie sin extender la sesión', async () => {
    const { cookie } = await newSession();
    const before = await sessionOf(cookie);
    expect(before.currentTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(before.currentTokenHash).not.toContain(claims(cookie).jti);

    const res = await refresh(cookie).expect((r) =>
      expect([200, 201]).toContain(r.status),
    );
    const rotated = refreshCookieOf(res)!;
    expect(rotated).toBeDefined();
    expect(claims(rotated).sid).toBe(claims(cookie).sid);
    expect(claims(rotated).jti).not.toBe(claims(cookie).jti);
    expect(claims(rotated).exp).toBeLessThanOrEqual(claims(cookie).exp + 1);
    await http
      .get(`${PREFIX}/auth/scope`)
      .set(bearer(unwrap(res.body).accessToken))
      .expect(200);

    const next = await refresh(rotated);
    expect(refreshCookieOf(next)).toBeDefined();
  });

  // CP-BE-SES-021
  it('reusar el refresh rotado fuera de la gracia da 401 y revoca la sesión', async () => {
    const { cookie } = await newSession();
    const rotated = refreshCookieOf(await refresh(cookie))!;
    await expireGrace(cookie);

    await refresh(cookie).expect(401);

    const session = await sessionOf(cookie);
    expect(session.revokedReason).toBe('REUSE_DETECTED');
    await refresh(rotated).expect(401);
  });

  // CP-BE-SES-022
  it('dos refresh en paralelo responden bien y solo uno rota', async () => {
    const { cookie } = await newSession();

    const results = await Promise.all([refresh(cookie), refresh(cookie)]);

    for (const res of results) {
      expect([200, 201]).toContain(res.status);
      expect(unwrap(res.body).accessToken).toEqual(expect.any(String));
    }
    const cookies = results.map(refreshCookieOf).filter(Boolean);
    expect(cookies).toHaveLength(1);
    expect((await sessionOf(cookie)).revokedAt).toBeNull();
    await refresh(cookies[0]!).expect((r) =>
      expect([200, 201]).toContain(r.status),
    );
  });

  // CP-BE-SES-023
  it('cambiar la contraseña revoca todas las sesiones del usuario', async () => {
    const first = await newSession();
    const second = await login(http, first.email, E2E_PASSWORD);
    const pem = await getPublicKey(http);
    const newPassword = 'Otra-Passw0rd!9';

    await http
      .put(`${PREFIX}/auth/change-password`)
      .set(bearer(first.accessToken))
      .send({
        email: first.email,
        encryptedOldPassword: rsaEncrypt(pem, E2E_PASSWORD),
        encryptedNewPassword: rsaEncrypt(pem, newPassword),
      })
      .expect(200);

    await refresh(first.cookie).expect(401);
    await refresh(second.refreshCookie!).expect(401);
    expect((await sessionOf(first.cookie)).revokedReason).toBe(
      'PASSWORD_CHANGED',
    );
    const relogin = await rawLogin(http, first.email, newPassword);
    expect([200, 201]).toContain(relogin.status);
    await refresh(refreshCookieOf(relogin)!).expect((r) =>
      expect([200, 201]).toContain(r.status),
    );
  });

  // CP-BE-SES-024
  it('logout revoca la sesión con motivo LOGOUT', async () => {
    const { cookie } = await newSession();

    await basic(http.post(`${PREFIX}/auth/logout`))
      .set('Cookie', cookie)
      .expect(204);

    expect((await sessionOf(cookie)).revokedReason).toBe('LOGOUT');
    await refresh(cookie).expect(401);
  });

  // CP-BE-SES-025
  it('un refresh anterior sin sid se acepta una vez y migra a una sesión', async () => {
    const { referenceId } = await newSession();
    const legacy = `refreshToken=${sign(
      {
        sub: referenceId,
        type: 'refresh',
        jti: randomUUID(),
        tokenType: 'refreshToken',
      },
      process.env.JWT_PRIVATE_KEY as string,
      { algorithm: 'RS256', expiresIn: 600 },
    )}`;

    const res = await refresh(legacy);
    const migrated = refreshCookieOf(res)!;
    expect(claims(migrated).sid).toEqual(expect.any(String));
    await expireGrace(migrated);

    await refresh(legacy).expect(401);
    expect((await sessionOf(migrated)).revokedReason).toBe('REUSE_DETECTED');
  });

  // CP-BE-SES-026
  it('una sesión revocada en la base no vuelve a emitir tokens', async () => {
    const { cookie } = await newSession();
    await db.extended.userSession.update({
      where: { familyId: claims(cookie).sid },
      data: { revokedAt: new Date(), revokedReason: 'ADMIN' },
    });

    await refresh(cookie).expect(401);
  });
});
