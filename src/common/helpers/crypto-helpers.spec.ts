/**
 * Suite: emisión y verificación de los JWT propios (emisor, audiencia y algoritmo fijados).
 * Casos: CP-BE-M2M-014 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P0
 */
import { generateKeyPairSync } from 'crypto';
import { decode, sign, SignOptions } from 'jsonwebtoken';
import { TokenType } from '@common/enum/token-type.enum';
import { JWT_AUDIENCE, JWT_ISSUER } from '@common/constants/jwt.constants';
import { CryptoHelper } from './crypto-helpers';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

describe('CryptoHelper (JWT propios)', () => {
  beforeAll(() => {
    CryptoHelper.initConfigService({
      authentication: { privateKey, publicKey },
    } as never);
  });

  const foreign = (options: SignOptions) =>
    sign({ sub: 'u', tokenType: TokenType.REFRESH }, privateKey, {
      algorithm: 'RS256',
      expiresIn: 60,
      ...options,
    });

  it('debe firmar con emisor y audiencia propios', () => {
    const token = CryptoHelper.generateToken(
      TokenType.ACCESS,
      { sub: 'u' },
      'RS256',
      '1m',
    );

    expect(decode(token)).toMatchObject({
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
    });
    expect(CryptoHelper.verifyJwt(token)).toMatchObject({ sub: 'u' });
  });

  it.each<[string, SignOptions]>([
    ['no trae emisor ni audiencia', {}],
    ['tiene otro emisor', { issuer: 'urn:otro', audience: JWT_AUDIENCE }],
    ['tiene otra audiencia', { issuer: JWT_ISSUER, audience: 'urn:otra' }],
    [
      'usa otro algoritmo',
      { issuer: JWT_ISSUER, audience: JWT_AUDIENCE, algorithm: 'RS512' },
    ],
  ])('debe rechazar un token que %s', (_case, options) => {
    const token = foreign(options);

    expect(() => CryptoHelper.verifyJwt(token)).toThrow();
    expect(() => CryptoHelper.verifyRefreshToken(token)).toThrow();
  });
});
