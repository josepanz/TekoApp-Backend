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
