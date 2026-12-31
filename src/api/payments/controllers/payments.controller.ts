import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { CaptchaAction } from '@modules/captcha/decorators/captcha-action.decorator';
import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import { CheckoutSessionCaptchaGuard } from '../guards/checkout-session-captcha.guard';
import { PaymentApiService } from '../services/payments.service';
import { PaymentGatewayFlowService } from '../services/payment-gateway-flow.service';
import {
  CreatePaymentDto,
  UpdatePaymentDto,
  UpdatePaymentMethodDto,
  PaymentIdParamDTO,
  PaymentMethodIdParamDTO,
  CreatePaymentMethodRequestDTO,
  ReceivedPaymentsQueryDTO,
  ReceivedPaymentParamDTO,
} from '../dtos/request';
import {
  PaymentDetailResponseDTO,
  CheckoutSessionResponseDTO,
  PaymentStatusResponseDTO,
  PaymentMethodDetailResponseDTO,
  ReceivedPaymentResponseDTO,
  ReceivedPaymentsListResponseDTO,
} from '../dtos/response';
import {
  ApiCreatePayment,
  ApiGetMyPayments,
  ApiGetPaymentById,
  ApiListReceivedPayments,
  ApiGetReceivedPayment,
  ApiUpdatePayment,
  ApiCancelPayment,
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
  @UseGuards(CaptchaGuard)
  @CaptchaAction('payment')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatePayment()
  async create(
    @Body() dto: CreatePaymentDto,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PaymentDetailResponseDTO> {
    return this.apiService.createPayment(req.user.id, dto);
  }

  // `methods`/`me`/`received` DEBEN ir antes de `:id` — de lo contrario `GET /payments/methods` o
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

  @Get('received')
  @ApiListReceivedPayments()
  async findReceived(
    @Query() query: ReceivedPaymentsQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ReceivedPaymentsListResponseDTO> {
    return this.apiService.listReceivedPayments(req.user.id, query);
  }

  @Get('received/:referenceId')
  @ApiGetReceivedPayment()
  async findReceivedOne(
    @Param() param: ReceivedPaymentParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ReceivedPaymentResponseDTO> {
    return this.apiService.getReceivedPayment(req.user.id, param.referenceId);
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
  @UseGuards(CheckoutSessionCaptchaGuard)
  @CaptchaAction('payment')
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
