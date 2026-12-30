import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';

import { DatabaseModule } from '@core/database/database.module';
import { CaptchaModule } from '@modules/captcha/captcha.module';

import { UsersDBModule } from '@modules/users-db/users-db.module';
import { AuthModule } from '@modules/auth/auth.module';
import { EmailModule } from '@modules/email/email.module';
import { LinkTokenModule } from '@modules/link-token/link-token.module';
import { UploadsModule } from '@api/uploads/uploads.module';
import { UserSessionsDbModule } from '@modules/user-sessions-db/user-sessions-db.module';

import { AuthApiController } from '@api/auth/controllers/auth-api.controller';
import { AuthSessionsApiController } from '@api/auth/controllers/auth-sessions-api.controller';
import { AuthSessionsApiService } from '@api/auth/services/auth-sessions-api.service';
import { AuthMfaApiController } from '@api/auth/controllers/auth-mfa-api.controller';
import { AuthMfaApiService } from '@api/auth/services/auth-mfa-api.service';
import { JwtStrategy, JwtRefreshStrategy } from '@modules/auth/strategies';
import { AuthApiService } from '@api/auth/services/auth-api.service';
import { AuthCookieService } from '@api/auth/services/auth-cookie.service';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    CaptchaModule,
    UsersDBModule,
    EmailModule,
    LinkTokenModule,
    UploadsModule,
    UserSessionsDbModule,
    JwtModule.register({}),
    PassportModule.register({ defaultStrategy: 'jwt' }),
  ],
  controllers: [
    AuthApiController,
    AuthSessionsApiController,
    AuthMfaApiController,
  ],
  providers: [
    AuthApiService,
    AuthSessionsApiService,
    AuthMfaApiService,
    AuthCookieService,
    JwtStrategy,
    JwtRefreshStrategy,
  ],
  exports: [AuthApiService],
})
export class AuthApiModule {}
