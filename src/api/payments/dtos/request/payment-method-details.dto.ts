import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * DEF-BE-057: `details` de un método de pago guardado. Lista cerrada de campos (el ValidationPipe
 * global usa `forbidNonWhitelisted`): solo datos NO sensibles — últimos 4 dígitos, marca y
 * vencimiento. Un PAN completo (`cardNumber`, `pan`), el CVV/CVC o cualquier otra clave se
 * rechazan con 400, y `cardLast4` exige exactamente 4 dígitos, así que tampoco entra un PAN en él.
 *
 * Un vencimiento ya pasado SÍ se acepta al guardar (el método queda guardado y `POST /payments`
 * lo rechaza con `PAYMENT_METHOD_EXPIRED`, tarea 7): solo se valida mes 1-12 y año de 4 dígitos.
 */
export class PaymentMethodDetailsDto {
  @ApiPropertyOptional({
    description: 'Últimos 4 dígitos de la tarjeta (exactamente 4 dígitos)',
    example: '4242',
  })
  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'cardLast4 debe tener exactamente 4 dígitos' })
  cardLast4?: string;

  @ApiPropertyOptional({ description: 'Marca de la tarjeta', example: 'visa' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9 _-]{2,20}$/, {
    message: 'cardBrand solo admite letras, números, espacio, _ y - (2 a 20)',
  })
  cardBrand?: string;

  @ApiPropertyOptional({ description: 'Mes de vencimiento', example: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  cardExpMonth?: number;

  @ApiPropertyOptional({
    description: 'Año de vencimiento (4 dígitos)',
    example: 2030,
  })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  cardExpYear?: number;

  @ApiPropertyOptional({ description: 'Titular de la tarjeta' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cardholderName?: string;

  @ApiPropertyOptional({ description: 'Nombre del banco' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankName?: string;

  @ApiPropertyOptional({ description: 'Tipo de cuenta', example: 'checking' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountType?: string;

  @ApiPropertyOptional({
    description: 'Últimos 4 dígitos de la cuenta (exactamente 4 dígitos)',
    example: '5678',
  })
  @IsOptional()
  @Matches(/^\d{4}$/, {
    message: 'accountLast4 debe tener exactamente 4 dígitos',
  })
  accountLast4?: string;

  @ApiPropertyOptional({ description: 'Tipo de wallet', example: 'paypal' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  walletType?: string;

  @ApiPropertyOptional({ description: 'Email del wallet' })
  @IsOptional()
  @IsEmail()
  walletEmail?: string;

  @ApiPropertyOptional({ description: 'Red crypto', example: 'ethereum' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  cryptoNetwork?: string;
}
