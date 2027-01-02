import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServiceStatus } from '@prisma/client';
import { ServiceRequestDetailResponseDTO } from './service-request-detail.response.dto';

export class ServiceUserSummaryResponseDTO {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  referenceId!: string;

  @ApiPropertyOptional({
    example: 'juan@example.com',
    description:
      'Solo en la vista completa (cliente dueño, profesional asignado, admin) y si el dueño de ' +
      'esta cuenta comparte su contacto (`shareContactInfo`). En el resto de los casos la clave ' +
      'no viaja (no `null`). Ver services-response.helper.ts.',
  })
  email?: string;

  @ApiProperty({ example: 'Juan' })
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  lastName!: string;

  @ApiPropertyOptional({
    example: '+595981234567',
    description:
      'Mismo criterio de ausencia condicional que `email` (tarea 8).',
  })
  phoneNumber?: string | null;
}

export class ServiceProfessionalSummaryResponseDTO {
  @ApiProperty({ example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901' })
  referenceId!: string;

  @ApiProperty({ type: ServiceUserSummaryResponseDTO })
  user!: ServiceUserSummaryResponseDTO;
}

export class ServiceCategorySummaryResponseDTO {
  @ApiProperty({
    description: 'referenceId de la categoría',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  referenceId!: string;

  @ApiProperty({ example: 'Plomería' })
  name!: string;

  @ApiProperty({ example: 'plomeria' })
  slug!: string;

  @ApiPropertyOptional({ example: 'wrench' })
  icon?: string | null;

  @ApiPropertyOptional({ example: '#FF5733' })
  color?: string | null;
}

export class ServiceDetailResponseDTO {
  @ApiProperty({ example: 'a63b5212-db5e-4ef5-9614-726614174000' })
  referenceId!: string;

  @ApiProperty({
    description: 'referenceId del cliente dueño del servicio',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  userReferenceId!: string;

  @ApiProperty({
    description: 'referenceId del profesional asignado (null si no hay)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nullable: true,
    type: String,
  })
  professionalReferenceId?: string | null;

  @ApiProperty({
    description: 'referenceId de la categoría',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  categoryReferenceId!: string;

  @ApiProperty({ example: 4 })
  serviceTypeId!: number;

  @ApiProperty({ example: 'Reparación de cañería' })
  title!: string;

  @ApiProperty({ example: 'Se necesita reparar una cañería rota en el baño' })
  description!: string;

  @ApiProperty({ enum: ServiceStatus, example: ServiceStatus.PENDING })
  status!: ServiceStatus;

  @ApiPropertyOptional({ example: 2.5 })
  estimatedHours?: number | null;

  @ApiPropertyOptional({ example: 2.0 })
  actualHours?: number | null;

  @ApiPropertyOptional({ example: 50000 })
  hourlyRate?: number | null;

  @ApiPropertyOptional({ example: 150000 })
  fixedPrice?: number | null;

  @ApiPropertyOptional({ example: 125000 })
  totalAmount?: number | null;

  @ApiPropertyOptional({ example: 100000 })
  finalAmount?: number | null;

  @ApiProperty({
    example: -25.2637,
    description:
      'Exacta para el cliente dueño, el profesional asignado y admin; aproximada (~200-300 m, ' +
      'misma ofuscación que `/locations`) en el marketplace. Ver `isLocationApproximate`.',
  })
  latitude!: number;

  @ApiProperty({
    example: -57.5759,
    description: 'Mismo criterio que `latitude`.',
  })
  longitude!: number;

  @ApiProperty({
    example: 'Av. España 1234, Villa Morra, Asunción',
    description:
      'Completa para el cliente dueño, el profesional asignado y admin; en el marketplace, ' +
      'reducida a barrio/ciudad (sin calle ni número).',
  })
  address!: string;

  @ApiProperty({
    example: false,
    description:
      '`true` en la vista de marketplace: `latitude`/`longitude` aproximadas y `address` reducida.',
  })
  isLocationApproximate!: boolean;

  @ApiPropertyOptional({ example: 'Tocar el timbre del primer piso' })
  additionalNotes?: string | null;

  @ApiProperty({ type: [String], example: ['https://example.com/img1.jpg'] })
  images!: string[];

  @ApiProperty({ example: false })
  isUrgent!: boolean;

  @ApiPropertyOptional()
  scheduledAt?: Date | null;

  @ApiPropertyOptional()
  startedAt?: Date | null;

  @ApiPropertyOptional()
  completedAt?: Date | null;

  @ApiPropertyOptional()
  cancelledAt?: Date | null;

  @ApiPropertyOptional({ example: 'El cliente canceló' })
  cancellationReason?: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: ServiceUserSummaryResponseDTO })
  users!: ServiceUserSummaryResponseDTO;

  @ApiPropertyOptional({ type: ServiceProfessionalSummaryResponseDTO })
  professional?: ServiceProfessionalSummaryResponseDTO | null;

  @ApiPropertyOptional({ type: ServiceCategorySummaryResponseDTO })
  category?: ServiceCategorySummaryResponseDTO | null;

  @ApiPropertyOptional({
    type: [ServiceRequestDetailResponseDTO],
    description:
      'Solo en el detalle: el cliente dueño y admin ven todas las ofertas; un profesional, solo la suya.',
  })
  requests?: ServiceRequestDetailResponseDTO[];
}
