import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '@prisma/client';

export class PaymentListQueryDTO {
  @ApiPropertyOptional({
    description: 'Filtrar por referenceId del usuario',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  userReferenceId?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por referenceId del profesional',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  professionalReferenceId?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por estado del pago',
    enum: PaymentStatus,
  })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;
}
