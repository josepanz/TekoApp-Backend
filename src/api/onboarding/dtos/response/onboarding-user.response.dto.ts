import { ApiProperty } from '@nestjs/swagger';

export class OnboardingUserResponseDTO {
  @ApiProperty({
    example: true,
    description:
      'El registro se aceptó. No indica si el correo ya tenía una cuenta.',
  })
  accepted!: boolean;

  @ApiProperty({ example: 'Te enviamos un correo para continuar.' })
  message!: string;
}
