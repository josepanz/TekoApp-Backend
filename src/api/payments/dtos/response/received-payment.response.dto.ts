import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '@prisma/client';
import { PaginationResponseDTO } from '@common/dtos/pagination.dto';
import { PaginatedResponse } from '@common/dtos/response-with-pagination.dto';
import { TipResponseDTO } from '@api/tips/dtos/response';

/** Vista del profesional sobre un cobro: solo importes y estado, nada del pagador. */
export class ReceivedPaymentResponseDTO {
  @ApiProperty()
  referenceId!: string;

  @ApiProperty({ description: 'referenceId del servicio cobrado' })
  serviceId!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  platformFee!: number;

  @ApiProperty()
  tax!: number;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty()
  professionalNetAmount!: number;

  @ApiProperty({ example: 'PYG' })
  currencyCode!: string;

  @ApiProperty({ enum: PaymentStatus })
  status!: PaymentStatus;

  @ApiPropertyOptional({ type: Date, nullable: true })
  paidAt!: Date | null;

  @ApiPropertyOptional({ type: TipResponseDTO, nullable: true })
  tip!: TipResponseDTO | null;

  @ApiProperty({ description: 'Monto reembolsado al cliente hasta ahora' })
  refundedAmount!: number;

  @ApiProperty()
  createdAt!: Date;
}

export class ReceivedPaymentsListResponseDTO extends PaginatedResponse<ReceivedPaymentResponseDTO> {
  @ApiProperty({ type: [ReceivedPaymentResponseDTO] })
  declare data: ReceivedPaymentResponseDTO[];

  @ApiProperty()
  declare pagination: PaginationResponseDTO;
}
