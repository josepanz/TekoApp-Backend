import { EmailService } from '@modules/email/services/email.service';
import { Module } from '@nestjs/common';
import { LinkTokenModule } from '@modules/link-token/link-token.module';
import { nonceRedisProvider } from '@modules/auth/providers/nonce-redis.provider';
import { EmailQuotaService } from '@modules/email/services/email-quota.service';
import { EMAIL_QUOTA_REDIS_CLIENT } from '@modules/email/constants/email-quota.constants';

@Module({
  imports: [LinkTokenModule],
  controllers: [],
  providers: [
    EmailService,
    EmailQuotaService,
    { ...nonceRedisProvider, provide: EMAIL_QUOTA_REDIS_CLIENT },
  ],
  exports: [EmailService, EmailQuotaService],
})
export class EmailModule {}
