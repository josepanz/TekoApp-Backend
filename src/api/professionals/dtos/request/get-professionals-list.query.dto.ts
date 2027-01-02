import { BooleanQuery } from '@common/decorators/boolean-query.decorator';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  IsUUID,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';

export class GetProfessionalsListQueryDTO extends PaginatedRequest<GetProfessionalsListQueryDTO> {
  @ApiPropertyOptional({
    description: 'referenceId de la categoría',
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

  @ApiPropertyOptional({ description: 'Radio de búsqueda en km', example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  radius?: number;

  @ApiPropertyOptional({
    description: 'Calificación mínima (0-5)',
    example: 4.0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({ description: 'Tarifa máxima por hora', example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({
    description: 'Filtrar solo disponibles',
    example: true,
  })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    description:
      'Buscar por nombre o apellido del profesional (parcial, insensible a mayúsculas)',
    example: 'Juan',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
