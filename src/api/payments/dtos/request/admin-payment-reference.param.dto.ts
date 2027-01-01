import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AdminPaymentReferenceParamDTO {
  @ApiProperty({ format: 'uuid', description: 'referenceId del pago' })
  @IsUUID()
  referenceId!: string;
}
