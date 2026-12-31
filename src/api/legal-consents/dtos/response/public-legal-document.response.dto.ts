import { ApiProperty } from '@nestjs/swagger';
import { LegalDocumentType } from '@prisma/client';

/** Vista pública de la versión vigente: sin ids internos ni datos de auditoría. */
export class PublicLegalDocumentResponseDTO {
  @ApiProperty({ enum: LegalDocumentType })
  documentType!: LegalDocumentType;

  @ApiProperty()
  version!: string;

  @ApiProperty()
  contentUrl!: string;

  @ApiProperty()
  publishedAt!: Date;
}
