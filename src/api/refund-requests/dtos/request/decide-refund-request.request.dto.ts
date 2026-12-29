import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
  trimText,
} from './create-refund-request.request.dto';

export class DecideRefundRequestDTO {
  @ApiProperty({
    description: 'Motivo de la decisión; el usuario lo ve',
    minLength: REASON_MIN_LENGTH,
    maxLength: REASON_MAX_LENGTH,
  })
  @Transform(trimText)
  @IsString()
  @MinLength(REASON_MIN_LENGTH)
  @MaxLength(REASON_MAX_LENGTH)
  decisionReason!: string;
}
