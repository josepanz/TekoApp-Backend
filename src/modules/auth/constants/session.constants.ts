import { UserStatus } from '@prisma/client';

/**
 * Estados que pueden tener una sesión abierta (los mismos que admite el login). Se incluye
 * PENDING_DELETION: durante la ventana de gracia el usuario debe poder entrar y cancelar la baja.
 */
export const SESSION_USER_STATUSES: UserStatus[] = [
  UserStatus.ACTIVE,
  UserStatus.PENDING_VERIFICATION,
  UserStatus.PENDING_DELETION,
];

/** Longitud de las columnas `user_agent` e `ip_address` de `user_sessions`. */
export const SESSION_USER_AGENT_MAX_LENGTH = 255;
export const SESSION_IP_MAX_LENGTH = 45;
