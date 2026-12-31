/**
 * Suite: verificación de tokens del emisor de staff (JWKS en memoria, ES256 generado en el test).
 * Casos: CP-BE-ADM-001..004 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: sin red; claves generadas por el test.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import {
  createLocalJWKSet,
  errors,
  exportJWK,
  generateKeyPair,
  JWTVerifyGetKey,
  KeyLike,
  SignJWT,
} from 'jose';
import {
  acrLevel,
  GuardianTokenVerifier,
  GuardianUnavailableError,
} from './guardian-token.verifier';

const mockConfig = {
  adminAuth: {
    guardian: {
      issuer: 'https://guardian.test',
      tenantId: 'ten_propio',
      trustedActors: ['core-bff'],
      audience: 'urn:tekoapp:admin',
      minAcr: 'urn:guardian:acr:2',
    },
  },
};

interface Overrides {
  claims?: Record<string, unknown>;
  header?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresIn?: string;
  key?: KeyLike;
}

describe('GuardianTokenVerifier', () => {
  let privateKey: KeyLike;
  let keys: JWTVerifyGetKey;
  let verifier: GuardianTokenVerifier;

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1' };
    keys = createLocalJWKSet({ keys: [jwk] });
  });

  beforeEach(() => {
    verifier = new GuardianTokenVerifier(mockConfig as never, keys);
  });

  const sign = (o: Overrides = {}) =>
    new SignJWT({
      acr: 'urn:guardian:acr:2',
      tid: 'ten_propio',
      act: { sub: 'core-bff' },
      permissions: ['admin:all'],
      email: 'staff@guardian.test',
      name: 'Staff Uno',
      ...o.claims,
    })
      .setProtectedHeader({
        alg: 'ES256',
        kid: 'k1',
        typ: 'at+jwt',
        ...o.header,
      })
      .setIssuer(o.issuer ?? 'https://guardian.test')
      .setAudience(o.audience ?? 'urn:tekoapp:admin')
      .setSubject('sub-1')
      .setExpirationTime(o.expiresIn ?? '5m')
      .sign(o.key ?? privateKey);

  it('devuelve sub, permisos, email y nombre de un token válido', async () => {
    const token = await sign();

    const claims = await verifier.verify(token);

    expect(claims).toEqual({
      sub: 'sub-1',
      email: 'staff@guardian.test',
      name: 'Staff Uno',
      permissions: ['admin:all'],
    });
  });

  it.each<[string, Overrides]>([
    ['otra audiencia', { audience: 'otra-app' }],
    ['otro emisor', { issuer: 'https://otro.test' }],
    ['typ distinto de at+jwt', { header: { typ: 'JWT' } }],
    ['kid desconocido', { header: { kid: 'k2' } }],
    ['acr menor al mínimo', { claims: { acr: 'urn:guardian:acr:1' } }],
    ['sin acr', { claims: { acr: undefined } }],
    ['sin permissions', { claims: { permissions: undefined } }],
    ['permissions que no es array', { claims: { permissions: 'admin:all' } }],
    ['permissions con no-strings', { claims: { permissions: [1] } }],
  ])('rechaza un token con %s', async (_caso, overrides) => {
    const token = await sign(overrides);

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it.each<[string, string]>([
    ['payments:refund:manage', 'payments.refund:manage'],
    ['role:permission:assignment:create', 'role.permission.assignment:create'],
    [
      'professional-documents:review:manage',
      'professional-documents.review:manage',
    ],
    ['admin:all', 'admin:all'],
    ['payments.refund:manage', 'payments.refund:manage'],
    ['sin-separador', 'sin-separador'],
  ])('normaliza el permiso %s a %s', async (emitted, expected) => {
    const token = await sign({ claims: { permissions: [emitted] } });

    const claims = await verifier.verify(token);

    expect(claims.permissions).toEqual([expected]);
  });

  it('rechaza un token vencido informando JWTExpired', async () => {
    const token = await sign({ expiresIn: '-1m' });

    await expect(verifier.verify(token)).rejects.toBeInstanceOf(
      errors.JWTExpired,
    );
  });

  it('rechaza cualquier algoritmo distinto de ES256', async () => {
    const rsa = await generateKeyPair('RS256');
    const token = await sign({
      header: { alg: 'RS256' },
      key: rsa.privateKey,
    });

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it('acepta un acr superior al mínimo', async () => {
    const token = await sign({ claims: { acr: 'urn:guardian:acr:3' } });

    await expect(verifier.verify(token)).resolves.toMatchObject({
      sub: 'sub-1',
    });
  });

  it('reconoce como propios solo los tokens que declaran el emisor', async () => {
    const own = await sign();
    const other = await sign({ issuer: 'https://otro.test' });

    expect(verifier.claimsToBeIssuer(own)).toBe(true);
    expect(verifier.claimsToBeIssuer(other)).toBe(false);
    expect(verifier.claimsToBeIssuer('no-es-un-jwt')).toBe(false);
  });

  it('queda apagado sin claves o sin issuer', async () => {
    const off = new GuardianTokenVerifier(mockConfig as never, null);
    const token = await sign();

    expect(off.enabled).toBe(false);
    expect(off.claimsToBeIssuer(token)).toBe(false);
    await expect(off.verify(token)).rejects.toThrow();
  });

  it.each<[string, Error]>([
    ['no responde a tiempo', new errors.JWKSTimeout()],
    ['responde distinto de 200', new errors.JOSEError('Expected 200 OK')],
    ['rechaza la conexión', new Error('connect ECONNREFUSED')],
  ])(
    'informa proveedor no disponible si el JWKS %s',
    async (_caso, failure) => {
      const down = new GuardianTokenVerifier(mockConfig as never, () =>
        Promise.reject(failure),
      );

      await expect(down.verify(await sign())).rejects.toBeInstanceOf(
        GuardianUnavailableError,
      );
    },
  );

  it('compara acr por el número final', () => {
    expect(acrLevel('urn:guardian:acr:12')).toBe(12);
    expect(acrLevel('sin-numero')).toBeNull();
    expect(acrLevel(2)).toBeNull();
  });

  it.each<[string, Record<string, unknown>]>([
    ['de otro tenant', { tid: 'ten_ajeno' }],
    ['sin tenant', { tid: undefined }],
  ])('rechaza un token %s', async (_case, claims) => {
    const token = await sign({ claims });

    await expect(verifier.verify(token)).rejects.toMatchObject({
      claim: 'tid',
    });
  });

  it.each<[string, Record<string, unknown>]>([
    ['sin actor (token no canjeado)', { act: undefined }],
    ['canjeado por un servicio fuera de la lista', { act: { sub: 'otro' } }],
    ['con un actor mal formado', { act: 'core-bff' }],
  ])('rechaza un token %s', async (_case, claims) => {
    const token = await sign({ claims });

    await expect(verifier.verify(token)).rejects.toMatchObject({
      claim: 'act',
    });
  });
});
