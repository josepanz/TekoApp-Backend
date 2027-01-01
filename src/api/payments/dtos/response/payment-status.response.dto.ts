import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '@prisma/client';

/** Estado liviano de un pago para el polling del frontend tras el evento del iframe. */
export class PaymentStatusResponseDTO {
  @ApiProperty({ example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' })
  referenceId!: string;

  @ApiProperty({
    enum: PaymentStatus,
    description:
      'PENDING hasta que la pasarela confirme; COMPLETED o FAILED son terminales para el polling',
  })
  status!: PaymentStatus;

  @ApiPropertyOptional({ nullable: true })
  paidAt?: Date | null;

  @ApiPropertyOptional({ nullable: true })
  failureReason?: string | null;

  @ApiPropertyOptional({ example: 'dinelco', nullable: true })
  gatewayProvider?: string | null;
}
