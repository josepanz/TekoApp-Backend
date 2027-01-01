import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePasswordDTO {
  @ApiPropertyOptional({
    example: 'usuario@example.com',
    description:
      'Opcional: el usuario sale del link. Si se envía, debe ser el del link.',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({
    example: 'encryptedPasswordString',
    description: 'Contraseña encriptada',
  })
  @IsString()
  @IsNotEmpty()
  encryptedPassword!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Token de verificación enviado por email',
  })
  @IsString()
  @IsNotEmpty()
  token!: string;
}
