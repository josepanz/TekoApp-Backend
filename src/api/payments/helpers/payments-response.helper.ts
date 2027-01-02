import { Tips } from '@prisma/client';
import { mapTipToResponse } from '@api/tips/helpers/tips-response.helper';
import { calculateProfessionalNetAmount } from './professional-net-amount.helper';
import {
  PaymentDetailResponseDTO,
  PaymentMethodDetailResponseDTO,
} from '../dtos/response';

/**
 * Quita de una fila cruda la PK y toda FK numérica (`*Id`): la API solo expone `referenceId`.
 */
function dropInternalIds(row: Record<string, unknown>): void {
  delete row.id;
  for (const [key, value] of Object.entries(row)) {
    if (key.endsWith('Id') && typeof value === 'number') delete row[key];
  }
}

/**
 * Mapea un pago crudo de Prisma a su DTO: del pago sale solo su `referenceId`, y las partes por el
 * suyo (`userReferenceId`, `professionalReferenceId`). `serviceId` sigue siendo el referenceId
 * (UUID) del servicio pagado — nunca la PK interna. `tip` (si el include lo trajo) se mapea a
 * su propio DTO — nunca se expone la fila cruda de `Tips` (PK interna, `userId`/`professionalId`
 * redundantes con el propio pago). `professionalNetAmount` se calcula acá (D-03, ver
 * `professional-net-amount.helper.ts`) — la columna de Prisma nunca se escribe, así que si no se
 * pisara acá siempre llegaría `null`.
 */
export function mapPaymentToResponse(payment: {
  id: number;
  referenceId: string;
  serviceId: number;
  // `Decimal` en el tipo generado por Prisma; llegan como `number` en runtime vía
  // `convertDecimals` (ver `prisma.service.ts`) — tipados `unknown` acá porque TypeScript no ve
  // esa conversión, y `calculateProfessionalNetAmount` ya es defensivo ante lo que sea que llegue.
  amount?: unknown;
  platformFee?: unknown;
  tax?: unknown;
  totalAmount?: unknown;
  refundDetails?: unknown;
  service?: { referenceId: string } | null;
  users?: { referenceId: string } | null;
  professionals?: { referenceId: string } | null;
  tip?: Tips | null;
  [key: string]: unknown;
}): PaymentDetailResponseDTO {
  const rest: Record<string, unknown> = { ...payment };
  delete rest.service;
  delete rest.users;
  delete rest.professionals;
  dropInternalIds(rest);
  rest.userReferenceId = payment.users?.referenceId ?? null;
  rest.professionalReferenceId = payment.professionals?.referenceId ?? null;
  // Datos internos de la pasarela: no se exponen (solo gatewayProvider).
  delete rest.gatewayOperationNumber;
  delete rest.gatewaySessionId;
  delete rest.gatewaySessionExpiresAt;
  rest.serviceId = payment.service?.referenceId ?? '';
  rest.tip = payment.tip ? mapTipToResponse(payment.tip) : null;
  rest.professionalNetAmount = calculateProfessionalNetAmount(payment);
  return rest as unknown as PaymentDetailResponseDTO;
}

export function mapPaymentsToResponse(
  payments: {
    id: number;
    referenceId: string;
    serviceId: number;
    amount?: unknown;
    platformFee?: unknown;
    tax?: unknown;
    totalAmount?: unknown;
    refundDetails?: unknown;
    service?: { referenceId: string } | null;
    tip?: Tips | null;
    [key: string]: unknown;
  }[],
): PaymentDetailResponseDTO[] {
  return payments.map((p) => mapPaymentToResponse(p));
}

/** Mapea un método de pago crudo a su DTO: sale su `referenceId`, nunca la PK ni el `userId`. */
export function mapPaymentMethodToResponse(method: {
  id: number;
  referenceId: string;
  [key: string]: unknown;
}): PaymentMethodDetailResponseDTO {
  const rest: Record<string, unknown> = { ...method };
  dropInternalIds(rest);
  return rest as unknown as PaymentMethodDetailResponseDTO;
}
