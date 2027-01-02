import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus, PaymentMethod, PaymentProvider } from '@prisma/client';
import { TipResponseDTO } from '@api/tips/dtos/response';
import { RefundOutcomeResponseDTO } from './refund-outcome.response.dto';

export class PaymentDetailResponseDTO {
  @ApiProperty({ example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' })
  referenceId!: string;

  @ApiProperty({
    description: 'referenceId del usuario que paga',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  userReferenceId!: string | null;

  @ApiProperty({
    description: 'referenceId del profesional que cobra',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  professionalReferenceId!: string | null;

  @ApiProperty({
    example: 'a63b5212-db5e-4ef5-9614-726614174000',
    description: 'ID (UUID público) del servicio pagado',
  })
  serviceId!: string;

  @ApiProperty({ example: 150000 })
  amount!: number;

  @ApiPropertyOptional({
    type: TipResponseDTO,
    nullable: true,
    description:
      'Propina dejada para este pago, si existe — nunca fusionada a `totalAmount` ni a la ' +
      'comisión de la plataforma. Ver `GET/POST /payments/:id/tip`.',
  })
  tip?: TipResponseDTO | null;

  @ApiProperty({ example: 'PYG' })
  currencyCode!: string;

  @ApiProperty({ example: 4350 })
  fee!: number;

  @ApiProperty({ example: 32262 })
  tax!: number;

  @ApiProperty({ example: 186612 })
  totalAmount!: number;

  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PENDING })
  status!: PaymentStatus;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CREDIT_CARD })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ enum: PaymentProvider, example: PaymentProvider.STRIPE })
  paymentProvider!: PaymentProvider;

  @ApiProperty({ example: 'txn-uuid-abc' })
  transactionId!: string;

  @ApiPropertyOptional({ example: 'pi_stripe_123' })
  externalTransactionId?: string | null;

  @ApiPropertyOptional({ example: 'Servicio de plomería' })
  description?: string | null;

  @ApiPropertyOptional()
  paymentDetails?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  metadata?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  processedAt?: Date | null;

  @ApiPropertyOptional()
  failedAt?: Date | null;

  @ApiPropertyOptional()
  paidAt?: Date | null;

  @ApiPropertyOptional()
  failureReason?: string | null;

  @ApiPropertyOptional()
  refundDetails?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    example: 'dinelco',
    nullable: true,
    description:
      'Pasarela que procesa el cobro (null = aún sin sesión de checkout)',
  })
  gatewayProvider?: string | null;

  @ApiPropertyOptional({
    type: RefundOutcomeResponseDTO,
    description: 'Solo en la respuesta de POST /payments/:id/refund',
  })
  refund?: RefundOutcomeResponseDTO;

  @ApiProperty({
    example: 5000,
    description:
      'Comisión de plataforma en moneda (PYG). Se calcula con PlatformCommissionConfig.percentage en ' +
      'PUNTOS PORCENTUALES (5 = 5 %): 100.000 * 5 / 100 = 5.000, más fixedAmount y con min/max (DEF-BE-051).',
  })
  platformFee!: number;

  @ApiPropertyOptional({
    example: 88700,
    description:
      'Monto neto del profesional (amount - platformFee - tax, ajustado por reembolsos ' +
      'acumulados). Calculado en la respuesta (D-03) — no implica que exista un payout real ' +
      'todavía, ver I-02.',
  })
  professionalNetAmount?: number | null;

  @ApiProperty({ example: false })
  isRecurring!: boolean;

  @ApiPropertyOptional()
  recurringInterval?: string | null;

  @ApiPropertyOptional()
  nextPaymentDate?: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional()
  lastChangedAt?: Date | null;
}
