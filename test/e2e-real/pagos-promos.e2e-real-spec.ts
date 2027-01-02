/* eslint-disable */
/**
 * Suite: M6 Pagos, promos, propinas y disputas contra el stack real (métodos de pago, concurrencia x20,
 * alta de pago, idempotencia, IDOR, reembolsos parciales/concurrentes, promos, propinas, disputas).
 * Casos: CP-BE-PAY-001..068 (ver test/qa/casos/CP-PAY.md; 060..068 = defectos de la ola W3b: DEF-BE-055/057/058/060)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin. Clientes, profesionales, servicios y pagos se
 *        crean por API en cada corrida. El pago nace PENDING y se confirma por el camino real de la
 *        pasarela FAKE (checkout-session -> Aprobar -> callback verificado, helper gatewayDecide): ya no se
 *        escribe COMPLETED por DB. No se llama a ninguna red externa (ver CP-GW.md para el flujo de la pasarela).
 * Trazabilidad: M6 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); openspec/specs/e2e-test-plan.md Tier 5;
 *        PRs #24-#27 (races de payment-methods, P2002, reembolsos parciales consecutivos).
 */
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
  unwrap,
} from './helpers/e2e-app';
import {
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryRef,
  registerUser,
  NewUser,
} from './helpers/w2';
import {
  completedService,
  gatewayDecide,
  methodBody,
  newBudgetService,
  paymentBody,
} from './helpers/w3';

const ITERATIONS = 20;
const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';

describe('M6 Pagos y promos (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let adminUserId: number;
  let categoryRef: string;
  let serviceTypeId: number;
  let pro: ApprovedPro;
  let proOther: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    const me = await db.extended.users.findFirst({
      where: { email: FIXTURE.admin.email },
      select: { id: true },
    });
    adminUserId = me!.id;
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, admin, categoryRef);
    proOther = await createApprovedPro(http, admin, categoryRef);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // ---- helpers ----
  const newClient = (): Promise<NewUser> =>
    registerUser(http, 'cli', 'Cliente');
  const done = (token: string, price?: number) =>
    completedService(http, token, pro, categoryRef, serviceTypeId, price);
  const pay = (token: string, body: Record<string, unknown>) =>
    http.post(`${PREFIX}/payments`).set(bearer(token)).send(body);
  const getPayment = (ref: string, token: string) =>
    http.get(`${PREFIX}/payments/${ref}`).set(bearer(token));
  const refund = (ref: string, token: string, amount: number) =>
    http
      .post(`${PREFIX}/admin/payments/${ref}/refund`)
      .set(bearer(token))
      .send({ amount, reason: 'customer_request' });
  /** Confirma el pago como lo haría la pasarela: sesión fake + Aprobar + callback verificado. */
  const markCompleted = async (ref: string, ownerToken: string) => {
    await gatewayDecide(http, ownerToken, ref, 'APPROVED');
    const p = await db.extended.payments.findUniqueOrThrow({
      where: { referenceId: ref },
    });
    expect(p.status).toBe('COMPLETED');
  };
  /** pago COMPLETED del cliente sobre un servicio COMPLETED propio */
  const completedPayment = async (client: NewUser, amount = 100000) => {
    const svc = await done(client.token, amount);
    const res = await pay(
      client.token,
      paymentBody(svc.referenceId, pro, { amount }),
    ).expect(201);
    const payment = unwrap(res.body);
    await markCompleted(payment.referenceId, client.token);
    return { svc, payment: { ...payment, status: 'COMPLETED' } };
  };
  /**
   * Pago COMPLETED cuyo pagador es el admin, sobre un servicio publicado por el propio admin
   * (hoy el reembolso exige payments.audit:read Y ser el pagador: ver DEF-BE-038).
   */
  const adminPayment = async (amount = 100000) => {
    const svc = await done(admin, amount);
    const res = await pay(
      admin,
      paymentBody(svc.referenceId, pro, { amount }),
    ).expect(201);
    const payment = unwrap(res.body);
    await markCompleted(payment.referenceId, admin);
    return payment;
  };
  const assertEnvelope = (res: { body: any }) => {
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error.message).toBe('string');
  };
  const methods = async (token: string) =>
    unwrap(
      (
        await http
          .get(`${PREFIX}/payments/methods`)
          .set(bearer(token))
          .expect(200)
      ).body,
    ) as any[];
  const addMethod = (
    token: string,
    name: string,
    extra: Record<string, unknown> = {},
  ) =>
    http
      .post(`${PREFIX}/payments/methods`)
      .set(bearer(token))
      .send(methodBody(name, extra));
  const refunded = async (ref: string) => {
    const p = unwrap((await getPayment(ref, admin).expect(200)).body);
    return {
      status: p.status,
      refunded: Number(p.refundDetails?.refundedAmount ?? 0),
      total: Number(p.totalAmount),
    };
  };

  // ======================= MÉTODOS DE PAGO =======================
  describe('Métodos de pago', () => {
    // CP-BE-PAY-001
    it('alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario', async () => {
      const a = await newClient();
      const b = await newClient();
      const res = await addMethod(a.token, `visa-${uniqueSuffix()}`).expect(
        201,
      );
      const m = unwrap(res.body);
      expect(m.referenceId).toBeTruthy();
      expect(m).not.toHaveProperty('id');
      expect(m).not.toHaveProperty('userId');
      expect((await methods(a.token)).map((x) => x.referenceId)).toContain(
        m.referenceId,
      );
      expect(await methods(b.token)).toHaveLength(0);
      await http.get(`${PREFIX}/payments/methods`).expect(401);
    });

    // CP-BE-PAY-002
    it('validación del alta: sin nombre, tipo o proveedor inválidos -> 400', async () => {
      const a = await newClient();
      await addMethod(a.token, 'x', { name: '' }).expect(400);
      await addMethod(a.token, 'x', { type: 'BITCOIN_ATM' }).expect(400);
      await addMethod(a.token, 'x', { provider: 'NOPE' }).expect(400);
    });

    // CP-BE-PAY-003
    it('cambiar el default deja un único default; el listado lo devuelve primero', async () => {
      const a = await newClient();
      const m1 = unwrap(
        (await addMethod(a.token, 'm1', { isDefault: true }).expect(201)).body,
      );
      const m2 = unwrap((await addMethod(a.token, 'm2').expect(201)).body);
      await http
        .put(`${PREFIX}/payments/methods/${m2.referenceId}`)
        .set(bearer(a.token))
        .send({ isDefault: true })
        .expect(200);
      const list = await methods(a.token);
      expect(list.filter((x) => x.isDefault)).toHaveLength(1);
      expect(list[0].referenceId).toBe(m2.referenceId);
      expect(list.find((x) => x.referenceId === m1.referenceId).isDefault).toBe(
        false,
      );
    });

    // CP-BE-PAY-004
    it('DEF-BE-044: baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404', async () => {
      const a = await newClient();
      const other = await newClient();
      const m1 = unwrap((await addMethod(a.token, 'm1').expect(201)).body);
      const m2 = unwrap((await addMethod(a.token, 'm2').expect(201)).body);
      await http
        .delete(`${PREFIX}/payments/methods/${m1.referenceId}`)
        .set(bearer(other.token))
        .expect(404);
      await http
        .delete(`${PREFIX}/payments/methods/${m1.referenceId}`)
        .set(bearer(a.token))
        .expect(204);
      expect((await methods(a.token)).map((x) => x.referenceId)).toEqual([
        m2.referenceId,
      ]);
      assertEnvelope(
        await http
          .delete(`${PREFIX}/payments/methods/${m2.referenceId}`)
          .set(bearer(a.token))
          .expect(400),
      );
      expect(await methods(a.token)).toHaveLength(1);
      await http
        .delete(`${PREFIX}/payments/methods/${UNKNOWN_UUID}`)
        .set(bearer(a.token))
        .expect(404);
    });

    // CP-BE-PAY-005
    it('un usuario no puede editar el método de otro (404) y la edición de nombre se refleja', async () => {
      const a = await newClient();
      const b = await newClient();
      const m = unwrap((await addMethod(a.token, 'orig').expect(201)).body);
      await http
        .put(`${PREFIX}/payments/methods/${m.referenceId}`)
        .set(bearer(b.token))
        .send({ name: 'hack' })
        .expect(404);
      const res = await http
        .put(`${PREFIX}/payments/methods/${m.referenceId}`)
        .set(bearer(a.token))
        .send({ name: 'nuevo' })
        .expect(200);
      expect(unwrap(res.body).name).toBe('nuevo');
    });

    // CP-BE-PAY-006
    it('DEF-BE-033: dos altas simultáneas con isDefault=true dejan un único default (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const a = await newClient();
        const [r1, r2] = await Promise.all([
          addMethod(a.token, 'p1', { isDefault: true }),
          addMethod(a.token, 'p2', { isDefault: true }),
        ]);
        expect([r1.status, r2.status]).toEqual([201, 201]);
        const defaults = (await methods(a.token)).filter((x) => x.isDefault);
        expect(defaults).toHaveLength(1);
      }
    });

    // CP-BE-PAY-007
    it('DEF-BE-045: dos "set default" simultáneos sobre métodos distintos dejan un único default (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const a = await newClient();
        const m1 = unwrap((await addMethod(a.token, 'd1').expect(201)).body);
        const m2 = unwrap((await addMethod(a.token, 'd2').expect(201)).body);
        const set = (ref: string) =>
          http
            .put(`${PREFIX}/payments/methods/${ref}`)
            .set(bearer(a.token))
            .send({ isDefault: true });
        const [r1, r2] = await Promise.all([
          set(m1.referenceId),
          set(m2.referenceId),
        ]);
        expect([r1.status, r2.status]).toEqual([200, 200]);
        expect(
          (await methods(a.token)).filter((x) => x.isDefault),
        ).toHaveLength(1);
      }
    });

    // CP-BE-PAY-008
    it('DEF-BE-044: dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const a = await newClient();
        const [c1, c2] = await Promise.all([
          addMethod(a.token, 'c1'),
          addMethod(a.token, 'c2'),
        ]);
        expect([c1.status, c2.status]).toEqual([201, 201]);
        const list = await methods(a.token);
        expect(list).toHaveLength(2);
        const del = (ref: string) =>
          http.delete(`${PREFIX}/payments/methods/${ref}`).set(bearer(a.token));
        const [d1, d2] = await Promise.all(list.map((m) => del(m.referenceId)));
        expect([d1.status, d2.status].sort()).toEqual([204, 400]);
        expect(await methods(a.token)).toHaveLength(1);
      }
    });
  });

  // ======================= ALTA DE PAGO =======================
  describe('Alta de pago', () => {
    // CP-BE-PAY-009
    it('pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto)', async () => {
      const c = await newClient();
      const svc = await done(c.token, 150000);
      const res = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, { amount: 150000 }),
      ).expect(201);
      const p = unwrap(res.body);
      expect(p.status).toBe('PENDING');
      expect(p.serviceId).toBe(svc.referenceId);
      // las partes viajan por referenceId: ni la PK del pago ni FKs numéricas
      for (const key of ['id', 'userId', 'professionalId']) {
        expect(p).not.toHaveProperty(key);
      }
      expect(p.userReferenceId).toBe(c.referenceId);
      expect(p.professionalReferenceId).toBe(pro.proReferenceId);
      expect(
        Object.entries(p).filter(
          ([k, v]) => k.endsWith('Id') && typeof v === 'number',
        ),
      ).toEqual([]);
      expect(Number(p.amount)).toBe(150000);
      expect(Number(p.totalAmount)).toBeCloseTo(
        Number(p.amount) +
          Number(p.fee) +
          Number(p.platformFee) +
          Number(p.tax),
        2,
      );
      const mine = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/me`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      ) as any[];
      expect(mine.map((x) => x.referenceId)).toEqual([p.referenceId]);
    });

    // CP-BE-PAY-054
    it('DEF-BE-051: la comisión de plataforma (seed 5 = 5 %) sobre 100.000 es 5.000 y el total = amount + fee + 5.000 + tax', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      const p = unwrap(
        (
          await pay(
            c.token,
            paymentBody(svc.referenceId, pro, { amount: 100000 }),
          ).expect(201)
        ).body,
      );
      expect(Number(p.platformFee)).toBe(5000);
      expect(Number(p.totalAmount)).toBeCloseTo(
        100000 + Number(p.fee) + 5000 + Number(p.tax),
        2,
      );
    });

    // CP-BE-PAY-010
    it('DEF-BE-034: pagar un servicio PENDING (no completado) -> 409 y no se crea el pago', async () => {
      const c = await newClient();
      const svc = await newBudgetService(
        http,
        c.token,
        categoryRef,
        serviceTypeId,
      );
      const res = await pay(c.token, paymentBody(svc.referenceId, pro));
      expect(res.status).toBe(409);
      const mine = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/me`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      ) as any[];
      expect(mine).toHaveLength(0);
    });

    // CP-BE-PAY-011
    it('validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      await pay(
        c.token,
        paymentBody(svc.referenceId, pro, { amount: 0 }),
      ).expect(400);
      await pay(
        c.token,
        paymentBody(svc.referenceId, pro, { amount: -5 }),
      ).expect(400);
      await pay(c.token, paymentBody('no-uuid', pro)).expect(400);
      await pay(c.token, paymentBody(UNKNOWN_UUID, pro)).expect(404);
      await pay(c.token, {
        ...paymentBody(svc.referenceId, pro),
        professionalId: UNKNOWN_UUID,
      }).expect(404);
      await pay(
        c.token,
        paymentBody(svc.referenceId, pro, { paymentProvider: 'NOPE' }),
      ).expect(400);
    });

    // CP-BE-PAY-012
    it('doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      await pay(c.token, paymentBody(svc.referenceId, pro)).expect(201);
      assertEnvelope(
        await pay(c.token, paymentBody(svc.referenceId, pro)).expect(400),
      );
      const mine = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/me`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      ) as any[];
      expect(mine).toHaveLength(1);
    });

    // CP-BE-PAY-013
    it('DEF-BE-035: doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const c = await newClient();
        const svc = await done(c.token);
        const body = paymentBody(svc.referenceId, pro);
        const [a, b] = await Promise.all([
          pay(c.token, body),
          pay(c.token, body),
        ]);
        expect(a.status === 201 && b.status === 201).toBe(false);
        const mine = unwrap(
          (
            await http
              .get(`${PREFIX}/payments/me`)
              .set(bearer(c.token))
              .expect(200)
          ).body,
        ) as any[];
        expect(mine).toHaveLength(1);
      }
    });

    // CP-BE-PAY-014
    it('DEF-BE-036: nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400)', async () => {
      const owner = await newClient();
      const intruder = await newClient();
      const svc = await done(owner.token);
      const r1 = await pay(intruder.token, paymentBody(svc.referenceId, pro));
      expect([400, 403]).toContain(r1.status);
      const r2 = await pay(owner.token, paymentBody(svc.referenceId, proOther));
      expect([400, 403, 409]).toContain(r2.status);
    });

    // CP-BE-PAY-015
    it('DEF-BE-048: método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      const m = unwrap(
        (
          await addMethod(c.token, 'vencida', {
            details: {
              cardLast4: '0001',
              cardExpMonth: 1,
              cardExpYear: 2024,
            },
          }).expect(201)
        ).body,
      );
      const r1 = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, {
          paymentMethodId: m.referenceId,
          paymentMethod: 'CREDIT_CARD',
          paymentProvider: 'STRIPE',
        }),
      ).expect(400);
      expect(
        r1.body.error?.errorCode ??
          r1.body.errorCode ??
          JSON.stringify(r1.body),
      ).toContain('PAYMENT_METHOD_EXPIRED');
      await pay(
        c.token,
        paymentBody(svc.referenceId, pro, {
          paymentMethod: 'CREDIT_CARD',
          paymentProvider: 'STRIPE',
          paymentDetails: { cardExpMonth: 1, cardExpYear: 2024 },
        }),
      ).expect(400);
      await http
        .post(`${PREFIX}/payments`)
        .send(paymentBody(svc.referenceId, pro))
        .expect(401);
    });

    // CP-BE-PAY-016
    it('cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400', async () => {
      const c = await newClient();
      const other = await newClient();
      const svc = await done(c.token);
      const p = unwrap(
        (await pay(c.token, paymentBody(svc.referenceId, pro)).expect(201))
          .body,
      );
      await http
        .post(`${PREFIX}/payments/${p.referenceId}/cancel`)
        .set(bearer(other.token))
        .expect(403);
      const ok = await http
        .post(`${PREFIX}/payments/${p.referenceId}/cancel`)
        .set(bearer(c.token))
        .expect(200);
      expect(unwrap(ok.body).status).toBe('CANCELLED');
      assertEnvelope(
        await http
          .post(`${PREFIX}/payments/${p.referenceId}/cancel`)
          .set(bearer(c.token))
          .expect(400),
      );
    });
  });

  // ======================= IDOR / ROLES =======================
  describe('Autorización (IDOR, dueño vs admin)', () => {
    // CP-BE-PAY-017
    it('GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404', async () => {
      const c = await newClient();
      const other = await newClient();
      const { payment } = await completedPayment(c);
      await getPayment(payment.referenceId, c.token).expect(200);
      await getPayment(payment.referenceId, admin).expect(200);
      const r = await getPayment(payment.referenceId, other.token);
      expect([403, 404]).toContain(r.status);
      await http.get(`${PREFIX}/payments/${payment.referenceId}`).expect(401);
      await getPayment(UNKNOWN_UUID, c.token).expect(404);
    });

    // CP-BE-PAY-018
    it('/payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const mine = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/me`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      ) as any[];
      expect(mine.every((p) => p.referenceId === payment.referenceId)).toBe(
        true,
      );
      for (const path of [
        '/admin/payments',
        '/admin/payments/summary',
        '/admin/payments/trends',
        '/admin/payments/export',
      ]) {
        await http.get(`${PREFIX}${path}`).set(bearer(c.token)).expect(403);
      }
      const all = unwrap(
        (
          await http
            .get(`${PREFIX}/admin/payments`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      ) as any[];
      expect(all.map((p) => p.referenceId)).toContain(payment.referenceId);
      // filtros de gestión por referenceId del usuario / profesional
      const byUser = unwrap(
        (
          await http
            .get(`${PREFIX}/admin/payments`)
            .query({ userReferenceId: c.referenceId })
            .set(bearer(admin))
            .expect(200)
        ).body,
      ) as any[];
      expect(byUser.map((p) => p.referenceId)).toEqual([payment.referenceId]);
      expect(byUser[0].userReferenceId).toBe(c.referenceId);
      const byPro = unwrap(
        (
          await http
            .get(`${PREFIX}/admin/payments`)
            .query({ professionalReferenceId: pro.proReferenceId })
            .set(bearer(admin))
            .expect(200)
        ).body,
      ) as any[];
      expect(byPro.map((p) => p.referenceId)).toContain(payment.referenceId);
      expect(
        byPro.every((p) => p.professionalReferenceId === pro.proReferenceId),
      ).toBe(true);
      for (const q of [
        { userReferenceId: UNKNOWN_UUID },
        { professionalReferenceId: UNKNOWN_UUID },
      ]) {
        await http
          .get(`${PREFIX}/admin/payments`)
          .query(q)
          .set(bearer(admin))
          .expect(404);
      }
      await http
        .get(`${PREFIX}/admin/payments`)
        .query({ userId: 1 })
        .set(bearer(admin))
        .expect(400);
      await http
        .get(`${PREFIX}/admin/payments/summary`)
        .set(bearer(admin))
        .expect(200);
      await http
        .get(`${PREFIX}/admin/payments/trends`)
        .query({ days: 7 })
        .set(bearer(admin))
        .expect(200);
      const csv = await http
        .get(`${PREFIX}/admin/payments/export`)
        .set(bearer(admin))
        .expect(200);
      expect(csv.headers['content-type']).toContain('csv');
    });

    // CP-BE-PAY-019
    it('DEF-BE-037: PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia', async () => {
      const c = await newClient();
      const attacker = await newClient();
      const svc = await done(c.token);
      const p = unwrap(
        (
          await pay(
            c.token,
            paymentBody(svc.referenceId, pro, { amount: 100000 }),
          ).expect(201)
        ).body,
      );
      const r = await http
        .put(`${PREFIX}/payments/${p.referenceId}`)
        .set(bearer(attacker.token))
        .send({ amount: 1 });
      expect(r.status).toBe(403);
      const after = unwrap(
        (await getPayment(p.referenceId, c.token).expect(200)).body,
      );
      expect(Number(after.amount)).toBe(100000);
    });
  });

  describe('Inmutabilidad del dinero de un pago', () => {
    // CP-BE-PAY-053
    it('DEF-BE-050: editar amount, fee, total o moneda de un pago -> 409 PAYMENT_AMOUNT_IMMUTABLE y el pago no cambia; description sí se edita', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      const p = unwrap(
        (
          await pay(
            c.token,
            paymentBody(svc.referenceId, pro, { amount: 100000 }),
          ).expect(201)
        ).body,
      );
      for (const body of [
        { amount: 50000 },
        { totalAmount: 1 },
        { fee: 0, platformFee: 0, tax: 0 },
        { currencyCode: 'USD' },
      ]) {
        const res = await http
          .put(`${PREFIX}/payments/${p.referenceId}`)
          .set(bearer(c.token))
          .send(body)
          .expect(409);
        expect(res.body.success).toBe(false);
        expect(res.body.error.errorCode).toBe('PAYMENT_AMOUNT_IMMUTABLE');
      }
      const after = unwrap((await getPayment(p.referenceId, c.token)).body);
      expect(Number(after.amount)).toBe(100000);
      expect(Number(after.totalAmount)).toBe(Number(p.totalAmount));
      await http
        .put(`${PREFIX}/payments/${p.referenceId}`)
        .set(bearer(c.token))
        .send({ description: 'nota nueva' })
        .expect(200);
    });
  });

  // ======================= REEMBOLSOS =======================
  describe('Reembolsos', () => {
    // CP-BE-PAY-020
    it('reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400', async () => {
      const p = await adminPayment();
      const total = Number(p.totalAmount);
      const part = Math.floor((total / 4) * 100) / 100;
      for (let i = 1; i <= 3; i++) {
        const r = await refund(p.referenceId, admin, part).expect(200);
        expect(unwrap(r.body).status).toBe('PARTIAL_REFUNDED');
        expect((await refunded(p.referenceId)).refunded).toBeCloseTo(
          part * i,
          2,
        );
      }
      const rest = Math.round((total - part * 3) * 100) / 100;
      const last = await refund(p.referenceId, admin, rest).expect(200);
      expect(unwrap(last.body).status).toBe('REFUNDED');
      assertEnvelope(await refund(p.referenceId, admin, 0.01).expect(400));
      expect((await refunded(p.referenceId)).refunded).toBeCloseTo(total, 2);
    });

    // CP-BE-PAY-021
    it('un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada', async () => {
      const p = await adminPayment();
      const total = Number(p.totalAmount);
      assertEnvelope(await refund(p.referenceId, admin, total + 1).expect(400));
      expect((await refunded(p.referenceId)).refunded).toBe(0);
      await refund(p.referenceId, admin, total - 10).expect(200);
      await refund(p.referenceId, admin, 10.01).expect(400);
      expect((await refunded(p.referenceId)).refunded).toBeCloseTo(
        total - 10,
        2,
      );
    });

    // CP-BE-PAY-022
    it('reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404', async () => {
      const p = await adminPayment();
      await refund(p.referenceId, admin, 0).expect(400);
      await refund(p.referenceId, admin, -3).expect(400);
      await http
        .post(`${PREFIX}/admin/payments/${p.referenceId}/refund`)
        .set(bearer(admin))
        .send({ amount: 5, reason: 'porque si' })
        .expect(400);
      const svc = await done(admin);
      const pending = unwrap(
        (await pay(admin, paymentBody(svc.referenceId, pro)).expect(201)).body,
      );
      await refund(pending.referenceId, admin, 5).expect(400);
      await refund(UNKNOWN_UUID, admin, 5).expect(404);
    });

    // CP-BE-PAY-023
    it('un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      await refund(payment.referenceId, c.token, 10).expect(403);
      expect((await refunded(payment.referenceId)).refunded).toBe(0);
    });

    // CP-BE-PAY-024
    it('DEF-BE-038: el staff (payments.audit:read) puede reembolsar el pago de un cliente', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const r = await refund(payment.referenceId, admin, 10);
      expect(r.status).toBe(200);
      expect((await refunded(payment.referenceId)).refunded).toBe(10);
    });

    // CP-BE-PAY-025
    it('reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const p = await adminPayment();
        const total = Number(p.totalAmount);
        const amount = Math.round(total * 0.6 * 100) / 100;
        const [a, b] = await Promise.all([
          refund(p.referenceId, admin, amount),
          refund(p.referenceId, admin, amount),
        ]);
        expect([a.status, b.status].sort()).toEqual([200, 400]);
        const s = await refunded(p.referenceId);
        expect(s.refunded).toBeCloseTo(amount, 2);
        expect(s.refunded).toBeLessThanOrEqual(total);
        expect(s.status).toBe('PARTIAL_REFUNDED');
      }
    });

    // CP-BE-PAY-026
    it('reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const p = await adminPayment();
        const total = Number(p.totalAmount);
        const half = Math.floor((total / 2) * 100) / 100;
        const rest = Math.round((total - half) * 100) / 100;
        const [a, b] = await Promise.all([
          refund(p.referenceId, admin, half),
          refund(p.referenceId, admin, rest),
        ]);
        expect([a.status, b.status]).toEqual([200, 200]);
        const s = await refunded(p.referenceId);
        expect(s.status).toBe('REFUNDED');
        expect(s.refunded).toBeCloseTo(total, 2);
      }
    });
  });

  // ======================= PROMOS =======================
  describe('Promociones', () => {
    const day = 86400000;
    const code = (p: string) => `${p}${uniqueSuffix()}`.toUpperCase();
    /** Inserta la promo directo en DB: POST /promotions no es utilizable (ver DEF-BE-040/041). */
    const seedPromo = (extra: Record<string, unknown> = {}) =>
      db.extended.promotion.create({
        data: {
          code: code('P'),
          name: 'Promo E2E',
          type: 'PERCENTAGE',
          discountPercentage: 10,
          validFrom: new Date(Date.now() - day),
          validUntil: new Date(Date.now() + 30 * day),
          maxUsage: -1,
          maxUsagePerUser: 1,
          ...extra,
        } as any,
      });
    const validate = (token: string, c: string, serviceAmount: number) =>
      http
        .post(`${PREFIX}/promotions/validate`)
        .set(bearer(token))
        .send({ code: c, serviceAmount });
    const apply = (
      token: string,
      c: string,
      serviceAmount: number,
      serviceId?: string,
    ) =>
      http
        .post(`${PREFIX}/promotions/apply`)
        .set(bearer(token))
        .send({ promotionCode: c, serviceAmount, serviceId });

    // CP-BE-PAY-027
    it('promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final', async () => {
      const u = await newClient();
      const promo = await seedPromo({ discountPercentage: 20 });
      const v = unwrap(
        (await validate(u.token, promo.code, 100000).expect(201)).body,
      );
      expect(v.isValid).toBe(true);
      expect(Number(v.discountAmount)).toBe(20000);
      const a = unwrap(
        (await apply(u.token, promo.code, 100000).expect(201)).body,
      );
      expect(a.success).toBe(true);
      expect(Number(a.finalAmount)).toBe(80000);
      const after = await db.extended.promotion.findUnique({
        where: { id: promo.id },
      });
      expect(after!.currentUsage).toBe(1);
    });

    // CP-BE-PAY-028
    it('promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo', async () => {
      const u = await newClient();
      const expired = await seedPromo({
        validUntil: new Date(Date.now() - day),
      });
      const future = await seedPromo({ validFrom: new Date(Date.now() + day) });
      const inactive = await seedPromo({ status: 'INACTIVE' });
      for (const p of [expired, future, inactive]) {
        expect(
          unwrap((await validate(u.token, p.code, 50000).expect(201)).body)
            .isValid,
        ).toBe(false);
        const a = unwrap(
          (await apply(u.token, p.code, 50000).expect(201)).body,
        );
        expect(a.success).toBe(false);
        expect(Number(a.finalAmount)).toBe(50000);
        expect(
          (await db.extended.promotion.findUnique({ where: { id: p.id } }))!
            .currentUsage,
        ).toBe(0);
      }
      expect(
        unwrap((await validate(u.token, 'NOEXISTE', 5).expect(201)).body)
          .isValid,
      ).toBe(false);
    });

    // CP-BE-PAY-029
    it('promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco', async () => {
      const u = await newClient();
      const full = await seedPromo({ maxUsage: 1, currentUsage: 1 });
      expect(
        unwrap((await validate(u.token, full.code, 50000).expect(201)).body)
          .isValid,
      ).toBe(false);
      const min = await seedPromo({ minimumAmount: 100000 });
      expect(
        unwrap((await validate(u.token, min.code, 50000).expect(201)).body)
          .isValid,
      ).toBe(false);
      expect(
        unwrap((await validate(u.token, min.code, 100000).expect(201)).body)
          .isValid,
      ).toBe(true);
    });

    // CP-BE-PAY-030
    it('promo restringida a otro usuario o a otro tipo de usuario no es válida', async () => {
      const u = await newClient();
      const otherUserOnly = await seedPromo({ specificUserIds: [adminUserId] });
      const otherType = await seedPromo({
        allowedUserTypes: ['ADMIN_ONLY_TYPE'],
      });
      expect(
        unwrap(
          (await validate(u.token, otherUserOnly.code, 50000).expect(201)).body,
        ).isValid,
      ).toBe(false);
      expect(
        unwrap(
          (await validate(u.token, otherType.code, 50000).expect(201)).body,
        ).isValid,
      ).toBe(false);
    });

    // CP-BE-PAY-031
    it('la misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica', async () => {
      const u = await newClient();
      const promo = await seedPromo();
      expect(
        unwrap((await apply(u.token, promo.code, 50000).expect(201)).body)
          .success,
      ).toBe(true);
      const second = unwrap(
        (await apply(u.token, promo.code, 50000).expect(201)).body,
      );
      expect(second.success).toBe(false);
      expect(
        unwrap((await validate(u.token, promo.code, 50000).expect(201)).body)
          .isValid,
      ).toBe(false);
      expect(
        (await db.extended.promotion.findUnique({ where: { id: promo.id } }))!
          .currentUsage,
      ).toBe(1);
    });

    // CP-BE-PAY-032
    it('DEF-BE-039: la misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const u = await newClient();
        const promo = await seedPromo({ maxUsagePerUser: 1 });
        const [a, b] = await Promise.all([
          apply(u.token, promo.code, 50000),
          apply(u.token, promo.code, 50000),
        ]);
        const wins = [a, b].filter(
          (r) => unwrap(r.body).success === true,
        ).length;
        expect(wins).toBe(1);
        expect(
          (await db.extended.promotion.findUnique({
            where: { id: promo.id },
          }))!.currentUsage,
        ).toBe(1);
      }
    });

    // CP-BE-PAY-033
    it('cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20)', async () => {
      const u1 = await newClient();
      const u2 = await newClient();
      for (let i = 0; i < ITERATIONS; i++) {
        const promo = await seedPromo({ maxUsage: 1 });
        const [a, b] = await Promise.all([
          apply(u1.token, promo.code, 50000),
          apply(u2.token, promo.code, 50000),
        ]);
        expect(
          [a, b].filter((r) => unwrap(r.body).success === true),
        ).toHaveLength(1);
        expect(
          (await db.extended.promotion.findUnique({ where: { id: promo.id } }))!
            .currentUsage,
        ).toBe(1);
      }
    });

    // CP-BE-PAY-034
    it('redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100%', async () => {
      const u = await newClient();
      const pct = await seedPromo({ discountPercentage: 15 });
      const v = unwrap(
        (await validate(u.token, pct.code, 33333).expect(201)).body,
      );
      expect(Number(v.discountAmount)).toBeCloseTo(4999.95, 2);
      const fixed = await seedPromo({
        type: 'FIXED_AMOUNT',
        discountAmount: 50000,
        discountPercentage: null,
      });
      expect(
        Number(
          unwrap((await validate(u.token, fixed.code, 30000).expect(201)).body)
            .discountAmount,
        ),
      ).toBe(30000);
      const free = await seedPromo({
        type: 'FREE_SERVICE',
        discountPercentage: null,
      });
      expect(
        Number(
          unwrap((await validate(u.token, free.code, 77777).expect(201)).body)
            .discountAmount,
        ),
      ).toBe(77777);
      const capped = await seedPromo({
        discountPercentage: 50,
        maximumDiscount: 10000,
      });
      expect(
        Number(
          unwrap(
            (await validate(u.token, capped.code, 100000).expect(201)).body,
          ).discountAmount,
        ),
      ).toBe(10000);
    });

    // CP-BE-PAY-035
    it('el listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas)', async () => {
      const live = await seedPromo();
      const dead = await seedPromo({ validUntil: new Date(Date.now() - day) });
      const res = await http.get(`${PREFIX}/promotions/active`).expect(200);
      const codes = (unwrap(res.body) as any[]).map((p) => p.code);
      expect(codes).toContain(live.code);
      expect(codes).not.toContain(dead.code);
    });

    // CP-BE-PAY-036
    it('DEF-BE-040: un usuario común no puede crear, editar ni desactivar promociones (403)', async () => {
      const u = await newClient();
      const promo = await seedPromo();
      const body = {
        code: code('HACK'),
        name: 'x',
        type: 'PERCENTAGE',
        discountValue: 100,
        validFrom: new Date().toISOString(),
        validUntil: new Date(Date.now() + day).toISOString(),
      };
      const created = await http
        .post(`${PREFIX}/admin/promotions`)
        .set(bearer(u.token))
        .send(body);
      const edited = await http
        .put(`${PREFIX}/admin/promotions/${promo.id}`)
        .set(bearer(u.token))
        .send({ name: 'pwned' });
      const removed = await http
        .delete(`${PREFIX}/admin/promotions/${promo.id}`)
        .set(bearer(u.token));
      expect([created.status, edited.status, removed.status]).toEqual([
        403, 403, 403,
      ]);
      const after = await db.extended.promotion.findUnique({
        where: { id: promo.id },
      });
      expect(after!.name).toBe('Promo E2E');
      expect(after!.status).toBe('ACTIVE');
    });

    // CP-BE-PAY-037
    it('DEF-BE-041: el staff puede crear una promoción por API (el DTO y el modelo coinciden)', async () => {
      const body = {
        code: code('API'),
        name: 'Promo por API',
        type: 'PERCENTAGE',
        discountValue: 10,
        validFrom: new Date(Date.now() - day).toISOString(),
        validUntil: new Date(Date.now() + day).toISOString(),
      };
      const res = await http
        .post(`${PREFIX}/admin/promotions`)
        .set(bearer(admin))
        .send(body);
      expect(res.status).toBe(201);
      const stored = await db.extended.promotion.findUnique({
        where: { code: body.code },
      });
      expect(Number(stored!.discountPercentage)).toBe(10);
    });

    // ---- DEF-BE-049: reglas de alcance de la promo (persisten y se aplican en validate/apply) ----
    const createByApi = (extra: Record<string, unknown>) =>
      http
        .post(`${PREFIX}/admin/promotions`)
        .set(bearer(admin))
        .send({
          code: code('R'),
          name: 'Promo con reglas',
          type: 'PERCENTAGE',
          discountValue: 10,
          validFrom: new Date(Date.now() - day).toISOString(),
          validUntil: new Date(Date.now() + day).toISOString(),
          ...extra,
        });
    const validateFor = (
      token: string,
      c: string,
      serviceId?: string,
      amount = 100000,
    ) =>
      http
        .post(`${PREFIX}/promotions/validate`)
        .set(bearer(token))
        .send({ code: c, serviceAmount: amount, serviceId })
        .expect(201)
        .then((r) => unwrap(r.body));

    // CP-BE-PAY-038
    it('DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve (categorías, servicios, primera compra, solo clientes)', async () => {
      const res = await createByApi({
        applicableCategories: ['Plomeria'],
        applicableServices: [UNKNOWN_UUID],
        isFirstTimeOnly: true,
        isClientOnly: true,
      }).expect(201);
      const created = unwrap(res.body);
      expect(created.applicableCategories).toEqual(['plomeria']);
      expect(created.isClientOnly).toBe(true);
      // sin ids internos de usuarios en la respuesta
      expect(created).not.toHaveProperty('specificUserIds');
      expect(created).not.toHaveProperty('createdById');
      const got = unwrap(
        (
          await http
            .get(`${PREFIX}/promotions/${created.id}`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      );
      expect(got).toMatchObject({
        applicableCategories: ['plomeria'],
        applicableServices: [UNKNOWN_UUID],
        isFirstTimeOnly: true,
        isClientOnly: true,
        isProfessionalOnly: false,
        allowedUserTypes: ['CLIENT'],
      });
    });

    // CP-BE-PAY-055
    it('DEF-BE-049: una categoría inexistente o isClientOnly + isProfessionalOnly se rechazan con 400 y no se crea la promo', async () => {
      const bad = code('BAD');
      const r1 = await createByApi({
        code: bad,
        applicableCategories: ['no-existe-xyz'],
      }).expect(400);
      expect(r1.body.error.errorCode).toBe('PROMOTION_UNKNOWN_CATEGORY');
      await createByApi({
        code: bad,
        isClientOnly: true,
        isProfessionalOnly: true,
      }).expect(400);
      expect(
        await db.extended.promotion.findUnique({ where: { code: bad } }),
      ).toBeNull();
    });

    // CP-BE-PAY-056
    it('DEF-BE-049: promo de categoría: sin serviceId -> inválida; servicio de otra categoría -> inválida; de la categoría -> válida', async () => {
      const sfx = uniqueSuffix();
      const other = await db.extended.category.create({
        data: { name: `Otra ${sfx}`, slug: `otra-${sfx}` },
        select: { slug: true },
      });
      const u = await newClient();
      const svc = await done(u.token);
      const plom = unwrap(
        (await createByApi({ applicableCategories: ['plomeria'] }).expect(201))
          .body,
      );
      const otra = unwrap(
        (await createByApi({ applicableCategories: [other!.slug] }).expect(201))
          .body,
      );
      expect((await validateFor(u.token, plom.code)).isValid).toBe(false);
      expect(
        (await validateFor(u.token, otra.code, svc.referenceId)).isValid,
      ).toBe(false);
      const ok = await validateFor(u.token, plom.code, svc.referenceId);
      expect(ok.isValid).toBe(true);
      expect(Number(ok.discountAmount)).toBe(10000);
      // apply respeta la misma regla y no consume el cupo cuando falla
      const bad = unwrap(
        (await apply(u.token, otra.code, 100000, svc.referenceId).expect(201))
          .body,
      );
      expect(bad.success).toBe(false);
      expect(
        (await db.extended.promotion.findUnique({ where: { id: otra.id } }))!
          .currentUsage,
      ).toBe(0);
      const good = unwrap(
        (await apply(u.token, plom.code, 100000, svc.referenceId).expect(201))
          .body,
      );
      expect(good.success).toBe(true);
      expect(Number(good.finalAmount)).toBe(90000);
    });

    // CP-BE-PAY-057
    it('DEF-BE-049: promo de servicios específicos: solo aplica a esos servicios', async () => {
      const u = await newClient();
      const mine = await done(u.token);
      const notMine = await done(u.token);
      const promo = unwrap(
        (
          await createByApi({ applicableServices: [mine.referenceId] }).expect(
            201,
          )
        ).body,
      );
      expect(
        (await validateFor(u.token, promo.code, notMine.referenceId)).isValid,
      ).toBe(false);
      expect(
        (await validateFor(u.token, promo.code, mine.referenceId)).isValid,
      ).toBe(true);
      expect(
        (
          unwrap(
            (
              await apply(
                u.token,
                promo.code,
                100000,
                notMine.referenceId,
              ).expect(201)
            ).body,
          ) as any
        ).success,
      ).toBe(false);
    });

    // CP-BE-PAY-058
    it('DEF-BE-049: isClientOnly excluye al profesional aprobado; isProfessionalOnly lo exige (y excluye al cliente)', async () => {
      const client = await newClient();
      const onlyClients = unwrap(
        (await createByApi({ isClientOnly: true }).expect(201)).body,
      );
      const onlyPros = unwrap(
        (await createByApi({ isProfessionalOnly: true }).expect(201)).body,
      );
      expect((await validateFor(client.token, onlyClients.code)).isValid).toBe(
        true,
      );
      expect((await validateFor(pro.token, onlyClients.code)).isValid).toBe(
        false,
      );
      expect((await validateFor(pro.token, onlyPros.code)).isValid).toBe(true);
      expect((await validateFor(client.token, onlyPros.code)).isValid).toBe(
        false,
      );
    });

    // CP-BE-PAY-059
    it('DEF-BE-049: isFirstTimeOnly vale para quien no compró ni usó promos; deja de valer tras un pago completado', async () => {
      const u = await newClient();
      const promo = unwrap(
        (await createByApi({ isFirstTimeOnly: true }).expect(201)).body,
      );
      expect((await validateFor(u.token, promo.code)).isValid).toBe(true);
      await completedPayment(u);
      const after = await validateFor(u.token, promo.code);
      expect(after.isValid).toBe(false);
      // y otro usuario nuevo sigue pudiendo usarla
      const v = await newClient();
      expect((await validateFor(v.token, promo.code)).isValid).toBe(true);
    });
  });

  // ======================= PROPINAS =======================
  describe('Propinas', () => {
    const tip = (ref: string, token: string, body: Record<string, unknown>) =>
      http.post(`${PREFIX}/payments/${ref}/tip`).set(bearer(token)).send(body);

    // CP-BE-PAY-039
    it('propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c, 200000);
      const res = await tip(payment.referenceId, c.token, {
        mode: 'PERCENTAGE',
        percentage: 15,
      }).expect(201);
      expect(Number(unwrap(res.body).amount)).toBe(30000);
      const p = unwrap(
        (await getPayment(payment.referenceId, c.token).expect(200)).body,
      );
      expect(Number(p.tip.amount)).toBe(30000);
      const got = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/${payment.referenceId}/tip`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      );
      expect(got.mode).toBe('PERCENTAGE');
    });

    // CP-BE-PAY-040
    it('propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400', async () => {
      const c1 = await newClient();
      const c2 = await newClient();
      const p1 = (await completedPayment(c1)).payment;
      const p2 = (await completedPayment(c2)).payment;
      const free = await tip(p1.referenceId, c1.token, {
        mode: 'FREE',
        amount: 7500,
      }).expect(201);
      expect(Number(unwrap(free.body).amount)).toBe(7500);
      assertEnvelope(
        await tip(p1.referenceId, c1.token, {
          mode: 'FREE',
          amount: 100,
        }).expect(400),
      );
      const fixed = await tip(p2.referenceId, c2.token, {
        mode: 'FIXED',
        amount: 5000,
      }).expect(201);
      expect(unwrap(fixed.body).mode).toBe('FIXED');
    });

    // CP-BE-PAY-041
    it('validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403', async () => {
      const c = await newClient();
      const other = await newClient();
      const { payment } = await completedPayment(c);
      await tip(payment.referenceId, c.token, {
        mode: 'PERCENTAGE',
        percentage: 0,
      }).expect(400);
      await tip(payment.referenceId, c.token, {
        mode: 'PERCENTAGE',
        percentage: 101,
      }).expect(400);
      await tip(payment.referenceId, c.token, {
        mode: 'FREE',
        amount: 0,
      }).expect(400);
      await tip(payment.referenceId, c.token, { mode: 'OTRO' }).expect(400);
      await tip(payment.referenceId, other.token, {
        mode: 'FREE',
        amount: 100,
      }).expect(403);
      const svc = await done(c.token);
      const pending = unwrap(
        (await pay(c.token, paymentBody(svc.referenceId, pro)).expect(201))
          .body,
      );
      await tip(pending.referenceId, c.token, {
        mode: 'FREE',
        amount: 100,
      }).expect(400);
    });

    // CP-BE-PAY-042
    it('DEF-BE-042: dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const c = await newClient();
        const { payment } = await completedPayment(c);
        const [a, b] = await Promise.all([
          tip(payment.referenceId, c.token, { mode: 'FREE', amount: 1000 }),
          tip(payment.referenceId, c.token, { mode: 'FREE', amount: 2000 }),
        ]);
        const codes = [a.status, b.status].sort();
        expect(codes[0]).toBe(201);
        expect(codes[1]).toBeGreaterThanOrEqual(400);
        expect(codes[1]).toBeLessThan(500);
      }
    });

    // CP-BE-PAY-043
    it('DEF-BE-043: GET /payments/:id/tip de un pago ajeno -> 403/404', async () => {
      const c = await newClient();
      const other = await newClient();
      const { payment } = await completedPayment(c);
      await tip(payment.referenceId, c.token, {
        mode: 'FREE',
        amount: 100,
      }).expect(201);
      const r = await http
        .get(`${PREFIX}/payments/${payment.referenceId}/tip`)
        .set(bearer(other.token));
      expect([403, 404]).toContain(r.status);
    });

    // CP-BE-PAY-044
    it('GET /tips/config devuelve la configuración con porcentajes sugeridos', async () => {
      const c = await newClient();
      const cfg = unwrap(
        (
          await http
            .get(`${PREFIX}/tips/config`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      );
      expect(cfg.isEnabled).toBe(true);
      expect(Array.isArray(cfg.suggestedPercentages)).toBe(true);
    });
  });

  // ======================= DISPUTAS =======================
  describe('Disputas de pago', () => {
    const open = (
      ref: string,
      token: string,
      body: Record<string, unknown> = {},
    ) =>
      http
        .post(`${PREFIX}/payments/${ref}/disputes`)
        .set(bearer(token))
        .send({
          reason: 'POOR_SERVICE_QUALITY',
          description: 'El trabajo quedó mal terminado',
          ...body,
        });
    const claim = (ref: string, token = admin) =>
      http.patch(`${PREFIX}/admin/disputes/${ref}/claim`).set(bearer(token));
    const resolve = (
      ref: string,
      body: Record<string, unknown>,
      token = admin,
    ) =>
      http
        .patch(`${PREFIX}/admin/disputes/${ref}/resolve`)
        .set(bearer(token))
        .send({ resolutionNotes: 'Resuelto por soporte', ...body });

    // CP-BE-PAY-045
    it('abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409', async () => {
      const c = await newClient();
      const third = await newClient();
      const { payment } = await completedPayment(c);
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      expect(d.status).toBe('OPEN');
      await open(payment.referenceId, third.token).expect(403);
      assertEnvelope(await open(payment.referenceId, pro.token).expect(409));
      const svc = await done(c.token);
      const pending = unwrap(
        (await pay(c.token, paymentBody(svc.referenceId, pro)).expect(201))
          .body,
      );
      await open(pending.referenceId, c.token).expect(400);
      await open(payment.referenceId, c.token, { description: 'corto' }).expect(
        400,
      );
    });

    // CP-BE-PAY-046
    it('IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403', async () => {
      const c = await newClient();
      const third = await newClient();
      const { payment } = await completedPayment(c);
      await open(payment.referenceId, c.token).expect(201);
      for (const t of [c.token, pro.token, admin]) {
        const l = unwrap(
          (
            await http
              .get(`${PREFIX}/payments/${payment.referenceId}/disputes`)
              .set(bearer(t))
              .expect(200)
          ).body,
        );
        expect(l.data).toHaveLength(1);
      }
      await http
        .get(`${PREFIX}/payments/${payment.referenceId}/disputes`)
        .set(bearer(third.token))
        .expect(403);
      await http
        .get(`${PREFIX}/payments/${payment.referenceId}/disputes`)
        .set(bearer(proOther.token))
        .expect(403);
    });

    // CP-BE-PAY-047
    it('transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      await claim(d.referenceId, c.token).expect(403);
      const cl = unwrap((await claim(d.referenceId).expect(200)).body);
      expect(cl.status).toBe('UNDER_REVIEW');
      assertEnvelope(await claim(d.referenceId).expect(409));
      const r = unwrap(
        (await resolve(d.referenceId, { resolution: 'NO_REFUND' }).expect(200))
          .body,
      );
      expect(r.status).toBe('REJECTED');
      assertEnvelope(
        await resolve(d.referenceId, { resolution: 'NO_REFUND' }).expect(409),
      );
      expect((await refunded(payment.referenceId)).refunded).toBe(0);
    });

    // CP-BE-PAY-048
    it('DEF-BE-046: retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const other = (await completedPayment(await newClient())).payment;
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      const wd = (pref: string, dref: string, t: string) =>
        http
          .post(`${PREFIX}/payments/${pref}/disputes/${dref}/withdraw`)
          .set(bearer(t));
      await wd(payment.referenceId, d.referenceId, pro.token).expect(403);
      await wd(other.referenceId, d.referenceId, c.token).expect(404);
      expect(
        unwrap(
          (await wd(payment.referenceId, d.referenceId, c.token).expect(200))
            .body,
        ).status,
      ).toBe('WITHDRAWN');
      await open(payment.referenceId, c.token).expect(201);
      const again = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/${payment.referenceId}/disputes`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      ).data.find((x: any) => x.status === 'OPEN');
      await claim(again.referenceId).expect(200);
      await wd(payment.referenceId, again.referenceId, c.token).expect(409);
    });

    // CP-BE-PAY-049
    it('resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      await claim(d.referenceId).expect(200);
      await resolve(d.referenceId, { resolution: 'PARTIAL_REFUND' }).expect(
        400,
      );
      await resolve(d.referenceId, { resolution: 'FULL_REFUND' }).expect(400);
      await resolve(d.referenceId, {
        resolution: 'PARTIAL_REFUND',
        refundAmount: 1000,
      }).expect(200);
      const s = await refunded(payment.referenceId);
      expect(s.status).toBe('PARTIAL_REFUNDED');
      expect(s.refunded).toBe(1000);
      const p = unwrap(
        (await getPayment(payment.referenceId, admin).expect(200)).body,
      );
      expect(p.refundDetails.disputeReferenceId).toBe(d.referenceId);
    });

    // CP-BE-PAY-050
    it('resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad)', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      await claim(d.referenceId).expect(200);
      const total = (await refunded(payment.referenceId)).total;
      const r = await resolve(d.referenceId, {
        resolution: 'FULL_REFUND',
        refundAmount: total + 1000,
      });
      expect(r.status).toBe(400);
      const l = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/${payment.referenceId}/disputes`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      );
      expect(l.data[0].status).toBe('UNDER_REVIEW');
      expect((await refunded(payment.referenceId)).refunded).toBe(0);
      const ok = await resolve(d.referenceId, {
        resolution: 'FULL_REFUND',
        refundAmount: total,
      });
      expect(ok.status).toBe(200);
      expect((await refunded(payment.referenceId)).status).toBe('REFUNDED');
    });

    // CP-BE-PAY-051
    it('DEF-BE-047: dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const c = await newClient();
        const { payment } = await completedPayment(c);
        const [a, b] = await Promise.all([
          open(payment.referenceId, c.token),
          open(payment.referenceId, pro.token),
        ]);
        expect([a.status, b.status].sort()).toEqual([201, 409]);
      }
    });

    // CP-BE-PAY-052
    it('la cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403', async () => {
      const c = await newClient();
      const { payment } = await completedPayment(c);
      const d = unwrap(
        (await open(payment.referenceId, c.token).expect(201)).body,
      );
      await http
        .get(`${PREFIX}/admin/disputes`)
        .set(bearer(c.token))
        .expect(403);
      const res = await http
        .get(`${PREFIX}/admin/disputes`)
        .query({ status: 'OPEN' })
        .set(bearer(admin))
        .expect(200);
      const body = unwrap(res.body);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.every((x: any) => x.status === 'OPEN')).toBe(true);
      expect(body.data.map((x: any) => x.referenceId)).toContain(d.referenceId);
    });
  });

  // ======================= DEFECTOS DE LA OLA W3b (2026-11-21) =======================
  describe('Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060)', () => {
    const day = 86400000;
    const seedPromo = (discountPercentage: number) =>
      db.extended.promotion.create({
        data: {
          code: `W3B${uniqueSuffix()}`.toUpperCase(),
          name: 'Promo monto servidor',
          type: 'PERCENTAGE',
          discountPercentage,
          validFrom: new Date(Date.now() - day),
          validUntil: new Date(Date.now() + 30 * day),
          maxUsage: -1,
          maxUsagePerUser: 5,
        } as any,
      });
    const applyPromo = (
      token: string,
      promotionCode: string,
      serviceAmount: number,
      serviceId: string,
    ) =>
      http
        .post(`${PREFIX}/promotions/apply`)
        .set(bearer(token))
        .send({ promotionCode, serviceAmount, serviceId });
    const errorCodeOf = (res: { body: any }) =>
      res.body.error?.errorCode ?? res.body.errorCode;

    // CP-BE-PAY-060
    it('DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH con expectedAmount y no se crea el pago', async () => {
      const c = await newClient();
      const svc = await done(c.token, 270000);
      const res = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, { amount: 1000 }),
      ).expect(409);
      expect(errorCodeOf(res)).toBe('PAYMENT_AMOUNT_MISMATCH');
      expect(JSON.stringify(res.body)).toContain('"expectedAmount":270000');
      const mine = unwrap(
        (await http.get(`${PREFIX}/payments/me`).set(bearer(c.token))).body,
      ) as any[];
      expect(mine).toHaveLength(0);
    });

    // CP-BE-PAY-061
    it('DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión (5 %)', async () => {
      const c = await newClient();
      const svc = await done(c.token, 200000);
      const body = paymentBody(svc.referenceId, pro) as Record<string, unknown>;
      delete body.amount;
      const p = unwrap((await pay(c.token, body).expect(201)).body);
      expect(Number(p.amount)).toBe(200000);
      expect(Number(p.platformFee)).toBe(10000);
      expect(Number(p.totalAmount)).toBeCloseTo(
        200000 + Number(p.fee) + 10000 + Number(p.tax),
        2,
      );
      const c2 = await newClient();
      const svc2 = await done(c2.token, 200000);
      const ok = await pay(
        c2.token,
        paymentBody(svc2.referenceId, pro, { amount: 200000 }),
      ).expect(201);
      expect(Number(unwrap(ok.body).amount)).toBe(200000);
    });

    // CP-BE-PAY-062
    it('DEF-BE-058: con promotionCode aplicado el servidor descuenta; el amount sin descuento se rechaza y el pago queda inmutable', async () => {
      const c = await newClient();
      const svc = await done(c.token, 100000);
      const promo = await seedPromo(20);
      const applied = await applyPromo(
        c.token,
        promo.code,
        100000,
        svc.referenceId,
      ).expect(201);
      expect(unwrap(applied.body).success).toBe(true);
      const bad = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, {
          amount: 100000,
          promotionCode: promo.code,
        }),
      ).expect(409);
      expect(errorCodeOf(bad)).toBe('PAYMENT_AMOUNT_MISMATCH');
      const p = unwrap(
        (
          await pay(
            c.token,
            paymentBody(svc.referenceId, pro, {
              amount: 80000,
              promotionCode: promo.code,
            }),
          ).expect(201)
        ).body,
      );
      expect(Number(p.amount)).toBe(80000);
      await http
        .put(`${PREFIX}/payments/${p.referenceId}`)
        .set(bearer(c.token))
        .send({ amount: 1000 })
        .expect(409);
    });

    // CP-BE-PAY-063
    it('DEF-BE-058: promotionCode sin haberse aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE', async () => {
      const c = await newClient();
      const other = await newClient();
      const svc = await done(c.token, 100000);
      const promo = await seedPromo(50);
      const res = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, {
          amount: 50000,
          promotionCode: promo.code,
        }),
      ).expect(409);
      expect(errorCodeOf(res)).toBe('PAYMENT_PROMOTION_NOT_APPLICABLE');
      const svc2 = await done(other.token, 100000);
      await applyPromo(
        other.token,
        promo.code,
        100000,
        svc2.referenceId,
      ).expect(201);
      const stolen = await pay(
        c.token,
        paymentBody(svc.referenceId, pro, {
          amount: 50000,
          promotionCode: promo.code,
        }),
      ).expect(409);
      expect(errorCodeOf(stolen)).toBe('PAYMENT_PROMOTION_NOT_APPLICABLE');
    });

    // CP-BE-PAY-064
    it('DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      await db.extended.services.update({
        where: { referenceId: svc.referenceId },
        data: { fixedPrice: null, finalAmount: null, totalAmount: null },
      });
      const res = await pay(c.token, paymentBody(svc.referenceId, pro)).expect(
        409,
      );
      expect(errorCodeOf(res)).toBe('SERVICE_AMOUNT_UNKNOWN');
    });

    // CP-BE-PAY-065
    it('DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400', async () => {
      const c = await newClient();
      const svc = await done(c.token);
      const body = paymentBody(svc.referenceId, pro);
      const first = unwrap((await pay(c.token, body).expect(201)).body);
      await pay(c.token, body).expect(400); // PENDING bloquea
      await gatewayDecide(http, c.token, first.referenceId, 'REJECTED');
      const failed = await db.extended.payments.findUniqueOrThrow({
        where: { referenceId: first.referenceId },
      });
      expect(failed.status).toBe('FAILED');
      const second = unwrap((await pay(c.token, body).expect(201)).body); // FAILED libera
      expect(second.referenceId).not.toBe(first.referenceId);
      await http
        .post(`${PREFIX}/payments/${second.referenceId}/cancel`)
        .set(bearer(c.token))
        .expect(200);
      const third = unwrap((await pay(c.token, body).expect(201)).body); // CANCELLED libera
      await markCompleted(third.referenceId, c.token);
      await pay(c.token, body).expect(400); // COMPLETED bloquea
      const mine = unwrap(
        (await http.get(`${PREFIX}/payments/me`).set(bearer(c.token))).body,
      ) as any[];
      expect(mine.map((m) => m.status).sort()).toEqual([
        'CANCELLED',
        'COMPLETED',
        'FAILED',
      ]);
    });

    // CP-BE-PAY-066
    it('DEF-BE-055: dos reintentos simultáneos tras un pago FAILED crean exactamente un pago nuevo (x20)', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const c = await newClient();
        const svc = await done(c.token);
        const body = paymentBody(svc.referenceId, pro);
        const first = unwrap((await pay(c.token, body).expect(201)).body);
        await gatewayDecide(http, c.token, first.referenceId, 'REJECTED');
        const [a, b] = await Promise.all([
          pay(c.token, body),
          pay(c.token, body),
        ]);
        expect([a.status, b.status].sort()).toEqual([201, 400]);
        const rows = await db.extended.payments.findMany({
          where: { service: { referenceId: svc.referenceId } },
        });
        expect(rows.filter((r) => r.status === 'PENDING')).toHaveLength(1);
        expect(rows).toHaveLength(2);
      }
    });

    // CP-BE-PAY-067
    it('DEF-BE-057: details de un método de pago inválidos -> 400; PAN completo y CVV no se aceptan; last4/brand/vencimiento sí', async () => {
      const c = await newClient();
      const post = (details: Record<string, unknown>) =>
        http.post(`${PREFIX}/payments/methods`).set(bearer(c.token)).send({
          name: 'Tarjeta',
          type: 'CREDIT_CARD',
          provider: 'DINELCO',
          details,
        });
      await post({
        cardLast4: '42',
        cardExpMonth: 13,
        cardExpYear: 2001,
      }).expect(400);
      await post({ cardLast4: '4242424242424242' }).expect(400);
      await post({ cardLast4: '4242', cardNumber: '4242424242424242' }).expect(
        400,
      );
      await post({ cardLast4: '4242', cvv: '123' }).expect(400);
      const ok = await post({
        cardLast4: '4242',
        cardBrand: 'visa',
        cardExpMonth: 12,
        cardExpYear: 2099,
      }).expect(201);
      expect(unwrap(ok.body).details).toMatchObject({ cardLast4: '4242' });
      expect(await methods(c.token)).toHaveLength(1);
    });

    // CP-BE-PAY-068
    it('DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes', async () => {
      const doc = SwaggerModule.createDocument(
        ctx.app,
        new DocumentBuilder().build(),
      ) as any;
      const key = Object.keys(doc.paths).find((k) =>
        k.endsWith('/admin/payments/refunds/pending-manual'),
      )!;
      const content = doc.paths[key].get.responses['200'].content;
      expect(content['application/json'].schema.type).toBe('array');
      expect(content['application/json'].schema.items.$ref).toContain(
        'PendingManualRefundResponseDTO',
      );
      const rows = unwrap(
        (
          await http
            .get(`${PREFIX}/admin/payments/refunds/pending-manual`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      ) as any[];
      expect(Array.isArray(rows)).toBe(true);
    });
  });
});
