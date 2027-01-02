import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
  IsUUID,
} from 'class-validator';
import { UserStatus } from '@prisma/client';

export class EditContextUserDTO {
  @ApiProperty({ example: 'John' })
  @IsString()
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  lastName!: string;

  @ApiProperty({ example: 'user@example.com' })
  @IsString()
  email!: string;

  @ApiPropertyOptional({ example: '4.123.456' })
  @IsString()
  @IsOptional()
  documentNumber?: string;

  @ApiProperty({ enum: UserStatus, example: UserStatus.ACTIVE })
  @IsEnum(UserStatus)
  status!: UserStatus;

  @ApiProperty({ example: false })
  @IsBoolean()
  isEmployee!: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  isLdap!: boolean;

  @ApiPropertyOptional({ example: 'Corrección de datos' })
  @IsString()
  @IsOptional()
  changedReason?: string;
}

export class EditContextAccessDTO {
  @ApiProperty({ example: 1 })
  level!: number;

  @ApiProperty({ type: [String], example: ['1', '2'] })
  @IsArray()
  @IsString({ each: true })
  branchCodes!: string[];
}

export class UpdateEditContextRequestDTO {
  @ApiPropertyOptional({ type: EditContextUserDTO })
  @IsOptional()
  @ValidateNested()
  @Type(() => EditContextUserDTO)
  user?: EditContextUserDTO;

  @ApiPropertyOptional({
    type: [String],
    description: 'referenceId de los roles a asignar (hoy se admite uno solo)',
    example: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890'],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  roleReferenceIds?: string[];

  @ApiPropertyOptional({ type: EditContextAccessDTO })
  @IsOptional()
  @ValidateNested()
  @Type(() => EditContextAccessDTO)
  access?: EditContextAccessDTO;
}
