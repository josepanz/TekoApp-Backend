import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CreateRealtimeTicketResponseDTO } from '../dtos/response/realtime-ticket.response.dto';

export function ApiCreateRealtimeTicket(): MethodDecorator {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Emitir un ticket de un solo uso para el WebSocket /locations',
      description:
        'La sesión del socket abierto con el ticket termina cuando vence el access token usado para pedirlo.',
    }),
    ApiResponse({ status: 201, type: CreateRealtimeTicketResponseDTO }),
    ApiResponse({ status: 401, description: 'Sin access token válido' }),
    ApiResponse({ status: 429, description: 'Demasiados tickets pedidos' }),
    ApiResponse({ status: 503, description: 'Servicio no disponible' }),
  );
}
