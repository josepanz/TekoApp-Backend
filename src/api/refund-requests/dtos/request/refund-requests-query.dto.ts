import { ApiPropertyOptional } from '@nestjs/swagger';
import { RefundRequestStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDTO } from '@common/dtos/pagination.dto';

export class RefundRequestsQueryDTO extends PaginationQueryDTO {
  @ApiPropertyOptional({ enum: RefundRequestStatus })
  @IsOptional()
  @IsEnum(RefundRequestStatus)
  status?: RefundRequestStatus;

  @ApiPropertyOptional({ description: 'referenceId del pago' })
  @IsOptional()
  @IsUUID('4')
  paymentReferenceId?: string;
}
