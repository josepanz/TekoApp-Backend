/**
 * Suite: validación de `details` al crear un método de pago (DEF-BE-057).
 * Casos: CP-BE-PAY-U01..U04 (ver test/qa/casos/CP-PAY.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ValidationPipe con las mismas opciones globales que main.ts (whitelist + forbidNonWhitelisted).
 * Trazabilidad: DEF-BE-057 (informe 2026-11-21_e2e-real_e2e-w3-presupuesto-contrato-pagos)
 */
import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { ValidationConfig } from '@core/config/validation.config';
import { CreatePaymentMethodRequestDTO } from './create-payment-method.request.dto';

const pipe = new ValidationPipe(ValidationConfig.getValidationOptions());
const meta: ArgumentMetadata = {
  type: 'body',
  metatype: CreatePaymentMethodRequestDTO,
};

const body = (details: Record<string, unknown>) => ({
  name: 'tarjeta',
  type: 'CREDIT_CARD',
  provider: 'DINELCO',
  details,
});

describe('CreatePaymentMethodRequestDTO.details (DEF-BE-057)', () => {
  it('CP-BE-PAY-U01: acepta solo last4, marca y vencimiento válidos', async () => {
    // Act
    const out = (await pipe.transform(
      body({
        cardLast4: '4242',
        cardBrand: 'visa',
        cardExpMonth: 12,
        cardExpYear: 2030,
      }),
      meta,
    )) as CreatePaymentMethodRequestDTO;

    // Assert
    expect(out.details?.cardLast4).toBe('4242');
  });

  it.each([
    ['cardLast4 de 2 dígitos', { cardLast4: '42' }],
    ['cardLast4 con letras', { cardLast4: '42a2' }],
    ['PAN completo en cardLast4', { cardLast4: '4242424242424242' }],
    ['mes 13', { cardExpMonth: 13 }],
    ['mes 0', { cardExpMonth: 0 }],
    ['mes decimal', { cardExpMonth: 1.5 }],
    ['año de 2 dígitos', { cardExpYear: 30 }],
    ['accountLast4 inválido', { accountLast4: '12' }],
    ['walletEmail inválido', { walletEmail: 'no-es-email' }],
  ])('CP-BE-PAY-U02: rechaza %s', async (_label, details) => {
    // Act & Assert
    await expect(pipe.transform(body(details), meta)).rejects.toMatchObject({
      status: 400,
    });
  });

  it.each([
    ['PAN completo', { cardNumber: '4242424242424242' }],
    ['pan', { pan: '4242424242424242' }],
    ['CVV', { cvv: '123' }],
    ['CVC', { cvc: '123' }],
    ['clave arbitraria', { anything: 'x' }],
  ])('CP-BE-PAY-U03: rechaza el campo no permitido %s', async (_l, extra) => {
    // Act & Assert
    await expect(
      pipe.transform(body({ cardLast4: '4242', ...extra }), meta),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('CP-BE-PAY-U04: el caso del repro (last4 de 2 dígitos, mes 13, año 2001) devuelve 400', async () => {
    // Act & Assert
    await expect(
      pipe.transform(
        body({ cardLast4: '42', cardExpMonth: 13, cardExpYear: 2001 }),
        meta,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('acepta un método sin details (efectivo)', async () => {
    // Act & Assert
    await expect(
      pipe.transform(
        { name: 'efectivo', type: 'CASH', provider: 'CASH' },
        meta,
      ),
    ).resolves.toBeDefined();
  });
});
