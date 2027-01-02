import { BooleanQuery } from '@common/decorators/boolean-query.decorator';
import { PaginatedRequest } from '@common/dtos/request-with-pagination.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsNotEmpty } from 'class-validator';

export class GetPermissionListQueryDTO extends PaginatedRequest<GetPermissionListQueryDTO> {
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
