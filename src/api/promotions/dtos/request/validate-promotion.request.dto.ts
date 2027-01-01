import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ValidatePromotionRequestDTO {
  @ApiProperty({ description: 'Código de la promoción', example: 'PROMO2025' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({
    description: 'Monto del servicio a aplicar la promoción',
    example: 150.0,
  })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  serviceAmount!: number;

  @ApiPropertyOptional({
    description:
      'referenceId del servicio al que se aplicaría. Obligatorio si la promoción restringe categorías o servicios (DEF-BE-049).',
    example: 'a63b5212-db5e-4ef5-9614-726614174000',
  })
  @IsOptional()
  @IsString()
  serviceId?: string;
}
