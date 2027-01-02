/* eslint-disable */
/**
 * Helpers de la ola W3 (M5 presupuesto + contrato, M6 pagos + promos): llevan un servicio a
 * ACCEPTED/COMPLETED por API, arman presupuestos y acceden a la DB del stack e2e para simular lo
 * que no tiene escritor en la API (confirmación de la pasarela: PaymentStatus.COMPLETED).
 */
import { inflateSync } from 'zlib';
import { bearer, Http, PREFIX, unwrap } from './e2e-app';
import { ApprovedPro, createService } from './w2';

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Servicio sin tarifa por hora (el monto sale del presupuesto) publicado por el cliente. */
export async function newBudgetService(
  http: Http,
  clientToken: string,
  categoryRef: string,
  serviceTypeId: number,
  extra: Record<string, unknown> = {},
) {
  const res = await createService(
    http,
    clientToken,
    categoryRef,
    serviceTypeId,
    {
      hourlyRate: undefined,
      estimatedHours: undefined,
      ...extra,
    },
  ).expect(201);
  return unwrap(res.body) as { referenceId: string; status: string };
}

export async function makeOffer(
  http: Http,
  serviceRef: string,
  proToken: string,
  proposedPrice = 80000,
) {
  const res = await http
    .post(`${PREFIX}/services/${serviceRef}/requests`)
    .set(bearer(proToken))
    .send({ proposedPrice, message: 'Presupuesto E2E' })
    .expect(201);
  return unwrap(res.body) as { referenceId: string };
}

export const lineItem = (
  description: string,
  quantity: number,
  unitPrice: number,
  itemType = 'MATERIAL',
  catalogItemReferenceId?: string,
) => ({ itemType, description, quantity, unitPrice, catalogItemReferenceId });

export const budgetBody = () => ({
  options: [
    {
      label: 'Básico',
      description: 'Materiales económicos',
      estimatedHours: 2,
      lineItems: [
        lineItem('Caño PVC', 4, 15000),
        lineItem('Mano de obra', 1, 100000, 'LABOR'),
      ],
    },
    {
      label: 'Premium',
      estimatedHours: 3,
      lineItems: [
        lineItem('Caño termofusión', 4, 30000),
        lineItem('Mano de obra', 1, 150000, 'LABOR'),
      ],
    },
  ],
});

export const budgetUrl = (serviceRef: string, requestRef: string) =>
  `${PREFIX}/services/${serviceRef}/requests/${requestRef}/budget-options`;

/** Lista de opciones del presupuesto (el envelope doble: body.data.data). */
export async function listOptions(
  http: Http,
  serviceRef: string,
  requestRef: string,
  token: string,
) {
  const res = await http
    .get(budgetUrl(serviceRef, requestRef))
    .set(bearer(token))
    .expect(200);
  return unwrap(res.body).data as any[];
}

/** servicio -> oferta -> presupuesto multi-opción cargado por el pro (listo para elegir). */
export async function serviceWithBudget(
  http: Http,
  clientToken: string,
  pro: ApprovedPro,
  categoryRef: string,
  serviceTypeId: number,
) {
  const svc = await newBudgetService(
    http,
    clientToken,
    categoryRef,
    serviceTypeId,
  );
  const offer = await makeOffer(http, svc.referenceId, pro.token);
  await http
    .put(budgetUrl(svc.referenceId, offer.referenceId))
    .set(bearer(pro.token))
    .send(budgetBody())
    .expect(200);
  const options = await listOptions(
    http,
    svc.referenceId,
    offer.referenceId,
    clientToken,
  );
  return { svc, offer, options };
}

export const selectOption = (
  http: Http,
  serviceRef: string,
  requestRef: string,
  optionRef: string,
  token: string,
) =>
  http
    .patch(`${budgetUrl(serviceRef, requestRef)}/${optionRef}/select`)
    .set(bearer(token));

/**
 * Extrae el texto de un PDF generado por pdfmake con fuentes estándar (Helvetica): los streams de
 * contenido son Flate y el texto va en operadores TJ como cadenas hexadecimales de 1 byte (latin1),
 * partidas por palabra/kerning. Se concatenan las corridas de una misma línea (misma coordenada y
 * del Tm) y se separa con salto de línea al cambiar. Best effort: sirve para afirmar que los datos
 * del servicio están en el documento, no para verificar maquetación.
 */
export function pdfText(buf: Buffer): string {
  const raw = buf.toString('latin1');
  let out = '';
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    let content: string;
    try {
      content = inflateSync(buf.subarray(start, end)).toString('latin1');
    } catch {
      continue;
    }
    let lastY = '';
    for (const run of content.split('BT').slice(1)) {
      const y = /1 0 0 1 [\d.-]+ ([\d.-]+) Tm/.exec(run)?.[1] ?? '';
      if (y !== lastY) out += '\n';
      lastY = y;
      for (const h of run.matchAll(/<([0-9a-fA-F]+)>/g)) {
        out += Buffer.from(h[1], 'hex').toString('latin1');
      }
    }
  }
  return out;
}

/** Cliente fresco (sin permisos de staff) con su sesión. */
export { registerUser } from './w2';

/** servicio PENDING -> el pro lo acepta -> start -> complete (sin presupuesto; queda COMPLETED). */
export async function completedService(
  http: Http,
  clientToken: string,
  pro: ApprovedPro,
  categoryRef: string,
  serviceTypeId: number,
  price = 100000,
) {
  // DEF-BE-058: el monto del pago lo calcula el servidor desde el precio acordado del servicio;
  // un servicio sin tarifa ni presupuesto necesita `fixedPrice` para poder cobrarse.
  const svc = await newBudgetService(
    http,
    clientToken,
    categoryRef,
    serviceTypeId,
    { fixedPrice: price },
  );
  await http
    .post(`${PREFIX}/services/${svc.referenceId}/accept`)
    .set(bearer(pro.token))
    .expect(201);
  await http
    .post(`${PREFIX}/services/${svc.referenceId}/start`)
    .set(bearer(pro.token))
    .expect(201);
  await http
    .post(`${PREFIX}/services/${svc.referenceId}/complete`)
    .set(bearer(pro.token))
    .expect(201);
  return svc;
}

export const paymentBody = (
  svcRef: string,
  pro: ApprovedPro,
  extra: Record<string, unknown> = {},
) => ({
  serviceId: svcRef,
  professionalId: pro.proReferenceId,
  amount: 100000,
  currencyCode: 'PYG',
  paymentMethod: 'CASH',
  paymentProvider: 'CASH',
  ...extra,
});

export const methodBody = (
  name: string,
  extra: Record<string, unknown> = {},
) => ({
  name,
  type: 'CREDIT_CARD',
  provider: 'STRIPE',
  details: {
    cardLast4: '4242',
    cardBrand: 'visa',
    cardExpMonth: 12,
    cardExpYear: 2099,
  },
  externalId: `pm_test_${name}`,
  ...extra,
});

/**
 * Cobro por el camino real de la pasarela fake: checkout-session -> "click" en el iframe fake
 * (Aprobar/Rechazar) -> callback verificado contra getSession. Reemplaza la simulación por DB.
 */
export async function gatewayDecide(
  http: Http,
  ownerToken: string,
  paymentRef: string,
  decision: 'APPROVED' | 'REJECTED' = 'APPROVED',
  extra: Record<string, unknown> = {},
) {
  const session = unwrap(
    (
      await http
        .post(`${PREFIX}/payments/${paymentRef}/checkout-session`)
        .set(bearer(ownerToken))
        .expect(201)
    ).body,
  );
  const res = await http
    .post(
      `${PREFIX}/payment-gateway/fake/sessions/${session.sessionId}/decision`,
    )
    .send({ token: session.integrityToken, decision, ...extra })
    .expect(201);
  return { session, message: unwrap(res.body) };
}
