import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CategoryIdParamDTO {
  @ApiProperty({
    description: 'referenceId (UUID) público de la categoría',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4')
  referenceId!: string;
}
