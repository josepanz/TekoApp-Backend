import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

/** El país se identifica por su código ISO alfa-2, nunca por el id interno. */
export class CountryIdParamDTO {
  @ApiProperty({ description: 'Código ISO 3166-1 alfa-2', example: 'PY' })
  @Matches(/^[A-Za-z]{2}$/)
  iso2!: string;
}
