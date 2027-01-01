import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class RefundRequestParamDTO {
  @ApiProperty({ description: 'referenceId (UUID) de la solicitud' })
  @IsUUID('4')
  referenceId!: string;
}

export class RefundPaymentParamDTO {
  @ApiProperty({ description: 'referenceId (UUID) del pago' })
  @IsUUID('4')
  paymentReferenceId!: string;
}
