import { ApiProperty } from '@nestjs/swagger';

export class TaxConfigResponseDTO {
  @ApiProperty({
    example: false,
    description:
      'Placeholder técnico hasta contar con asesoría fiscal real por país — false por default ' +
      '(ver openspec/decisions.md, backlog post-Fase 0004 punto 5).',
  })
  isEnabled!: boolean;

  @ApiProperty({
    example: 'Sin configurar',
    description: 'Nombre descriptivo del impuesto (ej. "IVA Paraguay").',
  })
  name!: string;

  @ApiProperty({
    example: 10,
    description:
      'Tasa en PUNTOS PORCENTUALES (10 = 10 %, 0.5 = 0,5 %), misma convención que la comisión de ' +
      'plataforma y los fees del proveedor (DEF-BE-051). No es una fracción.',
  })
  rate!: number;
}
