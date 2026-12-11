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
  UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { DownloadFile } from '@common/decorators/file-download.decorator';
import {
  FileDownloadInterceptor,
  IDownloadResponse,
} from '@core/interceptors/file-download.interceptor';
import { PaymentApiService } from '../services/payments.service';
import { PaymentGatewayFlowService } from '../services/payment-gateway-flow.service';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import {
  ConfirmManualRefundRequestDTO,
  PaymentListQueryDTO,
  PaymentRefundRefParamDTO,
  ReconcileQueryDTO,
} from '../dtos/request';
import {
  PaymentDetailResponseDTO,
  PendingManualRefundResponseDTO,
  ReconcileResponseDTO,
} from '../dtos/response';
import { ApiExportPayments } from '../docs/payments.docs';

@ApiTags('Pagos (staff)')
@Controller('admin/payments')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminPaymentsController {
  constructor(
    private readonly service: PaymentApiService,
    private readonly gatewayFlow: PaymentGatewayFlowService,
  ) {}

  @Post('reconcile')
  @HttpCode(HttpStatus.OK)
  @Permissions(PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Conciliar pagos PENDING con sesión de pasarela',
    description:
      'Consulta a la pasarela los pagos PENDING con sesión de más de olderThanMinutes (default 15) y ' +
      'aplica el resultado. Idempotente. También corre como job cada 10 minutos.',
  })
  @ApiResponse({ status: 200, type: ReconcileResponseDTO })
  async reconcile(
    @Query() query: ReconcileQueryDTO,
  ): Promise<ReconcileResponseDTO> {
    return this.gatewayFlow.reconcilePending(
      query.olderThanMinutes,
      query.limit,
    );
  }

  @Get('refunds/pending-manual')
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Reembolsos manuales pendientes de confirmación',
    description:
      'Cola de reembolsos MANUAL (transacción REFUND en PENDING), del más antiguo al más nuevo.',
  })
  @ApiResponse({ status: 200, type: [PendingManualRefundResponseDTO] })
  async pendingManualRefunds(): Promise<PendingManualRefundResponseDTO[]> {
    return this.service.listPendingManualRefunds();
  }

  @Post(':id/refunds/:refundId/confirm')
  @HttpCode(HttpStatus.OK)
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Confirmar un reembolso MANUAL (PENDING_MANUAL -> COMPLETED)',
    description:
      'Staff confirma que la transferencia se hizo. Exige una nota; queda el autor y la fecha en la ' +
      'transacción y en el log de auditoría. Confirmar dos veces -> 409 REFUND_ALREADY_CONFIRMED.',
  })
  @ApiResponse({ status: 200, type: PaymentDetailResponseDTO })
  async confirmManualRefund(
    @Param() param: PaymentRefundRefParamDTO,
    @Body() dto: ConfirmManualRefundRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.service.confirmManualRefund(
      param.id,
      param.refundId,
      dto.note,
      req.user.id,
    );
  }

  @Get('export')
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @UseInterceptors(FileDownloadInterceptor)
  @DownloadFile()
  @ApiExportPayments()
  async export(
    @Query() query: PaymentListQueryDTO,
  ): Promise<IDownloadResponse> {
    return this.service.exportToCsv(query);
  }
}
