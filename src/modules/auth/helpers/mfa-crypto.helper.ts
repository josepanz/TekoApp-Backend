import {
  createCipheriv,
  createDecipheriv,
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
  /** Formato `iv.tag.cifrado`, cada parte en base64. */
  static encrypt(plain: Buffer, key: Buffer): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: TAG_BYTES,
    });
    const data = Buffer.concat([cipher.update(plain), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64'))
      .join('.');
  }

  static decrypt(payload: string, key: Buffer): Buffer {
    const [iv, tag, data] = payload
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
