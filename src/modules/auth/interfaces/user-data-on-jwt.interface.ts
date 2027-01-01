import { UserProfileStatus, UserStatus } from '@prisma/client';

export interface IUserDataOnJwt {
  id: number;
  referenceId: string;
  email: string;
  firstName: string;
  lastName: string;
  accessLevelId: number;
  userStatus: UserStatus;
  profileStatus: UserProfileStatus;
  permissions: string[];
  roles: string[];
  /** Familia de la sesión del access token; ausente en tokens emitidos antes de las sesiones. */
  sid?: string;
  /** Solo en rutas `/admin/*` con el emisor externo: PK de `StaffMembers`. */
  staffId?: number;
}
