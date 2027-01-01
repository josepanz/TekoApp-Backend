import { TotpHelper } from './totp.helper';

/** Clave ASCII de los vectores de prueba SHA-1 del RFC 6238 (apéndice B). */
const RFC_SECRET = Buffer.from('12345678901234567890', 'ascii');

describe('TotpHelper', () => {
  afterEach(() => jest.clearAllMocks());

  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ])('debe generar el vector del RFC 6238 en T=%i', (seconds, expected) => {
    const step = TotpHelper.stepAt(seconds * 1000);

    expect(TotpHelper.generate(RFC_SECRET, step, 8)).toBe(expected);
    expect(TotpHelper.generate(RFC_SECRET, step)).toBe(expected.slice(-6));
  });

  it('debe codificar y decodificar base32 según el RFC 4648 sin relleno', () => {
    const encoded = TotpHelper.base32Encode(Buffer.from('foobar'));

    expect(encoded).toBe('MZXW6YTBOI');
    expect(TotpHelper.base32Decode(encoded).toString()).toBe('foobar');
    expect(TotpHelper.base32Decode('mzxw 6ytb oi==').toString()).toBe('foobar');
  });

  it('debe rechazar un base32 con caracteres fuera del alfabeto', () => {
    expect(() => TotpHelper.base32Decode('MZ1')).toThrow();
  });

  describe('matchStep', () => {
    const now = 1_800_000_000_000;
    const step = TotpHelper.stepAt(now);
    const codeAt = (offset: number) =>
      TotpHelper.generate(RFC_SECRET, step + offset);

    it.each([-1, 0, 1])(
      'debe aceptar el código del paso desplazado %i',
      (offset) => {
        const result = TotpHelper.matchStep(RFC_SECRET, codeAt(offset), now);

        expect(result).toBe(step + offset);
      },
    );

    it.each([-2, 2])(
      'debe rechazar el código fuera de la ventana (%i)',
      (offset) => {
        const result = TotpHelper.matchStep(RFC_SECRET, codeAt(offset), now);

        expect(result).toBeNull();
      },
    );

    it('debe rechazar un código de un paso ya usado o anterior', () => {
      expect(TotpHelper.matchStep(RFC_SECRET, codeAt(0), now, step)).toBeNull();
      expect(
        TotpHelper.matchStep(RFC_SECRET, codeAt(-1), now, step),
      ).toBeNull();
      expect(TotpHelper.matchStep(RFC_SECRET, codeAt(1), now, step)).toBe(
        step + 1,
      );
    });

    it.each(['', '12345', '1234567', 'abcdef'])(
      'debe rechazar el formato inválido "%s"',
      (code) => {
        expect(TotpHelper.matchStep(RFC_SECRET, code, now)).toBeNull();
      },
    );
  });
});
