import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
} from 'class-validator';

import { ExactlyOneSecondFactorConstraint } from './second-factor.validator';

export class EnrollMfaRequestDTO {
  @ApiProperty({
    description:
      'Igual que `encryptedPassword` del login: RSA-OAEP de `{ password, nonce }`.',
    format: 'password',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;
}

export class ConfirmMfaRequestDTO {
  @ApiProperty({ example: '123456', description: 'Código TOTP vigente.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  code!: string;
}

export class RegenerateRecoveryCodesRequestDTO extends ConfirmMfaRequestDTO {}

export class DisableMfaRequestDTO {
  @ApiProperty({
    description:
      'Igual que `encryptedPassword` del login: RSA-OAEP de `{ password, nonce }`.',
    format: 'password',
  })
  @IsString()
  @IsNotEmpty()
  @Validate(ExactlyOneSecondFactorConstraint)
  password!: string;

  @ApiPropertyOptional({
    example: '123456',
    description: 'Código TOTP. Se envía este o `recoveryCode`.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  code?: string;

  @ApiPropertyOptional({ example: 'abcde-fgh23' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  recoveryCode?: string;
}
