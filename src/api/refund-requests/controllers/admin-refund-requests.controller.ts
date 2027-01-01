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
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RefundRequestsService } from '../services/refund-requests.service';
import {
  DecideRefundRequestDTO,
  RefundRequestParamDTO,
  RefundRequestsQueryDTO,
} from '../dtos/request';
import {
  AdminRefundRequestResponseDTO,
  AdminRefundRequestsListResponseDTO,
} from '../dtos/response';
import {
  ApiApproveRefundRequest,
  ApiGetRefundRequest,
  ApiListRefundRequests,
  ApiRejectRefundRequest,
} from '../docs/refund-requests.docs';
import { staffActorRef } from '../helpers/staff-actor.helper';

@ApiTags('Solicitudes de reembolso (staff)')
@Controller('admin/refund-requests')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminRefundRequestsController {
  constructor(private readonly service: RefundRequestsService) {}

  @Get()
  @Permissions(PERMISSIONS.PAYMENTS.REFUND_DECIDE, PERMISSIONS.ADMIN.ALL)
  @ApiListRefundRequests()
  async list(
    @Query() query: RefundRequestsQueryDTO,
  ): Promise<AdminRefundRequestsListResponseDTO> {
    return this.service.listAll(query);
  }

  @Get(':referenceId')
  @Permissions(PERMISSIONS.PAYMENTS.REFUND_DECIDE, PERMISSIONS.ADMIN.ALL)
  @ApiGetRefundRequest()
  async getOne(
    @Param() param: RefundRequestParamDTO,
  ): Promise<AdminRefundRequestResponseDTO> {
    return this.service.getOne(param.referenceId);
  }

  @Post(':referenceId/approve')
  @HttpCode(HttpStatus.OK)
  @Permissions(PERMISSIONS.PAYMENTS.REFUND_DECIDE, PERMISSIONS.ADMIN.ALL)
  @ApiApproveRefundRequest()
  async approve(
    @Param() param: RefundRequestParamDTO,
    @Body() dto: DecideRefundRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<AdminRefundRequestResponseDTO> {
    return this.service.approve(
      param.referenceId,
      staffActorRef(req.user),
      dto.decisionReason,
    );
  }

  @Post(':referenceId/reject')
  @HttpCode(HttpStatus.OK)
  @Permissions(PERMISSIONS.PAYMENTS.REFUND_DECIDE, PERMISSIONS.ADMIN.ALL)
  @ApiRejectRefundRequest()
  async reject(
    @Param() param: RefundRequestParamDTO,
    @Body() dto: DecideRefundRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<AdminRefundRequestResponseDTO> {
    return this.service.reject(
      param.referenceId,
      staffActorRef(req.user),
      dto.decisionReason,
    );
  }
}
