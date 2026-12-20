import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';

export class DeletionRequestResponseDTO {
  @ApiProperty({ enum: UserStatus, example: UserStatus.PENDING_DELETION })
  status!: UserStatus;

  @ApiProperty()
  deletionRequestedAt!: Date;

  @ApiProperty({
    description:
      'Fecha en la que se anonimizará la cuenta si no se cancela antes. En una cuenta sin ' +
      'verificar (status DELETED) el borrado es inmediato y coincide con deletionRequestedAt.',
  })
  deletionScheduledAt!: Date;
}
