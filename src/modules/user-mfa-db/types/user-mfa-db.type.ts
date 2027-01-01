import { Prisma } from '@prisma/client';

/** Lo que se usa del cliente transaccional (el extendido no es asignable a `TransactionClient`). */
export type MfaRecoveryCodeWriter = {
  userMfaRecoveryCode: {
    deleteMany(
      args: Prisma.UserMfaRecoveryCodeDeleteManyArgs,
    ): PromiseLike<unknown>;
    createMany(
      args: Prisma.UserMfaRecoveryCodeCreateManyArgs,
    ): PromiseLike<unknown>;
  };
};

/** Lo que soporte necesita saber de la cuenta: idioma del aviso, MFA y si es de staff. */
export const mfaResetTargetSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  status: true,
  preferredLanguage: { select: { code: true } },
  mfa: { select: { id: true, enabledAt: true } },
  permissions: { select: { permission: { select: { name: true } } } },
  roles: {
    select: {
      role: {
        select: {
          rolePermissions: {
            select: { permission: { select: { name: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.UsersSelect;
