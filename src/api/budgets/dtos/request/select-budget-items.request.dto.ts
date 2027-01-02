import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';

/**
 * H-06: ítems que el cliente elige al aceptar un presupuesto — opcionales que quiere y una
 * alternativa por grupo. Los obligatorios se incluyen siempre. El total lo calcula el servidor.
 */
export class SelectBudgetItemsRequestDTO {
  @ApiPropertyOptional({
    type: [String],
    description:
      'referenceId de los ítems opcionales y alternativos elegidos. Puede omitirse solo si el presupuesto no tiene alternativas.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  selectedItemReferenceIds?: string[];
}
