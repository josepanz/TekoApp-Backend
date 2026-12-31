import { Global, Module } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { ClientAuthGuard } from './client-auth.guard';
import {
  CLIENT_KEY_RESOLVER,
  ClientTokenVerifier,
} from './client-token.verifier';
import { createJwksKeyResolver } from './jwks-key-resolver';

export function createClientKeyResolver(
  config: ConfigType<AppConfigType>,
): JWTVerifyGetKey | null {
  const { issuer, jwksUri } = config.clientAuth;
  return issuer && jwksUri ? createJwksKeyResolver(jwksUri) : null;
}

/** Autenticación de aplicaciones cliente; global para usar `ClientAuthGuard` en cualquier módulo. */
@Global()
@Module({
  providers: [
    {
      provide: CLIENT_KEY_RESOLVER,
      inject: [APP_CONFIG.KEY],
      useFactory: createClientKeyResolver,
    },
    ClientTokenVerifier,
    ClientAuthGuard,
  ],
  exports: [ClientTokenVerifier, ClientAuthGuard],
})
export class ClientAuthModule {}
