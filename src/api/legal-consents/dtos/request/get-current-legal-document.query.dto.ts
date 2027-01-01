import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LegalDocumentType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, Matches } from 'class-validator';

/** Tipos legibles sin sesión; el resto del catálogo exige usuario autenticado. */
export const PUBLIC_LEGAL_DOCUMENT_TYPES = [
  LegalDocumentType.PRIVACY_POLICY,
  LegalDocumentType.TERMS_OF_SERVICE,
] as const;

export class GetCurrentLegalDocumentQueryDTO {
  @ApiProperty({ enum: PUBLIC_LEGAL_DOCUMENT_TYPES })
  @IsIn(PUBLIC_LEGAL_DOCUMENT_TYPES)
  type!: LegalDocumentType;

  @ApiPropertyOptional({ description: 'País ISO 3166-1 alfa-2, ej. PY' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/)
  country?: string;
}
