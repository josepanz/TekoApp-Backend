import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class DisputeReferenceParamDTO {
  @ApiProperty({ description: 'referenceId (UUID) de la disputa' })
  @IsUUID('4')
  referenceId!: string;
}

/**
 * Params de `POST /payments/:id/disputes/:referenceId/withdraw`. DEF-BE-046: el controller usaba dos
 * `@Param()` con DTOs distintos (`PaymentIdParamDTO` + `DisputeReferenceParamDTO`) y la
 * `ValidationPipe` global (`forbidNonWhitelisted`) valida cada DTO contra TODOS los params de la
 * ruta, así que cada uno rechazaba la propiedad del otro y el retiro daba siempre 400. Un único
 * DTO con ambas propiedades resuelve el conflicto.
 */
export class WithdrawDisputeParamsDTO extends DisputeReferenceParamDTO {
  @ApiProperty({ description: 'ID UUID del pago' })
  @IsUUID('4')
  id!: string;
}
