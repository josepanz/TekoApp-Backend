import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

/** Identificador del staff que decide. Único punto a cambiar si cambia la identidad de staff. */
export function staffActorRef(user: IUserDataOnJwt): string {
  return user.referenceId;
}
