import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateProfessionalRequestDTO {
  @ApiProperty({
    description: 'referenceId de la categoría',
    example: '8b0f5c1e-2a3d-4f6b-9c7e-1d2a3b4c5d6e',
  })
  @IsUUID('4')
  categoryReferenceId!: string;

  @ApiProperty({
    description: 'Descripción del perfil profesional',
    example: 'Electricista con 10 años de experiencia',
  })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ description: 'Tarifa por hora', example: 50.0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  hourlyRate!: number;

  @ApiPropertyOptional({
    description: 'Tarifa fija por servicio',
    example: 200.0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  fixedRate?: number;

  @ApiPropertyOptional({
    description: 'Habilidades del profesional',
    example: ['electricidad', 'iluminación'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({
    description: 'Certificaciones',
    example: ['IRAM 2020'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  certifications?: string[];

  @ApiPropertyOptional({ description: 'Años de experiencia', example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  yearsOfExperience?: number;
}
