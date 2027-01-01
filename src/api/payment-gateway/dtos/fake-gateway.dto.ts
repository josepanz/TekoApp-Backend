import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

/** Query (GET) o body urlencoded (POST) de la página embed: el integrityToken llega en `JWT`. */
export class FakeEmbedDTO {
  @ApiPropertyOptional({ description: 'integrityToken de la sesión fake' })
  @IsOptional()
  @IsString()
  JWT?: string;
}

export class FakeSessionParamDTO {
  @ApiProperty({ example: 'fake_5c2b...' })
  @IsString()
  sessionId!: string;
}

export class FakeDecisionDTO {
  @ApiProperty({ description: 'integrityToken de la sesión' })
  @IsString()
  token!: string;

  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description:
      'Solo tests: monto que la pasarela falsa informa (para simular un callback con monto distinto)',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reportedAmount?: number;
}
