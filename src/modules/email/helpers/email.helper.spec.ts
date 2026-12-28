import { EmailHelper } from '@modules/email/helpers/email.helper';

const NOMBRE = 'Ana Prueba';
const ENLACE = 'https://web.example.test/auth/accion?token=abc123';

const plantillas: [string, string, string[]][] = [
  [
    'verificación de usuario',
    EmailHelper.createUserVerificationTemplate(NOMBRE, ENLACE),
    [NOMBRE, `href="${ENLACE}"`, 'Verificar correo'],
  ],
  [
    'olvido de contraseña',
    EmailHelper.createUserForgotPasswordTemplate(NOMBRE, ENLACE),
    [NOMBRE, `href="${ENLACE}"`, 'Restablecer Contraseña'],
  ],
  [
    'creación de contraseña',
    EmailHelper.createPasswordCreationTemplate(NOMBRE, ENLACE),
    [NOMBRE, `href="${ENLACE}"`, 'Crear Contraseña'],
  ],
  [
    'notificación genérica',
    EmailHelper.createGenericNotificationTemplate(
      NOMBRE,
      'Título de aviso',
      'Mensaje de aviso',
    ),
    [NOMBRE, 'Título de aviso', 'Mensaje de aviso'],
  ],
  [
    'comprobante de pago',
    EmailHelper.createPaymentReceiptTemplate(
      'OP-1',
      'AUT-2',
      'Comercio de prueba',
      '01/01/2026',
      150000,
      'Tarjeta',
      'Servicio de prueba',
    ),
    [
      'OP-1',
      'AUT-2',
      'Comercio de prueba',
      '01/01/2026',
      '150000',
      'Tarjeta',
      'Servicio de prueba',
    ],
  ],
];

describe('EmailHelper', () => {
  describe.each(plantillas)('plantilla de %s', (_nombre, html, esperados) => {
    it('debe mostrar la marca TekoApp y los datos recibidos', () => {
      // Arrange
      const textoPlano = html.replace(/<[^>]+>/g, '');

      // Assert
      expect(textoPlano).toContain('TekoApp');
      esperados.forEach((valor) => expect(html).toContain(valor));
    });

    it('no debe contener marcas ajenas ni colores anteriores', () => {
      // Assert
      expect(html).not.toMatch(
        /eqwedi|jsdelivr|gilroy|#9B0042|#8056B0|Link de Pagos|620 6000/i,
      );
    });

    it('no debe cargar recursos externos ni tener URLs fijas', () => {
      // Act
      const sinParametros = html.split(ENLACE).join('');

      // Assert
      expect(sinParametros).not.toMatch(/https?:\/\/|<img|@font-face|url\(/i);
    });
  });
});
