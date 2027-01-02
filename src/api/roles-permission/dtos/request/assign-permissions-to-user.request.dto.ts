import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

/** Los permisos se identifican por su `name` único; no tienen `referenceId`. */
class PermissionItemDTO {
  @ApiProperty({
    example: 'reports:export',
    description: 'Nombre único del permiso',
  })
  @IsString()
  @IsNotEmpty()
  name!: string;
}

export class AssignPermissionsToUserRequestDTO {
  @ApiProperty({
    type: [PermissionItemDTO],
    description: 'Lista de permisos directos a asignar al usuario',
    example: [{ name: 'reports:export' }, { name: 'analytics:read' }],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionItemDTO)
  permissions!: PermissionItemDTO[];
}
