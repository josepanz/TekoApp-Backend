import { ApiProperty } from '@nestjs/swagger';
import { RatingType } from '@prisma/client';

export class RatingDetailResponseDTO {
  @ApiProperty({
    description: 'ID único (UUID público) de la calificación',
    example: 'a63b5212-db5e-4ef5-9614-726614174000',
  })
  referenceId!: string;

  @ApiProperty({
    description:
      'referenceId del usuario involucrado (autor si type=CLIENT_TO_PROFESSIONAL, calificado ' +
      'si type=PROFESSIONAL_TO_CLIENT). null cuando isAnonymous=true y quien consulta no es el ' +
      'autor ni tiene permiso de auditoría — nunca null para admin/staff.',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  userReferenceId!: string | null;

  @ApiProperty({
    description:
      'Nombre completo del usuario de `userReferenceId` ("Nombre Apellido"). Mismo criterio de ' +
      'anonimato que `userReferenceId`: null cuando `userReferenceId` es null (nunca se filtra la identidad por ' +
      'esta vía aunque el id esté oculto). Tarea 9, platform-hardening-2026-09 — reemplaza el ' +
      'id crudo que las tablas admin de Web mostraban ("Anónimo" era un parche de UI).',
    example: 'Juan Pérez',
    nullable: true,
  })
  userName!: string | null;

  @ApiProperty({
    description:
      'referenceId del profesional involucrado (calificado si type=CLIENT_TO_PROFESSIONAL, ' +
      'autor si type=PROFESSIONAL_TO_CLIENT). null cuando isAnonymous=true y quien consulta ' +
      'no es el autor ni tiene permiso de auditoría — nunca null para admin/staff.',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  professionalReferenceId!: string | null;

  @ApiProperty({
    description:
      'Nombre completo del profesional de `professionalReferenceId` ("Nombre Apellido"). Mismo ' +
      'criterio de anonimato que `professionalReferenceId`. Tarea 9, platform-hardening-2026-09.',
    example: 'Ana Gómez',
    nullable: true,
  })
  professionalName!: string | null;

  @ApiProperty({
    description: 'ID de la solicitud de servicio asociada',
    example: 'b72c6323-ec6f-5fg6-a725-837725285111',
    nullable: true,
  })
  serviceId!: string | null;

  @ApiProperty({
    description: 'Tipo de calificación',
    enum: RatingType,
    example: RatingType.CLIENT_TO_PROFESSIONAL,
  })
  type!: RatingType;

  @ApiProperty({ description: 'Calificación general (1-5)', example: 4.5 })
  rating!: number;

  @ApiProperty({
    description: 'Comentario de la calificación',
    example: 'Excelente trabajo',
    nullable: true,
  })
  review!: string | null;

  @ApiProperty({ description: 'Criterios de calificación', nullable: true })
  criteria!: Record<string, number> | null;

  @ApiProperty({ description: 'Si la calificación es anónima', example: false })
  isAnonymous!: boolean;

  @ApiProperty({
    description: 'Si la calificación fue reportada',
    example: false,
  })
  isReported!: boolean;

  @ApiProperty({ description: 'Motivo del reporte', nullable: true })
  reportReason!: string | null;

  @ApiProperty({ description: 'Si la calificación está activa', example: true })
  isActive!: boolean;

  @ApiProperty({ description: 'Fecha de creación' })
  createdAt!: Date;

  @ApiProperty({ description: 'Creado por (userId)', nullable: true })
  createdBy!: string | null;
}
