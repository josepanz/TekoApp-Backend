import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBasicAuth } from '@nestjs/swagger';
import { BasicAuthGuard } from '@modules/auth/guards/basic-auth.guard';
import { CaptchaAction } from '@modules/captcha/decorators/captcha-action.decorator';
import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import * as DTO from '@/api/onboarding/dtos';
import { OnboardingDocs } from '@api/onboarding/docs/onboarding-api.docs';
import { OnboardingApiService } from '@api/onboarding/services/onboarding-api.service';

@ApiTags('Onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingApiService: OnboardingApiService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard, CaptchaGuard)
  @CaptchaAction('register')
  @OnboardingDocs('onboarding')
  async onboarding(
    @Body() dto: DTO.OnboardingUserRequestDTO,
  ): Promise<DTO.OnboardingUserResponseDTO> {
    return await this.onboardingApiService.onboarding(dto);
  }
}
