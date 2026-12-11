import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class GatewayProviderParamDTO {
  @ApiProperty({ example: 'dinelco', description: 'dinelco | fake' })
  @Matches(/^[a-z]{2,20}$/)
  provider!: string;
}
