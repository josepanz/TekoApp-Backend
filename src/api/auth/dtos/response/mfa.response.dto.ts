import { ApiProperty } from '@nestjs/swagger';

export class MfaStatusResponseDTO {
  @ApiProperty({ example: true })
  enabled!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  enabledAt!: Date | null;

  @ApiProperty({
    example: 10,
    description: 'Códigos de recuperación sin usar.',
  })
  recoveryCodesRemaining!: number;
}

export class MfaEnrollmentResponseDTO {
  @ApiProperty({
    example: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    description: 'Secreto en base32, para cargarlo a mano.',
  })
  secret!: string;

  @ApiProperty({
    example:
      'otpauth://totp/TekoApp:user%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=TekoApp',
    description: 'URI para mostrar como QR.',
  })
  otpauthUri!: string;
}

export class MfaRecoveryCodesResponseDTO {
  @ApiProperty({
    type: [String],
    example: ['abcde-fgh23'],
    description: 'Se muestran solo en esta respuesta.',
  })
  recoveryCodes!: string[];
}
