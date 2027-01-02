import { BooleanQuery } from '@common/decorators/boolean-query.decorator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ValidateNested,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';

class RoleItemDTO {
  @ApiProperty({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'referenceId del rol',
  })
  @IsUUID('4')
  referenceId!: string;
}

export class AssignRolesToUserRequestDTO {
  @ApiProperty({
    type: [RoleItemDTO],
    description:
      'Lista de roles a asignar al usuario. Se reemplazarán los roles actuales por estos.',
    example: [{ referenceId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' }],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoleItemDTO)
  roles!: RoleItemDTO[];
}

export class GetUserRoleListQueryDTO extends PaginatedRequest<GetUserRoleListQueryDTO> {
  @ApiPropertyOptional({ description: 'Estado del permiso', example: true })
  @IsBoolean()
  @BooleanQuery()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Filtro de búsqueda',
    example: 'Estandar',
  })
  @IsString()
  @IsOptional()
  @IsNotEmpty()
  search?: string;
}

export class GetUserRoleParamDTO {
  @ApiProperty({
    description: 'referenceId (UUID) del usuario',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4')
  userReferenceId!: string;
}
