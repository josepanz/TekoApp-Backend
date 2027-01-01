/** Datos del dispositivo que abre o renueva la sesión. */
export interface ISessionClient {
  userAgent?: string;
  ipAddress?: string;
}

export interface IRefreshResult {
  accessToken: string;
  /** Solo cuando se rotó; dentro de la ventana de gracia no viene. */
  refreshToken?: string;
  refreshExpiresAt?: Date;
}
