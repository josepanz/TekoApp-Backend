import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RefundOutcomeResponseDTO {
  @ApiProperty({ description: 'referenceId de la transacción de reembolso' })
  transactionId!: string;

  @ApiProperty({ example: 50000 })
  amount!: number;

  @ApiProperty({
    enum: ['GATEWAY', 'MANUAL'],
    description:
      'GATEWAY: lo ejecutó la pasarela. MANUAL: queda PENDING hasta que staff confirme la transferencia.',
  })
  method!: 'GATEWAY' | 'MANUAL';

  @ApiPropertyOptional({
    example: 'PROVIDER_NO_PARTIAL',
    description:
      'Solo si method=MANUAL: PROVIDER_NO_PARTIAL | PROVIDER_NO_FULL_REFUND | PROVIDER_NO_MULTIPLE | ' +
      'OUTSIDE_REFUND_WINDOW | NOT_PROCESSED_BY_GATEWAY | MISSING_GATEWAY_REFERENCE',
  })
  reason?: string;

  @ApiProperty({ enum: ['COMPLETED', 'PENDING_MANUAL'] })
  status!: 'COMPLETED' | 'PENDING_MANUAL';
}
