import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethodDetailsDto } from './payment-method-details.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, PaymentProvider } from '@prisma/client';

export class CreatePaymentMethodRequestDTO {
  @ApiProperty({
    description: 'Nombre descriptivo del método de pago',
    example: 'Tarjeta Visa personal',
  })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Tipo de método de pago', enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  type!: PaymentMethod;

  @ApiProperty({ description: 'Proveedor de pagos', enum: PaymentProvider })
  @IsEnum(PaymentProvider)
  provider!: PaymentProvider;

  @ApiPropertyOptional({
    description: 'Establecer como método predeterminado',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({
    description:
      'Detalles NO sensibles del método: solo last4, marca y vencimiento. Un PAN completo o el CVV se rechazan con 400.',
    type: PaymentMethodDetailsDto,
    example: { cardLast4: '1234', cardBrand: 'visa' },
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentMethodDetailsDto)
  details?: PaymentMethodDetailsDto;

  @ApiPropertyOptional({
    description: 'ID externo del proveedor (token de Stripe, etc.)',
  })
  @IsOptional()
  @IsString()
  externalId?: string;
}
