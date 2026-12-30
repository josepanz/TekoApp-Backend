import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString } from 'class-validator';

export class PasswordResponseDTO {
  @ApiProperty({ description: 'Indica si la operación fue exitosa' })
  @IsBoolean()
  success!: boolean;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado de la operación',
  })
  @IsString()
  message!: string;
}

export class PasswordOnlyMessageResponseDTO {
  @ApiProperty({
    description: 'Mensaje descriptivo del resultado de la operación',
  })
  @IsString()
  message!: string;
}

export class AccountEmailAcceptedResponseDTO {
  @ApiProperty({
    example: true,
    description:
      'El pedido se aceptó. No indica que exista una cuenta ni que se haya enviado un correo.',
  })
  accepted!: boolean;

  @ApiProperty({ description: 'Texto para mostrar, igual en todos los casos' })
  message!: string;
}

export class RefreshTokenResponseDTO {
  @ApiProperty({
    description: 'Mensaje descriptivo del resultado de la operación',
  })
  @IsString()
  message!: string;

  @ApiProperty({ description: 'Token de acceso actualizado' })
  @IsString()
  accessToken!: string;
}
