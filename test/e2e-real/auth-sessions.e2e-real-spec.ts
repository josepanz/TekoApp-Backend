/* eslint-disable */
/**
 * Suite: sesiones de usuario y rotación del refresh token contra el stack real.
 * Casos: CP-BE-SES-020..026, 040..045 (ver test/qa/casos/CP-SES.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; cada caso registra su propio usuario.
 * Trazabilidad: AUTH-1 (sesiones de usuario, rotación de refresh y cierre de dispositivos)
 */
import { randomUUID } from 'crypto';
import { sign } from 'jsonwebtoken';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  asClient,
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
    asClient(http.post(`${PREFIX}/auth/refresh-token`)).set('Cookie', cookie);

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

    await asClient(http.post(`${PREFIX}/auth/logout`))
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
      {
        algorithm: 'RS256',
        expiresIn: 600,
        issuer: 'urn:tekoapp:backend',
        audience: 'urn:tekoapp:session',
      },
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

  describe('listar y cerrar sesiones', () => {
    const sessionsUrl = `${PREFIX}/auth/sessions`;
    const list = async (accessToken: string) =>
      unwrap(
        (await http.get(sessionsUrl).set(bearer(accessToken)).expect(200)).body,
      ) as Array<Record<string, any>>;

    /** Usuario con dos dispositivos abiertos. */
    const twoDevices = async () => {
      const first = await newSession();
      // `registerUser` deja su propio login abierto: se borra para contar solo estos dispositivos.
      await db.extended.userSession.deleteMany({
        where: {
          user: { referenceId: first.referenceId },
          familyId: { not: claims(first.cookie).sid },
        },
      });
      const second = await login(http, first.email, E2E_PASSWORD);
      return { first, second };
    };

    /** Access token previo a las sesiones: firmado igual pero sin `sid`. */
    const withoutSid = (accessToken: string) => {
      const { sid, iat, exp, ...payload } = claims(accessToken) as any;
      return sign(payload, process.env.JWT_PRIVATE_KEY as string, {
        algorithm: 'RS256',
        expiresIn: 600,
      });
    };

    // CP-BE-SES-040
    it('lista las sesiones propias, marca la actual y no expone la familia ni hashes', async () => {
      const { first, second } = await twoDevices();
      await newSession();

      const items = await list(second.accessToken);

      expect(items).toHaveLength(2);
      expect(items.map((s) => s.current)).toEqual([true, false]);
      expect(Object.keys(items[0]).sort()).toEqual([
        'createdAt',
        'current',
        'expiresAt',
        'id',
        'ip',
        'lastUsedAt',
        'userAgent',
      ]);
      expect(items[0].id).toBe(
        (await sessionOf(second.refreshCookie!)).referenceId,
      );

      const refreshed = unwrap((await refresh(first.cookie)).body);
      const afterRefresh = await list(refreshed.accessToken);
      expect(afterRefresh[0]).toMatchObject({ id: items[1].id, current: true });
    });

    // CP-BE-SES-041
    it('cierra una sesión propia: 204, sale de la lista y no se puede renovar', async () => {
      const { first, second } = await twoDevices();
      const { referenceId: id } = await sessionOf(second.refreshCookie!);

      await http
        .delete(`${sessionsUrl}/${id}`)
        .set(bearer(first.accessToken))
        .expect(204);

      expect((await sessionOf(second.refreshCookie!)).revokedReason).toBe(
        'USER_REVOKED',
      );
      expect(await list(first.accessToken)).toHaveLength(1);
      await refresh(second.refreshCookie!).expect(401);
    });

    // CP-BE-SES-045
    it('el access token de un dispositivo cerrado ya no puede administrar sesiones', async () => {
      const { first, second } = await twoDevices();
      const current = await sessionOf(first.cookie);

      await http
        .post(`${sessionsUrl}/revoke-others`)
        .set(bearer(first.accessToken))
        .expect(200);

      const attempts = [
        () => http.get(sessionsUrl),
        () => http.post(`${sessionsUrl}/revoke-others`),
        () => http.delete(`${sessionsUrl}/${current.referenceId}`),
      ];
      for (const attempt of attempts) {
        const res = await attempt().set(bearer(second.accessToken)).expect(401);
        expect(res.body.error.errorCode).toBe('TOKEN_EXPIRED');
      }
      expect((await sessionOf(first.cookie)).revokedAt).toBeNull();
      // Fuera de estas rutas el access token sigue siendo stateless.
      await http
        .get(`${PREFIX}/auth/me`)
        .set(bearer(second.accessToken))
        .expect(200);
    });

    // CP-BE-SES-042
    it('responde el mismo 404 para inexistente, ajena, ya cerrada o vencida', async () => {
      const { first, second } = await twoDevices();
      const other = await newSession();
      const closed = await sessionOf(second.refreshCookie!);
      const foreign = await sessionOf(other.cookie);
      const remove = (id: string) =>
        http.delete(`${sessionsUrl}/${id}`).set(bearer(first.accessToken));
      await remove(closed.referenceId).expect(204);
      const expired = await sessionOf(
        (await login(http, first.email, E2E_PASSWORD)).refreshCookie!,
      );
      await db.extended.userSession.update({
        where: { id: expired.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const messages = new Set<string>();
      for (const id of [
        randomUUID(),
        'no-es-uuid',
        foreign.referenceId,
        closed.referenceId,
        expired.referenceId,
      ]) {
        const res = await remove(id).expect(404);
        messages.add(res.body.error.message);
      }
      expect(messages.size).toBe(1);
      expect((await sessionOf(other.cookie)).revokedAt).toBeNull();
    });

    // CP-BE-SES-043
    it('revoke-others cierra las demás y conserva la actual', async () => {
      const { first, second } = await twoDevices();
      const third = await login(http, first.email, E2E_PASSWORD);
      const other = await newSession();

      const res = await http
        .post(`${sessionsUrl}/revoke-others`)
        .set(bearer(first.accessToken))
        .expect(200);

      expect(unwrap(res.body)).toEqual({ revoked: 2 });
      await refresh(second.refreshCookie!).expect(401);
      await refresh(third.refreshCookie!).expect(401);
      await refresh(first.cookie).expect((r) =>
        expect([200, 201]).toContain(r.status),
      );
      await refresh(other.cookie).expect((r) =>
        expect([200, 201]).toContain(r.status),
      );
    });

    // CP-BE-SES-044
    it('un access token sin sid sigue funcionando y revoke-others responde 409', async () => {
      const { first } = await twoDevices();
      const legacy = withoutSid(first.accessToken);

      await http.get(`${PREFIX}/auth/me`).set(bearer(legacy)).expect(200);
      expect((await list(legacy)).map((s) => s.current)).toEqual([
        false,
        false,
      ]);
      const res = await http
        .post(`${sessionsUrl}/revoke-others`)
        .set(bearer(legacy))
        .expect(409);
      expect(res.body.error.errorCode).toBe('CURRENT_SESSION_UNKNOWN');
      expect(await list(legacy)).toHaveLength(2);
      await http.get(sessionsUrl).expect(401);
    });
  });
});
