import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

/** El idioma se identifica por su código ISO 639-1 (con región opcional), nunca por el id interno. */
export class LanguageIdParamDTO {
  @ApiProperty({ description: 'Código del idioma', example: 'es' })
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/)
  code!: string;
}
