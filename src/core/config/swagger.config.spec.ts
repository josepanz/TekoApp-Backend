/**
 * Suite: activación de Swagger y Compodoc por entorno
 * Casos: CP-BE-SEC-DOCS-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P1
 */
import { SwaggerConfig } from './swagger.config';

describe('SwaggerConfig.isEnabled', () => {
  it.each([
    ['production', undefined, false],
    ['production', '', false],
    ['production', 'true', true],
    ['local', undefined, true],
    ['develop', 'false', false],
    ['local', false, false],
  ])('NODE_ENV=%s y flag=%p -> %p', (env, flag, expected) => {
    expect(SwaggerConfig.isEnabled(env, flag)).toBe(expected);
  });
});
