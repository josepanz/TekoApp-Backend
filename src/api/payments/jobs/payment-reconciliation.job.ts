import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PaymentGatewayConfig } from '@modules/payment-gateway/services/payment-gateway.config';
import { PaymentGatewayFlowService } from '../services/payment-gateway-flow.service';

/**
 * Conciliación periódica de pagos PENDING con sesión de pasarela (callback perdido, sin URL
 * pública en dev, etc.). `@Cron`, igual que los otros barridos. Se desactiva con
 * `PAYMENT_RECONCILE_ENABLED=false` y no hace nada sin provider configurado.
 */
@Injectable()
export class PaymentReconciliationJob {
  private readonly logger = new Logger(PaymentReconciliationJob.name);

  constructor(
    private readonly flow: PaymentGatewayFlowService,
    private readonly cfg: PaymentGatewayConfig,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async run(): Promise<void> {
    if (!this.cfg.providerName || !this.cfg.reconcileEnabled) return;
    try {
      await this.flow.reconcilePending(15, 50);
    } catch (error) {
      this.logger.error(`Conciliación periódica falló: ${String(error)}`);
    }
  }
}
