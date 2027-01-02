/* eslint-disable */
/**
 * Suite: H-06 Presupuesto con ítems a elección (obligatorios, opcionales, alternativas) y
 * presupuestos adicionales después de aceptar.
 * Casos: CP-BE-BUD-020..027 (ver test/qa/casos/CP-BUD.md).
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin, cliente_a y cliente_b. Profesionales,
 *        servicios, ofertas y presupuestos se crean por API en cada corrida.
 * Trazabilidad: matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor).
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
import {
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryRef,
} from './helpers/w2';
import {
  budgetUrl,
  lineItem,
  listOptions,
  makeOffer,
  newBudgetService,
  selectOption,
} from './helpers/w3';

/** Trabajo base obligatorio, repuesto en 3 alternativas y trabajo extra opcional. */
const variantsOption = () => ({
  label: 'Con variantes',
  lineItems: [
    lineItem('Mano de obra base', 1, 100000, 'LABOR'),
    {
      ...lineItem('Repuesto económico', 1, 20000),
      selectionType: 'ALTERNATIVE',
      alternativeGroup: 'repuesto',
    },
    {
      ...lineItem('Repuesto original', 1, 50000),
      selectionType: 'ALTERNATIVE',
      alternativeGroup: 'repuesto',
    },
    {
      ...lineItem('Repuesto premium', 1, 80000),
      selectionType: 'ALTERNATIVE',
      alternativeGroup: 'repuesto',
    },
    {
      ...lineItem('Limpieza de tanque', 1, 30000, 'LABOR'),
      selectionType: 'OPTIONAL',
    },
  ],
});

describe('H-06 Presupuesto con ítems a elección (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let clienteA: string;
  let clienteB: string;
  let categoryRef: string;
  let serviceTypeId: number;
  let proX: ApprovedPro;
  let proY: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    const admin = (
      await login(http, FIXTURE.admin.email, FIXTURE.admin.password)
    ).accessToken;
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

  const byDesc = (option: any, description: string) =>
    option.lineItems.find((li: any) => li.description === description)
      .referenceId as string;

  /** servicio -> oferta de proX -> presupuesto con variantes cargado. */
  const withVariants = async () => {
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
      .send({ options: [variantsOption()] })
      .expect(200);
    const [option] = await listOptions(
      http,
      svc.referenceId,
      offer.referenceId,
      clienteA,
    );
    return { svc, offer, option };
  };

  const getService = async (ref: string) =>
    unwrap(
      (
        await http
          .get(`${PREFIX}/services/${ref}`)
          .set(bearer(clienteA))
          .expect(200)
      ).body,
    );

  const startAndComplete = async (ref: string, pro = proX) => {
    await http
      .post(`${PREFIX}/services/${ref}/start`)
      .set(bearer(pro.token))
      .expect(201);
    await http
      .post(`${PREFIX}/services/${ref}/complete`)
      .set(bearer(pro.token))
      .expect(201);
  };

  // CP-BE-BUD-020
  it('el profesional arma ítems obligatorios/opcionales/alternativos; el servidor informa total por defecto y rango', async () => {
    const { option } = await withVariants();
    expect(option.lineItems.map((li: any) => li.selectionType)).toEqual([
      'REQUIRED',
      'ALTERNATIVE',
      'ALTERNATIVE',
      'ALTERNATIVE',
      'OPTIONAL',
    ]);
    // Por defecto: obligatorio + primera alternativa, sin opcionales.
    expect(Number(option.totalPrice)).toBe(120000);
    expect(option.minTotalPrice).toBe(120000);
    expect(option.maxTotalPrice).toBe(210000);
  });

  // CP-BE-BUD-021
  it('rechaza presupuestos mal armados: alternativa sin grupo, grupo de un solo ítem, solo opcionales', async () => {
    const svc = await newBudgetService(
      http,
      clienteA,
      categoryRef,
      serviceTypeId,
    );
    const offer = await makeOffer(http, svc.referenceId, proX.token);
    const url = budgetUrl(svc.referenceId, offer.referenceId);
    // La alternativa sin grupo la corta la validación del DTO (400 sin errorCode de negocio).
    const cases: [any[], string | null][] = [
      [
        [
          lineItem('Base', 1, 100, 'LABOR'),
          { ...lineItem('A', 1, 10), selectionType: 'ALTERNATIVE' },
        ],
        null,
      ],
      [
        [
          {
            ...lineItem('A', 1, 10),
            selectionType: 'ALTERNATIVE',
            alternativeGroup: 'g',
          },
        ],
        'BUDGET_ALTERNATIVE_GROUP_TOO_SMALL',
      ],
      [
        [{ ...lineItem('O', 1, 10), selectionType: 'OPTIONAL' }],
        'BUDGET_ONLY_OPTIONAL_ITEMS',
      ],
    ];
    for (const [lineItems, code] of cases) {
      const res = await http
        .put(url)
        .set(bearer(proX.token))
        .send({ options: [{ label: 'X', lineItems }] })
        .expect(400);
      if (code) expect(res.body.error.errorCode).toBe(code);
    }
  });

  // CP-BE-BUD-022
  it('valida la selección del cliente: falta alternativa, dos del mismo grupo, ítem ajeno y monto enviado por el cliente', async () => {
    const { svc, offer, option } = await withVariants();
    const url = `${budgetUrl(svc.referenceId, offer.referenceId)}/${option.referenceId}/select`;
    const eco = byDesc(option, 'Repuesto económico');
    const prem = byDesc(option, 'Repuesto premium');
    const bad: [unknown, string | null][] = [
      [{}, 'BUDGET_SELECTION_MISSING_ALTERNATIVE'],
      [
        { selectedItemReferenceIds: [eco, prem] },
        'BUDGET_SELECTION_MULTIPLE_ALTERNATIVES',
      ],
      [
        {
          selectedItemReferenceIds: [
            eco,
            '11111111-1111-4111-8111-111111111111',
          ],
        },
        'BUDGET_SELECTION_UNKNOWN_ITEM',
      ],
      // El total nunca viene del cliente: un campo de monto en el body se rechaza.
      [{ selectedItemReferenceIds: [eco], totalPrice: 1 }, null],
    ];
    for (const [body, code] of bad) {
      const res = await http
        .patch(url)
        .set(bearer(clienteA))
        .send(body as object)
        .expect(400);
      if (code) expect(res.body.error.errorCode).toBe(code);
    }
    // Nada quedó aceptado.
    expect((await getService(svc.referenceId)).status).toBe('PENDING');
  });

  // CP-BE-BUD-023
  it('otro cliente no puede elegir la opción (IDOR) y el dueño acepta con su selección: total, contrato y monto final salen de lo elegido', async () => {
    const { svc, offer, option } = await withVariants();
    const orig = byDesc(option, 'Repuesto original');
    const extra = byDesc(option, 'Limpieza de tanque');

    await selectOption(
      http,
      svc.referenceId,
      offer.referenceId,
      option.referenceId,
      clienteB,
    )
      .send({ selectedItemReferenceIds: [orig] })
      .expect(403);

    // Omite el obligatorio a propósito: igual se incluye.
    const res = await selectOption(
      http,
      svc.referenceId,
      offer.referenceId,
      option.referenceId,
      clienteA,
    )
      .send({ selectedItemReferenceIds: [orig, extra] })
      .expect(200);
    const selected = unwrap(res.body);
    expect(Number(selected.totalPrice)).toBe(180000);
    expect(
      selected.lineItems
        .filter((li: any) => li.isSelected)
        .map((li: any) => li.description),
    ).toEqual(['Mano de obra base', 'Repuesto original', 'Limpieza de tanque']);

    const contract = unwrap(
      (
        await http
          .post(
            `${PREFIX}/budget-options/${option.referenceId}/generate-contract`,
          )
          .set(bearer(clienteA))
          .expect(201)
      ).body,
    );
    expect(contract.contentSnapshot.budgetOption.totalPrice).toBe(180000);
    expect(
      contract.contentSnapshot.lineItems.map((li: any) => li.description),
    ).toEqual(['Mano de obra base', 'Repuesto original', 'Limpieza de tanque']);

    await startAndComplete(svc.referenceId);
    const done = await getService(svc.referenceId);
    expect(Number(done.finalAmount)).toBe(180000);
    // el servicio referencia profesional y categoría por referenceId, sin ids internos
    expect(done.professionalReferenceId).toBe(proX.proReferenceId);
    expect(done.categoryReferenceId).toBe(categoryRef);
    for (const key of ['id', 'userId', 'professionalId', 'categoryId']) {
      expect(done).not.toHaveProperty(key);
    }
  });

  describe('Presupuesto adicional después de aceptar', () => {
    const additionalUrl = (ref: string) =>
      `${PREFIX}/services/${ref}/additional-budgets`;

    /** servicio con precio fijo aceptado directo por proX (sin propuesta). */
    const acceptedService = async () => {
      const svc = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
        { fixedPrice: 100000 },
      );
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/accept`)
        .set(bearer(proX.token))
        .expect(201);
      return svc;
    };

    // CP-BE-BUD-024
    it('solo el profesional asignado envía un adicional, y solo con el servicio aceptado o en curso', async () => {
      const pending = await newBudgetService(
        http,
        clienteA,
        categoryRef,
        serviceTypeId,
      );
      await http
        .post(additionalUrl(pending.referenceId))
        .set(bearer(proX.token))
        .send(variantsOption())
        .expect(403);

      const svc = await acceptedService();
      await http
        .post(additionalUrl(svc.referenceId))
        .set(bearer(proY.token))
        .send(variantsOption())
        .expect(403);
      await http
        .post(additionalUrl(svc.referenceId))
        .set(bearer(clienteA))
        .send(variantsOption())
        .expect(403);
      const created = unwrap(
        (
          await http
            .post(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .send(variantsOption())
            .expect(201)
        ).body,
      );
      expect(created.kind).toBe('ADDITIONAL');
      expect(created.additionalStatus).toBe('PENDING');
      expect(created.serviceId).toBeUndefined();
    });

    // CP-BE-BUD-025
    it('otro cliente no ve, no acepta ni rechaza el adicional (IDOR)', async () => {
      const svc = await acceptedService();
      const created = unwrap(
        (
          await http
            .post(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .send(variantsOption())
            .expect(201)
        ).body,
      );
      const eco = byDesc(created, 'Repuesto económico');
      await http
        .get(additionalUrl(svc.referenceId))
        .set(bearer(clienteB))
        .expect(403);
      await http
        .post(`${additionalUrl(svc.referenceId)}/${created.referenceId}/accept`)
        .set(bearer(clienteB))
        .send({ selectedItemReferenceIds: [eco] })
        .expect(403);
      await http
        .post(`${additionalUrl(svc.referenceId)}/${created.referenceId}/reject`)
        .set(bearer(clienteB))
        .expect(403);
      // El profesional tampoco responde por el cliente.
      await http
        .post(`${additionalUrl(svc.referenceId)}/${created.referenceId}/accept`)
        .set(bearer(proX.token))
        .send({ selectedItemReferenceIds: [eco] })
        .expect(403);
    });

    // CP-BE-BUD-026
    it('el cliente acepta un adicional parcialmente y rechaza otro: el monto final suma solo lo aceptado', async () => {
      const svc = await acceptedService();
      const first = unwrap(
        (
          await http
            .post(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .send(variantsOption())
            .expect(201)
        ).body,
      );
      const second = unwrap(
        (
          await http
            .post(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .send({
              label: 'Otro trabajo',
              lineItems: [lineItem('Cambio de llave', 1, 45000, 'LABOR')],
            })
            .expect(201)
        ).body,
      );

      // Parcial: repuesto económico, sin el opcional.
      const accepted = unwrap(
        (
          await http
            .post(
              `${additionalUrl(svc.referenceId)}/${first.referenceId}/accept`,
            )
            .set(bearer(clienteA))
            .send({
              selectedItemReferenceIds: [byDesc(first, 'Repuesto económico')],
            })
            .expect(200)
        ).body,
      );
      expect(accepted.additionalStatus).toBe('ACCEPTED');
      expect(Number(accepted.totalPrice)).toBe(120000);
      await http
        .post(`${additionalUrl(svc.referenceId)}/${first.referenceId}/accept`)
        .set(bearer(clienteA))
        .send({
          selectedItemReferenceIds: [byDesc(first, 'Repuesto premium')],
        })
        .expect(409);

      await http
        .post(`${additionalUrl(svc.referenceId)}/${second.referenceId}/reject`)
        .set(bearer(clienteA))
        .expect(200);

      const list = unwrap(
        (
          await http
            .get(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .expect(200)
        ).body,
      ).data as any[];
      expect(list.map((b) => b.additionalStatus)).toEqual([
        'ACCEPTED',
        'REJECTED',
      ]);

      // Precio bloqueado: el monto solo cambió por el adicional aceptado.
      await http
        .put(`${PREFIX}/services/${svc.referenceId}`)
        .set(bearer(proX.token))
        .send({ fixedPrice: 500000 })
        .expect(409);

      await startAndComplete(svc.referenceId);
      expect(Number((await getService(svc.referenceId)).finalAmount)).toBe(
        220000,
      );
    });

    // CP-BE-BUD-027
    it('con el servicio completado ya no se envían ni se responden adicionales', async () => {
      const svc = await acceptedService();
      const created = unwrap(
        (
          await http
            .post(additionalUrl(svc.referenceId))
            .set(bearer(proX.token))
            .send(variantsOption())
            .expect(201)
        ).body,
      );
      await startAndComplete(svc.referenceId);
      const res = await http
        .post(additionalUrl(svc.referenceId))
        .set(bearer(proX.token))
        .send(variantsOption())
        .expect(409);
      expect(res.body.error.errorCode).toBe('ADDITIONAL_BUDGET_NOT_ALLOWED');
      await http
        .post(`${additionalUrl(svc.referenceId)}/${created.referenceId}/reject`)
        .set(bearer(clienteA))
        .expect(409);
      // Un adicional pendiente al completar no suma: el monto sigue siendo el precio pactado.
      const detail = await getService(svc.referenceId);
      expect(detail.finalAmount ?? null).toBeNull();
      expect(Number(detail.fixedPrice)).toBe(100000);
    });
  });
});
