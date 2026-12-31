/**
 * Secretos generados para el guardian local del e2e. Viven en `.e2e-state/` (gitignoreado) y
 * acompañan a los volúmenes: `pnpm e2e:down` borra ambos.
 */
import { randomBytes } from 'crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { resolve } from 'path';

export const GUARDIAN_URL = 'http://localhost:58090';
export const E2E_API_AUDIENCE = 'urn:tekoapp:api';
export const E2E_RULESET = 'tekoapp-registro';
export const ADMIN_EMAIL = 'admin@tekoapp.test';

const STATE_DIR = resolve(__dirname, '..', '..', '..', '.e2e-state');
export const COMPOSE_ENV_FILE = resolve(STATE_DIR, 'compose.env');
const STATE_FILE = resolve(STATE_DIR, 'guardian.json');

export interface IMachineClient {
  clientId: string;
  clientSecret: string;
}

export interface IGuardianState {
  totpSecret?: string;
  /** Último paso TOTP usado: guardian rechaza repetirlo. */
  totpStep?: number;
  /** Tenant de plataforma: claim `tid` de sus tokens. */
  tenantId?: string;
  clients?: {
    /** BFF: `auth.public` e `ip.forward`. */
    bff: IMachineClient;
    /** Sin ningún scope de la API. */
    noScope: IMachineClient;
    /** Audiencia ajena. */
    otherAudience: IMachineClient;
    /** `auth.public` sin `ip.forward`. */
    noForward: IMachineClient;
    /** Con los scopes correctos pero fuera de `TRUSTED_CLIENT_IDS`. */
    untrusted: IMachineClient;
    /** API Client del backend para las reglas de email. */
    backend: IMachineClient;
  };
}

export function readState(): IGuardianState {
  return existsSync(STATE_FILE)
    ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as IGuardianState)
    : {};
}

export function writeState(state: IGuardianState): void {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`, {
    mode: 0o600,
  });
}

/** Variables del compose de guardian; se generan una sola vez por volumen. */
export function ensureComposeEnv(): void {
  mkdirSync(STATE_DIR, { recursive: true });
  const values = {
    GUARDIAN_ROOT_V1: randomBytes(32).toString('hex'),
    GUARDIAN_SEED_ADMIN_PASSWORD: `Aa1-${randomBytes(18).toString('base64url')}`,
  };
  try {
    // `wx`: crea el archivo solo si no existe, sin ventana entre el chequeo y la escritura.
    writeFileSync(
      COMPOSE_ENV_FILE,
      Object.entries(values)
        .map(([key, value]) => `${key}=${value}\n`)
        .join(''),
      { mode: 0o600, flag: 'wx' },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
}

export const clearState = (): void =>
  rmSync(STATE_DIR, { recursive: true, force: true });

/** Variables de entorno que el backend y los specs toman del guardian local. */
export function guardianEnv(): Record<string, string> {
  const { clients, tenantId } = readState();
  const env: Record<string, string> = {
    GUARDIAN_ISSUER: GUARDIAN_URL,
    GUARDIAN_JWKS_URI: `${GUARDIAN_URL}/.well-known/jwks.json`,
    GUARDIAN_M2M_CLIENT_ID: clients?.backend.clientId ?? '',
    GUARDIAN_M2M_CLIENT_SECRET: clients?.backend.clientSecret ?? '',
  };
  // Siempre presentes: el arnés exige que `.env.e2e` o este objeto definan cada clave.
  env.GUARDIAN_TENANT_ID = tenantId ?? '';
  // Lo reemplaza la suite de `/admin` con el actor que firma.
  env.TRUSTED_ADMIN_ACTORS = 'e2e-core-bff';
  env.TRUSTED_CLIENT_IDS = clients
    ? [clients.bff, clients.noScope, clients.otherAudience, clients.noForward]
        .map((client) => client.clientId)
        .join(',')
    : '';
  if (!clients) return env;
  for (const [name, client] of Object.entries(clients)) {
    const prefix = `E2E_M2M_${name.toUpperCase()}`;
    env[`${prefix}_ID`] = client.clientId;
    env[`${prefix}_SECRET`] = client.clientSecret;
  }
  return env;
}
