import { EmailHelper } from '@modules/email/helpers/email.helper';

const NOMBRE = 'Ana Prueba';
const ENLACE = 'https://web.example.test/auth/accion?token=abc123';

const plantillas: [string, string, string[]][] = [
  [
    'verificación de usuario',
    EmailHelper.createUserVerificationTemplate(NOMBRE, ENLACE),
    [
      NOMBRE,
      `href="${ENLACE}"`,
      'Verificar correo',
      'Si no creaste esta cuenta, ignorá este correo',
    ],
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

const MALICIOSO = '<img src=x onerror=alert(1)>';
const ESCAPADO = '&lt;img src=x onerror=alert(1)&gt;';

const plantillasConNombreMalicioso: [string, string][] = [
  [
    'verificación de usuario',
    EmailHelper.createUserVerificationTemplate(MALICIOSO, ENLACE),
  ],
  [
    'olvido de contraseña',
    EmailHelper.createUserForgotPasswordTemplate(MALICIOSO, ENLACE),
  ],
  [
    'creación de contraseña',
    EmailHelper.createPasswordCreationTemplate(MALICIOSO, ENLACE),
  ],
  [
    'notificación genérica',
    EmailHelper.createGenericNotificationTemplate(
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
    ),
  ],
  [
    'comprobante de pago',
    EmailHelper.createPaymentReceiptTemplate(
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
      MALICIOSO,
    ),
  ],
];

type PlantillaConEnlace = (
  nombre: string,
  enlace: string,
  vigencia?: string,
) => string;

const plantillasConEnlace: [string, PlantillaConEnlace][] = [
  [
    'verificación de usuario',
    (nombre, enlace, vigencia) =>
      EmailHelper.createUserVerificationTemplate(nombre, enlace, vigencia),
  ],
  [
    'olvido de contraseña',
    (nombre, enlace, vigencia) =>
      EmailHelper.createUserForgotPasswordTemplate(nombre, enlace, vigencia),
  ],
  [
    'creación de contraseña',
    (nombre, enlace, vigencia) =>
      EmailHelper.createPasswordCreationTemplate(nombre, enlace, vigencia),
  ],
];

describe('EmailHelper', () => {
  describe('escape de datos', () => {
    it.each(plantillasConNombreMalicioso)(
      'debe mostrar como texto el HTML recibido en la plantilla de %s',
      (_nombre, html) => {
        expect(html).not.toContain('<img');
        expect(html).toContain(ESCAPADO);
      },
    );

    it.each(plantillasConEnlace)(
      'debe escapar el enlace en el href de la plantilla de %s',
      (_nombre, plantilla) => {
        // Act
        const html = plantilla(
          NOMBRE,
          'https://web.example.test/x?a=1&b="><script>',
        );

        // Assert
        expect(html).toContain(
          'href="https://web.example.test/x?a=1&amp;b=&quot;&gt;&lt;script&gt;"',
        );
        expect(html).not.toContain('<script>');
      },
    );
  });

  describe.each(plantillasConEnlace)(
    'vigencia en la plantilla de %s',
    (_nombre, plantilla) => {
      it('debe mencionar la vigencia recibida', () => {
        expect(plantilla(NOMBRE, ENLACE, '30 minutos')).toContain(
          'este enlace tendrá una vigencia de 30 minutos.',
        );
      });

      it('no debe mencionar ningún plazo si no se recibe vigencia', () => {
        expect(plantilla(NOMBRE, ENLACE)).not.toMatch(
          /vigencia|\d+ ?(hs|horas?|minutos?|días?)\b/i,
        );
      });
    },
  );

  describe.each(plantillas)('plantilla de %s', (_nombre, html, esperados) => {
    it('debe mostrar la marca TekoApp y los datos recibidos', () => {
      // Arrange
      // Se repite hasta que no cambie: un solo reemplazo puede dejar etiquetas armadas.
      let textoPlano = html;
      let anterior: string;
      do {
        anterior = textoPlano;
        textoPlano = textoPlano.replace(/<[^>]*>/g, '');
      } while (textoPlano !== anterior);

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
