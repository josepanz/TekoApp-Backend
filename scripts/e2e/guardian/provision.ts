/** Crea en el guardian local los clientes de máquina y el ruleset que usa el e2e. */
import { adminApi, AdminApi } from './admin-api';
import {
  COMPOSE_ENV_FILE,
  E2E_API_AUDIENCE,
  E2E_RULESET,
  IMachineClient,
  readState,
  writeState,
} from './state';
import { readFileSync } from 'fs';

const PUBLIC_SCOPE = 'tekoapp:auth.public';
const FORWARD_SCOPE = 'tekoapp:ip.forward';
export const DENIED_DOMAINS = ['yopmail.com', 'mailinator.com'];

async function createMachineClient(
  api: AdminApi,
  base: string,
  name: string,
  scopes: string[],
  audience = E2E_API_AUDIENCE,
): Promise<IMachineClient> {
  const created = await api<{ clientId: string; secret: string }>(
    'POST',
    `${base}/clients`,
    {
      name,
      type: 'confidential',
      tokenEndpointAuthMethod: 'client_secret_basic',
      grantTypes: ['client_credentials'],
      scopes,
      audiences: [audience],
    },
  );
  return { clientId: created.clientId, clientSecret: created.secret };
}

async function createBackendClient(
  api: AdminApi,
  base: string,
): Promise<IMachineClient> {
  const consumer = await api<{ id: string }>('POST', `${base}/consumers`, {
    name: 'tekoapp-backend',
  });
  const created = await api<{
    client: { clientId: string };
    credentials: { secret: { secret: string } };
  }>('POST', `${base}/api-clients`, {
    name: 'tekoapp-backend',
    consumerId: consumer.id,
    allowedAuthModes: ['client_credentials'],
    scopes: ['email-rules:evaluate'],
  });
  return {
    clientId: created.client.clientId,
    clientSecret: created.credentials.secret.secret,
  };
}

async function createRuleset(api: AdminApi, base: string): Promise<void> {
  await api('POST', `${base}/email-rulesets`, {
    code: E2E_RULESET,
    name: 'Alta TekoApp',
    mode: 'denylist',
  });
  for (const pattern of DENIED_DOMAINS) {
    await api('POST', `${base}/email-rulesets/${E2E_RULESET}/rules`, {
      target: 'domain',
      operator: 'equals',
      pattern,
      matchSubdomains: true,
      effect: 'deny',
    });
  }
}

/**
 * Con los clientes ya guardados no hace nada. Si una corrida anterior quedó a medias, `pnpm e2e:down`
 * borra volúmenes y estado.
 */
export async function provisionGuardian(): Promise<void> {
  const state = readState();
  if (state.clients) {
    if (state.tenantId && state.clients.untrusted) return;
    throw new Error('[e2e] estado de guardian incompleto: correr pnpm e2e:down');
  }

  const password = /^GUARDIAN_SEED_ADMIN_PASSWORD=(.+)$/m.exec(
    readFileSync(COMPOSE_ENV_FILE, 'utf8'),
  )?.[1] as string;
  const api = await adminApi(state, password.trim());

  const { items } = await api<{ items: { id: string; slug: string }[] }>(
    'GET',
    '/tenants?limit=100',
  );
  const tenant = items.find((candidate) => candidate.slug === 'platform');
  if (!tenant) throw new Error('[e2e] falta el tenant platform en guardian');
  const base = `/tenants/${tenant.id}`;

  state.tenantId = tenant.id;

  await createRuleset(api, base);
  state.clients = {
    bff: await createMachineClient(api, base, 'tekoapp-web', [
      PUBLIC_SCOPE,
      FORWARD_SCOPE,
    ]),
    noScope: await createMachineClient(api, base, 'e2e-no-scope', [
      'e2e:nothing',
    ]),
    otherAudience: await createMachineClient(
      api,
      base,
      'e2e-other-audience',
      [PUBLIC_SCOPE, FORWARD_SCOPE],
      'urn:e2e:other',
    ),
    noForward: await createMachineClient(api, base, 'e2e-no-forward', [
      PUBLIC_SCOPE,
    ]),
    untrusted: await createMachineClient(api, base, 'e2e-untrusted', [
      PUBLIC_SCOPE,
      FORWARD_SCOPE,
    ]),
    backend: await createBackendClient(api, base),
  };
  writeState(state);
  console.log('[e2e] guardian aprovisionado.');
}
