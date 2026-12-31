import { SetMetadata } from '@nestjs/common';

export const ALLOW_PUBLIC_CLIENT_KEY = 'client-auth:public';

/**
 * La ruta admite además clientes públicos (`X-Client-Id`, sin secreto). Es identificación, no
 * autenticación: la ruta debe defenderse sola (captcha, límites de uso, bloqueo).
 */
export const AllowPublicClient = () =>
  SetMetadata(ALLOW_PUBLIC_CLIENT_KEY, true);
