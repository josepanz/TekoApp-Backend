/* eslint-disable */
/**
 * Helpers de la ola W4 (M7 ratings/propinas/disputas, M8 locations + WebSocket + bitácora, M9 cumplimiento):
 * clientes con nombre distintivo, pago COMPLETED por la pasarela fake y recorrido de objetos para afirmar
 * que una identidad no aparece en ninguna parte de una respuesta.
 */
import { bearer, Http, PREFIX, unwrap } from './e2e-app';
import { ApprovedPro, NewUser, registerUser } from './w2';
import { completedService, gatewayDecide, paymentBody, sleep } from './w3';

export { sleep };

export interface Author extends NewUser {
  /** PK interna (Int) del usuario. */
  pk: number;
  /** Nombre único: sirve para buscarlo como cadena en cualquier respuesta. */
  firstName: string;
}

/** Cliente nuevo con un nombre único (para detectar fugas de identidad por texto). */
export async function newAuthor(
  http: Http,
  pkOf: (email: string) => Promise<number>,
  label = 'Anon',
): Promise<Author> {
  const firstName = `${label}${Math.random().toString(36).slice(2, 8)}`;
  const user = await registerUser(http, 'w4', firstName);
  return { ...user, firstName, pk: await pkOf(user.email) };
}

/** Recorre el JSON y devuelve cada par (ruta, valor) para inspeccionarlo. */
export function walk(
  value: unknown,
  path = '$',
  out: Array<{ path: string; key: string; value: unknown }> = [],
): Array<{ path: string; key: string; value: unknown }> {
  if (Array.isArray(value)) {
    value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out.push({ path: `${path}.${k}`, key: k, value: v });
      walk(v, `${path}.${k}`, out);
    }
  }
  return out;
}

const IDENTITY_KEYS = new Set([
  'userId',
  'createdBy',
  'lastChangedBy',
  'clientId',
  'authorId',
  'raterId',
]);

/**
 * Lista las fugas de identidad de `who` en `body`: su email, su nombre único, su referenceId, o su PK
 * (como número o texto) en un campo que identifica personas (userId, createdBy, ...).
 */
export function identityLeaks(
  body: unknown,
  who: { email: string; firstName: string; referenceId: string; pk: number },
): string[] {
  const leaks: string[] = [];
  const text = JSON.stringify(body);
  for (const needle of [who.email, who.firstName, who.referenceId]) {
    if (needle && text.includes(needle)) leaks.push(`texto:${needle}`);
  }
  for (const { path, key, value } of walk(body)) {
    if (
      IDENTITY_KEYS.has(key) &&
      (value === who.pk || value === String(who.pk))
    ) {
      leaks.push(`${path}=${String(value)}`);
    }
  }
  return leaks;
}

/** Pago COMPLETED (por la pasarela fake) de `client` sobre un servicio COMPLETED atendido por `pro`. */
export async function completedPaymentFor(
  http: Http,
  client: NewUser,
  pro: ApprovedPro,
  categoryRef: string,
  serviceTypeId: number,
  amount = 100000,
) {
  const svc = await completedService(
    http,
    client.token,
    pro,
    categoryRef,
    serviceTypeId,
    amount,
  );
  const res = await http
    .post(`${PREFIX}/payments`)
    .set(bearer(client.token))
    .send(paymentBody(svc.referenceId, pro, { amount }))
    .expect(201);
  const payment = unwrap(res.body) as { referenceId: string };
  await gatewayDecide(http, client.token, payment.referenceId, 'APPROVED');
  return { svc, payment };
}
