/* eslint-disable */
/**
 * Suite: solicitudes de reembolso (el pagador solicita, staff aprueba o rechaza) con la pasarela fake.
 * Casos: CP-BE-RR-001..009 (ver test/qa/casos/CP-RR.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; PAYMENT_GATEWAY_PROVIDER=fake; migración
 *        20261228120000_add_refund_requests aplicada.
 */
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  unwrap,
  staffToken,
} from './helpers/e2e-app';
import {
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryId,
  registerUser,
  NewUser,
} from './helpers/w2';
import { completedPaymentFor } from './helpers/w4';
import { waitForNotification } from './helpers/notifications';

const reason = 'El profesional no terminó el trabajo acordado';
const decisionReason = 'Revisado con las dos partes del servicio';

describe('Solicitudes de reembolso (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let admin: string;
  let staff: string;
  let categoryId: number;
  let serviceTypeId: number;
  let pro: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    staff = await staffToken();
    categoryId = await plomeriaCategoryId(http);
    serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, staff, categoryId);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  const paidClient = async () => {
    const client: NewUser = await registerUser(http, 'rr', 'Cliente');
    const { payment } = await completedPaymentFor(
      http,
      client,
      pro,
      categoryId,
      serviceTypeId,
    );
    return { client, payment };
  };
  const ask = (token: string, ref: string, body: object = { reason }) =>
    http
      .post(`${PREFIX}/payments/${ref}/refund-requests`)
      .set(bearer(token))
      .send(body);
  const decide = (
    token: string,
    ref: string,
    action: 'approve' | 'reject',
    body: object = { decisionReason },
  ) =>
    http
      .post(`${PREFIX}/admin/refund-requests/${ref}/${action}`)
      .set(bearer(token))
      .send(body);
  const paymentOf = async (token: string, ref: string) =>
    unwrap(
      (
        await http
          .get(`${PREFIX}/payments/${ref}`)
          .set(bearer(token))
          .expect(200)
      ).body,
    );
  const mine = async (token: string) =>
    unwrap(
      (
        await http
          .get(`${PREFIX}/refund-requests/me`)
          .set(bearer(token))
          .expect(200)
      ).body,
    );

  // CP-BE-RR-001
  it('solicitar -> aprobar: ejecuta el reembolso total una sola vez y queda APPROVED', async () => {
    const { client, payment } = await paidClient();
    const created = unwrap(
      (await ask(client.token, payment.referenceId).expect(201)).body,
    );
    expect(created).toMatchObject({ status: 'PENDING', amount: null });
    await ask(client.token, payment.referenceId).expect(409);

    const approved = unwrap(
      (await decide(staff, created.referenceId, 'approve').expect(200)).body,
    );
    expect(approved).toMatchObject({ status: 'APPROVED', decisionReason });
    expect(approved.refundTransactionRef).toBeTruthy();
    expect((await paymentOf(client.token, payment.referenceId)).status).toBe(
      'REFUNDED',
    );
    await decide(staff, created.referenceId, 'approve').expect(409);
    await decide(staff, created.referenceId, 'reject').expect(409);
  });

  // CP-BE-RR-002
  it('aprobación parcial: el pago queda PARTIAL_REFUNDED y admite otra solicitud por el saldo', async () => {
    const { client, payment } = await paidClient();
    const created = unwrap(
      (
        await ask(client.token, payment.referenceId, {
          reason,
          amount: 1000,
        }).expect(201)
      ).body,
    );
    await decide(staff, created.referenceId, 'approve').expect(200);
    const detail = await paymentOf(client.token, payment.referenceId);
    expect(detail.status).toBe('PARTIAL_REFUNDED');
    await ask(client.token, payment.referenceId, {
      reason,
      amount: 100000000,
    }).expect(400);
    await ask(client.token, payment.referenceId).expect(201);
  });

  // CP-BE-RR-003
  it('solicitar -> rechazar: el pago no cambia y el usuario ve el motivo', async () => {
    const { client, payment } = await paidClient();
    const created = unwrap(
      (await ask(client.token, payment.referenceId).expect(201)).body,
    );
    await decide(staff, created.referenceId, 'reject', {}).expect(400);
    await decide(staff, created.referenceId, 'reject').expect(200);
    const list = await mine(client.token);
    expect(list.data[0]).toMatchObject({ status: 'REJECTED', decisionReason });
    expect(list.data[0]).not.toHaveProperty('decidedBy');
    expect((await paymentOf(client.token, payment.referenceId)).status).toBe(
      'COMPLETED',
    );
  });

  // CP-BE-RR-004
  it('cancelar: solo mientras está pendiente', async () => {
    const { client, payment } = await paidClient();
    const created = unwrap(
      (await ask(client.token, payment.referenceId).expect(201)).body,
    );
    const cancel = () =>
      http
        .post(`${PREFIX}/refund-requests/${created.referenceId}/cancel`)
        .set(bearer(client.token));
    await cancel().expect(200);
    await cancel().expect(409);
    await decide(staff, created.referenceId, 'approve').expect(409);
  });

  // CP-BE-RR-005
  it('otro usuario no puede solicitar sobre un pago ajeno ni ver o cancelar solicitudes ajenas', async () => {
    const { client, payment } = await paidClient();
    const other = await registerUser(http, 'rr', 'Otro');
    await ask(other.token, payment.referenceId).expect(404);
    const created = unwrap(
      (await ask(client.token, payment.referenceId).expect(201)).body,
    );
    await http
      .post(`${PREFIX}/refund-requests/${created.referenceId}/cancel`)
      .set(bearer(other.token))
      .expect(404);
    expect((await mine(other.token)).data).toHaveLength(0);
  });

  // CP-BE-RR-007
  it('filtra por paymentReferenceId las propias y las de staff', async () => {
    const { client, payment } = await paidClient();
    const { payment: second } = await completedPaymentFor(
      http,
      client,
      pro,
      categoryId,
      serviceTypeId,
    );
    await ask(client.token, payment.referenceId).expect(201);
    await ask(client.token, second.referenceId).expect(201);
    const listBy = (token: string, path: string, ref: string) =>
      http
        .get(`${PREFIX}/${path}?paymentReferenceId=${ref}`)
        .set(bearer(token));

    for (const [token, path] of [
      [client.token, 'refund-requests/me'],
      [staff, 'admin/refund-requests'],
    ]) {
      const list = unwrap(
        (await listBy(token, path, payment.referenceId).expect(200)).body,
      );
      expect(list.data.map((r: any) => r.paymentReferenceId)).toEqual([
        payment.referenceId,
      ]);
    }
    const other = await registerUser(http, 'rr', 'Otro');
    const foreign = unwrap(
      (
        await listBy(
          other.token,
          'refund-requests/me',
          payment.referenceId,
        ).expect(200)
      ).body,
    );
    expect(foreign.data).toEqual([]);
    await listBy(client.token, 'refund-requests/me', 'no-es-uuid').expect(400);
  });

  // CP-BE-RR-008
  it.each([
    ['approve', 'refund_request_approved'],
    ['reject', 'refund_request_rejected'],
  ] as const)(
    '%s avisa con el referenceId del pago y el de la solicitud',
    async (action, type) => {
      const { client, payment } = await paidClient();
      const created = unwrap(
        (await ask(client.token, payment.referenceId).expect(201)).body,
      );

      await decide(staff, created.referenceId, action).expect(200);
      const notification = await waitForNotification(http, client.token, type);

      expect(notification.data).toEqual({
        referenceId: payment.referenceId,
        refundRequestReferenceId: created.referenceId,
      });
    },
  );

  // CP-BE-RR-009
  it('el reembolso directo de staff avisa con el referenceId del pago', async () => {
    const { client, payment } = await paidClient();

    await http
      .post(`${PREFIX}/admin/payments/${payment.referenceId}/refund`)
      .set(bearer(staff))
      .send({ amount: 1000, reason: 'other' })
      .expect(200);
    const notification = await waitForNotification(
      http,
      client.token,
      'payment_refunded',
    );

    expect(notification.data).toEqual({ referenceId: payment.referenceId });
  });

  // CP-BE-RR-006
  it('un cliente no puede decidir ni listar las solicitudes de staff', async () => {
    const { client, payment } = await paidClient();
    const created = unwrap(
      (await ask(client.token, payment.referenceId).expect(201)).body,
    );
    for (const action of ['approve', 'reject'] as const) {
      const res = await decide(client.token, created.referenceId, action);
      expect([401, 403]).toContain(res.status);
    }
    const list = await http
      .get(`${PREFIX}/admin/refund-requests`)
      .set(bearer(client.token));
    expect([401, 403]).toContain(list.status);
    await http.get(`${PREFIX}/admin/refund-requests`).expect(401);
    expect((await paymentOf(client.token, payment.referenceId)).status).toBe(
      'COMPLETED',
    );
  });
});
