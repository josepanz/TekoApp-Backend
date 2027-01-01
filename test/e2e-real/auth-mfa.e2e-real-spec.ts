/* eslint-disable */
/**
 * Suite: MFA TOTP con códigos de recuperación para usuarios finales, contra el stack real.
 * Casos: CP-BE-MFA-020..031 (ver test/qa/casos/CP-MFA.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; cada caso registra su propio usuario.
 * Trazabilidad: AUTH-2 (segundo factor opcional)
 */
import { TotpHelper } from '../../src/modules/auth/helpers/totp.helper';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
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

/** Código del paso actual desplazado `offset` pasos, desde el secreto que devolvió el alta. */
const totp = (secret: string, offset = 0) =>
  TotpHelper.generate(
    TotpHelper.base32Decode(secret),
    TotpHelper.stepAt(Date.now()) + offset,
  );

/** Un código que no vale en ningún paso de la ventana. */
const wrongTotp = (secret: string) => {
  const valid = [-1, 0, 1, 2].map((offset) => totp(secret, offset));
  return ['000000', '111111', '222222', '333333', '444444'].find(
    (code) => !valid.includes(code),
  )!;
};

const cookiesOf = (res: { headers: any }): string[] =>
  ((res.headers['set-cookie'] as string[] | undefined) ?? []).map(
    (c) => c.split(';')[0],
  );

/** Cuerpos de los correos a `email`, decodificados de quoted-printable. */
async function mailsTo(email: string): Promise<string[]> {
  const url = `http://localhost:18025/api/v2/search?kind=to&query=${encodeURIComponent(email)}`;
  const { items } = (await (await fetch(url)).json()) as { items: any[] };
  return items.map((item) =>
    Buffer.from(
      String(item.Content.Body)
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, hex) =>
          String.fromCharCode(parseInt(hex, 16)),
        ),
      'latin1',
    ).toString('utf8'),
  );
}

async function waitForMail(email: string, text: string): Promise<void> {
  for (let i = 0; i < 50; i++) {
    if ((await mailsTo(email)).some((body) => body.includes(text))) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`[e2e] no llegó a ${email} un correo con "${text}"`);
}

function helpers(http: E2eApp['http']) {
  const newUser = () => registerUser(http, 'mfa', 'Mfa');

  const status = async (token: string) =>
    unwrap((await http.get(MFA).set(bearer(token)).expect(200)).body);

  const enroll = async (token: string, password: string = E2E_PASSWORD) =>
    http
      .post(`${MFA}/enroll`)
      .set(bearer(token))
      .send({ password: await encryptedPassword(password) });

  const enrolled = async () => {
    const user = await newUser();
    const started = await enroll(user.token);
    expect(started.status).toBe(200);
    const { secret } = unwrap(started.body);
    const confirm = await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(user.token))
      .send({ code: totp(secret) })
      .expect(200);
    const recoveryCodes: string[] = unwrap(confirm.body).recoveryCodes;
    return { ...user, secret, recoveryCodes };
  };

  /** Primer paso del login de una cuenta con MFA; devuelve el desafío. */
  const challenge = async (
    email: string,
    extra: Record<string, unknown> = {},
  ): Promise<string> => {
    const res = await rawLogin(http, email, E2E_PASSWORD, extra);
    expect(res.status).toBe(200);
    expect(unwrap(res.body).mfaRequired).toBe(true);
    return unwrap(res.body).mfaToken;
  };

  const secondStep = (body: Record<string, unknown>) =>
    asClient(http.post(`${PREFIX}/auth/login/mfa`)).send(body);

  const encryptedPassword = async (password: string) =>
    rsaEncrypt(
      await getPublicKey(http),
      JSON.stringify({ password, nonce: await getNonce(http) }),
    );

  return {
    newUser,
    status,
    enroll,
    enrolled,
    challenge,
    secondStep,
    encryptedPassword,
  };
}

describe('MFA TOTP (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let h: ReturnType<typeof helpers>;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    h = helpers(http);
  });
  afterAll(async () => {
    await ctx?.close();
  });

  const mfaOf = (referenceId: string) =>
    db.extended.userMfa.findFirstOrThrow({
      where: { user: { referenceId } },
      include: { recoveryCodes: true },
    });

  /** Permite volver a usar el paso actual sin esperar 30 s. */
  const forgetLastStep = (referenceId: string) =>
    db.extended.userMfa.updateMany({
      where: { user: { referenceId } },
      data: { lastUsedStep: null },
    });

  const sessions = (referenceId: string) =>
    db.extended.userSession.count({ where: { user: { referenceId } } });

  // CP-BE-MFA-020
  it('el login de una cuenta sin MFA no cambia', async () => {
    const user = await h.newUser();

    const res = await rawLogin(http, user.email, E2E_PASSWORD);

    expect(res.status).toBe(200);
    expect(Object.keys(unwrap(res.body)).sort()).toEqual([
      'accessToken',
      'login',
    ]);
    expect(cookiesOf(res).join(';')).toContain('refreshToken=');
  });

  // CP-BE-MFA-021
  it('da de alta, confirma con un código y entrega los códigos una sola vez', async () => {
    const user = await h.newUser();
    expect(await h.status(user.token)).toEqual({
      enabled: false,
      enabledAt: null,
      recoveryCodesRemaining: 0,
    });
    await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(user.token))
      .send({ code: '123456' })
      .expect(409);
    const first = unwrap((await h.enroll(user.token)).body);
    const { secret, otpauthUri } = unwrap((await h.enroll(user.token)).body);
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(secret).not.toBe(first.secret);
    expect(otpauthUri).toBe(
      `otpauth://totp/TekoApp:${encodeURIComponent(user.email)}?secret=${secret}&issuer=TekoApp`,
    );
    expect((await mfaOf(user.referenceId)).secretEncrypted).not.toContain(
      secret,
    );
    // Pendiente de confirmar: el login todavía no pide segundo factor.
    const pending = await rawLogin(http, user.email, E2E_PASSWORD);
    expect(unwrap(pending.body).accessToken).toEqual(expect.any(String));

    const bad = await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(user.token))
      .send({ code: wrongTotp(secret) })
      .expect(400);
    expect(bad.body.error.errorCode).toBe('MFA_INVALID_CODE');

    const confirm = await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(user.token))
      .send({ code: totp(secret) })
      .expect(200);
    const codes: string[] = unwrap(confirm.body).recoveryCodes;
    expect(new Set(codes).size).toBe(10);
    const stored = await mfaOf(user.referenceId);
    expect(stored.recoveryCodes).toHaveLength(10);
    expect(JSON.stringify(stored.recoveryCodes)).not.toContain(codes[0]);
    expect(await h.status(user.token)).toEqual({
      enabled: true,
      enabledAt: stored.enabledAt!.toISOString(),
      recoveryCodesRemaining: 10,
    });
    const again = await h.enroll(user.token);
    expect(again.status).toBe(409);
    expect(again.body.error.errorCode).toBe('MFA_ALREADY_ENABLED');
    await waitForMail(user.email, 'vamos a pedirte un código');
    await http.get(MFA).expect(401);
  });

  // CP-BE-MFA-032
  it('el alta exige la contraseña y los fallos cuentan para el 429', async () => {
    const user = await h.newUser();
    await http.post(`${MFA}/enroll`).set(bearer(user.token)).expect(400);

    for (let i = 0; i < 5; i++) {
      const res = await h.enroll(user.token, 'Otra-Passw0rd!9');
      expect(res.status).toBe(400);
      expect(res.body.error.errorCode).toBe('MFA_INVALID_CREDENTIALS');
    }

    const limited = await h.enroll(user.token);
    expect(limited.status).toBe(429);
    expect(limited.body.error.errorCode).toBe('MFA_TOO_MANY_ATTEMPTS');
    expect(
      await db.extended.userMfa.count({
        where: { user: { referenceId: user.referenceId } },
      }),
    ).toBe(0);
  });

  // CP-BE-MFA-033
  it('activar el MFA cierra las demás sesiones y conserva la actual', async () => {
    const user = await h.newUser();
    const current = await login(http, user.email, E2E_PASSWORD);
    const other = await login(http, user.email, E2E_PASSWORD);
    const refresh = (cookie: string) =>
      asClient(http.post(`${PREFIX}/auth/refresh-token`)).set('Cookie', cookie);
    const { secret } = unwrap((await h.enroll(current.accessToken)).body);

    await http
      .post(`${MFA}/enroll/confirm`)
      .set(bearer(current.accessToken))
      .send({ code: totp(secret) })
      .expect(200);

    await refresh(other.refreshCookie!).expect(401);
    await refresh(current.refreshCookie!).expect((r) =>
      expect([200, 201]).toContain(r.status),
    );
    await http.get(MFA).set(bearer(other.accessToken)).expect(401);
    await http.get(MFA).set(bearer(current.accessToken)).expect(200);
  });

  // CP-BE-MFA-022
  it('con MFA el login devuelve solo el desafío y no crea sesión', async () => {
    const user = await h.enrolled();
    const before = await sessions(user.referenceId);

    const res = await rawLogin(http, user.email, E2E_PASSWORD);

    expect(res.status).toBe(200);
    expect(unwrap(res.body)).toEqual({
      mfaRequired: true,
      mfaToken: expect.any(String),
    });
    expect(cookiesOf(res)).toEqual([]);
    expect(await sessions(user.referenceId)).toBe(before);
  });

  // CP-BE-MFA-023
  it('un TOTP válido abre la sesión; el desafío y el código no se reutilizan', async () => {
    const user = await h.enrolled();
    await forgetLastStep(user.referenceId);
    const mfaToken = await h.challenge(user.email, { rememberMe: true });
    const code = totp(user.secret);

    const res = await h
      .secondStep({ mfaToken, code })
      .set('User-Agent', 'e2e-mfa-agent')
      .expect(200);

    expect(Object.keys(unwrap(res.body)).sort()).toEqual([
      'accessToken',
      'login',
    ]);
    const cookies = cookiesOf(res);
    expect(cookies.some((c) => c.startsWith('accessToken='))).toBe(true);
    const session = await db.extended.userSession.findFirstOrThrow({
      where: { user: { referenceId: user.referenceId } },
      orderBy: { id: 'desc' },
    });
    expect(session.userAgent).toBe('e2e-mfa-agent');
    expect(session.ipAddress).toEqual(expect.any(String));
    await asClient(http.post(`${PREFIX}/auth/refresh-token`))
      .set(
        'Cookie',
        cookies.find((c) => c.startsWith('refreshToken='))!,
      )
      .expect((r) => expect([200, 201]).toContain(r.status));

    const reused = await h.secondStep({ mfaToken, code }).expect(401);
    expect(reused.body.error.errorCode).toBe('MFA_CHALLENGE_EXPIRED');

    const replay = await h
      .secondStep({ mfaToken: await h.challenge(user.email), code })
      .expect(401);
    expect(replay.body.error.errorCode).toBe('MFA_INVALID_CODE');
  });

  // CP-BE-MFA-024
  it('los códigos incorrectos agotan el desafío y bloquean el login', async () => {
    const user = await h.enrolled();
    const mfaToken = await h.challenge(user.email);
    const code = wrongTotp(user.secret);

    for (let i = 0; i < 4; i++) {
      const res = await h.secondStep({ mfaToken, code }).expect(401);
      expect(res.body.error.errorCode).toBe('MFA_INVALID_CODE');
    }
    const last = await h.secondStep({ mfaToken, code }).expect(401);
    expect(last.body.error.errorCode).toBe('MFA_CHALLENGE_EXPIRED');
    await forgetLastStep(user.referenceId);
    const after = await h
      .secondStep({ mfaToken, code: totp(user.secret) })
      .expect(401);
    expect(after.body.error.errorCode).toBe('MFA_CHALLENGE_EXPIRED');

    const locked = await rawLogin(http, user.email, E2E_PASSWORD);
    expect(locked.status).toBe(429);
    expect(locked.body.error.errorCode).toBe('ACCOUNT_TEMPORARILY_LOCKED');
  });

  // CP-BE-MFA-025
  it('repetir la contraseña no reinicia el contador ni deja dos desafíos vigentes', async () => {
    const user = await h.enrolled();
    const code = wrongTotp(user.secret);
    const first = await h.challenge(user.email);
    for (let i = 0; i < 3; i++) {
      await h.secondStep({ mfaToken: first, code }).expect(401);
    }

    const second = await h.challenge(user.email);

    const stale = await h.secondStep({ mfaToken: first, code }).expect(401);
    expect(stale.body.error.errorCode).toBe('MFA_CHALLENGE_EXPIRED');
    await h.secondStep({ mfaToken: second, code }).expect(401);
    expect((await rawLogin(http, user.email, E2E_PASSWORD)).status).toBe(429);
  });

  // CP-BE-MFA-026
  it('pide exactamente un segundo factor', async () => {
    const user = await h.enrolled();
    const mfaToken = await h.challenge(user.email);

    await h.secondStep({ mfaToken }).expect(400);
    await h
      .secondStep({ mfaToken, code: '123456', recoveryCode: 'abcde-fghij' })
      .expect(400);
  });

  // CP-BE-MFA-027
  it('un código de recuperación sirve una sola vez, avisa y queda auditado', async () => {
    const user = await h.enrolled();
    const [recovery] = user.recoveryCodes;

    const res = await h
      .secondStep({
        mfaToken: await h.challenge(user.email),
        recoveryCode: recovery.replace('-', '').toUpperCase(),
      })
      .expect(200);
    expect(unwrap(res.body).accessToken).toEqual(expect.any(String));

    const again = await h
      .secondStep({
        mfaToken: await h.challenge(user.email),
        recoveryCode: recovery,
      })
      .expect(401);
    expect(again.body.error.errorCode).toBe('MFA_INVALID_CODE');
    expect((await h.status(user.token)).recoveryCodesRemaining).toBe(9);
    await waitForMail(user.email, 'uno de tus códigos de recuperación');
    const used = (await mfaOf(user.referenceId)).recoveryCodes.find(
      (c) => c.usedAt,
    )!;
    const audit = await db.extended.auditLogs.findMany({
      where: {
        tableName: 'user_mfa_recovery_codes',
        recordId: String(used.id),
        operationType: 'UPDATE',
      },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      reason: 'MFA_RECOVERY_CODE_USED',
      changedBy: user.email,
    });
  });

  // CP-BE-MFA-028
  it('regenerar los códigos exige TOTP e invalida los anteriores', async () => {
    const user = await h.enrolled();
    await forgetLastStep(user.referenceId);

    const res = await http
      .post(`${MFA}/recovery-codes`)
      .set(bearer(user.token))
      .send({ code: totp(user.secret) })
      .expect(200);

    const fresh: string[] = unwrap(res.body).recoveryCodes;
    expect(fresh).toHaveLength(10);
    expect(fresh).not.toContain(user.recoveryCodes[0]);
    await h
      .secondStep({
        mfaToken: await h.challenge(user.email),
        recoveryCode: user.recoveryCodes[0],
      })
      .expect(401);
    await h
      .secondStep({
        mfaToken: await h.challenge(user.email),
        recoveryCode: fresh[0],
      })
      .expect(200);
    await http
      .post(`${MFA}/recovery-codes`)
      .set(bearer(user.token))
      .send({ code: fresh[1] })
      .expect(400);
  });

  // CP-BE-MFA-029
  it('desactivar exige contraseña y código, y el login vuelve a ser normal', async () => {
    const user = await h.enrolled();
    await forgetLastStep(user.referenceId);
    const disable = async (password: string, factor: object) =>
      http
        .post(`${MFA}/disable`)
        .set(bearer(user.token))
        .send({ password: await h.encryptedPassword(password), ...factor });

    const badPassword = await disable('Otra-Passw0rd!9', {
      code: totp(user.secret),
    });
    const badCode = await disable(E2E_PASSWORD, {
      code: wrongTotp(user.secret),
    });

    for (const res of [badPassword, badCode]) {
      expect(res.status).toBe(400);
      expect(res.body.error.errorCode).toBe('MFA_INVALID_CREDENTIALS');
    }
    expect(badPassword.body.error.message).toBe(badCode.body.error.message);
    const ok = await disable(E2E_PASSWORD, { code: totp(user.secret) });
    expect(ok.status).toBe(204);
    expect((await h.status(user.token)).enabled).toBe(false);
    expect(
      await db.extended.userMfa.count({
        where: { user: { referenceId: user.referenceId } },
      }),
    ).toBe(0);
    await waitForMail(user.email, 'solo con la contraseña');
    const login = await rawLogin(http, user.email, E2E_PASSWORD);
    expect(unwrap(login.body).accessToken).toEqual(expect.any(String));
  });

  // CP-BE-MFA-030
  it('cinco fallos al administrar el MFA responden 429', async () => {
    const user = await h.enrolled();
    const attempt = () =>
      http
        .post(`${MFA}/recovery-codes`)
        .set(bearer(user.token))
        .send({ code: wrongTotp(user.secret) });

    for (let i = 0; i < 5; i++) await attempt().expect(400);
    const res = await attempt().expect(429);

    expect(res.body.error.errorCode).toBe('MFA_TOO_MANY_ATTEMPTS');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('MFA sin MFA_ENCRYPTION_KEY (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let h: ReturnType<typeof helpers>;
  const previous = process.env.MFA_ENCRYPTION_KEY;

  beforeAll(async () => {
    // Vacía (no borrada): así `ConfigModule` no la completa desde un archivo.
    process.env.MFA_ENCRYPTION_KEY = '';
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    h = helpers(http);
  });
  afterAll(async () => {
    process.env.MFA_ENCRYPTION_KEY = previous;
    await ctx?.close();
  });

  // CP-BE-MFA-031
  it('arranca, el login normal funciona y el MFA responde 503 sin saltarse el segundo factor', async () => {
    const user = await h.newUser();
    expect((await h.status(user.token)).enabled).toBe(false);

    const enroll = await h.enroll(user.token);
    expect(enroll.status).toBe(503);
    expect(enroll.body.error.errorCode).toBe('MFA_UNAVAILABLE');

    await db.extended.userMfa.create({
      data: {
        user: { connect: { referenceId: user.referenceId } },
        secretEncrypted: 'iv.tag.data',
        enabledAt: new Date(),
      },
    });
    const res = await h
      .secondStep({
        mfaToken: await h.challenge(user.email),
        code: '123456',
      })
      .expect(503);
    expect(res.body.error.errorCode).toBe('MFA_UNAVAILABLE');
  });
});
