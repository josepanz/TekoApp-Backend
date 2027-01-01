/** Desafío MFA pendiente entre la contraseña correcta y el segundo factor. */
export interface IMfaChallenge {
  userId: number;
  /** Credencial validada: si la contraseña cambia, el desafío deja de valer. */
  credentialId: number;
  email: string;
  rememberMe: boolean;
  userAgent?: string;
  ipAddress?: string;
}

export interface IMfaSecondFactor {
  code?: string;
  recoveryCode?: string;
}

export type MfaMethod = 'TOTP' | 'RECOVERY_CODE';

export interface IMfaReencryptSummary {
  scanned: number;
  reencrypted: number;
  /** Secretos que ninguna clave configurada puede descifrar. */
  failed: number;
  /** Cuentas con códigos de recuperación sin usar que dependen de una clave anterior. */
  staleRecoveryCodeAccounts: number;
}
