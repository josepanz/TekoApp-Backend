import { Module } from '@nestjs/common';

import { nonceRedisProvider } from '@modules/auth/providers/nonce-redis.provider';
import { REALTIME_TICKET_REDIS_CLIENT } from './constants/realtime-ticket.constants';
import { RealtimeTicketService } from './services/realtime-ticket.service';

/** Cliente Redis propio, con la misma configuración que el de nonces. */
@Module({
  providers: [
    { ...nonceRedisProvider, provide: REALTIME_TICKET_REDIS_CLIENT },
    RealtimeTicketService,
  ],
  exports: [RealtimeTicketService],
})
export class RealtimeTicketModule {}
