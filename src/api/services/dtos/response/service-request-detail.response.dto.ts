import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RequestStatus } from '@prisma/client';

export class ServiceRequestProfessionalUserResponseDTO {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  referenceId!: string;

  @ApiProperty({ example: 'Juan' })
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  lastName!: string;
}

export class ServiceRequestProfessionalResponseDTO {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  referenceId!: string;

  @ApiPropertyOptional({
    type: ServiceRequestProfessionalUserResponseDTO,
    description:
      'Nombre del profesional que oferta (DEF-BE-054). Sin email ni teléfono.',
  })
  user?: ServiceRequestProfessionalUserResponseDTO;
}

export class ServiceRequestDetailResponseDTO {
  @ApiProperty({ example: 'b72c6323-ec6f-5fg6-a725-837725285111' })
  referenceId!: string;

  @ApiProperty({ example: 'a63b5212-db5e-4ef5-9614-726614174000' })
  serviceId!: string;

  @ApiProperty({
    description: 'referenceId del profesional que oferta',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  professionalReferenceId!: string;

  @ApiProperty({ enum: RequestStatus, example: RequestStatus.PENDING })
  status!: RequestStatus;

  @ApiPropertyOptional({ example: 120000 })
  proposedPrice?: number | null;

  @ApiPropertyOptional({ example: 3.0 })
  proposedHours?: number | null;

  @ApiPropertyOptional({ example: 'Puedo atenderle esta tarde' })
  message?: string | null;

  @ApiPropertyOptional({
    type: ServiceRequestProfessionalResponseDTO,
    description: 'Profesional autor de la oferta (solo en el listado).',
  })
  professional?: ServiceRequestProfessionalResponseDTO;

  @ApiProperty()
  createdAt!: Date;
}

export class ServiceRequestsListResponseDTO {
  @ApiProperty({
    description: 'Lista de solicitudes del servicio',
    type: [ServiceRequestDetailResponseDTO],
  })
  data!: ServiceRequestDetailResponseDTO[];
}
