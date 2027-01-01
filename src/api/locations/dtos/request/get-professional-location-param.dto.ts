import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetProfessionalLocationParamDTO {
  @ApiProperty({
    description: 'referenceId (UUID) del profesional',
    example: '3f2b8a54-6c1d-4e0a-9d7b-1a2b3c4d5e6f',
  })
  @IsUUID('4', {
    message: 'El identificador del profesional debe ser un UUID',
  })
  readonly professionalReferenceId!: string;
}
