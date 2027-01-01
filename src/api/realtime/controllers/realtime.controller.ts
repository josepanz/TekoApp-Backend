import { Controller, Post, Request, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccessTokenExp } from '@modules/auth/decorators/access-token-exp.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RealtimeTicketService } from '@modules/realtime-ticket/services/realtime-ticket.service';
import { ApiCreateRealtimeTicket } from '../docs/realtime.docs';
import { CreateRealtimeTicketResponseDTO } from '../dtos/response/realtime-ticket.response.dto';

@ApiTags('Realtime')
@Controller('realtime')
@UseGuards(JwtAuthGuard)
export class RealtimeController {
  constructor(private readonly ticketService: RealtimeTicketService) {}

  @Post('ticket')
  @ApiCreateRealtimeTicket()
  async createTicket(
    @Request() req: { user: IUserDataOnJwt },
    @AccessTokenExp() accessExp: number,
  ): Promise<CreateRealtimeTicketResponseDTO> {
    return this.ticketService.issue(req.user.referenceId, accessExp);
  }
}
