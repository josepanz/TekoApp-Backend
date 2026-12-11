import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ConfirmManualRefundRequestDTO {
  @ApiProperty({
    description:
      'Motivo/constancia de la confirmación (ej. comprobante de la transferencia). Obligatorio para auditoría.',
    example: 'Transferencia BNF 123456 enviada al cliente',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  note!: string;
}
