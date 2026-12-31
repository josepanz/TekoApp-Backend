import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import * as DTO from '@api/auth/dtos';
import { AuthDocs } from '@api/auth/docs/auth-api.docs';
import { AuthMfaApiService } from '@api/auth/services/auth-mfa-api.service';
import { User } from '@common/decorators/user.decorator';
import { ActiveSessionGuard } from '@modules/auth/guards/active-session.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

@ApiTags('Auth')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveSessionGuard)
@Controller('auth/mfa')
export class AuthMfaApiController {
  constructor(private readonly mfaApiService: AuthMfaApiService) {}

  @Get()
  @AuthDocs('mfaStatus')
  async status(
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.MfaStatusResponseDTO> {
    return await this.mfaApiService.status(user.id);
  }

  @Post('enroll')
  @AuthDocs('mfaEnroll')
  async enroll(
    @User() user: IUserDataOnJwt,
    @Body() dto: DTO.EnrollMfaRequestDTO,
  ): Promise<DTO.MfaEnrollmentResponseDTO> {
    return await this.mfaApiService.enroll(user.id, user.email, dto.password);
  }

  @Post('enroll/confirm')
  @AuthDocs('mfaConfirm')
  async confirm(
    @User() user: IUserDataOnJwt,
    @Body() dto: DTO.ConfirmMfaRequestDTO,
  ): Promise<DTO.MfaRecoveryCodesResponseDTO> {
    return await this.mfaApiService.confirm(user.id, dto.code, user.sid);
  }

  @Post('disable')
  @AuthDocs('mfaDisable')
  async disable(
    @User() user: IUserDataOnJwt,
    @Body() dto: DTO.DisableMfaRequestDTO,
  ): Promise<void> {
    await this.mfaApiService.disable(user.id, user.email, dto);
  }

  @Post('recovery-codes')
  @AuthDocs('mfaRecoveryCodes')
  async regenerateRecoveryCodes(
    @User() user: IUserDataOnJwt,
    @Body() dto: DTO.RegenerateRecoveryCodesRequestDTO,
  ): Promise<DTO.MfaRecoveryCodesResponseDTO> {
    return await this.mfaApiService.regenerateRecoveryCodes(user.id, dto.code);
  }
}
