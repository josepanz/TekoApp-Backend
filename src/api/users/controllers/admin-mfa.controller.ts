import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { MfaReencryptResponseDTO } from '@api/users/dtos';
import { UsersMfaSupportService } from '@api/users/services/users-mfa-support.service';
import { Permissions } from '@common/decorators/permissions.decorator';
import { UserRateLimit } from '@common/decorators/user-rate-limit.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { UserRateLimitGuard } from '@common/guards/user-rate-limit.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('admin/mfa')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminMfaController {
  constructor(private readonly mfaSupport: UsersMfaSupportService) {}

  @Post('reencrypt')
  @HttpCode(200)
  @UseGuards(UserRateLimitGuard)
  @UserRateLimit('mfa-support')
  @Permissions(PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Recifrar los secretos MFA con la clave vigente (rotación)',
  })
  @ApiOkResponse({ type: MfaReencryptResponseDTO })
  async reencrypt(): Promise<MfaReencryptResponseDTO> {
    return await this.mfaSupport.reencryptSecrets();
  }
}
