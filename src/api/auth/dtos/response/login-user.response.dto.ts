import { ApiProperty } from '@nestjs/swagger';

export class LoginUserResponseDTO {
  @ApiProperty({
    example: true,
    description: 'Indica si el login fue exitoso.',
  })
  login?: boolean;

  @ApiProperty({
    example: true,
    description:
      'Solo presente si la cuenta tiene MFA: no hay sesión todavía (`login` y `accessToken` ausentes) y hay que completar con `POST /auth/login/mfa`.',
    required: false,
  })
  mfaRequired?: boolean;

  @ApiProperty({
    description:
      'Desafío para `POST /auth/login/mfa`, junto con `mfaRequired`.',
    required: false,
  })
  mfaToken?: string;

  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Token de acceso JWT.',
    required: false,
  })
  accessToken?: string | null;

  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Token de refresco JWT.',
    required: false,
  })
  refreshToken?: string;
}
