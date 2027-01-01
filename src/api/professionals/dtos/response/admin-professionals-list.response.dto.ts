import { ApiProperty } from '@nestjs/swagger';
import { ProfessionalStatus } from '@prisma/client';
import { PaginationResponseDTO } from '@common/dtos/pagination.dto';

export class AdminProfessionalListItemDTO {
  @ApiProperty({ example: 10 })
  id!: number;

  @ApiProperty({ format: 'uuid' })
  referenceId!: string;

  @ApiProperty({ format: 'uuid' })
  userReferenceId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ type: String, nullable: true })
  documentNumber!: string | null;

  @ApiProperty({ enum: ProfessionalStatus })
  status!: ProfessionalStatus;

  @ApiProperty()
  categoryName!: string;

  @ApiProperty({ description: 'Falso mientras está suspendido o dado de baja' })
  isActive!: boolean;

  @ApiProperty()
  createdAt!: Date;
}

export class AdminProfessionalsListResponseDTO {
  @ApiProperty({ type: [AdminProfessionalListItemDTO] })
  data!: AdminProfessionalListItemDTO[];

  @ApiProperty({ type: PaginationResponseDTO })
  pagination!: PaginationResponseDTO;
}
