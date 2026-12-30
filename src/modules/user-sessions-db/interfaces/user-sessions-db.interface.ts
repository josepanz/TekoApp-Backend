import { UserSession } from '@prisma/client';

export type IUserSessionSummary = Pick<
  UserSession,
  | 'referenceId'
  | 'familyId'
  | 'userAgent'
  | 'ipAddress'
  | 'createdAt'
  | 'lastUsedAt'
  | 'expiresAt'
>;

export interface IRotateSession {
  id: number;
  expectedHash: string;
  newHash: string;
}
