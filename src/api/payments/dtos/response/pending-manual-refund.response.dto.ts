import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Fila de la cola de reembolsos MANUAL pendientes de confirmación (DEF-BE-060). */
export class PendingManualRefundResponseDTO {
  @ApiProperty({
    description: 'referenceId (UUID) de la transacción de reembolso',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  transactionId!: string;

  @ApiProperty({
    description: 'referenceId (UUID) del pago reembolsado',
    example: 'b72c6323-ec6f-4fa6-a725-837725285111',
  })
  paymentId!: string;

  @ApiProperty({ description: 'Monto a devolver', example: 50000 })
  amount!: number;

  @ApiPropertyOptional({
    description: 'Motivo por el que el reembolso no pasó por la pasarela',
    example: 'NOT_PROCESSED_BY_GATEWAY',
  })
  reason?: string;

  @ApiPropertyOptional({
    description: 'Motivo del reembolso declarado por quien lo pidió',
    example: 'CUSTOMER_REQUEST',
  })
  refundReason?: string;

  @ApiProperty()
  createdAt!: Date;
}
