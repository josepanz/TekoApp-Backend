import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProfessionalStatus } from '@prisma/client';

/**
 * Usuario dueño del perfil, con lista cerrada de campos (S2-API3). Nunca viajan el documento, el
 * estado de la cuenta, fechas internas ni la PK de `Users`.
 */
export class UserSummaryResponseDTO {
  @ApiProperty({ example: 'c3d4e5f6-a7b8-9012-cdef-123456789012' })
  referenceId!: string;

  @ApiProperty({ example: 'Juan' })
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  lastName!: string;

  @ApiPropertyOptional({
    example: 'https://bucket.s3.amazonaws.com/avatars/...',
    description:
      'URL presignada de la foto de perfil (expira), o `null` sin foto.',
    nullable: true,
    type: String,
  })
  avatarUrl?: string | null;

  @ApiPropertyOptional({
    example: 'juan@example.com',
    description:
      'Solo para el propio profesional, gestión y un cliente con un servicio en curso con él ' +
      '(en ese caso, si el profesional comparte su contacto). En el resto de las vistas la clave ' +
      'no viaja.',
  })
  email?: string;

  @ApiPropertyOptional({
    example: '+595981234567',
    description: 'Mismo criterio que `email`.',
    nullable: true,
    type: String,
  })
  phoneNumber?: string | null;
}

export class CategorySummaryResponseDTO {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Plomería' })
  name!: string;

  @ApiProperty({ example: 'plomeria' })
  slug!: string;

  @ApiPropertyOptional({ example: 'wrench' })
  icon?: string | null;

  @ApiPropertyOptional({ example: '#FF5733' })
  color?: string | null;
}

export class ProfessionalDetailResponseDTO {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  referenceId!: string;

  @ApiProperty({ example: 2 })
  categoryId!: number;

  @ApiProperty({ example: 'Plomero con 10 años de experiencia' })
  description!: string;

  @ApiProperty({ example: 50000 })
  hourlyRate!: number;

  @ApiPropertyOptional({ example: 200000 })
  fixedRate?: number | null;

  @ApiProperty({ example: ['plomería', 'gasfitería'] })
  skills!: string[];

  @ApiProperty({ example: ['Certificado SENAI'] })
  certifications!: string[];

  @ApiProperty({ example: 10 })
  yearsOfExperience!: number;

  @ApiProperty({
    enum: ProfessionalStatus,
    example: ProfessionalStatus.APPROVED,
  })
  status!: ProfessionalStatus;

  @ApiProperty({ example: true })
  isAvailable!: boolean;

  @ApiProperty({ example: false })
  isOnline!: boolean;

  @ApiProperty({
    example: 'VERIFIED',
    enum: ['UNVERIFIED', 'VERIFIED', 'REJECTED'],
  })
  verificationStatus!: string;

  @ApiProperty({
    example: true,
    description:
      'Derivado automáticamente: todos los documentos obligatorios (antecedentes/habilitación) ' +
      'están aprobados y sin vencer. Distinto de verificationStatus (aprobación manual de staff ' +
      'sobre la cuenta) — ver openspec/specs/professional-documents.md.',
  })
  requiredDocumentsVerified!: boolean;

  @ApiPropertyOptional({
    example: -25.2637,
    description:
      'Exacta solo para el propio profesional, un admin o un cliente con un servicio en curso ' +
      'con él; en el resto, aproximada (misma ofuscación que `/locations`). Ver ' +
      '`isLocationApproximate`.',
    nullable: true,
    type: Number,
  })
  currentLatitude?: number | null;

  @ApiPropertyOptional({
    example: -57.5759,
    description: 'Mismo criterio que `currentLatitude`.',
    nullable: true,
    type: Number,
  })
  currentLongitude?: number | null;

  @ApiProperty({
    example: true,
    description:
      '`true` cuando `currentLatitude`/`currentLongitude` son aproximadas (~200-300 m).',
  })
  isLocationApproximate!: boolean;

  @ApiPropertyOptional()
  lastLocationUpdate?: Date | null;

  @ApiProperty({ example: 42 })
  totalServices!: number;

  @ApiProperty({ example: 4.8 })
  averageRating!: number;

  @ApiProperty({ example: 35 })
  totalRatings!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({
    example: true,
    description: 'Solo para el propio profesional y gestión.',
  })
  isActive?: boolean;

  @ApiPropertyOptional({
    example: 'Documentación ilegible',
    description:
      'Motivo de la última transición de estado (suspensión, rechazo, reactivación). Solo para ' +
      'el propio profesional y gestión.',
    nullable: true,
    type: String,
  })
  changedReason?: string | null;

  @ApiProperty({ type: UserSummaryResponseDTO })
  user!: UserSummaryResponseDTO;

  @ApiProperty({ type: CategorySummaryResponseDTO })
  category!: CategorySummaryResponseDTO;
}
