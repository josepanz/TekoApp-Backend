import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdditionalBudgetStatus, BudgetOptionKind } from '@prisma/client';
import { BudgetLineItemResponseDTO } from './budget-line-item.response.dto';

export class BudgetOptionResponseDTO {
  @ApiProperty({ description: 'referenceId (UUID) público' })
  referenceId!: string;

  @ApiProperty()
  label!: string;

  @ApiPropertyOptional()
  description!: string | null;

  @ApiProperty({
    description:
      'Total de la selección vigente (ítems con isSelected), recalculado server-side. Antes de aceptar: obligatorios + primera alternativa de cada grupo.',
  })
  totalPrice!: number;

  @ApiProperty({
    description:
      'Total mínimo posible (sin opcionales, alternativa más barata)',
  })
  minTotalPrice!: number;

  @ApiProperty({
    description:
      'Total máximo posible (todos los opcionales, alternativa más cara)',
  })
  maxTotalPrice!: number;

  @ApiProperty({ enum: BudgetOptionKind })
  kind!: BudgetOptionKind;

  @ApiPropertyOptional({
    enum: AdditionalBudgetStatus,
    description: 'Solo en presupuestos adicionales (kind = ADDITIONAL)',
  })
  additionalStatus!: AdditionalBudgetStatus | null;

  @ApiPropertyOptional()
  estimatedHours!: number | null;

  @ApiProperty()
  isSelected!: boolean;

  @ApiProperty({ type: [BudgetLineItemResponseDTO] })
  lineItems!: BudgetLineItemResponseDTO[];
}
