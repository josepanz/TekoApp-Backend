import { escapeHtml } from '@common/helpers/escape-html.helper';

describe('escapeHtml', () => {
  it('debe escapar los cinco caracteres especiales de HTML', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });

  it('debe dejar intacto el texto sin caracteres especiales', () => {
    expect(escapeHtml('Ñandú, 24 horas')).toBe('Ñandú, 24 horas');
  });

  it('debe escapar de nuevo una entidad ya escrita', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });
});
