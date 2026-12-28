import { LOCATION_ERROR_CODE } from '../constants/locations-gateway.constants';

/** Estado que el gateway guarda en `client.data` (lo fija el handshake). */
export interface ILocationSocketData {
  user?: { sub: string };
  /** Fin de la sesión del socket (segundos). */
  accessExp?: number;
  /** Id interno: nunca sale al cliente. */
  professionalId?: number;
  professionalReferenceId?: string;
  lastLocationUpdateAt?: number;
  /** Id interno del profesional -> instante de la última revalidación de este socket. */
  authorizedAt?: Record<number, number>;
}

export interface ILocationUpdateError {
  success: false;
  error: string;
  code: (typeof LOCATION_ERROR_CODE)[keyof typeof LOCATION_ERROR_CODE];
  retryAfterMs?: number;
}
