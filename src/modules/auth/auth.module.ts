import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { UserSessionsDbModule } from '@modules/user-sessions-db/user-sessions-db.module';

import { AuthService } from '@modules/auth/services/auth.service';
import { AuthTokenService } from '@modules/auth/services/auth-token.service';
import { AuthPasswordService } from '@modules/auth/services/auth-password.service';
import { TokenRevocationService } from '@modules/auth/services/token-revocation.service';
import { NonceService } from '@modules/auth/services/nonce.service';

import {
  CredentialsRepository,
  LoginAttemptsRepository,
} from '@modules/auth/repositories';
import { nonceRedisProvider } from '@modules/auth/providers/nonce-redis.provider';

@Module({
  imports: [DatabaseModule, UsersDBModule, UserSessionsDbModule],
  providers: [
    AuthService,
    AuthTokenService,
    AuthPasswordService,
    NonceService,
    TokenRevocationService,
    nonceRedisProvider,

    CredentialsRepository,
    LoginAttemptsRepository,
  ],
  exports: [AuthService, AuthTokenService, AuthPasswordService, NonceService],
})
export class AuthModule {}
