/* eslint-disable */
/**
 * Suite: lecturas de staff del detalle de pago y de categoría.
 * Casos: CP-BE-ADM-040..043 (ver test/qa/casos/CP-ADM.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; PAYMENT_GATEWAY_PROVIDER=fake.
 */
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
  unwrap,
  staffToken,
} from './helpers/e2e-app';
import {
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryId,
  registerUser,
} from './helpers/w2';
import { completedPaymentFor } from './helpers/w4';

const UNKNOWN = '00000000-0000-4000-8000-000000000000';

describe('Lecturas de staff (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let admin: string;
  let staff: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    staff = await staffToken();
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // CP-BE-ADM-040
  it('el detalle de un pago trae partes, saldo reembolsable y reembolsos', async () => {
    const categoryId = await plomeriaCategoryId(http);
    const pro = await createApprovedPro(http, staff, categoryId);
    const client = await registerUser(http, 'adl', 'Cliente');
    const { payment } = await completedPaymentFor(
      http,
      client,
      pro,
      categoryId,
      await firstServiceTypeId(http),
    );
    const url = `${PREFIX}/admin/payments/${payment.referenceId}`;
    const detail = async () =>
      unwrap((await http.get(url).set(bearer(staff)).expect(200)).body);

    const before = await detail();
    expect(before.refunds).toEqual([]);
    expect(before.refundableAmount).toBe(before.totalAmount);
    expect(before).not.toHaveProperty('paymentDetails');

    await http
      .post(`${url}/refund`)
      .set(bearer(staff))
      .send({ amount: 1000, reason: 'customer_request' })
      .expect(200);

    const after = await detail();
    expect(after.refundableAmount).toBe(before.totalAmount - 1000);
    expect(after.refunds).toEqual([expect.objectContaining({ amount: 1000 })]);
  });

  // CP-BE-ADM-041
  it('un pago inexistente responde 404 y las rutas literales siguen resolviendo', async () => {
    await http
      .get(`${PREFIX}/admin/payments/${UNKNOWN}`)
      .set(bearer(staff))
      .expect(404);
    await http
      .get(`${PREFIX}/admin/payments/summary`)
      .set(bearer(staff))
      .expect(200);
  });

  // CP-BE-ADM-042
  it('el staff ve el detalle de una categoría oculta', async () => {
    const created = unwrap(
      (
        await http
          .post(`${PREFIX}/admin/categories`)
          .set(bearer(staff))
          .send({ name: `Oculta ${uniqueSuffix()}`, isVisible: false })
          .expect(201)
      ).body,
    );

    const detail = unwrap(
      (
        await http
          .get(`${PREFIX}/admin/categories/${created.id}`)
          .set(bearer(staff))
          .expect(200)
      ).body,
    );
    expect(detail).toMatchObject({ id: created.id, isVisible: false });
    expect(detail).not.toHaveProperty('professionals');

    await http
      .delete(`${PREFIX}/admin/categories/${created.id}`)
      .set(bearer(staff))
      .expect(204);
  });

  // CP-BE-ADM-043
  it('un cliente no accede a ninguno de los dos detalles', async () => {
    const client = await registerUser(http, 'adl2', 'Cliente');

    await http
      .get(`${PREFIX}/admin/payments/${UNKNOWN}`)
      .set(bearer(client.token))
      .expect(401);
    await http
      .get(`${PREFIX}/admin/categories/1`)
      .set(bearer(client.token))
      .expect(401);
  });
});
