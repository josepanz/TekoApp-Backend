/**
 * API de administración del guardian local: login de la consola por API (contraseña + TOTP, sin
 * navegador). Mismo recorrido que usa el e2e de teko-backoffice-shell.
 */
import { createHash, createHmac, randomBytes } from 'crypto';
import { ADMIN_EMAIL, GUARDIAN_URL, IGuardianState, writeState } from './state';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_MS = 30_000;

export function totp(secret: string, atMs: number): string {
  let bits = '';
  for (const char of secret.replace(/=/g, '').toUpperCase()) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
  }
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / PERIOD_MS)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const code = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, '0');
}

/** Código de un paso todavía no usado; espera al siguiente si hace falta. */
async function nextTotp(state: IGuardianState): Promise<string> {
  const last = state.totpStep ?? -1;
  if (Math.floor(Date.now() / PERIOD_MS) <= last) {
    await new Promise((r) =>
      setTimeout(r, (last + 1) * PERIOD_MS - Date.now() + 250),
    );
  }
  const now = Date.now();
  state.totpStep = Math.floor(now / PERIOD_MS);
  return totp(state.totpSecret as string, now);
}

interface IStep {
  next?: string;
  resumeUrl?: string;
  redirectUrl?: string;
  step?: string;
  csrfToken?: string;
  secret?: string;
  factorId?: string;
}

async function json(response: Response, what: string): Promise<IStep> {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `[e2e] ${what}: HTTP ${response.status} ${text.slice(0, 400)}`,
    );
  }
  return text ? (JSON.parse(text) as IStep) : {};
}

export type AdminApi = <T>(
  method: string,
  path: string,
  body?: unknown,
) => Promise<T>;

export async function adminApi(
  state: IGuardianState,
  password: string,
): Promise<AdminApi> {
  const cookies = new Map<string, string>();
  const browse = async (
    url: string,
    init: RequestInit = {},
  ): Promise<Response> => {
    const headers = new Headers(init.headers);
    if (cookies.size > 0) {
      headers.set(
        'cookie',
        [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
      );
    }
    const response = await fetch(new URL(url, GUARDIAN_URL), {
      ...init,
      headers,
      redirect: 'manual',
    });
    for (const raw of response.headers.getSetCookie()) {
      const [name, ...value] = raw.split(';')[0].split('=');
      cookies.set(name, value.join('='));
    }
    return response;
  };

  const clientId = 'guardian-console';
  const redirectUri = `${GUARDIAN_URL}/v1/bff/callback`;
  const verifier = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state: randomBytes(8).toString('hex'),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    scope: 'console',
    acr_values: 'urn:guardian:acr:2',
  });
  const start = await browse(`/oauth2/authorize?${query}`);
  const id = new URL(
    start.headers.get('location') ?? '',
    GUARDIAN_URL,
  ).searchParams.get('interaction_id');
  if (!id) {
    throw new Error(
      `[e2e] guardian no abrió el login: HTTP ${start.status} ${start.headers.get('location')}`,
    );
  }
  const view = await json(await browse(`/v1/interactions/${id}`), 'login');
  const post = async (step: string, body: unknown = {}): Promise<IStep> =>
    json(
      await browse(`/v1/interactions/${id}/${step}`, {
        method: 'POST',
        headers: {
          origin: GUARDIAN_URL,
          'x-csrf-token': view.csrfToken as string,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      }),
      step,
    );

  let next = await post('login', { email: ADMIN_EMAIL, password });
  let done: URL | undefined;
  for (let turn = 0; turn < 6 && !done; turn += 1) {
    if (next.next === 'mfa') {
      const current = await json(await browse(`/v1/interactions/${id}`), 'mfa');
      if (current.step === 'enroll') {
        const enrollment = await post('mfa/enroll/totp');
        state.totpSecret = enrollment.secret;
        next = await post('mfa/enroll/totp/confirm', {
          factorId: enrollment.factorId,
          code: await nextTotp(state),
        });
      } else {
        if (!state.totpSecret) {
          throw new Error('[e2e] falta el TOTP guardado: correr pnpm e2e:down');
        }
        next = await post('mfa/verify', {
          method: 'totp',
          code: await nextTotp(state),
        });
      }
      writeState(state);
    } else if (next.next === 'consent') {
      next = await post('consent', { approve: true });
    } else {
      const resumed = await browse(
        (next.resumeUrl ?? next.redirectUrl) as string,
      );
      done = new URL(resumed.headers.get('location') ?? '', GUARDIAN_URL);
    }
  }
  const code = done?.searchParams.get('code');
  if (!code) throw new Error('[e2e] el login en guardian no terminó');

  await browse('/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code,
      code_verifier: verifier,
    }).toString(),
  });
  // La consola usa sesión por cookie: el access token llega en ella.
  const accessToken = cookies.get('__Host-gdn_at');
  if (!accessToken) throw new Error('[e2e] sin token de administración');

  return async <T>(method: string, path: string, body?: unknown) => {
    const response = await fetch(`${GUARDIAN_URL}/v1/admin${path}`, {
      method,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return (await json(response, `${method} ${path}`)) as T;
  };
}
