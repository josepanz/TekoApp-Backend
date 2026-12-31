import { SetMetadata } from '@nestjs/common';
import { ClientScope } from './client-auth.constants';

export const CLIENT_SCOPE_KEY = 'client-auth:scope';

/** Scope que debe traer el token de un cliente confidencial. */
export const RequireClientScope = (scope: ClientScope) =>
  SetMetadata(CLIENT_SCOPE_KEY, scope);
