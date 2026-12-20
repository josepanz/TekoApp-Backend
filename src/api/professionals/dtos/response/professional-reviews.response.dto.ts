import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginatedResponse } from '@common/dtos/response-with-pagination.dto';
import { PaginationResponseDTO } from '@common/dtos/pagination.dto';
import { RatingType } from '@prisma/client';

/**
 * Autor de una reseña en el perfil público: solo el nombre (DEF-BE-081). Sin email, teléfono ni id
 * interno: cualquier usuario logueado puede consultar el perfil de un profesional.
 */
export class ReviewAuthorResponseDTO {
  @ApiProperty({ example: 'Juan' })
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  lastName!: string;
}

export class ReviewSummaryResponseDTO {
  @ApiProperty({ example: 'uuid-string' })
  id!: string;

  @ApiProperty({
    example: 3,
    nullable: true,
    description:
      'null cuando la reseña es anónima y quien consulta no es el autor',
  })
  userId!: number | null;

  @ApiProperty({ example: 4.5 })
  rating!: number;

  @ApiPropertyOptional({ example: 'Excelente trabajo, muy puntual' })
  review?: string | null;

  @ApiProperty({ enum: RatingType, example: RatingType.CLIENT_TO_PROFESSIONAL })
  type!: RatingType;

  @ApiProperty({ example: false })
  isAnonymous!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: ReviewAuthorResponseDTO, nullable: true })
  user?: ReviewAuthorResponseDTO | null;
}

export class ProfessionalReviewsListResponseDTO extends PaginatedResponse<ReviewSummaryResponseDTO> {
  @ApiProperty({ type: [ReviewSummaryResponseDTO] })
  declare data: ReviewSummaryResponseDTO[];

  @ApiProperty({ type: PaginationResponseDTO })
  declare pagination: PaginationResponseDTO;
}
