import { randomBytes } from 'crypto';

import { MfaCryptoHelper } from './mfa-crypto.helper';

describe('MfaCryptoHelper', () => {
  const key = randomBytes(32);

  afterEach(() => jest.clearAllMocks());

  it('debe recuperar el secreto cifrado y usar un IV distinto en cada cifrado', () => {
    const secret = randomBytes(20);

    const first = MfaCryptoHelper.encrypt(secret, key);
    const second = MfaCryptoHelper.encrypt(secret, key);

    expect(first).not.toBe(second);
    expect(MfaCryptoHelper.decrypt(first, key)).toEqual(secret);
  });

  it('debe fallar si el texto cifrado fue alterado o la clave es otra', () => {
    const [iv, tag, data] = MfaCryptoHelper.encrypt(randomBytes(20), key).split(
      '.',
    );
    const altered = Buffer.from(data, 'base64');
    altered[0] ^= 1;

    expect(() =>
      MfaCryptoHelper.decrypt(
        [iv, tag, altered.toString('base64')].join('.'),
        key,
      ),
    ).toThrow();
    expect(() =>
      MfaCryptoHelper.decrypt([iv, tag, data].join('.'), randomBytes(32)),
    ).toThrow();
  });

  it('debe rechazar una etiqueta de autenticación truncada', () => {
    const [iv, tag, data] = MfaCryptoHelper.encrypt(randomBytes(20), key).split(
      '.',
    );
    const short = Buffer.from(tag, 'base64').subarray(0, 4).toString('base64');

    expect(() =>
      MfaCryptoHelper.decrypt([iv, short, data].join('.'), key),
    ).toThrow();
  });

  it('debe generar 10 códigos de recuperación distintos con formato xxxxx-xxxxx', () => {
    const codes = MfaCryptoHelper.generateRecoveryCodes();

    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[a-z2-7]{5}-[a-z2-7]{5}$/);
    }
  });

  it('debe dar el mismo hash sin importar mayúsculas, guiones ni espacios', () => {
    const hash = MfaCryptoHelper.hashRecoveryCode('abcde-fghij', key);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(MfaCryptoHelper.hashRecoveryCode(' ABCDE FGHIJ ', key)).toBe(hash);
    expect(
      MfaCryptoHelper.hashRecoveryCode('abcde-fghij', randomBytes(32)),
    ).not.toBe(hash);
  });
});
