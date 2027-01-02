/* eslint-disable */
/**
 * Suite: contrato de error uniforme de la API (400/401/403/404/409 comparten forma
 * {success:false, error:{code, message, error, timestamp, path}}). Las desviaciones son defectos
 * registrados como DEF-BE y corregidos en esta rama (el DEF va en el nombre del test).
 * Casos: CP-BE-ERR-001..005 (el 429 es CP-BE-ERR-006 en auth-rate-limit.e2e-real-spec.ts)
 *        (ver test/qa/casos/CP-AUTH.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: stack e2e arriba y sembrado; fixtures admin y cliente_a.
 * Trazabilidad: M1/M2 del plan maestro; hallazgo transversal de contrato de error
 */
import request = require('supertest');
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
  uniqueSuffix,
} from './helpers/e2e-app';
import { plomeriaCategoryRef } from './helpers/w2';

const HTTP_NAME: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
};

describe('Contrato de error uniforme (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let pem: string;
  let cliente: string;
  let profesional: string;
  let categoryRef: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    pem = await getPublicKey(http);
    cliente = (
      await login(http, FIXTURE.clienteA.email, FIXTURE.clienteA.password)
    ).accessToken;
    profesional = (
      await login(http, FIXTURE.proAprobado.email, FIXTURE.proAprobado.password)
    ).accessToken;
    categoryRef = await plomeriaCategoryRef(http);
  });
  afterAll(async () => {
    await ctx?.close();
  });

  const onboard = (email: string, confirm = E2E_PASSWORD) =>
    asClient(http.post(`${PREFIX}/onboarding`)).send({
      firstName: 'Err',
      lastName: 'Contrato',
      email,
      phoneNumber: '0981555111',
      password: rsaEncrypt(pem, E2E_PASSWORD),
      confirmPassword: rsaEncrypt(pem, confirm),
      acceptTerms: true,
    });

  const triggers: Array<[number, string, () => request.Test]> = [
    [
      400,
      'onboarding con passwords distintas',
      () =>
        onboard(`err_${uniqueSuffix()}@e2e.tekoapp.local`, 'Otra-Passw0rd!1'),
    ],
    [
      401,
      'endpoint protegido sin token',
      () => http.get(`${PREFIX}/auth/scope`),
    ],
    [
      403,
      'cliente en endpoint admin',
      () => http.get(`${PREFIX}/admin/ai-disclosures`).set(bearer(cliente)),
    ],
    [
      404,
      'categoría inexistente',
      () =>
        http.get(`${PREFIX}/categories/3d1f1b9a-6a54-4b6e-9c52-0b6e2f6a9f11`),
    ],
    [
      409,
      'profesional que se postula de nuevo',
      () =>
        http.post(`${PREFIX}/professionals`).set(bearer(profesional)).send({
          categoryReferenceId: categoryRef,
          description: 'Postulación repetida',
          hourlyRate: 40000,
        }),
    ],
  ];

  // CP-BE-ERR-001..005: forma común (success/code/message/timestamp/path).
  it.each(triggers)(
    '%i (%s): envelope {success:false, error:{code,message,timestamp,path}}',
    async (status, _label, call) => {
      const res = await call();
      expect(res.status).toBe(status);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(status);
      expect(typeof res.body.error.message).toBe('string');
      expect(res.body.error.message.length).toBeGreaterThan(0);
      expect(Number.isNaN(Date.parse(res.body.error.timestamp))).toBe(false);
      expect(res.body.error.path).toContain(PREFIX);
    },
  );

  // CP-BE-ERR-007: 401/403/404/409 incluyen el nombre HTTP en error.error.
  it.each(triggers.filter(([s]) => s !== 400))(
    '%i (%s): error.error con el nombre HTTP',
    async (status, _label, call) => {
      const res = await call();
      expect(res.body.error.error).toBe(HTTP_NAME[status]);
    },
  );

  // CP-BE-ERR-008
  it('DEF-BE-007: el 400 debe incluir error.error "Bad Request" como el resto', async () => {
    const res = await triggers[0][2]();
    expect(res.body.error.error).toBe('Bad Request');
  });

  // CP-BE-ERR-009
  it('DEF-BE-001: un body inválido debe usar el mismo envelope de error', async () => {
    const res = await asClient(http.post(`${PREFIX}/onboarding`)).send({
      email: 'nope',
    });
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe(res.status);
  });

  // CP-BE-ERR-010
  it('S2-A05: JSON mal formado -> 400 sin stack ni rutas internas en la respuesta', async () => {
    const res = await asClient(http.post(`${PREFIX}/onboarding`))
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/\bat \S+ \(|node_modules|\.ts:\d+|stack/i);
  });

  // CP-BE-ERR-011
  it('S2-A05: cabeceras de seguridad en las respuestas de la API', async () => {
    const res = await http.get(`${PREFIX}/countries`);
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['permissions-policy']).toContain('geolocation=()');
    expect(res.headers['strict-transport-security']).toContain('max-age=');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain(
      "frame-ancestors 'self'",
    );
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
