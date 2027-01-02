import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { ServiceIdParamDTO } from '@api/services/dtos/request/service-id.param.dto';

export class AdditionalBudgetParamsDTO extends ServiceIdParamDTO {
  @ApiProperty({ description: 'referenceId (UUID) del presupuesto adicional' })
  @IsUUID('4')
  budgetReferenceId!: string;
}
