import {
  LOGIN_LOCKOUT_BASE_MS,
  LOGIN_LOCKOUT_MAX_MS,
} from '@modules/auth/constants';

/** Backoff exponencial del bloqueo temporal de login (DEF-BE-070). */
export class LoginLockoutHelper {
  /**
   * Duración en ms del bloqueo número `lockCount` (1 = primero): 5, 10, 20, 40 min...
   * con tope de 24 h.
   */
  static computeDurationMs(lockCount: number): number {
    const exponent = Math.max(lockCount - 1, 0);
    // Se acota el exponente para no desbordar con contadores enormes.
    const duration = LOGIN_LOCKOUT_BASE_MS * 2 ** Math.min(exponent, 30);
    return Math.min(duration, LOGIN_LOCKOUT_MAX_MS);
  }

  /** `true` si `lockedUntil` tiene valor y todavía no pasó. */
  static isLocked(lockedUntil: Date | null | undefined, now: Date): boolean {
    return !!lockedUntil && lockedUntil.getTime() > now.getTime();
  }

  /** Segundos que faltan (redondeo hacia arriba, mínimo 1). */
  static retryAfterSeconds(lockedUntil: Date, now: Date): number {
    return Math.max(
      Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000),
      1,
    );
  }
}
