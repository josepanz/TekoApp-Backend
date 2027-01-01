/**
 * Suite: verificación local de tokens de cliente de guardian (ES256 generado en el test).
 * Casos: CP-BE-M2M-010 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P0
 */
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  JWTVerifyGetKey,
  KeyLike,
  SignJWT,
} from 'jose';
import { ClientTokenVerifier } from './client-token.verifier';

const ISSUER = 'https://guardian.test';
const AUDIENCE = 'urn:tekoapp:api';
const TENANT = 'ten_propio';
const mockConfig = {
  clientAuth: {
    issuer: ISSUER,
    audience: AUDIENCE,
    tenantId: TENANT,
    trustedClientIds: ['cl_bff'],
  },
};

interface IOverrides {
  claims?: Record<string, unknown>;
  header?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresIn?: string;
  subject?: string;
  key?: KeyLike;
}

describe('ClientTokenVerifier', () => {
  let privateKey: KeyLike;
  let keys: JWTVerifyGetKey;
  let verifier: ClientTokenVerifier;

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1' };
    keys = createLocalJWKSet({ keys: [jwk] });
  });

  beforeEach(() => {
    verifier = new ClientTokenVerifier(mockConfig as never, keys);
  });

  const sign = (o: IOverrides = {}) =>
    new SignJWT({
      client_id: 'cl_bff',
      tid: TENANT,
      scope: 'tekoapp:auth.public tekoapp:ip.forward',
      ...o.claims,
    })
      .setProtectedHeader({
        alg: 'ES256',
        kid: 'k1',
        typ: 'at+jwt',
        ...o.header,
      })
      .setIssuer(o.issuer ?? ISSUER)
      .setAudience(o.audience ?? AUDIENCE)
      .setSubject(o.subject ?? 'cl_bff')
      .setExpirationTime(o.expiresIn ?? '5m')
      .sign(o.key ?? privateKey);

  it('debe devolver el cliente confidencial con sus scopes', async () => {
    // Arrange
    const token = await sign();

    // Act
    const principal = await verifier.verify(token);

    // Assert
    expect(principal).toEqual({
      id: 'cl_bff',
      kind: 'confidential',
      scopes: ['tekoapp:auth.public', 'tekoapp:ip.forward'],
    });
  });

  it('debe devolver sin scopes un token que no trae el claim', async () => {
    const token = await sign({ claims: { scope: undefined } });

    await expect(verifier.verify(token)).resolves.toMatchObject({
      scopes: [],
    });
  });

  it.each<[string, IOverrides]>([
    ['otro emisor', { issuer: 'https://otro.test' }],
    ['otra audiencia', { audience: 'urn:tekoapp:admin' }],
    ['está vencido', { expiresIn: '-1m' }],
    ['no es un access token', { header: { typ: 'JWT' } }],
    ['es de un usuario (sub distinto del cliente)', { subject: 'usr_1' }],
    ['no identifica al cliente', { claims: { client_id: undefined } }],
    ['es de otro tenant', { claims: { tid: 'ten_ajeno' } }],
    ['no informa tenant', { claims: { tid: undefined } }],
    [
      'es de un cliente fuera de la lista',
      { claims: { client_id: 'cl_otro' }, subject: 'cl_otro' },
    ],
  ])('debe rechazar un token que tiene %s', async (_case, overrides) => {
    const token = await sign(overrides);

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it('debe rechazar un token firmado con otra clave', async () => {
    const other = await generateKeyPair('ES256');
    const token = await sign({ key: other.privateKey });

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it.each<[string, Record<string, unknown>]>([
    ['sin tenant configurado', { tenantId: undefined }],
    ['con la lista de clientes vacía', { trustedClientIds: [] }],
  ])('debe rechazar todo %s', async (_case, override) => {
    const strict = new ClientTokenVerifier(
      { clientAuth: { ...mockConfig.clientAuth, ...override } } as never,
      keys,
    );

    await expect(strict.verify(await sign())).rejects.toThrow();
  });

  it('debe rechazar todo sin emisor configurado', async () => {
    const disabled = new ClientTokenVerifier(
      { clientAuth: { audience: AUDIENCE } } as never,
      null,
    );

    await expect(disabled.verify(await sign())).rejects.toThrow();
  });
});
