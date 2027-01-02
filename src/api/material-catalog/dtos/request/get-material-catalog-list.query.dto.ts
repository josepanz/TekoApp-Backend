import { BooleanQuery } from '@common/decorators/boolean-query.decorator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { MaterialQualityTier } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsUUID } from 'class-validator';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';

export class GetMaterialCatalogListQueryDTO extends PaginatedRequest<GetMaterialCatalogListQueryDTO> {
  @ApiPropertyOptional({
    description: 'Filtrar por referenceId de la categoría',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  categoryReferenceId?: string;

  @ApiPropertyOptional({ description: 'Filtrar por país (id interno)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  countryId?: number;

  @ApiPropertyOptional({ enum: MaterialQualityTier })
  @IsOptional()
  @IsEnum(MaterialQualityTier)
  qualityTier?: MaterialQualityTier;

  @ApiPropertyOptional({
    description: 'Omitir = todos (activos e inactivos)',
  })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  isActive?: boolean;
}
