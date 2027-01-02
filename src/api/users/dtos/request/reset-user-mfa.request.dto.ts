import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export const MFA_RESET_REASON_MIN_LENGTH = 10;
export const MFA_RESET_REASON_MAX_LENGTH = 500;

export class ResetUserMfaRequestDTO {
  @ApiProperty({
    minLength: MFA_RESET_REASON_MIN_LENGTH,
    maxLength: MFA_RESET_REASON_MAX_LENGTH,
    description: 'Motivo del restablecimiento; queda en la auditoría',
    example: 'Perdió el teléfono; identidad verificada por videollamada',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(MFA_RESET_REASON_MIN_LENGTH)
  @MaxLength(MFA_RESET_REASON_MAX_LENGTH)
  reason!: string;
}
