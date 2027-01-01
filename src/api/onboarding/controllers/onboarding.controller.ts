import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApiClientAuth } from '@api/auth/docs/client-auth.docs';
import { AllowPublicClient } from '@modules/auth/client/allow-public-client.decorator';
import { CLIENT_SCOPES } from '@modules/auth/client/client-auth.constants';
import { ClientAuthGuard } from '@modules/auth/client/client-auth.guard';
import { RequireClientScope } from '@modules/auth/client/require-client-scope.decorator';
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
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('register')
  @OnboardingDocs('onboarding')
  async onboarding(
    @Body() dto: DTO.OnboardingUserRequestDTO,
  ): Promise<DTO.OnboardingUserResponseDTO> {
    return await this.onboardingApiService.onboarding(dto);
  }
}
