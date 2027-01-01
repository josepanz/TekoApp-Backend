import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ReconcileQueryDTO {
  @ApiPropertyOptional({
    description: 'Antigüedad mínima en minutos (default 15; 0 = todos)',
    example: 15,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10080)
  olderThanMinutes?: number;

  @ApiPropertyOptional({
    description: 'Máximo de pagos a revisar (default 50)',
    example: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
