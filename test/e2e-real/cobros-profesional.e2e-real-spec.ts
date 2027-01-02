/* eslint-disable */
/**
 * Suite: cobros del profesional (GET /payments/received) y aviso payment_collected.
 * Casos: CP-BE-PAY-069..071 (ver test/qa/casos/CP-PAY.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; PAYMENT_GATEWAY_PROVIDER=fake.
 * Trazabilidad: openspec/decisions.md "Cobros del profesional".
 */
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  unwrap,
} from './helpers/e2e-app';
import { waitForNotification } from './helpers/notifications';
import {
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryRef,
  registerUser,
  NewUser,
} from './helpers/w2';
import { completedPaymentFor, walk } from './helpers/w4';

describe('Cobros del profesional (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let pro: ApprovedPro;
  let otherPro: ApprovedPro;
  let client: NewUser;
  let paymentRef: string;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    const admin = (
      await login(http, FIXTURE.admin.email, FIXTURE.admin.password)
    ).accessToken;
    const categoryRef = await plomeriaCategoryRef(http);
    const serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, admin, categoryRef);
    otherPro = await createApprovedPro(http, admin, categoryRef);
    client = await registerUser(http, 'cob', 'Pagador');
    const { payment } = await completedPaymentFor(
      http,
      client,
      pro,
      categoryRef,
      serviceTypeId,
    );
    paymentRef = payment.referenceId;
  });

  afterAll(async () => {
    await ctx?.close();
  });

  const get = (token: string, path: string) =>
    http.get(`${PREFIX}/payments/${path}`).set(bearer(token));

  // CP-BE-PAY-069
  it('el profesional ve su cobro sin ningún dato del pagador', async () => {
    const list = unwrap((await get(pro.token, 'received').expect(200)).body);
    const detail = unwrap(
      (await get(pro.token, `received/${paymentRef}`).expect(200)).body,
    );

    expect(list.data.map((p: any) => p.referenceId)).toContain(paymentRef);
    expect(detail).toMatchObject({
      referenceId: paymentRef,
      status: 'COMPLETED',
      refundedAmount: 0,
    });
    const keys = walk([list, detail]).map((e) => e.key);
    // ni la PK del pago ni ningún identificador (interno o público) del pagador
    for (const forbidden of [
      'id',
      'userId',
      'userReferenceId',
      'users',
      'email',
      'phoneNumber',
    ]) {
      expect(keys).not.toContain(forbidden);
    }
    expect(JSON.stringify([list, detail])).not.toContain(client.email);
    expect(JSON.stringify([list, detail])).not.toContain(client.referenceId);
    await get(pro.token, 'received?status=FAILED')
      .expect(200)
      .expect((res) => expect(unwrap(res.body).data).toEqual([]));
  });

  // CP-BE-PAY-070
  it('aísla los cobros: otro profesional 404, cliente 403, sin JWT 401 y /:id sigue siendo del pagador', async () => {
    await get(otherPro.token, `received/${paymentRef}`).expect(404);
    await get(client.token, 'received').expect(403);
    await get(client.token, `received/${paymentRef}`).expect(403);
    await http.get(`${PREFIX}/payments/received`).expect(401);
    await get(pro.token, 'received/no-es-uuid').expect(400);
    await get(pro.token, paymentRef).expect(403);
  });

  // CP-BE-PAY-071
  it('avisa al pagador y al profesional con el referenceId del pago', async () => {
    const paid = await waitForNotification(
      http,
      client.token,
      'payment_received',
    );
    const collected = await waitForNotification(
      http,
      pro.token,
      'payment_collected',
    );

    expect(paid.data).toMatchObject({ referenceId: paymentRef });
    expect(collected.data).toMatchObject({ referenceId: paymentRef });
    // las notificaciones ya no exponen la PK del destinatario
    expect(paid).not.toHaveProperty('userId');
    expect(collected).not.toHaveProperty('userId');
  });
});
