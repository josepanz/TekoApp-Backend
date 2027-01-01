/**
 * Smoke MANUAL contra el sandbox real de Dinelco (fuera de la suite): `pnpm dinelco:smoke`.
 * Carga SOLO `.env` (clave y base URL de dev), crea una sesión de checkout de 1.000 PYG y muestra
 * únicamente sessionId y vencimiento. Nunca imprime la API key ni el integrityToken.
 * Valida credenciales y, si hay DINELCO_MERCHANT_CODE/DINELCO_BRANCH_CODE, el header x-merchant.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { DinelcoProvider } from '../src/modules/payment-gateway/providers/dinelco.provider';
import { PaymentGatewayConfig } from '../src/modules/payment-gateway/services/payment-gateway.config';
import { PaymentGatewayError } from '../src/modules/payment-gateway/interfaces/payment-gateway.error';

function loadDotenv(file: string): void {
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

async function main(): Promise<void> {
  loadDotenv(resolve(__dirname, '..', '.env'));
  const cfg = new PaymentGatewayConfig({
    get: (k: string) => process.env[k],
  } as unknown as ConfigService);
  const d = cfg.dinelco;
  console.log(
    `[smoke] base=${d.baseUrl} modo=${d.merchantCode && d.branchCode ? 'integrador (x-merchant)' : 'API key propia'} apiKey=${d.apiKey ? 'definida' : 'FALTA'}`,
  );
  const provider = new DinelcoProvider(new HttpService(), cfg);
  try {
    const s = await provider.createEmbeddedSession({
      amount: 1000,
      currency: 'PYG',
      targetOrigin: cfg.targetOrigin,
      clientReferenceId: `smoke-${Date.now()}`,
      callbackUrl: `${cfg.callbackBaseUrl}/dinelco`,
      metadata: { smoke: true },
    });
    console.log(
      `[smoke] OK sessionId=${s.sessionId} expirationDate=${s.expirationDate}`,
    );
  } catch (e) {
    if (e instanceof PaymentGatewayError) {
      console.log(
        `[smoke] ERROR errorCode=${e.errorCode} http=${e.getStatus()} providerCode=${e.providerCode ?? '-'}`,
      );
    } else {
      console.log(`[smoke] ERROR inesperado: ${(e as Error).message}`);
    }
    process.exitCode = 1;
  }
}

void main();
