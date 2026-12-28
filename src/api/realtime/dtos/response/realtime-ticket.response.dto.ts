import { ApiProperty } from '@nestjs/swagger';

export class CreateRealtimeTicketResponseDTO {
  @ApiProperty({
    description: 'Ticket opaco de un solo uso para `auth.ticket` del WebSocket',
    example: 'q3XkP0v9m2b7s1tYwZ4cJ8nR6aH5dL0eF2gU9iK7oAs',
  })
  ticket!: string;

  @ApiProperty({ description: 'Vida del ticket en segundos', example: 60 })
  expiresIn!: number;
}
