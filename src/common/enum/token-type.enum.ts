/**
 * Tipo de cada token que emite el backend (claim `tokenType`). Cada verificador exige el suyo.
 * `ACCESS` y `REFRESH` conservan el valor histórico para no cortar sesiones vigentes.
 */
export enum TokenType {
  ACCESS = 'accessToken',
  REFRESH = 'refreshToken',
  EMAIL_VERIFICATION = 'emailVerification',
  PASSWORD_CREATE = 'passwordCreate',
  PASSWORD_RESET = 'passwordReset',
}
