import { Module } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { createRemoteJWKSet, JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { StaffMembersDbModule } from '@modules/staff-members-db/staff-members-db.module';
import { RequestAuditInterceptor } from './request-audit.interceptor';
import { AdminAuthGuard } from './admin-auth.guard';
import {
  GUARDIAN_KEY_RESOLVER,
  GuardianTokenVerifier,
} from './guardian-token.verifier';
import { GuardianUserInfoClient } from './guardian-userinfo.client';

export function createGuardianKeyResolver(
  config: ConfigType<AppConfigType>,
): JWTVerifyGetKey | null {
  const { issuer, jwksUri } = config.adminAuth.guardian;
  if (!issuer || !jwksUri) return null;
  return createRemoteJWKSet(new URL(jwksUri), {
    timeoutDuration: 5000,
    cooldownDuration: 30_000,
    cacheMaxAge: 10 * 60 * 1000,
  });
}

/**
 * Autenticación de las rutas `/admin/*` (guard global) y actor de auditoría de toda petición con
 * sesión (interceptor global).
 */
@Module({
  imports: [StaffMembersDbModule],
  providers: [
    {
      provide: GUARDIAN_KEY_RESOLVER,
      inject: [APP_CONFIG.KEY],
      useFactory: createGuardianKeyResolver,
    },
    GuardianTokenVerifier,
    GuardianUserInfoClient,
    { provide: APP_GUARD, useClass: AdminAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestAuditInterceptor },
  ],
})
export class StaffAuthModule {}
