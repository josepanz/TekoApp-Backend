import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MaterialQualityTier } from '@prisma/client';

export class MaterialCatalogItemResponseDTO {
  @ApiProperty({ description: 'referenceId (UUID) público' })
  referenceId!: string;

  @ApiProperty({
    description: 'referenceId de la categoría',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  categoryReferenceId!: string;

  @ApiPropertyOptional({ description: 'País — null si aplica a todos' })
  countryId!: number | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  unit!: string;

  @ApiProperty({ enum: MaterialQualityTier })
  qualityTier!: MaterialQualityTier;

  @ApiProperty({ description: 'Precio sugerido, no regulado' })
  defaultPrice!: number;

  @ApiProperty()
  isActive!: boolean;
}
