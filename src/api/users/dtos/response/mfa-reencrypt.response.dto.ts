import { ApiProperty } from '@nestjs/swagger';

export class MfaReencryptResponseDTO {
  @ApiProperty() scanned!: number;
  @ApiProperty() reencrypted!: number;
  @ApiProperty({
    description: 'Secretos que ninguna clave configurada puede descifrar',
  })
  failed!: number;
  @ApiProperty({
    description:
      'Cuentas con códigos de recuperación sin usar que dependen de una clave anterior',
  })
  staleRecoveryCodeAccounts!: number;
}
