/* eslint-disable */
/**
 * Suite: las rutas públicas de cuenta responden igual exista o no el correo.
 * Casos: CP-BE-ENUM-010..019 (ver test/qa/casos/CP-ENUM.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed. Usuarios nuevos por API; los correos se leen de MailHog.
 *        El cupo de correos por dirección se fuerza a 2 solo en este archivo.
 * Trazabilidad: AUTH-1 (anti enumeración), openspec/decisions.md
 */
import Redis from 'ioredis';
import { TokenType } from '../../src/common/enum/token-type.enum';
import { LinkTokenService } from '../../src/modules/link-token/link-token.service';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  asClient,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  getPublicKey,
  login,
  PREFIX,
  rawLogin,
  rsaEncrypt,
  uniqueSuffix,
  unwrap,
  verifyEmail,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

const MAILHOG = 'http://localhost:18025/api/v2/search?kind=to&query=';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Anti enumeración de cuentas (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let pem: string;
  // El cupo se fuerza a 2 correos, así que el multiplicador tiene que ser 1; los demás límites se
  // abren aparte para que la suite no se bloquee a sí misma.
  const overrides: Record<string, string> = {
    RATE_LIMIT_MULTIPLIER: '1',
    AUTH_RATE_LIMIT_MAX: '10000',
    EMAIL_RECIPIENT_LIMIT: '2',
  };
  const previous: Record<string, string | undefined> = {};

  let redis: Redis;
  const clearKeys = async () => {
    const keys = await redis.keys('rl:*');
    if (keys.length) await redis.del(...keys);
  };

  beforeAll(async () => {
    redis = new Redis({
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT),
    });
    for (const [key, value] of Object.entries(overrides)) {
      previous[key] = process.env[key];
      process.env[key] = value;
    }
    await clearKeys();
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    pem = await getPublicKey(http);
  });
  afterAll(async () => {
    await ctx?.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await clearKeys();
    await redis.quit();
  });

  beforeEach(() => clearKeys());

  const unknownEmail = () => `nadie_${uniqueSuffix()}@e2e.tekoapp.local`;
  const newUser = () => registerUser(http, 'enum', 'Enum');
  const credentialless = async () => {
    const user = await newUser();
    await db.extended.userCredentials.deleteMany({
      where: { user: { email: user.email } },
    });
    return user;
  };

  /** Status y cuerpo sin los instantes, que cambian entre peticiones. */
  const shape = (res: { status: number; body: unknown }) => ({
    status: res.status,
    body: JSON.parse(
      JSON.stringify(res.body, (key, value) =>
        ['timestamp', 'lockedUntil', 'retryAfter'].includes(key)
          ? undefined
          : value,
      ),
    ),
  });

  /** Cuerpos (sin cortes de quoted-printable) de los correos recibidos. */
  const mails = async (email: string): Promise<string[]> => {
    const res = await fetch(`${MAILHOG}${encodeURIComponent(email)}`);
    const { items } = (await res.json()) as { items: any[] };
    return items.map((item) =>
      String(item.Content.Body).replace(/=\r?\n/g, ''),
    );
  };
  const countMails = async (email: string, needle: string) =>
    (await mails(email)).filter((body) => body.includes(needle)).length;
  const waitForMail = async (email: string, needle: string) => {
    for (let i = 0; i < 30; i++) {
      if (await countMails(email, needle)) return true;
      await sleep(200);
    }
    return false;
  };

  describe('POST /auth/email/send-*', () => {
    const routes: Array<[string, string]> = [
      ['send-verification', '/auth/verify-email/confirm'],
      ['send-create-password', '/auth/set-password'],
      ['send-password-reset', '/auth/reset-password'],
    ];
    const send = (route: string, email: string) =>
      asClient(http.post(`${PREFIX}/auth/email/${route}`)).send({ email });

    // CP-BE-ENUM-010
    it.each(routes)(
      '%s responde 202 idéntico y solo envía a la cuenta existente',
      async (route, link) => {
        const { email } = await newUser();
        await sleep(500);
        const before = await countMails(email, link);
        const ghost = unknownEmail();

        const real = await send(route, email);
        const fake = await send(route, ghost);

        expect(real.status).toBe(202);
        expect(unwrap(real.body).accepted).toBe(true);
        expect(shape(fake)).toEqual(shape(real));
        for (let i = 0; i < 30; i++) {
          if ((await countMails(email, link)) > before) break;
          await sleep(200);
        }
        expect(await countMails(email, link)).toBe(before + 1);
        expect(await mails(ghost)).toHaveLength(0);
      },
    );

    // CP-BE-ENUM-011
    it('superado el cupo por dirección sigue respondiendo 202 y descarta el correo', async () => {
      const { email } = await newUser();
      const ghost = unknownEmail();

      for (let i = 0; i < 4; i++) {
        const real = await send('send-password-reset', email);
        const fake = await send('send-password-reset', ghost);
        expect([real.status, fake.status]).toEqual([202, 202]);
        await sleep(300);
      }

      await sleep(800);
      expect(await countMails(email, '/auth/reset-password')).toBe(2);
    });

    // CP-BE-ENUM-012
    it('GET /auth/verification-status ya no existe', async () => {
      const { email } = await newUser();
      for (const target of [email, unknownEmail()]) {
        await asClient(
          http.get(`${PREFIX}/auth/verification-status?email=${target}`),
        ).expect(404);
      }
    });
  });

  describe('POST /auth/login', () => {
    const WRONG = 'Mala-Passw0rd!1';

    // CP-BE-ENUM-013
    it('inexistente, sin credencial y contraseña incorrecta reciben el mismo 401', async () => {
      const real = await newUser();
      const noCredential = await credentialless();

      const responses = [
        await rawLogin(http, real.email, WRONG),
        await rawLogin(http, unknownEmail(), WRONG),
        await rawLogin(http, noCredential.email, E2E_PASSWORD),
      ];

      expect(responses[0].status).toBe(401);
      expect(responses[0].body.error.errorCode).toBe('INVALID_CREDENTIALS');
      expect(shape(responses[1])).toEqual(shape(responses[0]));
      expect(shape(responses[2])).toEqual(shape(responses[0]));
      expect(await waitForMail(noCredential.email, '/auth/set-password')).toBe(
        true,
      );
    });

    // CP-BE-ENUM-014
    it('el bloqueo temporal se dispara igual con un correo inexistente', async () => {
      const real = await newUser();
      const ghost = unknownEmail();
      const attempts = async (email: string) => {
        const results = [];
        for (let i = 0; i < 5; i++) {
          const res = await rawLogin(http, email, `${WRONG}${i}`);
          results.push({
            ...shape(res),
            retry: Math.round(Number(res.headers['retry-after'] ?? 0) / 10),
          });
        }
        return results;
      };

      const fromReal = await attempts(real.email);
      const fromGhost = await attempts(ghost);

      expect(fromReal.map((r) => r.status)).toEqual([401, 401, 401, 429, 429]);
      expect(fromGhost).toEqual(fromReal);
    });

    // CP-BE-ENUM-015
    it('el estado BLOCKED solo se informa con la contraseña correcta', async () => {
      const { email } = await newUser();
      await db.extended.users.update({
        where: { email },
        data: { status: 'BLOCKED' },
      });

      const wrong = await rawLogin(http, email, WRONG);
      const right = await rawLogin(http, email, E2E_PASSWORD);

      expect(wrong.body.error.errorCode).toBe('INVALID_CREDENTIALS');
      expect(right.status).toBe(401);
      expect(right.body.error.errorCode).toBe('USER_BLOCKED');
    });
  });

  describe('correo sin verificar', () => {
    const WRONG = 'Mala-Passw0rd!1';
    const register = (email: string) =>
      asClient(http.post(`${PREFIX}/onboarding`)).send({
        firstName: 'Enum',
        lastName: 'Prueba',
        email,
        phoneNumber: '0981555333',
        password: rsaEncrypt(pem, E2E_PASSWORD),
        confirmPassword: rsaEncrypt(pem, E2E_PASSWORD),
        acceptTerms: true,
      });
    const verificationLink = '/auth/verify-email/confirm';

    // CP-BE-ENUM-020
    it('con la contraseña correcta responde como un correo inexistente y reenvía la verificación', async () => {
      const email = unknownEmail();
      await register(email).expect(202);
      expect(await waitForMail(email, verificationLink)).toBe(true);

      const unverified = await rawLogin(http, email, E2E_PASSWORD);
      const ghost = await rawLogin(http, unknownEmail(), E2E_PASSWORD);

      expect(unverified.status).toBe(401);
      expect(shape(unverified)).toEqual(shape(ghost));
      for (let i = 0; i < 30; i++) {
        if ((await countMails(email, verificationLink)) > 1) break;
        await sleep(200);
      }
      expect(await countMails(email, verificationLink)).toBe(2);
    });

    // CP-BE-ENUM-021
    it('registrar y probar la contraseña no distingue un correo nuevo de uno con cuenta', async () => {
      const taken = (await newUser()).email;
      const fresh = unknownEmail();
      const attempts = async (email: string) => {
        const results = [];
        // Un intento previo al registro también tiene que contar igual en los dos casos.
        results.push(shape(await rawLogin(http, email, WRONG)));
        await register(email).expect(202);
        for (let i = 0; i < 4; i++) {
          results.push(
            shape(await rawLogin(http, email, i ? WRONG : 'Otra-Passw0rd!3')),
          );
        }
        return results;
      };

      const onTaken = await attempts(taken);
      const onFresh = await attempts(fresh);

      expect(onTaken.map((r) => r.status)).toEqual([401, 401, 401, 429, 429]);
      expect(onFresh).toEqual(onTaken);
    });

    // CP-BE-ENUM-022
    it('la contraseña correcta de una cuenta sin verificar cuenta para el bloqueo y verificar la libera', async () => {
      const email = unknownEmail();
      await register(email).expect(202);

      const statuses = [];
      for (let i = 0; i < 4; i++) {
        statuses.push((await rawLogin(http, email, E2E_PASSWORD)).status);
      }
      expect(statuses).toEqual([401, 401, 401, 429]);

      await verifyEmail(http, email);
      await login(http, email, E2E_PASSWORD);
    });

    // CP-BE-ENUM-024
    it.each([
      ['recuperar', TokenType.PASSWORD_RESET],
      ['crear', TokenType.PASSWORD_CREATE],
    ] as const)(
      '%s la contraseña por link verifica el correo y anula la contraseña de quien registró',
      async (_name, type) => {
        const email = unknownEmail();
        await register(email).expect(202);
        const { referenceId } = await db.extended.users.findFirstOrThrow({
          where: { email },
          select: { referenceId: true },
        });
        const links = ctx.app.get(LinkTokenService, { strict: false });
        const token = await links.issue(type, referenceId, '10m');
        const password = 'Duenio-Passw0rd!5';
        const encrypted = rsaEncrypt(pem, password);

        if (type === TokenType.PASSWORD_RESET) {
          await asClient(http.put(`${PREFIX}/auth/forgot-password`))
            .send({
              token,
              encryptedNewPassword: encrypted,
              encryptedConfirmPassword: encrypted,
            })
            .expect(200);
        } else {
          await asClient(http.post(`${PREFIX}/auth/create-password`))
            .send({ token, encryptedPassword: encrypted })
            .expect(201);
        }

        const user = await db.extended.users.findFirstOrThrow({
          where: { email },
          select: { status: true },
        });
        expect(user.status).toBe('ACTIVE');
        await login(http, email, password);
        expect((await rawLogin(http, email, E2E_PASSWORD)).status).toBe(401);
      },
    );

    // CP-BE-ENUM-023
    it('no deja cambiar la contraseña expirada ni renovar una sesión', async () => {
      const email = unknownEmail();
      await register(email).expect(202);
      const change = await asClient(
        http.put(`${PREFIX}/auth/change-expired-password`),
      ).send({
        email,
        encryptedOldPassword: rsaEncrypt(pem, E2E_PASSWORD),
        encryptedNewPassword: rsaEncrypt(pem, 'Nueva-Passw0rd!9'),
      });
      expect(change.status).toBe(401);
      expect(change.body.error.errorCode).toBe('INVALID_CREDENTIALS');

      await verifyEmail(http, email);
      const session = await login(http, email, E2E_PASSWORD);
      await db.extended.users.update({
        where: { email },
        data: { status: 'PENDING_VERIFICATION' },
      });
      await asClient(http.post(`${PREFIX}/auth/refresh-token`))
        .set('Cookie', session.refreshCookie!)
        .expect(401);
    });
  });

  describe('PUT /auth/change-expired-password', () => {
    // CP-BE-ENUM-016
    it('todos los fallos de identificación responden el mismo 401', async () => {
      const real = await newUser();
      const noCredential = await credentialless();
      const change = (email: string) =>
        asClient(http.put(`${PREFIX}/auth/change-expired-password`)).send({
          email,
          encryptedOldPassword: rsaEncrypt(pem, 'Mala-Passw0rd!1'),
          encryptedNewPassword: rsaEncrypt(pem, 'Nueva-Passw0rd!9'),
        });

      const wrong = await change(real.email);
      const ghost = await change(unknownEmail());
      const missing = await change(noCredential.email);

      expect(wrong.status).toBe(401);
      expect(wrong.body.error.errorCode).toBe('INVALID_CREDENTIALS');
      expect(shape(ghost)).toEqual(shape(wrong));
      expect(shape(missing)).toEqual(shape(wrong));
    });
  });

  describe('POST /onboarding', () => {
    const register = (email: string, password: string) =>
      asClient(http.post(`${PREFIX}/onboarding`)).send({
        firstName: 'Enum',
        lastName: 'Prueba',
        email,
        phoneNumber: '0981555222',
        password: rsaEncrypt(pem, password),
        confirmPassword: rsaEncrypt(pem, password),
        acceptTerms: true,
      });

    // CP-BE-ENUM-017
    it('un correo ya registrado recibe la misma respuesta, sin tocar la cuenta y con aviso al dueño', async () => {
      const { email } = await newUser();
      const other = 'Otra-Passw0rd!7';

      const duplicated = await register(email, other);
      const fresh = await register(unknownEmail(), other);

      expect(fresh.status).toBe(202);
      expect(shape(duplicated)).toEqual(shape(fresh));
      await login(http, email, E2E_PASSWORD);
      expect((await rawLogin(http, email, other)).status).toBe(401);
      expect(await waitForMail(email, '/auth/forgot-password')).toBe(true);
    });

    // CP-BE-ENUM-018
    it('una contraseña débil falla igual con correo nuevo o registrado y no crea la cuenta', async () => {
      const { email } = await newUser();
      const ghost = unknownEmail();

      const duplicated = await register(email, 'corta');
      const fresh = await register(ghost, 'corta');

      expect(fresh.status).toBe(400);
      expect(shape(duplicated)).toEqual(shape(fresh));
      expect(await db.extended.users.count({ where: { email: ghost } })).toBe(
        0,
      );
    });

    // CP-BE-ENUM-019
    it('el aviso respeta el idioma del pedido', async () => {
      const { email } = await newUser();

      await register(email, E2E_PASSWORD).set('x-lang', 'en').expect(202);

      expect(await waitForMail(email, 'Someone tried to sign up')).toBe(true);
    });
  });
});
