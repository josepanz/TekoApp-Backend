import { ApiProperty } from '@nestjs/swagger';

export class CaptchaActionsDTO {
  @ApiProperty({ example: 'login' })
  login!: string;

  @ApiProperty({ example: 'register' })
  register!: string;

  @ApiProperty({ example: 'reset' })
  reset!: string;

  @ApiProperty({ example: 'email' })
  email!: string;
}

export class CaptchaConfigResponseDTO {
  @ApiProperty({ enum: ['off', 'shadow', 'enforce'] })
  mode!: 'off' | 'shadow' | 'enforce';

  @ApiProperty({ type: String, nullable: true })
  siteKey!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'URL base del emisor del captcha.',
  })
  issuer!: string | null;

  @ApiProperty({
    type: CaptchaActionsDTO,
    description: 'Acción con la que pedir el token en cada formulario.',
  })
  actions!: CaptchaActionsDTO;
}
