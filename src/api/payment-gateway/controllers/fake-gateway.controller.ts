import {
  Body,
  CanActivate,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { FakeProvider } from '@modules/payment-gateway/providers/fake.provider';
import { PaymentGatewayConfig } from '@modules/payment-gateway/services/payment-gateway.config';
import { PaymentGatewayFlowService } from '@api/payments/services/payment-gateway-flow.service';
import {
  FakeDecisionDTO,
  FakeEmbedDTO,
  FakeSessionParamDTO,
} from '../dtos/fake-gateway.dto';

/** Las rutas fake existen SOLO con NODE_ENV != production y PAYMENT_GATEWAY_PROVIDER=fake. */
@Injectable()
export class FakeGatewayEnabledGuard implements CanActivate {
  constructor(private readonly cfg: PaymentGatewayConfig) {}
  canActivate(): boolean {
    if (!this.cfg.fakeEnabled) throw new NotFoundException();
    return true;
  }
}

const esc = (v: string | number): string =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );

/** Para incrustar un valor en un <script>: JSON con `<` escapado. */
const js = (v: unknown): string =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

@ApiExcludeController()
@Controller('payment-gateway/fake')
@UseGuards(FakeGatewayEnabledGuard)
export class FakeGatewayController {
  constructor(
    private readonly fake: FakeProvider,
    private readonly flow: PaymentGatewayFlowService,
  ) {}

  @Get('embed')
  embedGet(@Query() q: FakeEmbedDTO, @Res() res: Response): void {
    this.render(q.JWT, res);
  }

  /** El form del frontend hace POST con el campo JWT (igual que el checkout real). */
  @Post('embed')
  @HttpCode(HttpStatus.OK)
  embedPost(@Body() b: FakeEmbedDTO, @Res() res: Response): void {
    this.render(b.JWT, res);
  }

  private render(token: string | undefined, res: Response): void {
    const session = this.fake.resolveToken(token);
    if (!session) {
      res.status(400).type('text/plain').send('Token de sesión inválido');
      return;
    }
    // Helmet fija X-Frame-Options/frame-ancestors 'self': esta página existe para ser embebida por
    // el frontend (targetOrigin), así que se reemplazan por los orígenes autorizados de la sesión.
    const ancestors = session.targetOrigin
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean)
      .join(' ');
    res.removeHeader('X-Frame-Options');
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors ${ancestors}`,
    );
    res.type('text/html').send(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Checkout (fake)</title>
<style>body{font-family:sans-serif;padding:16px}button{padding:10px 16px;margin-right:8px;font-size:16px}</style></head>
<body>
<h3>Checkout de prueba (fake)</h3>
<p>Monto: <b>${esc(session.amount)} ${esc(session.currency)}</b></p>
<p>Referencia: ${esc(session.clientReferenceId)}</p>
<p id="msg"></p>
<button id="approve">Aprobar</button><button id="reject">Rechazar</button>
<script>
var TOKEN=${js(session.sessionId ? token : '')};
var ORIGINS=${js(session.targetOrigin.split(',').map((o) => o.trim()))};
var SESSION=${js(session.sessionId)};
function decide(decision){
  document.getElementById('approve').disabled=true;document.getElementById('reject').disabled=true;
  fetch('./sessions/'+encodeURIComponent(SESSION)+'/decision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:TOKEN,decision:decision})})
    .then(function(r){return r.json();})
    .then(function(r){
      var d=r.data||r;
      document.getElementById('msg').textContent=d.paymentStatus;
      ORIGINS.forEach(function(o){window.parent.postMessage(d,o);});
    });
}
document.getElementById('approve').onclick=function(){decide('APPROVED');};
document.getElementById('reject').onclick=function(){decide('REJECTED');};
</script></body></html>`);
  }

  /**
   * "Click" del cliente en el iframe: resuelve la sesión y dispara el callback como lo haría
   * Dinelco (en proceso: el e2e no tiene un puerto público al que postear).
   */
  @Post('sessions/:sessionId/decision')
  async decide(@Param() p: FakeSessionParamDTO, @Body() dto: FakeDecisionDTO) {
    const session = this.fake.resolveToken(dto.token);
    if (!session || session.sessionId !== p.sessionId) {
      throw new ForbiddenException('Token de sesión inválido');
    }
    this.fake.decide(session, dto.decision, {
      reportedAmount: dto.reportedAmount,
    });
    await this.flow.handleCallback('fake', {
      clientReferenceId: session.clientReferenceId,
      sessionId: session.sessionId,
      payment: {
        status: session.status,
        operationNumber: session.operationNumber,
        authorizationCode: session.authorizationCode,
        amount: session.reportedAmount ?? session.amount,
        currency: session.currency,
        transactionDate: session.transactionDate,
      },
    });
    const timestamp = new Date().toISOString();
    return session.status === 'APPROVED'
      ? {
          paymentStatus: 'payment.success',
          receiptData: {
            operationNumber: session.operationNumber,
            authorizationCode: session.authorizationCode,
            amount: session.amount,
            currency: session.currency,
            transactionDate: session.transactionDate,
          },
          timestamp,
        }
      : {
          paymentStatus: 'payment.failed',
          data: { message: 'Pago rechazado' },
          timestamp,
        };
  }
}
