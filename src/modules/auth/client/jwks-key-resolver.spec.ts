/**
 * Suite: JWKS cacheado que sobrevive a un emisor dormido.
 * Casos: CP-BE-M2M-011 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P0
 */
import { exportJWK, generateKeyPair, JWK, JWTVerifyGetKey } from 'jose';
import {
  createJwksKeyResolver,
  JwksUnavailableError,
} from './jwks-key-resolver';

const URI = 'https://guardian.test/.well-known/jwks.json';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const mockFetch = jest.fn();

describe('createJwksKeyResolver', () => {
  let first: JWK;
  let second: JWK;
  let clock: number;
  let resolve: JWTVerifyGetKey;
  const originalFetch = global.fetch;

  const serve = (...keys: JWK[]) =>
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ keys }),
    });

  const keyFor = (kid: string) =>
    resolve({ alg: 'ES256', kid }, {} as never) as Promise<unknown>;

  beforeAll(async () => {
    const [a, b] = await Promise.all([
      generateKeyPair('ES256'),
      generateKeyPair('ES256'),
    ]);
    first = { ...(await exportJWK(a.publicKey)), kid: 'k1' };
    second = { ...(await exportJWK(b.publicKey)), kid: 'k2' };
  });

  beforeEach(() => {
    global.fetch = mockFetch;
    clock = 0;
    resolve = createJwksKeyResolver(URI, { now: () => clock });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    mockFetch.mockReset();
    jest.clearAllMocks();
  });

  it('debe descargar las claves una sola vez mientras estén vigentes', async () => {
    serve(first);

    await keyFor('k1');
    await keyFor('k1');

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('debe seguir usando las claves conocidas si el emisor deja de responder', async () => {
    serve(first);
    await keyFor('k1');
    mockFetch.mockRejectedValue(new Error('dormido'));
    clock = HOUR;

    await expect(keyFor('k1')).resolves.toBeDefined();
  });

  it('debe dejar de usarlas pasado el máximo de antigüedad', async () => {
    serve(first);
    await keyFor('k1');
    mockFetch.mockRejectedValue(new Error('dormido'));
    clock = 25 * HOUR;

    await expect(keyFor('k1')).rejects.toThrow(JwksUnavailableError);
  });

  it('debe fallar como no disponible si nunca pudo descargarlas', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 503 });

    await expect(keyFor('k1')).rejects.toThrow(JwksUnavailableError);
  });

  it('debe volver a descargar ante un kid nuevo', async () => {
    serve(first);
    await keyFor('k1');
    serve(first, second);
    clock = MINUTE;

    await expect(keyFor('k2')).resolves.toBeDefined();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('no debe descargar de nuevo por un kid desconocido dentro de la espera mínima', async () => {
    serve(first);
    await keyFor('k1');

    await expect(keyFor('falso')).rejects.toThrow('no applicable key');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('debe informar no disponible si no puede confirmar un kid nuevo', async () => {
    serve(first);
    await keyFor('k1');
    mockFetch.mockRejectedValue(new Error('dormido'));
    clock = MINUTE;

    await expect(keyFor('k2')).rejects.toThrow(JwksUnavailableError);
  });
});
