import { Module } from '@nestjs/common';

import { nonceRedisProvider } from '@modules/auth/providers/nonce-redis.provider';
import { LINK_TOKEN_REDIS_CLIENT } from './link-token.constants';
import { LinkTokenService } from './link-token.service';

/**
 * Módulo aparte (no dentro de `AuthModule`) porque `EmailModule` lo necesita y `AuthModule` ya
 * depende de `EmailModule` vía `UsersDBModule`. Cliente Redis propio con la misma configuración
 * que el de nonces.
 */
@Module({
  providers: [
    { ...nonceRedisProvider, provide: LINK_TOKEN_REDIS_CLIENT },
    LinkTokenService,
  ],
  exports: [LinkTokenService],
})
export class LinkTokenModule {}
