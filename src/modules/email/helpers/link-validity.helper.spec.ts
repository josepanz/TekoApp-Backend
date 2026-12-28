import { formatLinkValidity } from '@modules/email/helpers/link-validity.helper';

describe('formatLinkValidity', () => {
  it.each([
    ['1h', '1 hora'],
    ['24h', '24 horas'],
    ['1m', '1 minuto'],
    ['30m', '30 minutos'],
    ['1d', '1 día'],
    ['7d', '7 días'],
    ['45s', '45 segundos'],
    ['90', '90 segundos'],
  ])('debe expresar %s como "%s"', (ttl, esperado) => {
    expect(formatLinkValidity(ttl)).toBe(esperado);
  });

  it.each(['', '0h', '1w', 'una hora'])(
    'debe devolver undefined con el formato inválido "%s"',
    (ttl) => {
      expect(formatLinkValidity(ttl)).toBeUndefined();
    },
  );
});
