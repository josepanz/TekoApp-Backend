import { Module } from '@nestjs/common';
import { RealtimeTicketModule } from '@modules/realtime-ticket/realtime-ticket.module';
import { RealtimeController } from './controllers/realtime.controller';

@Module({
  imports: [RealtimeTicketModule],
  controllers: [RealtimeController],
})
export class RealtimeApiModule {}
