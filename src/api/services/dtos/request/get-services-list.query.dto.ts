import {
  IsEnum,
  IsNumber,
  IsOptional,
  Min,
  Max,
  IsUUID,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ServiceStatus } from '@prisma/client';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';

export class GetServicesListQueryDTO extends PaginatedRequest<GetServicesListQueryDTO> {
  @ApiPropertyOptional({
    description: 'Filtrar por estado',
    enum: ServiceStatus,
  })
  @IsOptional()
  @IsEnum(ServiceStatus)
  status?: ServiceStatus;

  @ApiPropertyOptional({
    description: 'Filtrar por referenceId de la categoría',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  categoryReferenceId?: string;

  @ApiPropertyOptional({
    description: 'Latitud para filtro geográfico',
    example: -25.2637,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({
    description: 'Longitud para filtro geográfico',
    example: -57.5759,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ description: 'Radio en km', example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  radius?: number;
}
