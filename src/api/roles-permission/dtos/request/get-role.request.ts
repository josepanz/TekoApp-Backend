import { BooleanQuery } from '@common/decorators/boolean-query.decorator';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';

export class GetRoleListQueryDTO extends PaginatedRequest<GetRoleListQueryDTO> {
  @ApiPropertyOptional({ description: 'Estado del rol', example: true })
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

export class GetRoleParamDTO {
  @ApiProperty({
    description: 'referenceId (UUID) del rol',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4')
  referenceId!: string;
}
