/* eslint-disable */
/**
 * Suite: límites y exposición en el borde de la API (healthcheck, IP del cliente, canales).
 * Casos: CP-BE-SEC-BORDE-001..005 (ver test/qa/casos/CP-SEC.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: stack e2e arriba. Fuerza límites bajos en process.env solo en este archivo y
 *        limpia las claves `rl:*` de Redis antes y después.
 */
import Redis from 'ioredis';
import {
  basic,
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
} from './helpers/e2e-app';

describe('Borde de la API (e2e real)', () => {
  let ctx: E2eApp;
  let redis: Redis;
  const overrides: Record<string, string> = {
    RATE_LIMIT_MULTIPLIER: '1',
    BFF_FORWARD_SECRET: 'e2e-bff-forward-secret-0123456789abcdef',
  };
  const previous: Record<string, string | undefined> = {};

  const clearLimiterKeys = async () => {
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
    await clearLimiterKeys();
    ctx = await bootApp();
  });

  afterAll(async () => {
    await ctx?.close();
    await clearLimiterKeys();
    await redis.quit();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  // CP-BE-SEC-BORDE-001
  it('el healthcheck público no expone dependencias ni versión, y el detalle exige sesión', async () => {
    const res = await ctx.http.get('/tekoapp-backend/api/healthcheck');
    expect(JSON.stringify(res.body)).not.toMatch(/postgres|redis|version/i);
    await ctx.http
      .get('/tekoapp-backend/api/v1/admin/healthcheck/details')
      .expect(401);
  });

  // CP-BE-SEC-BORDE-002
  it('un usuario común no puede encolar un email con texto libre -> 403', async () => {
    const { accessToken } = await login(
      ctx.http,
      FIXTURE.clienteA.email,
      FIXTURE.clienteA.password,
    );
    await ctx.http
      .post(`${PREFIX}/notifications`)
      .set(bearer(accessToken))
      .send({ title: 't', message: 'm', type: 'system', channels: ['email'] })
      .expect(403);
  });

  // CP-BE-SEC-BORDE-003
  it('la IP reenviada solo cuenta con la clave del BFF', async () => {
    await clearLimiterKeys();
    const failed = (ip: string, key?: string) => {
      const req = ctx.http
        .post(`${PREFIX}/auth/nonce`)
        .auth('tekoapp-web', 'incorrecto')
        .set('X-Teko-Client-Ip', ip);
      return key ? req.set('X-Teko-Bff-Key', key) : req;
    };
    // Sin clave, cambiar la IP declarada no evita el bloqueo.
    for (let i = 1; i <= 5; i++) await failed(`203.0.113.${i}`).expect(401);
    await failed('203.0.113.99').expect(429);
    // Con la clave, cada navegador tiene su propio cupo.
    await failed('198.51.100.1', overrides.BFF_FORWARD_SECRET).expect(401);
    await clearLimiterKeys();
  });

  // CP-BE-SEC-BORDE-005
  it.each<['get' | 'post', string, number]>([
    ['post', 'admin/payments/00000000-0000-4000-8000-000000000000/refund', 20],
    ['post', 'uploads/image', 10],
    ['get', 'locations/nearby', 30],
  ])('%s %s responde 429 al pasar su cupo de %i', async (verb, path, max) => {
    await clearLimiterKeys();
    const send = () => ctx.http[verb](`${PREFIX}/${path}`);

    // Sin sesión: el limitador corre antes que los guards.
    for (let i = 1; i <= max; i++) expect((await send()).status).not.toBe(429);
    await send().expect(429);
    await clearLimiterKeys();
  });

  // CP-BE-SEC-BORDE-004
  it('el envío de correos se limita por dirección de destino', async () => {
    await clearLimiterKeys();
    const email = `destino_${uniqueSuffix()}@e2e.tekoapp.local`;
    const send = () =>
      basic(ctx.http.post(`${PREFIX}/auth/email/send-verification`)).send({
        email,
      });
    for (let i = 1; i <= 3; i++) await send().expect(404);
    await send().expect(429);
    await clearLimiterKeys();
  });
});
