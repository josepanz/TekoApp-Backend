/* eslint-disable */
/**
 * Suite: tipos de token y links de un solo uso (casos negativos y su contraparte válida)
 * Casos: CP-BE-AUTH-061..064, 067, 068, 070 (ver test/qa/casos/CP-AUTH.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed. Usuarios nuevos por API; los links se piden al
 *        `LinkTokenService` de la app (no se lee el correo).
 * Trazabilidad: openspec/decisions.md (tipos de token y links de un solo uso)
 */
import { TokenType } from '../../src/common/enum/token-type.enum';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  LinkTokenFormat,
  LinkTokenService,
  LinkTokenType,
} from '../../src/modules/link-token/link-token.service';
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  FIXTURE,
  getPublicKey,
  login,
  PREFIX,
  rsaEncrypt,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

describe('Tipos de token y links de un solo uso (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let links: LinkTokenService;
  let encrypted: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    links = ctx.app.get(LinkTokenService, { strict: false });
    // La política rechaza reutilizar contraseñas: distinta de la del alta.
    encrypted = rsaEncrypt(await getPublicKey(http), `${E2E_PASSWORD}-nueva`);
  });
  afterAll(async () => {
    await ctx?.close();
  });

  const newUser = async () => {
    const c = await registerUser(http, 'link', 'Usuario');
    const { referenceId } = await db.extended.users.findFirstOrThrow({
      where: { email: c.email },
      select: { referenceId: true },
    });
    return { ...c, referenceId };
  };

  /** Cuenta sin verificar con sesión: ya no se puede abrir sin verificar, así que se revierte. */
  const unverifiedUser = async () => {
    const u = await newUser();
    await db.extended.users.update({
      where: { referenceId: u.referenceId },
      data: { status: 'PENDING_VERIFICATION' },
    });
    return u;
  };

  const issue = (
    type: LinkTokenType,
    sub: string,
    format: LinkTokenFormat = 'jwt',
  ) => links.issue(type, sub, '10m', { format });

  const createPassword = (email: string, token: string, password = encrypted) =>
    asClient(http.post(`${PREFIX}/auth/create-password`)).send({
      email,
      token,
      encryptedPassword: password,
    });

  const resetPassword = (token: string, confirm = encrypted) =>
    asClient(http.put(`${PREFIX}/auth/forgot-password`)).send({
      token,
      encryptedNewPassword: encrypted,
      encryptedConfirmPassword: confirm,
    });

  // CP-BE-AUTH-061
  it('GET /auth/me?access_token=<válido> sin header -> 401', async () => {
    const s = await login(http, FIXTURE.admin.email, FIXTURE.admin.password);
    await http.get(`${PREFIX}/auth/me`).set(bearer(s.accessToken)).expect(200);
    await http
      .get(`${PREFIX}/auth/me?access_token=${s.accessToken}`)
      .expect(401);
  });

  // CP-BE-AUTH-062
  it('un token de otro tipo no sirve para crear ni para recuperar la contraseña (401)', async () => {
    const u = await newUser();
    const verification = await issue(
      TokenType.EMAIL_VERIFICATION,
      u.referenceId,
    );
    const create = await issue(TokenType.PASSWORD_CREATE, u.referenceId);
    const reset = await issue(TokenType.PASSWORD_RESET, u.referenceId);

    for (const token of [verification, reset, u.token]) {
      expect((await createPassword(u.email, token)).status).toBe(401);
    }
    for (const token of [verification, create, u.token]) {
      expect((await resetPassword(token)).status).toBe(401);
    }
    for (const token of [verification, create, reset]) {
      await http.get(`${PREFIX}/auth/me`).set(bearer(token)).expect(401);
    }
  });

  // CP-BE-AUTH-063
  it.each(['jwt', 'opaque'] as const)(
    'un link %s se usa una sola vez y uno nuevo invalida al anterior',
    async (format) => {
      const u = await newUser();
      const stale = await issue(
        TokenType.PASSWORD_RESET,
        u.referenceId,
        format,
      );
      const reset = await issue(
        TokenType.PASSWORD_RESET,
        u.referenceId,
        format,
      );
      expect((await resetPassword(stale)).status).toBe(401);
      // Una operación rechazada no quema el link.
      const other = rsaEncrypt(await getPublicKey(http), `${E2E_PASSWORD}x`);
      expect((await resetPassword(reset, other)).status).toBe(401);
      expect((await resetPassword(reset)).status).toBe(200);
      expect((await resetPassword(reset)).status).toBe(401);

      const create = await issue(
        TokenType.PASSWORD_CREATE,
        u.referenceId,
        format,
      );
      const third = rsaEncrypt(
        await getPublicKey(http),
        `${E2E_PASSWORD}-otra`,
      );
      expect((await createPassword(u.email, create, third)).status).toBe(201);
      expect((await createPassword(u.email, create)).status).toBe(401);
    },
  );

  const verifyEmail = (token: string) =>
    asClient(http.post(`${PREFIX}/auth/email/verify`)).send({ token });

  const statusOf = async (referenceId: string) =>
    (
      await db.extended.users.findFirstOrThrow({
        where: { referenceId },
        select: { status: true },
      })
    ).status;

  // CP-BE-AUTH-067
  it('el link de verificación activa al usuario, una sola vez y sin sesión', async () => {
    const u = await unverifiedUser();
    expect(await statusOf(u.referenceId)).toBe('PENDING_VERIFICATION');
    const reset = await issue(TokenType.PASSWORD_RESET, u.referenceId);
    for (const token of [reset, u.token]) {
      expect((await verifyEmail(token)).status).toBe(401);
    }
    expect(await statusOf(u.referenceId)).toBe('PENDING_VERIFICATION');

    const link = await issue(TokenType.EMAIL_VERIFICATION, u.referenceId);
    expect((await verifyEmail(link)).status).toBe(200);
    expect(await statusOf(u.referenceId)).toBe('ACTIVE');
    expect((await verifyEmail(link)).status).toBe(401);

    // Ya verificado: otro link vigente responde bien y también se quema.
    const again = await issue(TokenType.EMAIL_VERIFICATION, u.referenceId);
    expect((await verifyEmail(again)).status).toBe(200);
    expect((await verifyEmail(again)).status).toBe(401);
  });

  // CP-BE-AUTH-068
  it('ya no se puede verificar el correo solo con la sesión (404)', async () => {
    const u = await unverifiedUser();
    await http
      .get(`${PREFIX}/auth/user-verify`)
      .set(bearer(u.token))
      .expect(404);
    expect(await statusOf(u.referenceId)).toBe('PENDING_VERIFICATION');
  });

  // CP-BE-AUTH-070
  it('crea la contraseña solo con el link, sin el correo en el pedido', async () => {
    const u = await newUser();
    const link = await issue(TokenType.PASSWORD_CREATE, u.referenceId);

    await asClient(http.post(`${PREFIX}/auth/create-password`))
      .send({ token: link, encryptedPassword: encrypted })
      .expect(201);
  });

  // CP-BE-AUTH-064
  it('un link de otro usuario o expirado -> 401', async () => {
    const a = await newUser();
    const b = await newUser();
    const forA = await issue(TokenType.PASSWORD_CREATE, a.referenceId);
    expect((await createPassword(b.email, forA)).status).toBe(401);

    const expired = await links.issue(
      TokenType.PASSWORD_RESET,
      a.referenceId,
      '1s',
      { format: 'opaque' },
    );
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect((await resetPassword(expired)).status).toBe(401);
  });
});
