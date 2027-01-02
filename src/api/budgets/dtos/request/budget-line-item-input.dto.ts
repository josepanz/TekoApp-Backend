import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BudgetLineItemSelectionType,
  BudgetLineItemType,
} from '@prisma/client';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class BudgetLineItemInputDTO {
  @ApiProperty({ enum: BudgetLineItemType })
  @IsEnum(BudgetLineItemType)
  itemType!: BudgetLineItemType;

  @ApiPropertyOptional({
    description: 'referenceId de MaterialCatalog — omitir si es un ítem libre',
  })
  @IsOptional()
  @IsUUID('4')
  catalogItemReferenceId?: string;

  @ApiProperty({ example: 'Cerámica esmaltada 30x30' })
  @IsString()
  @MaxLength(255)
  description!: string;

  @ApiProperty({ example: 12 })
  @IsNumber()
  @Min(0.01)
  quantity!: number;

  @ApiProperty({
    description:
      'Precio unitario — puede diferir del defaultPrice del catálogo (es solo sugerido)',
    example: 45000,
  })
  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @ApiPropertyOptional({
    enum: BudgetLineItemSelectionType,
    default: BudgetLineItemSelectionType.REQUIRED,
    description:
      'REQUIRED: siempre se hace. OPTIONAL: el cliente decide. ALTERNATIVE: el cliente elige una por alternativeGroup.',
  })
  @IsOptional()
  @IsEnum(BudgetLineItemSelectionType)
  selectionType?: BudgetLineItemSelectionType;

  @ApiPropertyOptional({
    description:
      'Obligatorio si selectionType = ALTERNATIVE (p. ej. "repuesto"); se ignora en los demás tipos.',
    example: 'repuesto',
  })
  @ValidateIf(
    (item: BudgetLineItemInputDTO) =>
      item.selectionType === BudgetLineItemSelectionType.ALTERNATIVE ||
      item.alternativeGroup !== undefined,
  )
  @IsString()
  @MaxLength(50)
  alternativeGroup?: string;
}
