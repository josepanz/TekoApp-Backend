/** Tope de tamaño por contexto de subida, en MB. El ingress acepta cuerpos de hasta 10 MB. */
export const UPLOAD_LIMIT_DEFAULTS_MB = {
  avatar: 3,
  image: 5,
  document: 8,
  professionalDocument: 8,
  portfolio: 8,
  identityDocument: 5,
} as const;

export type UploadContext = keyof typeof UPLOAD_LIMIT_DEFAULTS_MB;

export const UPLOAD_LIMIT_ENV: Record<UploadContext, string> = {
  avatar: 'UPLOAD_MAX_MB_AVATAR',
  image: 'UPLOAD_MAX_MB_IMAGE',
  document: 'UPLOAD_MAX_MB_DOCUMENT',
  professionalDocument: 'UPLOAD_MAX_MB_PROFESSIONAL_DOCUMENT',
  portfolio: 'UPLOAD_MAX_MB_PORTFOLIO',
  identityDocument: 'UPLOAD_MAX_MB_IDENTITY_DOCUMENT',
};

/** Contextos que mezclan imágenes y documentos: la imagen usa el tope de imagen. */
const MIXED_CONTEXTS: UploadContext[] = ['document', 'professionalDocument'];

const BYTES_PER_MB = 1024 * 1024;

const contextMb = (context: UploadContext): number => {
  const value = Number(process.env[UPLOAD_LIMIT_ENV[context]]);
  return value > 0 ? value : UPLOAD_LIMIT_DEFAULTS_MB[context];
};

/**
 * Se lee en tiempo de request (no al declarar el controller) para que `.env` ya esté cargado.
 * Con `mimetype` ajusta el tope según el tipo de archivo dentro del contexto.
 */
export function getUploadLimitBytes(
  context: UploadContext,
  mimetype?: string,
): number {
  const limit = contextMb(context);
  const isImageInMixed =
    MIXED_CONTEXTS.includes(context) && mimetype?.startsWith('image/');
  return (
    (isImageInMixed ? Math.min(limit, contextMb('image')) : limit) *
    BYTES_PER_MB
  );
}

export const toMb = (bytes: number): number => bytes / BYTES_PER_MB;
