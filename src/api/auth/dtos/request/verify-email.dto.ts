import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerifyEmailDTO {
  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Valor del parámetro `token` del link de verificación.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  token!: string;
}
