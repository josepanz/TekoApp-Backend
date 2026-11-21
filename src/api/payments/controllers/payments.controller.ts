import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PaymentApiService } from '../services/payments.service';
import { PaymentGatewayFlowService } from '../services/payment-gateway-flow.service';
import {
  CreatePaymentDto,
  UpdatePaymentDto,
  RefundPaymentDto,
  UpdatePaymentMethodDto,
  PaymentIdParamDTO,
  PaymentMethodIdParamDTO,
  PaymentListQueryDTO,
  PaymentSummaryQueryDTO,
  PaymentTrendsQueryDTO,
  CreatePaymentMethodRequestDTO,
} from '../dtos/request';
import {
  PaymentDetailResponseDTO,
  CheckoutSessionResponseDTO,
  PaymentStatusResponseDTO,
  PaymentMethodDetailResponseDTO,
  PaymentSummaryResponseDTO,
  PaymentTrendsResponseDTO,
} from '../dtos/response';
import {
  ApiCreatePayment,
  ApiGetPayments,
  ApiGetMyPayments,
  ApiGetPaymentSummary,
  ApiGetPaymentTrends,
  ApiGetPaymentById,
  ApiUpdatePayment,
  ApiCancelPayment,
  ApiRefundPayment,
  ApiCreateCheckoutSession,
  ApiGetPaymentStatus,
  ApiGetPaymentMethods,
  ApiCreatePaymentMethod,
  ApiUpdatePaymentMethod,
  ApiDeletePaymentMethod,
} from '../docs/payments.docs';

@ApiTags('Pagos')
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentController {
  constructor(
    private readonly apiService: PaymentApiService,
    private readonly gatewayFlow: PaymentGatewayFlowService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatePayment()
  async create(
    @Body() dto: CreatePaymentDto,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.createPayment(req.user.id, dto);
  }

  // Listado sin scope (acepta cualquier userId/professionalId por query) — solo staff con
  // permiso de auditoría, mismo criterio que `RatingsController.findAll`. El listado propio del
  // usuario autenticado es `GET /payments/me`, más abajo.
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiGetPayments()
  async findAll(
    @Query() query: PaymentListQueryDTO,
  ): Promise<PaymentDetailResponseDTO[]> {
    return this.apiService.getPayments(
      query.userId,
      query.professionalId,
      query.status,
    );
  }

  @Get('summary')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiGetPaymentSummary()
  async getSummary(
    @Query() query: PaymentSummaryQueryDTO,
  ): Promise<PaymentSummaryResponseDTO> {
    return this.apiService.getMetricsSummary(
      query.userId,
      query.professionalId,
    );
  }

  @Get('trends')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiGetPaymentTrends()
  async getTrends(
    @Query() query: PaymentTrendsQueryDTO,
  ): Promise<PaymentTrendsResponseDTO> {
    return this.apiService.getMetricsTrends(query.days, query.userId);
  }

  // `methods`/`me` DEBEN ir antes de `:id` — de lo contrario `GET /payments/methods` o
  // `GET /payments/me` matchean `findOne(:id='methods'|'me')` primero (Express/Nest registran
  // rutas GET en orden de declaración).
  @Get('methods')
  @ApiGetPaymentMethods()
  async findMethods(
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentMethodDetailResponseDTO[]> {
    return this.apiService.getPaymentMethods(req.user.id);
  }

  @Get('me')
  @ApiGetMyPayments()
  async findMine(
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO[]> {
    return this.apiService.getPayments(req.user.id);
  }

  @Get(':id')
  @ApiGetPaymentById()
  async findOne(
    @Param() param: PaymentIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.getPaymentByIdForViewer(param.id, req.user);
  }

  @Put(':id')
  @ApiUpdatePayment()
  async update(
    @Param() param: PaymentIdParamDTO,
    @Body() dto: UpdatePaymentDto,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.updatePayment(param.id, dto, req.user.id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiCancelPayment()
  async cancel(
    @Param() param: PaymentIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.cancelPayment(param.id, req.user.id);
  }

  @Post(':id/checkout-session')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateCheckoutSession()
  async createCheckoutSession(
    @Param() param: PaymentIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<CheckoutSessionResponseDTO> {
    return this.gatewayFlow.createCheckoutSession(param.id, req.user);
  }

  @Get(':id/status')
  @ApiGetPaymentStatus()
  async getStatus(
    @Param() param: PaymentIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentStatusResponseDTO> {
    return this.gatewayFlow.getStatus(param.id, req.user);
  }

  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.PAYMENTS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @ApiRefundPayment()
  async refund(
    @Param() param: PaymentIdParamDTO,
    @Body() dto: RefundPaymentDto,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.refundPayment(param.id, dto, req.user.id);
  }

  // --- MÉTODOS DE PAGO ---

  @Post('methods')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatePaymentMethod()
  async createMethod(
    @Body() dto: CreatePaymentMethodRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentMethodDetailResponseDTO> {
    return this.apiService.createPaymentMethod(req.user.id, dto);
  }

  @Put('methods/:id')
  @ApiUpdatePaymentMethod()
  async updateMethod(
    @Param() param: PaymentMethodIdParamDTO,
    @Body() dto: UpdatePaymentMethodDto,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentMethodDetailResponseDTO> {
    return this.apiService.updatePaymentMethod(param.id, req.user.id, dto);
  }

  @Delete('methods/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiDeletePaymentMethod()
  async deleteMethod(
    @Param() param: PaymentMethodIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<void> {
    return this.apiService.deletePaymentMethod(param.id, req.user.id);
  }

  // --- WEBHOOKS ---
  //
  // `POST /payments/webhooks/:provider` fue REMOVIDO 2026-09-04 (auditoría, Fase A). Era un
  // agujero de autorización vivo: flipeaba el estado de un pago desde un `externalId` arbitrario
  // del body, gateado solo por `JwtAuthGuard` (sesión, no permiso), y sin verificar firma.
  // El webhook de la pasarela real (Dinelco Checkout) se define en
  // `openspec/changes/0014-dinelco-checkout-integration.md` — ver el detalle en
  // `payments.service.ts`, sección WEBHOOKS.
}
