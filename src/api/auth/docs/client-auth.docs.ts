import { applyDecorators } from '@nestjs/common';
import { ApiSecurity } from '@nestjs/swagger';

/** Nombres de los esquemas declarados en `SwaggerConfig`. */
export const CLIENT_TOKEN_SECURITY = 'client-token';
export const CLIENT_ID_SECURITY = 'client-id';

/** Ruta previa a la sesión: token de cliente de guardian o `X-Client-Id` (alternativas). */
export const ApiClientAuth = () =>
  applyDecorators(
    ApiSecurity(CLIENT_TOKEN_SECURITY),
    ApiSecurity(CLIENT_ID_SECURITY),
  );
