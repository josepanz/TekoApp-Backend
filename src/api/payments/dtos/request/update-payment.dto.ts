import { ApiHideProperty, PartialType, OmitType } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import { CreatePaymentDto } from './create-payment.dto';

/**
 * Campos de dinero que NO se pueden editar en un pago ya creado (DEF-BE-050). El DTO los declara solo
 * para que el ValidationPipe (`forbidNonWhitelisted`) los deje llegar al servicio, que responde
 * 409 `PAYMENT_AMOUNT_IMMUTABLE` con un código claro en lugar de un 400 genérico. La corrección de un
 * monto se hace con reembolso + un pago nuevo.
 */
export const PAYMENT_IMMUTABLE_FIELDS = [
  'amount',
  'fee',
  'platformFee',
  'tax',
  'totalAmount',
  'currencyCode',
] as const;

/**
 * Campos que definen cómo y por qué canal se cobra: cambiarlos exigiría recalcular comisiones del
 * proveedor (`fee`), así que en un pago ya creado no se editan (se cancela y se crea otro). Se
 * rechazan con 409 `PAYMENT_FIELD_IMMUTABLE` en lugar de llegar a la base.
 */
export const PAYMENT_CHARGE_FIELDS = [
  'paymentMethod',
  'paymentProvider',
  'paymentMethodId',
  'promotionCode',
] as const;

export class UpdatePaymentDto extends PartialType(
  OmitType(CreatePaymentDto, ['professionalId', 'serviceId'] as const),
) {
  @ApiHideProperty()
  @Allow()
  fee?: unknown;

  @ApiHideProperty()
  @Allow()
  platformFee?: unknown;

  @ApiHideProperty()
  @Allow()
  tax?: unknown;

  @ApiHideProperty()
  @Allow()
  totalAmount?: unknown;
}
