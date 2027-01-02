import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsInt,
  IsEnum,
  Min,
  IsHexColor,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryStatus } from '@prisma/client';
import { Transform, TransformFnParams } from 'class-transformer';

export class CreateCategoryDto {
  @ApiProperty({
    description: 'Nombre de la categoría',
    example: 'Plomería',
    maxLength: 100,
  })
  @Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    description: 'Slug de la categoría, autogenerado si se omite',
    example: 'plomeria',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  slug?: string;

  @ApiPropertyOptional({
    description: 'Descripción detallada',
    example: 'Servicios de reparación e instalaciones sanitarias',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Nombre del icono o clase para renderizado',
    example: 'wrench-outline',
  })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({
    description: 'Color identificador en formato hexadecimal',
    example: '#2ecc71',
  })
  @IsOptional()
  @IsHexColor()
  color?: string;

  @ApiPropertyOptional({
    description: 'Posición de ordenamiento en las consultas',
    default: 0,
    example: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({
    description: 'Estado inicial en el sistema',
    enum: CategoryStatus,
    default: CategoryStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(CategoryStatus)
  status?: CategoryStatus;

  @ApiPropertyOptional({
    description: 'Indica si es visible en los buscadores de cara al cliente',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @ApiPropertyOptional({
    description: 'Determina si exige acreditación de títulos/certificados',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  requiresVerification?: boolean;

  @ApiPropertyOptional({
    description: 'referenceId de la categoría padre si actúa como subcategoría',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsOptional()
  @IsUUID('4')
  parentCategoryReferenceId?: string;

  @ApiPropertyOptional({
    description:
      'Estructura libre JSONb para configurar parámetros dinámicos de frontera',
    example: { taxRate: 10, minFee: 50000 },
  })
  @IsOptional()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Cuántas opciones de presupuesto puede armar un profesional por propuesta en esta categoría',
    default: 3,
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxBudgetOptionsPerRequest?: number;
}
