import { TokenType } from '@common/enum/token-type.enum';

export interface IJwtPayload {
  sub: string; // referenceId del usuario
  email: string;
  status?: string;
  isEmployee?: boolean;
  firstName?: string;
  lastName?: string;
  jti?: string; // refresh tokens emitidos tras DEF-BE-006 y tokens de link
  sid?: string; // familia de la sesión (solo refresh)
  tokenType: TokenType;
  iat: number;
  exp: number;
}
