import { ApiProperty } from '@nestjs/swagger';

/** Datos para montar el checkout embebido: form POST (campo JWT = integrityToken) hacia un iframe. */
export class CheckoutSessionResponseDTO {
  @ApiProperty({
    description:
      'Token de integridad de la sesión. Se envía como campo JWT del form al checkoutFormAction. ' +
      'Un solo uso: no cachear ni reutilizar, pedir otra sesión si hace falta.',
  })
  integrityToken!: string;

  @ApiProperty({ example: '1641', description: 'Id de sesión en la pasarela' })
  sessionId!: string;

  @ApiProperty({ example: '2026-11-20T21:30:00.000Z' })
  expirationDate!: string;

  @ApiProperty({
    example:
      'https://test-checkout.dinelco.com.py/d/api/checkout-session/validate',
    description:
      'URL del form (action) que apunta al iframe. Sale de configuración.',
  })
  checkoutFormAction!: string;

  @ApiProperty({
    example: 'https://test-checkout.dinelco.com.py',
    description:
      'Origen del iframe: el frontend DEBE validar event.origin contra este valor en el postMessage.',
  })
  checkoutOrigin!: string;
}
