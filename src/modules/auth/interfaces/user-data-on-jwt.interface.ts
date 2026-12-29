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
  /** Solo en rutas `/admin/*` con el emisor externo: PK de `StaffMembers`. */
  staffId?: number;
}
