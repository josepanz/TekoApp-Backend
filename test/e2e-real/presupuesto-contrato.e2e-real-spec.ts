/* eslint-disable */
/**
 * Suite: M5 Presupuesto multi-opción + contrato firmado (catálogo de materiales, comparar/elegir,
 * finalAmount con y sin tarifa por hora, concurrencia x20, IDOR, firma secuencial, PDF, inmutabilidad).
 * Casos: CP-BE-BUD-001..019, CP-BE-BUD-028 y CP-BE-CTR-001..013 (ver test/qa/casos/CP-BUD.md y CP-CTR.md; BUD-018/019 y CTR-013 = DEF-BE-053/054/056)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin, cliente_a y cliente_b. Los profesionales,
 *        servicios, ofertas y presupuestos se crean por API en cada corrida (datos únicos).
 * Trazabilidad: M5 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); openspec/specs/multi-option-quotes.md,
 *        service-contracts.md y e2e-test-plan.md Tier 4. En /services/** el :id es Services.referenceId y
 *        :requestId es la oferta (ServiceRequests.referenceId).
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
} from './helpers/e2e-app';
import {
  ApprovedPro,
  createApprovedPro,
  createService,
  firstServiceTypeId,
  plomeriaCategoryRef,
} from './helpers/w2';
import {
  budgetBody,
  budgetUrl,
  lineItem,
  listOptions,
  makeOffer,
  newBudgetService,
  pdfText,
  selectOption,
  serviceWithBudget,
  sleep,
} from './helpers/w3';

const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';
const ITERATIONS = 20;

describe('M5 Presupuesto + Contrato (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let admin: string;
  let clienteA: string;
  let clienteB: string;
  let categoryRef: string;
  let serviceTypeId: number;
  let proX: ApprovedPro;
  let proY: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    clienteA = (
      await login(http, FIXTURE.clienteA.email, FIXTURE.clienteA.password)
    ).accessToken;
    clienteB = (
      await login(http, FIXTURE.clienteB.email, FIXTURE.clienteB.password)
    ).accessToken;
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    proX = await createApprovedPro(http, admin, categoryRef);
    proY = await createApprovedPro(http, admin, categoryRef);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  const withBudget = (client = clienteA, pro = proX) =>
    serviceWithBudget(http, client, pro, categoryRef, serviceTypeId);
  const getService = (ref: string, token = clienteA) =>
    http.get(`${PREFIX}/services/${ref}`).set(bearer(token));
  const sign = (
    ref: string,
    token: string,
    fullName = 'Firmante E2E',
    accepted = true,
  ) =>
    http
      .post(`${PREFIX}/contracts/${ref}/sign`)
      .set(bearer(token))
      .send({ fullName, accepted });
  const assertEnvelope = (res: { body: any }) => {
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error.message).toBe('string');
  };
  const genContract = (optionRef: string, token = clienteA) =>
    http
      .post(`${PREFIX}/budget-options/${optionRef}/generate-contract`)
      .set(bearer(token));
  /** servicio con presupuesto, opción elegida y contrato generado (PENDING_CLIENT_SIGNATURE) */
  const withContract = async () => {
    const b = await withBudget();
    const opt = b.options[0];
    await selectOption(
      http,
      b.svc.referenceId,
      b.offer.referenceId,
      opt.referenceId,
      clienteA,
    ).expect(200);
    const res = await genContract(opt.referenceId).expect(201);
    return { ...b, opt, contract: unwrap(res.body) };
  };

  describe('Catálogo de materiales', () => {
    // CP-BE-BUD-001
    it('el catálogo de materiales lista ítems y requiere sesión', async () => {
      await http.get(`${PREFIX}/material-catalog`).expect(401);
      const res = await http
        .get(`${PREFIX}/material-catalog`)
        .set(bearer(clienteA))
        .expect(200);
      const body = unwrap(res.body);
      const items = (Array.isArray(body) ? body : body.data) as any[];
      expect(Array.isArray(items)).toBe(true);
    });

    // CP-BE-BUD-002
    it('admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado', async () => {
      const name = `Cañería E2E ${uniqueSuffix()}`;
      const body = {
        categoryReferenceId: categoryRef,
        name,
        unit: 'metro',
        qualityTier: 'STANDARD',
        defaultPrice: 12500,
      };
      await http
        .post(`${PREFIX}/admin/material-catalog`)
        .set(bearer(clienteA))
        .send(body)
        .expect(403);
      const created = await http
        .post(`${PREFIX}/admin/material-catalog`)
        .set(bearer(admin))
        .send(body);
      expect([200, 201]).toContain(created.status);
      const ref = unwrap(created.body).referenceId;
      expect(ref).toBeTruthy();
      const list = unwrap(
        (
          await http
            .get(`${PREFIX}/material-catalog`)
            .query({ categoryReferenceId: categoryRef })
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      );
      const items = (Array.isArray(list) ? list : list.data) as any[];
      expect(items.map((i) => i.referenceId)).toContain(ref);
    });

    // CP-BE-BUD-028
    it('el catálogo de materiales devuelve solo los campos del ítem, sin identificadores internos ni auditoría', async () => {
      const name = `Grifería E2E ${uniqueSuffix()}`;
      const created = await http
        .post(`${PREFIX}/admin/material-catalog`)
        .set(bearer(admin))
        .send({
          categoryReferenceId: categoryRef,
          name,
          unit: 'unidad',
          qualityTier: 'BASIC',
          defaultPrice: 8000,
        });
      expect([200, 201]).toContain(created.status);
      const list = unwrap(
        (
          await http
            .get(`${PREFIX}/material-catalog`)
            .query({ categoryReferenceId: categoryRef, pageSize: 100 })
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      );
      const items = (Array.isArray(list) ? list : list.data) as any[];
      const item = items.find((i) => i.name === name);
      expect(Object.keys(item).sort()).toEqual(
        [
          'categoryReferenceId',
          'countryId',
          'defaultPrice',
          'isActive',
          'name',
          'qualityTier',
          'referenceId',
          'unit',
        ].sort(),
      );
      expect(item.defaultPrice).toBe(8000);
      expect(item.categoryReferenceId).toBe(categoryRef);
    });
  });

  describe('Presupuesto multi-opción', () => {
    // CP-BE-BUD-003
    it('el pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara', async () => {
      const { svc, offer, options } = await withBudget();
      expect(options).toHaveLength(2);
      const byLabel = Object.fromEntries(options.map((o) => [o.label, o]));
      expect(Number(byLabel['Básico'].totalPrice)).toBe(4 * 15000 + 100000);
      expect(Number(byLabel['Premium'].totalPrice)).toBe(4 * 30000 + 150000);
      expect(byLabel['Básico'].lineItems).toHaveLength(2);
      expect(options.every((o) => o.isSelected === false)).toBe(true);
      expect(
        await listOptions(http, svc.referenceId, offer.referenceId, proX.token),
      ).toHaveLength(2);
    });

    // CP-BE-BUD-004
    it('el cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar', async () => {
      const { svc, offer, options } = await withBudget();
      const res = await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        options[1].referenceId,
        clienteA,
      ).expect(200);
      expect(unwrap(res.body).isSelected).toBe(true);
      const after = unwrap(
        (await getService(svc.referenceId).expect(200)).body,
      );
      expect(after.status).toBe('ACCEPTED');
      expect(after.professionalReferenceId).toBe(proX.proReferenceId);
      expect(after).not.toHaveProperty('professionalId');
      expect(after).not.toHaveProperty('id');
      const opts = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(
        opts.filter((o) => o.isSelected).map((o) => o.referenceId),
      ).toEqual([options[1].referenceId]);
    });

    // CP-BE-BUD-005
    it('reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400', async () => {
      const { svc, offer } = await withBudget();
      await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send({
          options: [
            {
              label: 'Única',
              lineItems: [lineItem('Servicio', 1, 50000, 'LABOR')],
            },
          ],
        })
        .expect(200);
      const opts = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(opts.map((o) => o.label)).toEqual(['Única']);
      const many = Array.from({ length: 12 }, (_, i) => ({
        label: `O${i}`,
        lineItems: [lineItem('x', 1, 1)],
      }));
      const res = await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send({ options: many })
        .expect(400);
      assertEnvelope(res);
    });

    // CP-BE-BUD-006
    it('validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400', async () => {
      const { svc, offer } = await withBudget();
      const put = (body: unknown) =>
        http
          .put(budgetUrl(svc.referenceId, offer.referenceId))
          .set(bearer(proX.token))
          .send(body as any);
      await put({ options: [] }).expect(400);
      await put({ options: [{ label: 'A', lineItems: [] }] }).expect(400);
      await put({
        options: [{ label: 'A', lineItems: [lineItem('x', 0, 10)] }],
      }).expect(400);
      await put({
        options: [{ label: 'A', lineItems: [lineItem('x', 1, -5)] }],
      }).expect(400);
      await put({
        options: [
          {
            label: 'A',
            lineItems: [lineItem('x', 1, 5, 'MATERIAL', UNKNOWN_UUID)],
          },
        ],
      }).expect(400);
      expect(
        await listOptions(http, svc.referenceId, offer.referenceId, clienteA),
      ).toHaveLength(2);
    });

    // CP-BE-BUD-007
    it('un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido', async () => {
      const name = `Ítem ref ${uniqueSuffix()}`;
      const item = unwrap(
        (
          await http
            .post(`${PREFIX}/admin/material-catalog`)
            .set(bearer(admin))
            .send({
              categoryReferenceId: categoryRef,
              name,
              unit: 'u',
              qualityTier: 'STANDARD',
              defaultPrice: 1000,
            })
        ).body,
      );
      const svc = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
      );
      const offer = await makeOffer(http, svc.referenceId, proX.token);
      await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send({
          options: [
            {
              label: 'Con catálogo',
              lineItems: [
                lineItem(name, 3, 2500, 'MATERIAL', item.referenceId),
              ],
            },
          ],
        })
        .expect(200);
      const opts = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(Number(opts[0].totalPrice)).toBe(7500);
      const li = opts[0].lineItems[0];
      expect(li.catalogItemReferenceId ?? li.catalogItem?.referenceId).toBe(
        item.referenceId,
      );
    });

    // CP-BE-BUD-008
    it('redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado)', async () => {
      const svc = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
      );
      const offer = await makeOffer(http, svc.referenceId, proX.token);
      await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send({
          options: [
            {
              label: 'Decimales',
              lineItems: [
                lineItem('Cable', 2.5, 3333.33),
                lineItem('Otro', 0.33, 100),
              ],
            },
          ],
        })
        .expect(200);
      const [o] = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(Number(o.totalPrice)).toBeCloseTo(2.5 * 3333.33 + 33, 2);
    });
  });

  describe('finalAmount al completar', () => {
    const run = async (svcRef: string, token: string, workMs = 0) => {
      await http
        .post(`${PREFIX}/services/${svcRef}/start`)
        .set(bearer(token))
        .expect(201);
      if (workMs) await sleep(workMs);
      return unwrap(
        (
          await http
            .post(`${PREFIX}/services/${svcRef}/complete`)
            .set(bearer(token))
            .expect(201)
        ).body,
      );
    };

    // CP-BE-BUD-009
    it('sin tarifa por hora, finalAmount es el totalPrice de la opción elegida', async () => {
      const { svc, offer, options } = await withBudget();
      const opt = options.find((o) => o.label === 'Premium');
      await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        opt.referenceId,
        clienteA,
      ).expect(200);
      const done = await run(svc.referenceId, proX.token);
      expect(done.status).toBe('COMPLETED');
      expect(Number(done.finalAmount)).toBe(Number(opt.totalPrice));
    });

    // CP-BE-BUD-010
    it('con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto)', async () => {
      const svc = unwrap(
        (
          await createService(http, clienteA, categoryRef, serviceTypeId, {
            hourlyRate: 40000,
            estimatedHours: 2,
          }).expect(201)
        ).body,
      );
      const offer = await makeOffer(http, svc.referenceId, proX.token);
      await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send(budgetBody())
        .expect(200);
      const [opt] = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        opt.referenceId,
        clienteA,
      ).expect(200);
      const done = await run(svc.referenceId, proX.token, 1500);
      // ~1.5 s de trabajo x 40000/h = ~16.7 (actualHours se persiste con pocos decimales)
      expect(Number(done.finalAmount)).toBeGreaterThan(5);
      expect(Number(done.finalAmount)).toBeLessThan(200);
      expect(Number(done.finalAmount)).not.toBe(Number(opt.totalPrice));
    });
  });

  describe('Elegir: exactamente una gana', () => {
    // CP-BE-BUD-011
    it('elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409', async () => {
      const { svc, offer, options } = await withBudget();
      await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        options[0].referenceId,
        clienteA,
      ).expect(200);
      assertEnvelope(
        await selectOption(
          http,
          svc.referenceId,
          offer.referenceId,
          options[0].referenceId,
          clienteA,
        ).expect(409),
      );
      assertEnvelope(
        await selectOption(
          http,
          svc.referenceId,
          offer.referenceId,
          options[1].referenceId,
          clienteA,
        ).expect(409),
      );
      const opts = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(opts.filter((o) => o.isSelected)).toHaveLength(1);
    });

    // CP-BE-BUD-012
    it('dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409', async () => {
      const outcomes: string[] = [];
      for (let i = 0; i < ITERATIONS; i++) {
        const { svc, offer, options } = await withBudget();
        const [a, b] = await Promise.all([
          selectOption(
            http,
            svc.referenceId,
            offer.referenceId,
            options[0].referenceId,
            clienteA,
          ),
          selectOption(
            http,
            svc.referenceId,
            offer.referenceId,
            options[0].referenceId,
            clienteA,
          ),
        ]);
        outcomes.push([a.status, b.status].sort().join('/'));
        const opts = await listOptions(
          http,
          svc.referenceId,
          offer.referenceId,
          clienteA,
        );
        expect(opts.filter((o) => o.isSelected)).toHaveLength(1);
      }
      expect(outcomes.filter((o) => o === '200/409')).toHaveLength(ITERATIONS);
    });

    // CP-BE-BUD-013
    it('dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected', async () => {
      const outcomes: string[] = [];
      for (let i = 0; i < ITERATIONS; i++) {
        const { svc, offer, options } = await withBudget();
        const [a, b] = await Promise.all([
          selectOption(
            http,
            svc.referenceId,
            offer.referenceId,
            options[0].referenceId,
            clienteA,
          ),
          selectOption(
            http,
            svc.referenceId,
            offer.referenceId,
            options[1].referenceId,
            clienteA,
          ),
        ]);
        outcomes.push([a.status, b.status].sort().join('/'));
        const opts = await listOptions(
          http,
          svc.referenceId,
          offer.referenceId,
          clienteA,
        );
        expect(opts.filter((o) => o.isSelected)).toHaveLength(1);
        const winner = a.status === 200 ? options[0] : options[1];
        expect(opts.find((o) => o.isSelected).referenceId).toBe(
          winner.referenceId,
        );
      }
      expect(outcomes.filter((o) => o === '200/409')).toHaveLength(ITERATIONS);
    });

    // CP-BE-BUD-014
    it('DEF-BE-032: elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio', async () => {
      const { svc, offer, options } = await withBudget();
      await http
        .put(
          `${PREFIX}/services/${svc.referenceId}/requests/${offer.referenceId}`,
        )
        .set(bearer(clienteA))
        .send({ status: 'REJECTED' })
        .expect(200);
      const res = await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        options[0].referenceId,
        clienteA,
      );
      expect([400, 409]).toContain(res.status);
      const after = unwrap(
        (await getService(svc.referenceId).expect(200)).body,
      );
      expect(after.status).toBe('PENDING');
    });

    // CP-BE-BUD-015
    it('el presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403)', async () => {
      const { svc, offer, options } = await withBudget();
      await selectOption(
        http,
        svc.referenceId,
        offer.referenceId,
        options[0].referenceId,
        clienteA,
      ).expect(200);
      const res = await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send(budgetBody());
      expect([400, 409]).toContain(res.status);
      await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proY.token))
        .send(budgetBody())
        .expect(403);
    });
  });

  describe('IDOR del presupuesto', () => {
    // CP-BE-BUD-016
    it('otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia', async () => {
      const { svc, offer, options } = await withBudget();
      for (const token of [clienteB, proY.token]) {
        await http
          .get(budgetUrl(svc.referenceId, offer.referenceId))
          .set(bearer(token))
          .expect(403);
      }
      for (const token of [clienteB, proY.token, proX.token]) {
        await selectOption(
          http,
          svc.referenceId,
          offer.referenceId,
          options[0].referenceId,
          token,
        ).expect(403);
      }
      const opts = await listOptions(
        http,
        svc.referenceId,
        offer.referenceId,
        clienteA,
      );
      expect(opts.every((o) => !o.isSelected)).toBe(true);
      expect(
        unwrap((await getService(svc.referenceId).expect(200)).body).status,
      ).toBe('PENDING');
    });

    // CP-BE-BUD-017
    it('opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401', async () => {
      const a = await withBudget();
      const b = await withBudget();
      await selectOption(
        http,
        a.svc.referenceId,
        a.offer.referenceId,
        UNKNOWN_UUID,
        clienteA,
      ).expect(404);
      await selectOption(
        http,
        a.svc.referenceId,
        a.offer.referenceId,
        b.options[0].referenceId,
        clienteA,
      ).expect(404);
      await selectOption(
        http,
        a.svc.referenceId,
        a.offer.referenceId,
        'no-es-uuid',
        clienteA,
      ).expect(400);
      await http
        .get(budgetUrl(a.svc.referenceId, a.offer.referenceId))
        .expect(401);
    });
  });

  describe('Contrato desde el presupuesto aceptado', () => {
    // CP-BE-CTR-001
    it('generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404', async () => {
      const { options } = await withBudget();
      const opt = options[0];
      await genContract(opt.referenceId).expect(400);
      await genContract(opt.referenceId, clienteB).expect(403);
      await genContract(UNKNOWN_UUID).expect(404);
    });

    // CP-BE-CTR-002
    it('contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto', async () => {
      const { contract, opt } = await withContract();
      expect(contract.status).toBe('PENDING_CLIENT_SIGNATURE');
      expect(contract.viewerRole).toBe('CLIENT');
      expect(contract.contentSnapshot.budgetOption.label).toBe(opt.label);
      expect(Number(contract.contentSnapshot.budgetOption.totalPrice)).toBe(
        Number(opt.totalPrice),
      );
      expect(contract.contentSnapshot.lineItems).toHaveLength(
        opt.lineItems.length,
      );
      expect(contract.pdfAvailable).toBe(false);
    });

    // CP-BE-CTR-003
    it('generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const b = await withBudget();
        await selectOption(
          http,
          b.svc.referenceId,
          b.offer.referenceId,
          b.options[0].referenceId,
          clienteA,
        ).expect(200);
        const [x, y] = await Promise.all([
          genContract(b.options[0].referenceId),
          genContract(b.options[0].referenceId),
        ]);
        expect([x.status, y.status]).toEqual([201, 201]);
        expect(unwrap(x.body).referenceId).toBe(unwrap(y.body).referenceId);
        const mine = unwrap(
          (
            await http
              .get(`${PREFIX}/contracts`)
              .set(bearer(clienteA))
              .expect(200)
          ).body,
        ).data as any[];
        expect(
          mine.filter((c) => c.referenceId === unwrap(x.body).referenceId),
        ).toHaveLength(1);
      }
    });

    // CP-BE-CTR-004
    it('firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible', async () => {
      const { contract } = await withContract();
      const ref = contract.referenceId;
      const c = unwrap(
        (await sign(ref, clienteA, 'Cliente A').expect(201)).body,
      );
      expect(c.status).toBe('PENDING_PROFESSIONAL_SIGNATURE');
      expect(c.clientSignedAt).toBeTruthy();
      const p = unwrap((await sign(ref, proX.token, 'Pro X').expect(201)).body);
      expect(p.status).toBe('SIGNED');
      expect(p.professionalSignedAt).toBeTruthy();
      expect(p.pdfAvailable).toBe(true);
      const asPro = unwrap(
        (
          await http
            .get(`${PREFIX}/contracts/${ref}`)
            .set(bearer(proX.token))
            .expect(200)
        ).body,
      );
      expect(asPro.viewerRole).toBe('PROFESSIONAL');
      for (const t of [clienteA, proX.token]) {
        const mine = unwrap(
          (await http.get(`${PREFIX}/contracts`).set(bearer(t)).expect(200))
            .body,
        ).data as any[];
        expect(mine.map((m) => m.referenceId)).toContain(ref);
      }
    });

    // CP-BE-CTR-005
    it('firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400', async () => {
      const { contract } = await withContract();
      const ref = contract.referenceId;
      assertEnvelope(await sign(ref, proX.token).expect(409));
      await sign(ref, clienteA, 'Cliente A', false).expect(400);
      await sign(ref, clienteA).expect(201);
      assertEnvelope(await sign(ref, clienteA).expect(409));
      await sign(ref, proX.token).expect(201);
      assertEnvelope(await sign(ref, proX.token).expect(409));
      assertEnvelope(await sign(ref, clienteA).expect(409));
    });

    // CP-BE-CTR-006
    it('firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404', async () => {
      const { contract } = await withContract();
      const ref = contract.referenceId;
      await sign(ref, clienteB).expect(403);
      await sign(ref, proY.token).expect(403);
      await sign(UNKNOWN_UUID, clienteA).expect(404);
      await http
        .get(`${PREFIX}/contracts/${ref}`)
        .set(bearer(clienteB))
        .expect(403);
      const same = unwrap(
        (
          await http
            .get(`${PREFIX}/contracts/${ref}`)
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      );
      expect(same.status).toBe('PENDING_CLIENT_SIGNATURE');
    });

    // CP-BE-CTR-007
    it('doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED', async () => {
      for (let i = 0; i < ITERATIONS; i++) {
        const { contract } = await withContract();
        const ref = contract.referenceId;
        const [c1, c2] = await Promise.all([
          sign(ref, clienteA),
          sign(ref, clienteA),
        ]);
        expect([c1.status, c2.status].sort()).toEqual([201, 409]);
        const [p1, p2] = await Promise.all([
          sign(ref, proX.token),
          sign(ref, proX.token),
        ]);
        expect([p1.status, p2.status].sort()).toEqual([201, 409]);
        const final = unwrap(
          (
            await http
              .get(`${PREFIX}/contracts/${ref}`)
              .set(bearer(clienteA))
              .expect(200)
          ).body,
        );
        expect(final.status).toBe('SIGNED');
      }
    });

    // CP-BE-CTR-008
    it('el PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco', async () => {
      const { contract } = await withContract();
      await http
        .get(`${PREFIX}/contracts/${contract.referenceId}/pdf`)
        .set(bearer(clienteA))
        .expect(403);
      await http
        .get(`${PREFIX}/contracts/${contract.referenceId}/pdf`)
        .set(bearer(clienteB))
        .expect(403);
    });

    // CP-BE-CTR-009
    it('el PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio', async () => {
      const { contract, opt } = await withContract();
      const ref = contract.referenceId;
      await sign(ref, clienteA, 'Cliente A Firmante').expect(201);
      await sign(ref, proX.token, 'Pro X Firmante').expect(201);
      const urlRes = await http
        .get(`${PREFIX}/contracts/${ref}/pdf`)
        .set(bearer(clienteA))
        .expect(200);
      const url = unwrap(urlRes.body).url as string;
      expect(url).toMatch(/^https?:\/\//);
      const file = await fetch(url);
      expect(file.status).toBe(200);
      expect(file.headers.get('content-type')).toContain('application/pdf');
      const buf = Buffer.from(await file.arrayBuffer());
      expect(buf.length).toBeGreaterThan(0);
      expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
      const text = pdfText(buf);
      expect(text).toContain('Contrato de servicio');
      expect(text).toContain(opt.label);
      expect(text).toContain('Cliente A Firmante');
      await http
        .get(`${PREFIX}/contracts/${ref}/pdf`)
        .set(bearer(admin))
        .expect(200);
      await http
        .get(`${PREFIX}/contracts/${ref}/pdf`)
        .set(bearer(clienteB))
        .expect(403);
    });

    // CP-BE-CTR-010
    it('el contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza', async () => {
      const { contract, svc, offer } = await withContract();
      const ref = contract.referenceId;
      await sign(ref, clienteA).expect(201);
      await sign(ref, proX.token).expect(201);
      const before = unwrap(
        (
          await http
            .get(`${PREFIX}/contracts/${ref}`)
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      );
      for (const m of ['put', 'patch', 'delete'] as const) {
        const r = await (http as any)
          [m](`${PREFIX}/contracts/${ref}`)
          .set(bearer(clienteA))
          .send({ status: 'DRAFT' });
        expect([404, 405]).toContain(r.status);
      }
      assertEnvelope(await sign(ref, clienteA).expect(409));
      const res = await http
        .put(budgetUrl(svc.referenceId, offer.referenceId))
        .set(bearer(proX.token))
        .send(budgetBody());
      expect([400, 409]).toContain(res.status);
      const after = unwrap(
        (
          await http
            .get(`${PREFIX}/contracts/${ref}`)
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      );
      expect(after.status).toBe('SIGNED');
      expect(after.contentSnapshot).toEqual(before.contentSnapshot);
      expect(after.clientSignedAt).toBe(before.clientSignedAt);
    });

    // CP-BE-CTR-011
    it('DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE', async () => {
      const { contract } = await withContract();
      expect(['DRAFT', 'CANCELLED']).not.toContain(contract.status);
      expect(contract.status).toBe('PENDING_CLIENT_SIGNATURE');
    });

    // CP-BE-CTR-012
    it('admin/contracts: el staff lista y un cliente común recibe 403', async () => {
      await http
        .get(`${PREFIX}/admin/contracts`)
        .set(bearer(clienteA))
        .expect(403);
      const res = await http
        .get(`${PREFIX}/admin/contracts`)
        .set(bearer(admin))
        .expect(200);
      expect(Array.isArray(unwrap(res.body).data)).toBe(true);
    });
  });

  describe('Defectos de la ola W3b (DEF-BE-053/054/056)', () => {
    // CP-BE-BUD-018
    it('DEF-BE-053: el profesional que ofertó lista SU oferta (200) y no ve las de otros; un tercero sin perfil 403', async () => {
      const svc = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
      );
      const offerX = await makeOffer(http, svc.referenceId, proX.token, 50000);
      const offerY = await makeOffer(http, svc.referenceId, proY.token, 60000);
      const mineX = unwrap(
        (
          await http
            .get(`${PREFIX}/services/${svc.referenceId}/requests`)
            .set(bearer(proX.token))
            .expect(200)
        ).body,
      ).data as any[];
      expect(mineX.map((r) => r.referenceId)).toEqual([offerX.referenceId]);
      const mineY = unwrap(
        (
          await http
            .get(`${PREFIX}/services/${svc.referenceId}/requests`)
            .set(bearer(proY.token))
            .expect(200)
        ).body,
      ).data as any[];
      expect(mineY.map((r) => r.referenceId)).toEqual([offerY.referenceId]);
      await http
        .get(`${PREFIX}/services/${svc.referenceId}/requests`)
        .set(bearer(clienteB))
        .expect(403);
    });

    // CP-BE-BUD-019
    it('DEF-BE-054: la oferta trae professional.user con nombre y apellido, sin email ni teléfono', async () => {
      const svc = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
      );
      await makeOffer(http, svc.referenceId, proX.token);
      const offers = unwrap(
        (
          await http
            .get(`${PREFIX}/services/${svc.referenceId}/requests`)
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      ).data as any[];
      // la oferta identifica al profesional por referenceId, sin ids internos
      expect(offers[0].professionalReferenceId).toBe(proX.proReferenceId);
      expect(offers[0]).not.toHaveProperty('id');
      expect(offers[0]).not.toHaveProperty('professionalId');
      expect(offers[0].professional).not.toHaveProperty('id');
      const user = offers[0].professional.user;
      expect(user).not.toHaveProperty('id');
      expect(user.firstName).toBeTruthy();
      expect(user.lastName).toBeTruthy();
      expect(user.email).toBeUndefined();
      expect(user.phoneNumber).toBeUndefined();
      expect(user.passwordHash).toBeUndefined();
    });

    // CP-BE-CTR-013
    it('DEF-BE-056: GET /contracts incluye serviceReferenceId del servicio de cada contrato', async () => {
      const { svc, contract } = await withContract();
      const list = unwrap(
        (
          await http
            .get(`${PREFIX}/contracts`)
            .set(bearer(clienteA))
            .expect(200)
        ).body,
      ).data as any[];
      const row = list.find((c) => c.referenceId === contract.referenceId);
      expect(row.serviceReferenceId).toBe(svc.referenceId);
    });
  });
});
