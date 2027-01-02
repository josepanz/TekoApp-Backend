import { ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentCategory } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class GetProfessionalDocumentTypesListQueryDTO {
  @ApiPropertyOptional({
    description:
      'Filtrar por país — hoy siempre devuelve solo catálogo global (countryId null)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  countryId?: number;

  @ApiPropertyOptional({
    description: 'Filtrar por referenceId de la categoría profesional',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  professionalCategoryReferenceId?: string;

  @ApiPropertyOptional({ enum: DocumentCategory })
  @IsOptional()
  @IsEnum(DocumentCategory)
  category?: DocumentCategory;
}
