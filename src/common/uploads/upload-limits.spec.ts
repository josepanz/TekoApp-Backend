/**
 * Suite: tope de tamaño de archivo por contexto y tipo
 * Casos: CP-BE-SEC-UPL-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P1
 */
import { getUploadLimitBytes, UploadContext } from './upload-limits';

const MB = 1024 * 1024;

describe('getUploadLimitBytes', () => {
  afterEach(() => {
    delete process.env.UPLOAD_MAX_MB_AVATAR;
  });

  it.each([
    ['avatar', undefined, 3],
    ['image', undefined, 5],
    ['identityDocument', undefined, 5],
    ['portfolio', 'image/jpeg', 8],
    ['document', 'application/pdf', 8],
    ['document', 'image/png', 5],
    ['professionalDocument', 'image/jpeg', 5],
  ] as const)(
    '%s con %s -> %i MB',
    (context: UploadContext, mimetype: string | undefined, mb: number) => {
      expect(getUploadLimitBytes(context, mimetype)).toBe(mb * MB);
    },
  );

  it('toma el valor configurado al momento de la llamada', () => {
    process.env.UPLOAD_MAX_MB_AVATAR = '2';

    expect(getUploadLimitBytes('avatar')).toBe(2 * MB);
  });
});
