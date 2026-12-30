import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
} from 'class-validator';

import { ExactlyOneSecondFactorConstraint } from './second-factor.validator';

export class LoginMfaDTO {
  @ApiProperty({
    example: '3q2-7wEXAMPLEtokenOpaco',
    description: 'Desafío devuelto por el login (5 minutos, un solo uso).',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @Validate(ExactlyOneSecondFactorConstraint)
  mfaToken!: string;

  @ApiPropertyOptional({
    example: '123456',
    description: 'Código TOTP. Se envía este o `recoveryCode`.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  code?: string;

  @ApiPropertyOptional({
    example: 'abcde-fgh23',
    description: 'Código de recuperación de un solo uso.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  recoveryCode?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Si se omite, vale el enviado en el login.',
  })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
