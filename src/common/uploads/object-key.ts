import { randomBytes } from 'crypto';
import { extname } from 'path';

/** Extensión aceptada en la clave: punto + 1 a 10 letras o dígitos. */
const SAFE_EXTENSION = /^\.[a-z0-9]{1,10}$/;

/** Bytes aleatorios del nombre (64 bits de crypto, 16 hex: el formato que validan avatar y adjuntos). */
const NAME_BYTES = 8;

/**
 * Extensión del nombre original en minúsculas, o vacía si trae otros caracteres. El nombre que
 * manda el cliente nunca llega entero a la clave del objeto.
 */
export function safeExtension(originalname: string | undefined): string {
  const ext = extname(originalname ?? '').toLowerCase();
  return SAFE_EXTENSION.test(ext) ? ext : '';
}

/** Nombre de objeto: aleatorio criptográfico + extensión saneada (sin carpetas ni espacios). */
export function buildObjectName(originalname: string | undefined): string {
  return `${randomBytes(NAME_BYTES).toString('hex')}${safeExtension(originalname)}`;
}
