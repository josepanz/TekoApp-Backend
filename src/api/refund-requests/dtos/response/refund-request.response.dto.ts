import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus, RefundRequestStatus } from '@prisma/client';

export class RefundRequestResponseDTO {
  @ApiProperty()
  referenceId!: string;

  @ApiProperty({ description: 'referenceId del pago' })
  paymentReferenceId!: string;

  @ApiPropertyOptional({ description: 'null = todo lo reembolsable' })
  amount!: number | null;

  @ApiProperty({ example: 'PYG' })
  currencyCode!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ enum: RefundRequestStatus })
  status!: RefundRequestStatus;

  @ApiPropertyOptional()
  decisionReason!: string | null;

  @ApiPropertyOptional()
  decidedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class RefundRequesterResponseDTO {
  @ApiProperty()
  referenceId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;
}

export class AdminRefundRequestResponseDTO extends RefundRequestResponseDTO {
  @ApiProperty({ type: RefundRequesterResponseDTO })
  requestedBy!: RefundRequesterResponseDTO;

  @ApiPropertyOptional({ description: 'referenceId del staff que decidió' })
  decidedBy!: string | null;

  @ApiPropertyOptional({ description: 'referenceId de la transacción REFUND' })
  refundTransactionRef!: string | null;

  @ApiPropertyOptional({
    description: 'Inicio de un reembolso en curso; null si no hay ninguno',
    type: Date,
    nullable: true,
  })
  processingAt!: Date | null;

  @ApiProperty({ enum: PaymentStatus })
  paymentStatus!: PaymentStatus;

  @ApiProperty()
  paymentTotalAmount!: number;

  @ApiProperty({ description: 'Saldo que todavía admite reembolso' })
  refundableAmount!: number;
}
