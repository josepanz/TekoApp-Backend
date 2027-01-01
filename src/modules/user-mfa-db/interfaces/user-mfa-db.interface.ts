import { Prisma } from '@prisma/client';

import type { mfaResetTargetSelect } from '@modules/user-mfa-db/types/user-mfa-db.type';

export interface IEnableMfa {
  mfaId: number;
  /** Secreto contra el que se validó el código: si otro alta lo reemplazó, no se activa. */
  secretEncrypted: string;
  step: number;
  codeHashes: string[];
  recoveryKeyId: string;
}

export interface IMfaSecretRow {
  id: number;
  secretEncrypted: string;
}

export interface ISupportResetMfa {
  mfaId: number;
  userId: number;
  /** `referenceId` del staff que lo pide. */
  actor: string;
  reason: string;
}

export type IMfaResetTarget = Prisma.UsersGetPayload<{
  select: typeof mfaResetTargetSelect;
}>;
