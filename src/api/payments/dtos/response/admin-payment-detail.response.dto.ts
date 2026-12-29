import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  TransactionStatus,
} from '@prisma/client';

export class AdminPaymentPayerResponseDTO {
  @ApiProperty() referenceId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() email!: string;
}

export class AdminPaymentProfessionalResponseDTO {
  @ApiProperty() referenceId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
}

export class AdminPaymentRefundResponseDTO {
  @ApiProperty({
    description: 'referenceId de la transacción (`refundId` al confirmar)',
  })
  transactionId!: string;

  @ApiProperty() amount!: number;

  @ApiProperty({ enum: TransactionStatus })
  status!: TransactionStatus;

  @ApiPropertyOptional({ enum: ['GATEWAY', 'MANUAL'], nullable: true })
  method!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Por qué quedó manual',
  })
  manualReason!: string | null;

  @ApiPropertyOptional({ nullable: true }) refundReason!: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiPropertyOptional({ nullable: true }) processedAt!: Date | null;
  @ApiPropertyOptional({ nullable: true }) failureReason!: string | null;
  @ApiPropertyOptional({ nullable: true }) confirmedBy!: string | null;
  @ApiPropertyOptional({ nullable: true }) confirmedAt!: string | null;
  @ApiPropertyOptional({ nullable: true }) confirmationNote!: string | null;
}

export class AdminPaymentDetailResponseDTO {
  @ApiProperty() referenceId!: string;
  @ApiProperty() serviceReferenceId!: string;

  @ApiProperty({ type: AdminPaymentPayerResponseDTO })
  payer!: AdminPaymentPayerResponseDTO;

  @ApiPropertyOptional({
    type: AdminPaymentProfessionalResponseDTO,
    nullable: true,
  })
  professional!: AdminPaymentProfessionalResponseDTO | null;

  @ApiProperty({ enum: PaymentStatus }) status!: PaymentStatus;
  @ApiProperty() amount!: number;
  @ApiProperty() fee!: number;
  @ApiProperty() platformFee!: number;
  @ApiProperty() tax!: number;
  @ApiProperty() totalAmount!: number;
  @ApiProperty() currencyCode!: string;
  @ApiProperty() refundedAmount!: number;

  @ApiProperty({
    description:
      'Saldo que todavía admite reembolso (0 si el estado no lo permite)',
  })
  refundableAmount!: number;

  @ApiProperty({ enum: PaymentMethod }) paymentMethod!: PaymentMethod;
  @ApiProperty({ enum: PaymentProvider }) paymentProvider!: PaymentProvider;
  @ApiPropertyOptional({ nullable: true }) gatewayProvider!: string | null;
  @ApiProperty() transactionId!: string;
  @ApiPropertyOptional({ nullable: true }) description!: string | null;
  @ApiPropertyOptional({ nullable: true }) failureReason!: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiPropertyOptional({ nullable: true }) paidAt!: Date | null;
  @ApiPropertyOptional({ nullable: true }) processedAt!: Date | null;
  @ApiPropertyOptional({ nullable: true }) failedAt!: Date | null;

  @ApiProperty({ type: [AdminPaymentRefundResponseDTO] })
  refunds!: AdminPaymentRefundResponseDTO[];
}
