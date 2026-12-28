import { EmailService } from '@modules/email/services/email.service';
import { Module } from '@nestjs/common';
import { LinkTokenModule } from '@modules/link-token/link-token.module';

@Module({
  imports: [LinkTokenModule],
  controllers: [],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
