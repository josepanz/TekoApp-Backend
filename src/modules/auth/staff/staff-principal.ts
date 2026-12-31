import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

/**
 * `id` de `Users` de un staff que no es usuario de la app. Es un id que no existe en ninguna fila:
 * una consulta por `userId` con este valor no devuelve nada (con `undefined`, Prisma quitaría el filtro).
 */
export const STAFF_WITHOUT_USER_ID = -1;

/** Marca que deja `AdminAuthGuard` en el request de una ruta `/admin/*` ya autenticada. */
export const STAFF_PRINCIPAL = Symbol('staffPrincipal');

export interface StaffRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: IUserDataOnJwt;
  [STAFF_PRINCIPAL]?: IUserDataOnJwt;
}

/** Quién ejecuta una acción de staff: `StaffMembers` (emisor externo) o `Users` (JWT propio). */
export interface StaffActor {
  referenceId: string;
  userId?: number;
  staffId?: number;
}

export function toStaffActor(user: IUserDataOnJwt): StaffActor {
  return user.staffId
    ? { referenceId: user.referenceId, staffId: user.staffId }
    : { referenceId: user.referenceId, userId: user.id };
}
