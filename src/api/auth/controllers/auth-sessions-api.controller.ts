import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import * as DTO from '@api/auth/dtos';
import { AuthDocs } from '@api/auth/docs/auth-api.docs';
import { AuthSessionsApiService } from '@api/auth/services/auth-sessions-api.service';
import { User } from '@common/decorators/user.decorator';
import { ActiveSessionGuard } from '@modules/auth/guards/active-session.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

@ApiTags('Auth')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveSessionGuard)
@Controller('auth/sessions')
export class AuthSessionsApiController {
  constructor(private readonly sessionsService: AuthSessionsApiService) {}

  @Get()
  @AuthDocs('listSessions')
  async list(@User() user: IUserDataOnJwt): Promise<DTO.SessionResponseDTO[]> {
    return await this.sessionsService.list(user.id, user.sid);
  }

  @Delete(':id')
  @AuthDocs('revokeSession')
  async revoke(
    @User() user: IUserDataOnJwt,
    @Param('id') id: string,
  ): Promise<void> {
    await this.sessionsService.revoke(user.id, id);
  }

  @Post('revoke-others')
  @AuthDocs('revokeOtherSessions')
  async revokeOthers(
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.RevokedSessionsResponseDTO> {
    return await this.sessionsService.revokeOthers(user.id, user.sid);
  }
}
