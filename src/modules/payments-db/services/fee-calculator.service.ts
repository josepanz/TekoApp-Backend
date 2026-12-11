import { Injectable } from '@nestjs/common';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import {
  PaymentProvider,
  PaymentProviderConfig,
  PlatformCommissionConfig,
} from '@prisma/client';

/**
 * Convención de porcentajes del módulo de pagos: PUNTOS PORCENTUALES (5 = 5 %, 3.5 = 3,5 %), la misma
 * que usan `prisma/seed.ts` (comisión 5) y `prisma/seed-dummy.ts` (feePercentage 3.5/4.0/2.8) y la que
 * caben en `Decimal(6,4)`. El cálculo divide por 100: monto 100.000 con percentage = 5 -> comisión 5.000.
 */
const PERCENT_DIVISOR = 100;

type CacheEntry<T> = { data: T | null; expiresAt: number };

@Injectable()
export class FeeCalculatorService {
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000;

  constructor(private readonly prisma: PrismaDatasource) {}

  async calculateProviderFee(
    amount: number,
    provider: PaymentProvider,
  ): Promise<number> {
    const config = await this.getProviderConfig(provider);
    if (!config) return 0;

    const feeRate = Number(config.feePercentage);
    const fixedFee = Number(config.feeFixed);
    return (
      Math.round(((amount * feeRate) / PERCENT_DIVISOR + fixedFee) * 100) / 100
    );
  }

  async calculatePlatformFee(amount: number): Promise<number> {
    const config = await this.getDefaultCommissionConfig();
    if (!config) return 0;

    const rate = Number(config.percentage);
    const fixed = Number(config.fixedAmount);
    let fee =
      Math.round(((amount * rate) / PERCENT_DIVISOR + fixed) * 100) / 100;

    if (config.minimumFee !== null && fee < Number(config.minimumFee)) {
      fee = Number(config.minimumFee);
    }
    if (config.maximumFee !== null && fee > Number(config.maximumFee)) {
      fee = Number(config.maximumFee);
    }

    return fee;
  }

  private async getProviderConfig(
    provider: PaymentProvider,
  ): Promise<PaymentProviderConfig | null> {
    return this.fromCache(`provider:${provider}`, () =>
      this.prisma.extended.paymentProviderConfig.findFirst({
        where: { provider, isActive: true },
      }),
    );
  }

  private async getDefaultCommissionConfig(): Promise<PlatformCommissionConfig | null> {
    return this.fromCache('commission:default', () =>
      this.prisma.extended.platformCommissionConfig.findFirst({
        where: { isDefault: true, isActive: true },
      }),
    );
  }

  private async fromCache<T>(
    key: string,
    fetch: () => Promise<T | null>,
  ): Promise<T | null> {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (entry && entry.expiresAt > Date.now()) {
      return entry.data;
    }
    const data = await fetch();
    this.cache.set(key, { data, expiresAt: Date.now() + this.CACHE_TTL_MS });
    return data;
  }
}
