import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PaymentGatewayFlowService } from '@api/payments/services/payment-gateway-flow.service';
import { GatewayProviderParamDTO } from '../dtos/gateway-provider.param.dto';

@ApiTags('Pasarela de pagos')
@Controller('payment-gateway')
export class PaymentGatewayCallbackController {
  constructor(private readonly flow: PaymentGatewayFlowService) {}

  /**
   * Callback (webhook) de la pasarela. Público a propósito (sin JWT) y sin firma, así que el
   * cuerpo solo sirve para ubicar el pago: el estado real se verifica con `getSession`. Responde
   * 200 siempre (nunca revela si el pago existe) y es idempotente.
   */
  @Post('callback/:provider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Callback de la pasarela de pagos (sin JWT)',
    description:
      'Body libre (el de la pasarela). Se localiza el pago por clientReferenceId, se verifica el ' +
      'estado, el monto y la moneda contra la pasarela y recién ahí se pasa a COMPLETED/FAILED. ' +
      'Idempotente. Respuesta fija { received: true }.',
  })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  async callback(
    @Param() param: GatewayProviderParamDTO,
    @Body() body: unknown,
  ): Promise<{ received: true }> {
    await this.flow.handleCallback(param.provider, body);
    return { received: true };
  }
}
