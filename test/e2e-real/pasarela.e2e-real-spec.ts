/* eslint-disable */
/**
 * Suite: pasarela de pagos agnóstica con el provider FAKE (checkout embebido, callback verificado,
 * estado, conciliación y reembolsos GATEWAY/MANUAL).
 * Casos: CP-BE-GW-040..060 (ver test/qa/casos/CP-GW.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; .env.e2e con PAYMENT_GATEWAY_PROVIDER=fake. El provider fake
 *        tiene las capacidades de Dinelco (reversa total única en 24 h). No se llama a ninguna red externa.
 * Trazabilidad: openspec/ecosystem/dinelco-checkout-spec.md; DEF-BE-052 (pasarela inexistente).
 */
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { FakeProvider } from '../../src/modules/payment-gateway/providers/fake.provider';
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
import { completedService, gatewayDecide, paymentBody } from './helpers/w3';

const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';

describe('Pasarela de pagos agnóstica (fake, e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let fake: FakeProvider;
  let admin: string;
  let staff: string;
  let categoryId: number;
  let serviceTypeId: number;
  let pro: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    fake = ctx.app.get(FakeProvider);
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

  const newClient = (): Promise<NewUser> => registerUser(http, 'gw', 'Cliente');
  const pending = async (client: NewUser, amount = 100000) => {
    const svc = await completedService(
      http,
      client.token,
      pro,
      categoryId,
      serviceTypeId,
      amount,
    );
    const res = await http
      .post(`${PREFIX}/payments`)
      .set(bearer(client.token))
      .send(paymentBody(svc.referenceId, pro, { amount }))
      .expect(201);
    return unwrap(res.body);
  };
  const status = async (ref: string, token: string) =>
    unwrap(
      (
        await http
          .get(`${PREFIX}/payments/${ref}/status`)
          .set(bearer(token))
          .expect(200)
      ).body,
    );
  const entity = (ref: string) =>
    db.extended.payments.findUniqueOrThrow({ where: { referenceId: ref } });
  const callback = (body: unknown, provider = 'fake') =>
    http
      .post(`${PREFIX}/payment-gateway/callback/${provider}`)
      .send(body as object);
  const refund = (ref: string, amount: number) =>
    http
      .post(`${PREFIX}/admin/payments/${ref}/refund`)
      .set(bearer(staff))
      .send({ amount, reason: 'customer_request' });

  /** pago PENDING -> sesión -> Aprobar: queda COMPLETED por el callback verificado */
  const completedViaGateway = async (client: NewUser, amount = 100000) => {
    const p = await pending(client, amount);
    await gatewayDecide(http, client.token, p.referenceId, 'APPROVED');
    return p;
  };

  // CP-BE-GW-040
  it('checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider', async () => {
    const c = await newClient();
    const p = await pending(c);
    const res = await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .set(bearer(c.token))
      .expect(201);
    const s = unwrap(res.body);
    expect(Object.keys(s).sort()).toEqual([
      'checkoutFormAction',
      'checkoutOrigin',
      'expirationDate',
      'integrityToken',
      'sessionId',
    ]);
    expect(new Date(s.expirationDate).getTime()).toBeGreaterThan(Date.now());
    expect(s.checkoutFormAction).toContain('/payment-gateway/fake/embed');
    const e = await entity(p.referenceId);
    expect(e.gatewayProvider).toBe('fake');
    expect(e.gatewaySessionId).toBe(s.sessionId);
    // el token no se reutiliza: otra llamada = otra sesión
    const s2 = unwrap(
      (
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
          .set(bearer(c.token))
          .expect(201)
      ).body,
    );
    expect(s2.sessionId).not.toBe(s.sessionId);
    expect(s2.integrityToken).not.toBe(s.integrityToken);
    // y la respuesta del pago no expone datos internos de la pasarela
    const detail = unwrap(
      (
        await http
          .get(`${PREFIX}/payments/${p.referenceId}`)
          .set(bearer(c.token))
          .expect(200)
      ).body,
    );
    expect(detail.gatewayProvider).toBe('fake');
    expect(detail).not.toHaveProperty('gatewaySessionId');
    expect(detail).not.toHaveProperty('gatewayOperationNumber');
  });

  // CP-BE-GW-041
  it('checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING', async () => {
    const owner = await newClient();
    const other = await newClient();
    const p = await pending(owner);
    await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .set(bearer(other.token))
      .expect(403);
    await http
      .post(`${PREFIX}/payments/${UNKNOWN_UUID}/checkout-session`)
      .set(bearer(owner.token))
      .expect(404);
    await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .expect(401);
    await gatewayDecide(http, owner.token, p.referenceId, 'APPROVED');
    const res = await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .set(bearer(owner.token))
      .expect(409);
    expect(res.body.error.errorCode).toBe('PAYMENT_NOT_PENDING');
  });

  // CP-BE-GW-042
  it('página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400', async () => {
    const c = await newClient();
    const p = await pending(c);
    const s = unwrap(
      (
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
          .set(bearer(c.token))
          .expect(201)
      ).body,
    );
    const path = new URL(s.checkoutFormAction).pathname;
    const get = await http
      .get(path)
      .query({ JWT: s.integrityToken })
      .expect(200);
    expect(get.headers['content-type']).toContain('text/html');
    expect(get.text).toContain('Aprobar');
    expect(get.text).toContain('Rechazar');
    expect(get.text).toContain('postMessage');
    expect(get.headers['x-frame-options']).toBeUndefined();
    expect(get.headers['content-security-policy']).toContain(
      'frame-ancestors http://localhost:3001',
    );
    const post = await http
      .post(path)
      .type('form')
      .send({ JWT: s.integrityToken })
      .expect(200);
    expect(post.text).toContain('Aprobar');
    await http.get(path).query({ JWT: 'fake.x.y' }).expect(400);
    await http.get(path).expect(400);
  });

  // CP-BE-GW-043
  it('flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email', async () => {
    const c = await newClient();
    const p = await pending(c);
    const { session, message } = await gatewayDecide(
      http,
      c.token,
      p.referenceId,
      'APPROVED',
    );
    expect(message.paymentStatus).toBe('payment.success');
    expect(message.receiptData).toMatchObject({
      currency: 'PYG',
      operationNumber: expect.any(String),
    });
    expect(typeof message.timestamp).toBe('string');
    const st = await status(p.referenceId, c.token);
    expect(st).toMatchObject({ status: 'COMPLETED', gatewayProvider: 'fake' });
    expect(st.paidAt).toBeTruthy();
    const e = await entity(p.referenceId);
    expect(e.gatewayOperationNumber).toBe(message.receiptData.operationNumber);
    const txns = await db.extended.paymentTransaction.findMany({
      where: { paymentId: e.id, type: 'PAYMENT' },
    });
    expect(txns.map((t) => t.status)).toEqual(['COMPLETED']);
    // propina (solo sobre pagos COMPLETED)
    await http
      .post(`${PREFIX}/payments/${p.referenceId}/tip`)
      .set(bearer(c.token))
      .send({ mode: 'PERCENTAGE', percentage: 10 })
      .expect(201);
    // reembolso habilitado: reversa total dentro de 24 h -> GATEWAY
    const r = unwrap(
      (await refund(p.referenceId, Number(p.totalAmount)).expect(200)).body,
    );
    expect(r.refund).toMatchObject({ method: 'GATEWAY', status: 'COMPLETED' });
    expect(r.status).toBe('REFUNDED');
    expect(session.sessionId).toBeTruthy();
    // comprobante por email (MailHog)
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      const m = await fetch(
        `http://localhost:58025/api/v2/search?kind=to&query=${encodeURIComponent(c.email)}`,
      ).then((r) => r.json() as Promise<{ items: any[] }>);
      found = m.items.some((it) =>
        JSON.stringify(it.Content.Headers.Subject ?? '').includes(
          'Comprobante',
        ),
      );
      if (!found) await new Promise((r) => setTimeout(r, 300));
    }
    expect(found).toBe(true);
  });

  // CP-BE-GW-044
  it('Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión', async () => {
    const c = await newClient();
    const p = await pending(c);
    const { message } = await gatewayDecide(
      http,
      c.token,
      p.referenceId,
      'REJECTED',
    );
    expect(message.paymentStatus).toBe('payment.failed');
    expect(message.data).toBeDefined();
    const st = await status(p.referenceId, c.token);
    expect(st.status).toBe('FAILED');
    expect(st.failureReason).toBe('GATEWAY_REJECTED');
    await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .set(bearer(c.token))
      .expect(409);
  });

  // CP-BE-GW-045
  it('callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después', async () => {
    const c = await newClient();
    const p = await pending(c);
    const s = unwrap(
      (
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
          .set(bearer(c.token))
          .expect(201)
      ).body,
    );
    // la pasarela aprueba, pero el callback aún no llegó
    fake.decide(fake.resolveToken(s.integrityToken)!, 'APPROVED');
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        callback({ clientReferenceId: p.referenceId }),
      ),
    );
    results.forEach((r) => {
      expect(r.status).toBe(200);
      expect(unwrap(r.body)).toEqual({ received: true });
    });
    const after = await entity(p.referenceId);
    expect(after.status).toBe('COMPLETED');
    const txns = await db.extended.paymentTransaction.findMany({
      where: { paymentId: after.id, type: 'PAYMENT' },
    });
    expect(txns).toHaveLength(1);
    expect(txns[0].status).toBe('COMPLETED');
    // un callback posterior no cambia nada
    await callback({ clientReferenceId: p.referenceId }).expect(200);
    const again = await entity(p.referenceId);
    expect(again.paidAt!.getTime()).toBe(after.paidAt!.getTime());
    expect(again.status).toBe('COMPLETED');
  });

  // CP-BE-GW-046
  it('callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING)', async () => {
    const c = await newClient();
    const p = await pending(c);
    const { message } = await gatewayDecide(
      http,
      c.token,
      p.referenceId,
      'APPROVED',
      {
        reportedAmount: 1,
      },
    );
    expect(message.paymentStatus).toBe('payment.success'); // el evento del iframe es solo UI
    const st = await status(p.referenceId, c.token);
    expect(st.status).toBe('PENDING');
    expect((await entity(p.referenceId)).paidAt).toBeNull();
  });

  // CP-BE-GW-047
  it('callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT', async () => {
    const c = await newClient();
    const p = await pending(c); // sin sesión: gatewayProvider null
    for (const [body, prov] of [
      [{ clientReferenceId: UNKNOWN_UUID }, 'fake'],
      [
        { clientReferenceId: p.referenceId, payment: { status: 'APPROVED' } },
        'fake',
      ],
      [{ clientReferenceId: p.referenceId }, 'nope'],
      [{ clientReferenceId: p.referenceId }, 'dinelco'],
      [{}, 'fake'],
      [{ clientReferenceId: 'no-es-uuid' }, 'fake'],
    ] as const) {
      const r = await callback(body, prov);
      expect(r.status).toBe(200);
      expect(unwrap(r.body)).toEqual({ received: true });
    }
    expect((await status(p.referenceId, c.token)).status).toBe('PENDING');
  });

  // CP-BE-GW-048
  it('un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable)', async () => {
    const c = await newClient();
    const p = await pending(c);
    await http
      .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
      .set(bearer(c.token))
      .expect(201);
    await callback({
      clientReferenceId: p.referenceId,
      payment: {
        status: 'APPROVED',
        amount: Number(p.totalAmount),
        currency: 'PYG',
      },
    }).expect(200);
    expect((await entity(p.referenceId)).status).toBe('PENDING');
  });

  // CP-BE-GW-049
  it('GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401', async () => {
    const c = await newClient();
    const other = await newClient();
    const p = await pending(c);
    expect((await status(p.referenceId, c.token)).status).toBe('PENDING');
    expect((await status(p.referenceId, admin)).status).toBe('PENDING');
    await http
      .get(`${PREFIX}/payments/${p.referenceId}/status`)
      .set(bearer(other.token))
      .expect(403);
    await http
      .get(`${PREFIX}/payments/${UNKNOWN_UUID}/status`)
      .set(bearer(c.token))
      .expect(404);
    await http.get(`${PREFIX}/payments/${p.referenceId}/status`).expect(401);
  });

  // CP-BE-GW-050
  it('el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública)', async () => {
    const c = await newClient();
    const p = await pending(c);
    const s = unwrap(
      (
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
          .set(bearer(c.token))
          .expect(201)
      ).body,
    );
    fake.decide(fake.resolveToken(s.integrityToken)!, 'APPROVED');
    expect((await status(p.referenceId, c.token)).status).toBe('COMPLETED');
  });

  // CP-BE-GW-051
  it('conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin', async () => {
    const c = await newClient();
    const p = await pending(c);
    const s = unwrap(
      (
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
          .set(bearer(c.token))
          .expect(201)
      ).body,
    );
    fake.decide(fake.resolveToken(s.integrityToken)!, 'APPROVED');
    await http
      .post(`${PREFIX}/admin/payments/reconcile`)
      .set(bearer(c.token))
      .expect(401);
    const res = await http
      .post(`${PREFIX}/admin/payments/reconcile`)
      .query({ olderThanMinutes: 0, limit: 200 })
      .set(bearer(staff))
      .expect(200);
    const out = unwrap(res.body);
    expect(out.completed).toBeGreaterThanOrEqual(1);
    expect(out.errors).toBe(0);
    expect((await entity(p.referenceId)).status).toBe('COMPLETED');
  });

  // CP-BE-GW-052
  it('reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400)', async () => {
    const c = await newClient();
    const p = await completedViaGateway(c);
    const r = unwrap(
      (await refund(p.referenceId, Number(p.totalAmount)).expect(200)).body,
    );
    expect(r.refund).toMatchObject({ method: 'GATEWAY', status: 'COMPLETED' });
    expect(r.refund.reason).toBeUndefined();
    await refund(p.referenceId, 1).expect(400);
    const txn = await db.extended.paymentTransaction.findFirstOrThrow({
      where: { referenceId: r.refund.transactionId },
    });
    expect(txn.status).toBe('COMPLETED');
    expect(txn.externalReference).toBeTruthy();
  });

  // CP-BE-GW-053
  it('reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total', async () => {
    const c = await newClient();
    const p = await completedViaGateway(c);
    const total = Number(p.totalAmount);
    const r1 = unwrap((await refund(p.referenceId, 1000).expect(200)).body);
    expect(r1.refund).toMatchObject({
      method: 'MANUAL',
      reason: 'PROVIDER_NO_PARTIAL',
      status: 'PENDING_MANUAL',
      amount: 1000,
    });
    expect(r1.status).toBe('PARTIAL_REFUNDED');
    const r2 = unwrap((await refund(p.referenceId, 2000).expect(200)).body);
    expect(r2.refund).toMatchObject({
      method: 'MANUAL',
      reason: 'PROVIDER_NO_MULTIPLE',
    });
    await refund(p.referenceId, total).expect(400);
    const rest = total - 3000;
    const r3 = unwrap((await refund(p.referenceId, rest).expect(200)).body);
    expect(r3.status).toBe('REFUNDED');
    expect(r3.refund.method).toBe('MANUAL');
  });

  // CP-BE-GW-054
  it('reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW', async () => {
    const c = await newClient();
    const p = await completedViaGateway(c);
    await db.extended.payments.update({
      where: { referenceId: p.referenceId },
      data: { paidAt: new Date(Date.now() - 25 * 3600_000) },
    });
    const r = unwrap(
      (await refund(p.referenceId, Number(p.totalAmount)).expect(200)).body,
    );
    expect(r.refund).toMatchObject({
      method: 'MANUAL',
      reason: 'OUTSIDE_REFUND_WINDOW',
      status: 'PENDING_MANUAL',
    });
  });

  // CP-BE-GW-055
  it('confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente', async () => {
    const c = await newClient();
    const p = await completedViaGateway(c);
    const r = unwrap((await refund(p.referenceId, 1000).expect(200)).body);
    const txId = r.refund.transactionId;
    const confirmUrl = `${PREFIX}/admin/payments/${p.referenceId}/refunds/${txId}/confirm`;
    const queue = unwrap(
      (
        await http
          .get(`${PREFIX}/admin/payments/refunds/pending-manual`)
          .set(bearer(staff))
          .expect(200)
      ).body,
    ) as any[];
    expect(
      queue.some(
        (q) => q.transactionId === txId && q.reason === 'PROVIDER_NO_PARTIAL',
      ),
    ).toBe(true);
    await http
      .post(confirmUrl)
      .set(bearer(c.token))
      .send({ note: 'ok ok' })
      .expect(401);
    await http
      .post(confirmUrl)
      .set(bearer(staff))
      .send({ note: 'x' })
      .expect(400);
    await http.post(confirmUrl).set(bearer(staff)).send({}).expect(400);
    await http
      .post(confirmUrl)
      .set(bearer(staff))
      .send({ note: 'Transferencia BNF 99 realizada' })
      .expect(200);
    const txn = await db.extended.paymentTransaction.findFirstOrThrow({
      where: { referenceId: txId },
    });
    expect(txn.status).toBe('COMPLETED');
    expect(txn.transactionDetails).toMatchObject({
      method: 'MANUAL',
      confirmationNote: 'Transferencia BNF 99 realizada',
      confirmedBy: expect.any(String),
      confirmedAt: expect.any(String),
    });
    const dup = await http
      .post(confirmUrl)
      .set(bearer(staff))
      .send({ note: 'otra vez' })
      .expect(409);
    expect(dup.body.error.errorCode).toBe('REFUND_ALREADY_CONFIRMED');
    // ya no está en la cola
    const queue2 = unwrap(
      (
        await http
          .get(`${PREFIX}/admin/payments/refunds/pending-manual`)
          .set(bearer(staff))
          .expect(200)
      ).body,
    ) as any[];
    expect(queue2.some((q) => q.transactionId === txId)).toBe(false);
    // un reembolso GATEWAY no se confirma a mano
    const p2 = await completedViaGateway(await newClient());
    const g = unwrap(
      (await refund(p2.referenceId, Number(p2.totalAmount)).expect(200)).body,
    );
    await http
      .post(
        `${PREFIX}/admin/payments/${p2.referenceId}/refunds/${g.refund.transactionId}/confirm`,
      )
      .set(bearer(staff))
      .send({ note: 'no corresponde' })
      .expect(400);
  });

  // CP-BE-GW-056
  it('reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20)', async () => {
    for (let i = 0; i < 20; i++) {
      const p = await completedViaGateway(await newClient());
      const total = Number(p.totalAmount);
      const res = await Promise.all([
        refund(p.referenceId, total),
        refund(p.referenceId, total),
        refund(p.referenceId, total / 2),
      ]);
      const ok = res.filter((r) => r.status === 200);
      expect(res.every((r) => r.status === 200 || r.status === 400)).toBe(true);
      const e = await entity(p.referenceId);
      const refunded = Number((e.refundDetails as any).refundedAmount);
      expect(refunded).toBeLessThanOrEqual(total);
      expect(ok.length).toBeGreaterThanOrEqual(1);
    }
  });

  // CP-BE-GW-057
  it('pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404)', async () => {
    const c = await newClient();
    const p = await pending(c);
    const previous = process.env.PAYMENT_GATEWAY_PROVIDER;
    try {
      process.env.PAYMENT_GATEWAY_PROVIDER = '';
      const res = await http
        .post(`${PREFIX}/payments/${p.referenceId}/checkout-session`)
        .set(bearer(c.token))
        .expect(503);
      expect(res.body.error.errorCode).toBe('PAYMENT_GATEWAY_NOT_CONFIGURED');
      process.env.PAYMENT_GATEWAY_PROVIDER = 'dinelco';
      await http
        .get(`${PREFIX}/payment-gateway/fake/embed`)
        .query({ JWT: 'x' })
        .expect(404);
      process.env.PAYMENT_GATEWAY_PROVIDER = 'fake';
      process.env.NODE_ENV = 'production';
      await http
        .get(`${PREFIX}/payment-gateway/fake/embed`)
        .query({ JWT: 'x' })
        .expect(404);
    } finally {
      process.env.NODE_ENV = 'develop';
      if (previous === undefined) delete process.env.PAYMENT_GATEWAY_PROVIDER;
      else process.env.PAYMENT_GATEWAY_PROVIDER = previous;
    }
  });
});
