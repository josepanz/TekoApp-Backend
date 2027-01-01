import { Module } from '@nestjs/common';
import { EmailRulesService } from './services/email-rules.service';

@Module({
  providers: [EmailRulesService],
  exports: [EmailRulesService],
})
export class EmailRulesModule {}
