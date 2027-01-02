import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class GetSubcategoriesParamDTO {
  @ApiProperty({
    description: 'referenceId (UUID) de la categoría padre',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4')
  parentReferenceId!: string;
}
