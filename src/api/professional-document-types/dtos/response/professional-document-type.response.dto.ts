import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentCategory } from '@prisma/client';

export class ProfessionalDocumentTypeResponseDTO {
  @ApiProperty()
  referenceId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  description!: string | null;

  @ApiProperty({ enum: DocumentCategory })
  category!: DocumentCategory;

  @ApiPropertyOptional()
  countryId!: number | null;

  @ApiProperty({
    description: 'referenceId de la categoría profesional (null = todas)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  professionalCategoryReferenceId!: string | null;

  @ApiProperty()
  isRequired!: boolean;

  @ApiPropertyOptional({ description: 'null = no vence' })
  validityDays!: number | null;

  @ApiProperty()
  requiresStaffReview!: boolean;

  @ApiProperty()
  isVisibleToClient!: boolean;

  @ApiProperty()
  sortOrder!: number;

  @ApiProperty()
  isActive!: boolean;
}
