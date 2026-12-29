import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReceivedPaymentParamDTO {
  @ApiProperty({ description: 'referenceId del pago cobrado' })
  @IsUUID('4')
  referenceId!: string;
}
