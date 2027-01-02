import { IsInt, IsOptional, Min, Max, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class GetTopRatedQueryDTO {
  @ApiPropertyOptional({
    description: 'referenceId de la categoría',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  categoryReferenceId?: string;

  @ApiPropertyOptional({
    description: 'Cantidad máxima de resultados',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}
