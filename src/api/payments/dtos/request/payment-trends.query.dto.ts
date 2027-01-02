import { IsInt, IsOptional, Min, Max, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class PaymentTrendsQueryDTO {
  @ApiPropertyOptional({
    description: 'Número de días a analizar',
    example: 30,
    default: 30,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days: number = 30;

  @ApiPropertyOptional({
    description: 'Filtrar por referenceId del usuario',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  userReferenceId?: string;
}
