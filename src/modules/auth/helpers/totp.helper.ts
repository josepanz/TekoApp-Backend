import { createHmac, timingSafeEqual } from 'crypto';

import {
  TOTP_DIGITS,
  TOTP_STEP_SECONDS,
  TOTP_WINDOW_STEPS,
} from '@modules/auth/constants/mfa.constants';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** TOTP (RFC 6238, HMAC-SHA1) y base32 (RFC 4648, sin relleno). */
export class TotpHelper {
  static base32Encode(data: Buffer): string {
    let bits = 0;
    let buffer = 0;
    let out = '';
    for (const byte of data) {
      buffer = ((buffer << 8) | byte) & 0xffff;
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        out += BASE32_ALPHABET[(buffer >> bits) & 31];
      }
    }
    if (bits > 0) out += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
    return out;
  }

  static base32Decode(text: string): Buffer {
    const clean = text.replace(/[\s=]/g, '').toUpperCase();
    const bytes: number[] = [];
    let bits = 0;
    let buffer = 0;
    for (const char of clean) {
      const value = BASE32_ALPHABET.indexOf(char);
      if (value < 0) throw new Error('Base32 inválido');
      buffer = ((buffer << 5) | value) & 0xffff;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((buffer >> bits) & 0xff);
      }
    }
    return Buffer.from(bytes);
  }

  static stepAt(nowMs: number): number {
    return Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  }

  static generate(
    secret: Buffer,
    step: number,
    digits: number = TOTP_DIGITS,
  ): string {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hmac = createHmac('sha1', secret).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
    return String(binary % 10 ** digits).padStart(digits, '0');
  }

  /**
   * Paso al que corresponde el código dentro de la ventana de ±1, o `null`. Los pasos menores o
   * iguales a `lastUsedStep` no valen (anti replay). Recorre toda la ventana sin cortar antes.
   */
  static matchStep(
    secret: Buffer,
    code: string,
    nowMs: number,
    lastUsedStep?: number | null,
  ): number | null {
    if (!new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(code)) return null;
    const current = this.stepAt(nowMs);
    const presented = Buffer.from(code);
    let matched: number | null = null;
    for (
      let offset = -TOTP_WINDOW_STEPS;
      offset <= TOTP_WINDOW_STEPS;
      offset++
    ) {
      const step = current + offset;
      const equal = timingSafeEqual(
        Buffer.from(this.generate(secret, step)),
        presented,
      );
      if (equal && (lastUsedStep == null || step > lastUsedStep)) {
        matched = step;
      }
    }
    return matched;
  }
}
