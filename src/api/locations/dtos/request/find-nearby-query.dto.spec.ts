/**
 * Suite: booleanos de la búsqueda de profesionales cercanos.
 * Casos: CP-BE-LOC-048 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P2
 * Precondiciones: conversión implícita activada, como en el ValidationPipe global.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FindNearbyQueryDTO } from './find-nearby-query.dto';

const parse = (query: Record<string, string>) =>
  plainToInstance(
    FindNearbyQueryDTO,
    { latitude: '-25', longitude: '-57', ...query },
    { enableImplicitConversion: true },
  );

describe.each(['availableOnly', 'onlineOnly'] as const)(
  'FindNearbyQueryDTO.%s',
  (field) => {
    it.each([
      ['true', true],
      ['1', true],
      ['false', false],
      ['0', false],
    ])('interpreta "%s" como %s', async (raw, expected) => {
      const dto = parse({ [field]: raw });

      await expect(validate(dto)).resolves.toHaveLength(0);
      expect(dto[field]).toBe(expected);
    });

    it('rechaza un valor que no es booleano', async () => {
      const errors = await validate(parse({ [field]: 'si' }));

      expect(errors.map((e) => e.property)).toEqual([field]);
    });

    it('queda en true si no se envía', () => {
      expect(parse({})[field]).toBe(true);
    });
  },
);
