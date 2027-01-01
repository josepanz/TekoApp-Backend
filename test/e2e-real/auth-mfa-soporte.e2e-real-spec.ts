/* eslint-disable */
/**
 * Suite: restablecimiento de MFA por soporte y rotación de `MFA_ENCRYPTION_KEY`.
 * Casos: CP-BE-MFA-045..046 (ver test/qa/casos/CP-MFA.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed (con la migración de `recovery_key_id`).
 * Trazabilidad: openspec/decisions.md "Soporte y rotación de MFA".
 */
import { randomBytes } from 'crypto';
import { TotpHelper } from '../../src/modules/auth/helpers/totp.helper';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  FIXTURE,
  getNonce,
  getPublicKey,
  login,
  PREFIX,
  rawLogin,
  rsaEncrypt,
  unwrap,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

const MFA = `${PREFIX}/auth/mfa`;

const totp = (secret: string, offset = 0) =>
  TotpHelper.generate(
    TotpHelper.base32Decode(secret),
    TotpHelper.stepAt(Date.now()) + offset,
  );

describe('Soporte y rotación de MFA (e2e real)', () => {
  const originalKey = process.env.MFA_ENCRYPTION_KEY!;
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;

  const boot = async (key: string, previous = '') => {
    process.env.MFA_ENCRYPTION_KEY = key;
    process.env.MFA_ENCRYPTION_KEYS_PREVIOUS = previous;
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
  };

  const enrolled = async () => {
    const user = await registerUser(http, 'mfas', 'Soporte');
    const password = rsaEncrypt(
      await getPublicKey(http),
      JSON.stringify({ password: E2E_PASSWORD, nonce: await getNonce(http) }),
    );
    const started = await http
      .post(`${MFA}/enroll`)
      .set(bearer(user.token))
      .send({ password })
      .expect(200);
    const { secret } = unwrap(started.body);
    const confirm = await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(user.token))
      .send({ code: totp(secret, -1) })
      .expect(200);
    const row = await db.users.findUniqueOrThrow({
      where: { email: user.email },
    });
    return {
      ...user,
      userId: row.id,
      secret,
      recoveryCodes: unwrap(confirm.body).recoveryCodes as string[],
    };
  };

  /** Login en dos pasos; devuelve la respuesta del segundo. */
  const signIn = async (email: string, factor: Record<string, string>) => {
    const first = await rawLogin(http, email, E2E_PASSWORD);
    expect(unwrap(first.body).mfaRequired).toBe(true);
    return asClient(http.post(`${PREFIX}/auth/login/mfa`)).send({
      mfaToken: unwrap(first.body).mfaToken,
      ...factor,
    });
  };

  const secretOf = async (userId: number) =>
    (await db.userMfa.findUniqueOrThrow({ where: { userId } })).secretEncrypted;

  beforeAll(async () => {
    await boot(originalKey);
  });

  afterAll(async () => {
    await ctx.close();
    process.env.MFA_ENCRYPTION_KEY = originalKey;
    process.env.MFA_ENCRYPTION_KEYS_PREVIOUS = '';
  });

  it('CP-BE-MFA-045: soporte restablece el MFA, cierra sesiones, audita y avisa', async () => {
    const user = await enrolled();
    const admin = await login(
      http,
      FIXTURE.admin.email,
      FIXTURE.admin.password,
    );
    const other = await login(
      http,
      FIXTURE.clienteA.email,
      FIXTURE.clienteA.password,
    );
    const url = `${PREFIX}/admin/users/reference/${user.referenceId}/mfa/reset`;
    const reason = 'Perdió el teléfono; identidad verificada';

    await http
      .post(url)
      .set(bearer(other.accessToken))
      .send({ reason })
      .expect(403);
    await http
      .post(url)
      .set(bearer(admin.accessToken))
      .send({ reason: 'corto' })
      .expect(400);
    await http
      .post(url)
      .set(bearer(admin.accessToken))
      .send({ reason })
      .expect(204);
    await http
      .post(url)
      .set(bearer(admin.accessToken))
      .send({ reason })
      .expect(409);

    expect(
      await db.userMfa.findUnique({ where: { userId: user.userId } }),
    ).toBeNull();
    expect(
      await db.userSession.count({
        where: { userId: user.userId, revokedAt: null },
      }),
    ).toBe(0);
    const me = await db.users.findUniqueOrThrow({
      where: { email: FIXTURE.admin.email },
    });
    const deletion = await db.auditLogs.findFirstOrThrow({
      where: {
        tableName: 'user_mfa',
        operationType: 'DELETE',
        oldData: { path: ['user_id'], equals: user.userId },
      },
    });
    expect(deletion.changedBy).toBe(me.referenceId);
    expect(deletion.reason).toBe(`MFA_SUPPORT_RESET: ${reason}`);

    // Vuelve a entrar solo con la contraseña.
    await login(http, user.email, E2E_PASSWORD);

    const search = `http://localhost:18025/api/v2/search?kind=to&query=${encodeURIComponent(user.email)}`;
    let notified = false;
    for (let i = 0; i < 50 && !notified; i++) {
      const { items } = (await (await fetch(search)).json()) as {
        items: any[];
      };
      notified =
        items.some((item) => String(item.Content.Body).includes('support')) ||
        items.some((item) => String(item.Content.Body).includes('soporte'));
      if (!notified) await new Promise((r) => setTimeout(r, 200));
    }
    expect(notified).toBe(true);
  });

  it('CP-BE-MFA-046: rotar la clave no deja a nadie afuera y el recifrado es idempotente', async () => {
    const byTotp = await enrolled();
    const byJob = await enrolled();
    const stored = await secretOf(byJob.userId);
    const nextKey = randomBytes(32).toString('base64');
    await ctx.close();
    await boot(nextKey, originalKey);

    // Acierto con la clave anterior: entra y la fila queda recifrada.
    const beforeLogin = await secretOf(byTotp.userId);
    expect(
      (await signIn(byTotp.email, { code: totp(byTotp.secret) })).status,
    ).toBe(200);
    expect(await secretOf(byTotp.userId)).not.toBe(beforeLogin);
    expect(
      (await signIn(byTotp.email, { recoveryCode: byTotp.recoveryCodes[0] }))
        .status,
    ).toBe(200);

    const admin = await login(
      http,
      FIXTURE.admin.email,
      FIXTURE.admin.password,
    );
    const rekey = async () =>
      unwrap(
        (
          await http
            .post(`${PREFIX}/admin/mfa/reencrypt`)
            .set(bearer(admin.accessToken))
            .expect(200)
        ).body,
      );
    const first = await rekey();
    expect(first.reencrypted).toBeGreaterThanOrEqual(1);
    expect(first.staleRecoveryCodeAccounts).toBeGreaterThanOrEqual(2);
    expect(await secretOf(byJob.userId)).not.toBe(stored);
    expect((await rekey()).reencrypted).toBe(0);

    // Sin la clave anterior el TOTP sigue valiendo.
    await ctx.close();
    await boot(nextKey);
    expect(
      (await signIn(byJob.email, { code: totp(byJob.secret) })).status,
    ).toBe(200);
  });
});
