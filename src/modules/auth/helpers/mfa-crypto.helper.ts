import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'crypto';

import {
  RECOVERY_CODE_COUNT,
  RECOVERY_CODE_LENGTH,
} from '@modules/auth/constants/mfa.constants';
import { TotpHelper } from './totp.helper';

const IV_BYTES = 12;
const TAG_BYTES = 16;
/** Separa la clave del HMAC de la de cifrado, aunque ambas salgan de `MFA_ENCRYPTION_KEY`. */
const RECOVERY_KEY_LABEL = 'tekoapp:mfa:recovery-codes';

/** Cifrado del secreto TOTP (AES-256-GCM) y hash de los códigos de recuperación (HMAC-SHA256). */
export class MfaCryptoHelper {
  /** Identifica una clave sin revelarla: permite saber con cuál se cifró cada fila. */
  static keyId(key: Buffer): string {
    return createHash('sha256').update(key).digest('hex').slice(0, 8);
  }

  /** `true` si el texto cifrado no es de `key` (incluye el formato anterior, sin identificador). */
  static isStale(payload: string, key: Buffer): boolean {
    return !payload.startsWith(`${this.keyId(key)}:`);
  }

  /** Formato `idClave:iv.tag.cifrado`; las tres últimas partes en base64. */
  static encrypt(plain: Buffer, key: Buffer): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: TAG_BYTES,
    });
    const data = Buffer.concat([cipher.update(plain), cipher.final()]);
    const body = [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64'))
      .join('.');
    return `${this.keyId(key)}:${body}`;
  }

  /**
   * Acepta cualquiera de las claves del llavero. El formato anterior (`iv.tag.cifrado`) no dice con
   * cuál se cifró: se prueban todas (GCM rechaza la que no corresponde).
   */
  static decrypt(payload: string, keys: Buffer[]): Buffer {
    const separator = payload.indexOf(':');
    const id = payload.slice(0, Math.max(separator, 0));
    const body = payload.slice(separator + 1);
    const candidates = id ? keys.filter((key) => this.keyId(key) === id) : keys;
    let failure: unknown = new Error(`No hay clave MFA para "${id}"`);
    for (const key of candidates) {
      try {
        return this.decryptWith(body, key);
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  }

  private static decryptWith(body: string, key: Buffer): Buffer {
    const [iv, tag, data] = body
      .split('.')
      .map((part) => Buffer.from(part, 'base64'));
    const decipher = createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]);
  }

  static generateRecoveryCodes(): string[] {
    return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
      const code = TotpHelper.base32Encode(randomBytes(RECOVERY_CODE_LENGTH))
        .slice(0, RECOVERY_CODE_LENGTH)
        .toLowerCase();
      const half = RECOVERY_CODE_LENGTH / 2;
      return `${code.slice(0, half)}-${code.slice(half)}`;
    });
  }

  /** La comparación ignora mayúsculas, guiones y espacios. */
  static hashRecoveryCode(code: string, key: Buffer): string {
    const derived = createHmac('sha256', key)
      .update(RECOVERY_KEY_LABEL)
      .digest();
    return createHmac('sha256', derived)
      .update(code.replace(/[\s-]/g, '').toLowerCase())
      .digest('hex');
  }
}
