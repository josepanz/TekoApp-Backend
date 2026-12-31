export enum EmailTypeEnum {
  VERIFICATION = 'VERIFICATION',
  FORGOT_PASSWORD = 'FORGOT-PASSWORD',
  CREATE_PASSWORD = 'CREATE-PASSWORD',
  PAYMENT_RECEIPT = 'PAYMENT-RECEIPT',
  // Tarea 6 (platform-hardening-2026-09, 2026-09-14) — avisos de seguridad pedidos por José.
  LOGIN = 'LOGIN',
  PASSWORD_CHANGED = 'PASSWORD-CHANGED',
  PASSWORD_RESET = 'PASSWORD-RESET',
  PAYMENT_METHOD_CREATED = 'PAYMENT-METHOD-CREATED',
  // DEF-BE-070: aviso de bloqueo temporal del login por intentos fallidos.
  ACCOUNT_LOCKED = 'ACCOUNT-LOCKED',
  // Alguien intentó registrarse con un correo que ya tiene cuenta.
  REGISTRATION_ATTEMPT = 'REGISTRATION-ATTEMPT',
  // Verificación en dos pasos (MFA).
  MFA_ENABLED = 'MFA-ENABLED',
  MFA_DISABLED = 'MFA-DISABLED',
  MFA_RECOVERY_CODE_USED = 'MFA-RECOVERY-CODE-USED',
}
