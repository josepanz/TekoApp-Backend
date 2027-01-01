import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PaymentRefundRefParamDTO {
  @ApiProperty({ description: 'referenceId del pago' })
  @IsUUID('4')
  id!: string;

  @ApiProperty({ description: 'referenceId de la transacción de reembolso' })
  @IsUUID('4')
  refundId!: string;
}
