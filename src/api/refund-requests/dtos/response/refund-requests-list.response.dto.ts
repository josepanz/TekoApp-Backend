import { ApiProperty } from '@nestjs/swagger';
import { PaginatedResponse } from '@common/dtos/response-with-pagination.dto';
import { PaginationResponseDTO } from '@common/dtos/pagination.dto';
import {
  AdminRefundRequestResponseDTO,
  RefundRequestResponseDTO,
} from './refund-request.response.dto';

export class RefundRequestsListResponseDTO extends PaginatedResponse<RefundRequestResponseDTO> {
  @ApiProperty({ type: [RefundRequestResponseDTO] })
  declare data: RefundRequestResponseDTO[];

  @ApiProperty()
  declare pagination: PaginationResponseDTO;
}

export class AdminRefundRequestsListResponseDTO extends PaginatedResponse<AdminRefundRequestResponseDTO> {
  @ApiProperty({ type: [AdminRefundRequestResponseDTO] })
  declare data: AdminRefundRequestResponseDTO[];

  @ApiProperty()
  declare pagination: PaginationResponseDTO;
}
