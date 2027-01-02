import { buildObjectName, safeExtension } from './object-key';

describe('object-key', () => {
  it('conserva una extensión simple en minúsculas', () => {
    expect(safeExtension('Foto.JPG')).toBe('.jpg');
    expect(safeExtension('contrato.pdf')).toBe('.pdf');
  });

  it('descarta extensiones con caracteres fuera de [a-z0-9] o demasiado largas', () => {
    expect(safeExtension('a.p hp')).toBe('');
    expect(safeExtension('a.<svg>')).toBe('');
    expect(safeExtension('a.x\\..\\evil')).toBe('');
    expect(safeExtension('a.abcdefghijk')).toBe('');
    expect(safeExtension('sin-extension')).toBe('');
    expect(safeExtension(undefined)).toBe('');
  });

  it('el nombre es aleatorio (32 hex) y nunca incluye el nombre original ni carpetas', () => {
    const name = buildObjectName('../../otro/documento.PDF');
    expect(name).toMatch(/^[a-f0-9]{32}\.pdf$/);
    expect(buildObjectName('x.pdf')).not.toBe(buildObjectName('x.pdf'));
  });
});
