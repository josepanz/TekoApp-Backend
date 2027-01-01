import { Module } from '@nestjs/common';

import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import { CaptchaService } from '@modules/captcha/services/captcha.service';

@Module({
  providers: [CaptchaService, CaptchaGuard],
  exports: [CaptchaService, CaptchaGuard],
})
export class CaptchaModule {}
