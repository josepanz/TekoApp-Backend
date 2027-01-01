/**
 * Suite: reglas de email de guardian en el alta y el cambio de email
 * Casos: CP-BE-EML-001..004 (ver test/qa/casos/CP-M2M.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: stack e2e arriba; guardian con el ruleset `tekoapp-registro` (niega yopmail y
 * mailinator)
 */
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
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
  unwrap,
  uniqueSuffix,
} from './helpers/e2e-app';

const boot = async (overrides: Record<string, string>) => {
  const previous = Object.fromEntries(
    Object.keys(overrides).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, overrides);
  const ctx = await bootApp();
  const db = ctx.app.get(PrismaDatasource, { strict: false });

  return {
    ...ctx,
    db,
    close: async () => {
      await ctx.close();
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    },
  };
};

type Ctx = E2eApp & { db: PrismaDatasource };

const signUp = async (ctx: Ctx, email: string) => {
  const pem = await getPublicKey(ctx.http);
  const password = rsaEncrypt(pem, E2E_PASSWORD);
  return asClient(ctx.http.post(`${PREFIX}/onboarding`)).send({
    firstName: 'Regla',
    lastName: 'Email',
    email,
    phoneNumber: `+59598${Math.floor(1_000_000 + Math.random() * 8_999_999)}`,
    password,
    confirmPassword: password,
    acceptTerms: true,
  });
};

const exists = async (ctx: Ctx, email: string): Promise<boolean> =>
  (await ctx.db.extended.users.count({ where: { email } })) > 0;

const disposable = () => `regla_${uniqueSuffix()}@yopmail.com`;
const allowed = () => `regla_${uniqueSuffix()}@e2e.tekoapp.local`;

/** Cuerpo sin los datos propios de cada petición. */
const shape = (body: unknown) => {
  const data = unwrap(body) as Record<string, unknown>;
  return { accepted: data.accepted, message: data.message };
};

describe('Reglas de email en modo enforce (e2e real)', () => {
  let ctx: Awaited<ReturnType<typeof boot>>;

  beforeAll(async () => {
    ctx = await boot({ EMAIL_RULES_MODE: 'enforce' });
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // CP-BE-EML-001
  it('responde igual al alta permitida y a la rechazada, y solo crea la primera', async () => {
    const good = allowed();
    const bad = disposable();

    const accepted = await signUp(ctx, good);
    const rejected = await signUp(ctx, bad);

    expect(rejected.status).toBe(accepted.status);
    expect(shape(rejected.body)).toEqual(shape(accepted.body));
    expect(await exists(ctx, good)).toBe(true);
    expect(await exists(ctx, bad)).toBe(false);
  });

  // CP-BE-EML-002
  it('el cambio a un correo rechazado responde 422 EMAIL_NOT_ALLOWED', async () => {
    const email = allowed();
    await signUp(ctx, email);
    const user = await ctx.db.extended.users.findFirstOrThrow({
      where: { email },
    });
    const admin = await login(
      ctx.http,
      FIXTURE.admin.email,
      FIXTURE.admin.password,
    );
    const url = `${PREFIX}/admin/users/reference/${user.referenceId}`;

    const rejected = await ctx.http
      .put(url)
      .set(bearer(admin.accessToken))
      .send({ email: disposable() })
      .expect(422);

    expect(rejected.body).toMatchObject({
      error: { errorCode: 'EMAIL_NOT_ALLOWED' },
    });
    expect(await exists(ctx, email)).toBe(true);
    await ctx.http
      .put(url)
      .set(bearer(admin.accessToken))
      .send({ email: allowed() })
      .expect(200);
  });
});

// CP-BE-EML-003
describe('Reglas de email en modo shadow (e2e real)', () => {
  let ctx: Awaited<ReturnType<typeof boot>>;

  beforeAll(async () => {
    ctx = await boot({ EMAIL_RULES_MODE: 'shadow' });
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('registra la decisión pero crea la cuenta', async () => {
    const email = disposable();

    expect((await signUp(ctx, email)).status).toBeLessThan(300);

    expect(await exists(ctx, email)).toBe(true);
  });
});

// CP-BE-EML-004
describe('Reglas de email con guardian inaccesible (e2e real)', () => {
  let ctx: Awaited<ReturnType<typeof boot>>;

  beforeAll(async () => {
    ctx = await boot({
      EMAIL_RULES_MODE: 'enforce',
      GUARDIAN_ISSUER: 'http://localhost:1',
      GUARDIAN_JWKS_URI: 'http://localhost:1/.well-known/jwks.json',
    });
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('falla abierto: el alta se completa', async () => {
    const email = disposable();

    expect((await signUp(ctx, email)).status).toBeLessThan(300);

    expect(await exists(ctx, email)).toBe(true);
  });

  it('un token de máquina no se puede verificar sin claves -> 503', async () => {
    const res = await ctx.http
      .get(`${PREFIX}/auth/public-key`)
      .set(
        bearer('eyJhbGciOiJFUzI1NiIsInR5cCI6ImF0K2p3dCIsImtpZCI6ImsifQ.e30.AA'),
      )
      .expect(503);

    expect(res.body).toMatchObject({
      error: { errorCode: 'CLIENT_AUTH_UNAVAILABLE' },
    });
  });
});
