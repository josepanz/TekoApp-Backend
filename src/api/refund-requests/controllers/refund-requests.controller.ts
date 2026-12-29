import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RefundRequestsService } from '../services/refund-requests.service';
import {
  CreateRefundRequestDTO,
  RefundPaymentParamDTO,
  RefundRequestParamDTO,
  RefundRequestsQueryDTO,
} from '../dtos/request';
import {
  RefundRequestResponseDTO,
  RefundRequestsListResponseDTO,
} from '../dtos/response';
import {
  ApiCancelRefundRequest,
  ApiCreateRefundRequest,
  ApiListMyRefundRequests,
} from '../docs/refund-requests.docs';

@ApiTags('Solicitudes de reembolso')
@Controller()
@UseGuards(JwtAuthGuard)
export class RefundRequestsController {
  constructor(private readonly service: RefundRequestsService) {}

  @Post('payments/:paymentReferenceId/refund-requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateRefundRequest()
  async create(
    @Param() param: RefundPaymentParamDTO,
    @Body() dto: CreateRefundRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<RefundRequestResponseDTO> {
    return this.service.create(param.paymentReferenceId, req.user, dto);
  }

  @Get('refund-requests/me')
  @ApiListMyRefundRequests()
  async listMine(
    @Query() query: RefundRequestsQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<RefundRequestsListResponseDTO> {
    return this.service.listMine(req.user.id, query);
  }

  @Post('refund-requests/:referenceId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiCancelRefundRequest()
  async cancel(
    @Param() param: RefundRequestParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<RefundRequestResponseDTO> {
    return this.service.cancel(param.referenceId, req.user.id);
  }
}
