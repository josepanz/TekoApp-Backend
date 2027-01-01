import { escapeHtml } from '@common/helpers/escape-html.helper';
import { SupportedLanguage, t } from '@common/i18n/i18n.helper';

// Paleta de la Web de TekoApp. Sin imágenes ni fuentes remotas: muchos clientes de correo
// las bloquean y no queremos depender de hosts externos.
const COLOR = {
  primary: '#008025',
  navy: '#0D1B2A',
  textSecondary: '#5A6169',
  border: '#D7DBE0',
  background: '#F5F7FA',
  white: '#FFFFFF',
} as const;

const FONT_STACK =
  "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const HEADING_STYLE = `color: ${COLOR.navy}; font-size: 22px; text-align: left;`;
const SUBHEADING_STYLE = `color: ${COLOR.navy}; font-size: 18px; text-align: left;`;
const TEXT_STYLE = `color: ${COLOR.navy}; font-size: 14px; line-height: 22px; text-align: left;`;
const LABEL_STYLE = `font-weight: bold; border-bottom: 1px solid ${COLOR.border};`;
const VALUE_STYLE = `border-bottom: 1px solid ${COLOR.border};`;

const DEFAULT_FOOTER_NOTICE =
  'Este mensaje ha sido generado de forma automática; favor no respondas el mismo, ya que esta dirección no acepta correos electrónicos, por lo que no recibirás una respuesta.';

const DEFAULT_SUPPORT_NOTICE =
  'Si necesitás asistencia, comunicate con el equipo de soporte de TekoApp.';

export class EmailHelper {
  /**
   * Genera el contenido HTML para el correo de verificación de usuario.
   * @param firstName Nombre del destinatario
   * @param link Enlace de verificación
   * @param validity Vigencia del enlace ya en texto (ej. "24 horas"); sin valor no se menciona
   */
  public static createUserVerificationTemplate(
    firstName: string,
    link: string,
    validity?: string,
  ): string {
    return EmailHelper.renderLayout(`
      <h2 style="${HEADING_STYLE}">¡Hola, ${escapeHtml(firstName)}!</h2>
      <h3 style="${SUBHEADING_STYLE}">Te invitamos a activar tu cuenta.</h3>
      <p style="${TEXT_STYLE}">
        <strong>Haz clic en el botón a continuación para verificar tu correo.</strong> De esta manera, el proceso de registro se completará y podrás acceder al sistema.${EmailHelper.renderValidity(validity)}
      </p>
      ${EmailHelper.renderButton(link, 'Verificar correo')}
      <p style="${TEXT_STYLE}">
        ${escapeHtml(t('email.VERIFICATION_NOT_YOU'))}
      </p>
    `);
  }

  /**
   * Genera el contenido HTML para el correo de olvide mi contraseña.
   * @param firstName Nombre del destinatario
   * @param link Enlace de restablecimiento
   * @param validity Vigencia del enlace ya en texto; sin valor no se menciona
   */
  public static createUserForgotPasswordTemplate(
    firstName: string,
    link: string,
    validity?: string,
  ): string {
    return EmailHelper.renderLayout(`
      <h2 style="${HEADING_STYLE}">¡Hola, ${escapeHtml(firstName)}!</h2>
      <h3 style="${SUBHEADING_STYLE}">Solicitaste restablecer tu contraseña.</h3>
      <p style="${TEXT_STYLE}">
        Recibimos una solicitud para <strong>restablecer la contraseña</strong> de tu cuenta. Si no hiciste esta solicitud, puedes ignorar este correo.
        <br><br>
        Para crear una nueva contraseña, <strong>haz clic en el botón a continuación.</strong>${EmailHelper.renderValidity(validity)}
      </p>
      ${EmailHelper.renderButton(link, 'Restablecer Contraseña')}
    `);
  }

  /**
   * Genera el contenido HTML para el correo de creación de contraseña.
   */
  public static createPasswordCreationTemplate(
    firstName: string,
    link: string,
    validity?: string,
  ): string {
    return EmailHelper.renderLayout(`
      <h2 style="${HEADING_STYLE}">¡Hola, ${escapeHtml(firstName)}!</h2>
      <h3 style="${SUBHEADING_STYLE}">Necesitás crear tu contraseña.</h3>
      <p style="${TEXT_STYLE}">
        Detectamos que tu cuenta no tiene una contraseña configurada. <strong>Haz clic en el botón a continuación para crear tu contraseña</strong> y completar el acceso a tu cuenta.${EmailHelper.renderValidity(validity)}
      </p>
      ${EmailHelper.renderButton(link, 'Crear Contraseña')}
    `);
  }

  /**
   * Genera el contenido HTML para un correo de notificación de dominio genérica (I-05):
   * `title`/`message` vienen tal cual de `NotificationsService.create()`, así que este
   * template no asume ningún evento en particular — a diferencia de los de arriba, que están
   * armados para un flujo puntual (verificación, recuperación de contraseña).
   */
  public static createGenericNotificationTemplate(
    firstName: string,
    title: string,
    message: string,
  ): string {
    return EmailHelper.renderLayout(
      `
      <h2 style="${HEADING_STYLE}">¡Hola, ${escapeHtml(firstName)}!</h2>
      <h3 style="${SUBHEADING_STYLE}">${escapeHtml(title)}</h3>
      <p style="${TEXT_STYLE}">
        ${escapeHtml(message)}
      </p>
    `,
      'Este mensaje ha sido generado de forma automática a partir de tu actividad en TekoApp; favor no respondas el mismo.',
    );
  }

  /** Aviso de seguridad en el idioma del destinatario, que puede no ser el del pedido. */
  public static createMfaResetTemplate(
    firstName: string,
    lang: SupportedLanguage,
  ): string {
    const text = (key: string, args?: Record<string, unknown>) =>
      escapeHtml(t(key, args, lang));
    return EmailHelper.renderLayout(
      `
      <h2 style="${HEADING_STYLE}">${text('email.MFA_RESET_GREETING', { name: firstName })}</h2>
      <h3 style="${SUBHEADING_STYLE}">${text('email.MFA_RESET_SUBJECT')}</h3>
      <p style="${TEXT_STYLE}">
        ${text('email.MFA_RESET_MESSAGE')}
      </p>
    `,
      text('email.REGISTRATION_ATTEMPT_FOOTER'),
      text('email.SUPPORT_NOTICE'),
    );
  }

  /**
   * Aviso al dueño de una cuenta cuando alguien intenta registrarse con su correo. Se traduce al
   * idioma del pedido que lo originó.
   */
  public static createRegistrationAttemptTemplate(
    firstName: string,
    recoveryLink: string,
  ): string {
    return EmailHelper.renderLayout(
      `
      <h2 style="${HEADING_STYLE}">${escapeHtml(t('email.REGISTRATION_ATTEMPT_GREETING', { name: firstName }))}</h2>
      <h3 style="${SUBHEADING_STYLE}">${escapeHtml(t('email.REGISTRATION_ATTEMPT_TITLE'))}</h3>
      <p style="${TEXT_STYLE}">
        ${escapeHtml(t('email.REGISTRATION_ATTEMPT_MESSAGE'))}
      </p>
      ${EmailHelper.renderButton(recoveryLink, escapeHtml(t('email.REGISTRATION_ATTEMPT_BUTTON')))}
    `,
      escapeHtml(t('email.REGISTRATION_ATTEMPT_FOOTER')),
      escapeHtml(t('email.SUPPORT_NOTICE')),
    );
  }

  /**
   * Genera el contenido HTML para el correo de comprobante de pago.
   * @param operationNumber Número de operación
   * @param authorizationCode Código de autorización
   * @param merchantName Nombre del comercio
   * @param transactionDate Fecha de la transacción
   * @param amount Monto del pago
   * @param paymentMethod Forma de pago
   * @param description Descripción del pago
   * @returns Contenido HTML en string
   */
  public static createPaymentReceiptTemplate(
    operationNumber: string,
    authorizationCode: string,
    merchantName: string,
    transactionDate: string,
    amount: number | string,
    paymentMethod: string,
    description: string,
  ): string {
    const rows: [string, string][] = [
      ['Operación Nro:', operationNumber],
      ['Cód. Autorización:', authorizationCode],
      ['Comercio:', merchantName],
      ['Fecha:', transactionDate],
      ['Forma de Pago:', paymentMethod],
      ['Descripción:', description],
    ];
    const detailRows = rows
      .map(
        ([label, value]) => `
        <tr>
          <td style="width: 40%; ${LABEL_STYLE}">${label}</td>
          <td style="${VALUE_STYLE}">${escapeHtml(value)}</td>
        </tr>`,
      )
      .join('');

    return EmailHelper.renderLayout(`
      <h2 style="${HEADING_STYLE}">¡Gracias por tu pago!</h2>
      <p style="${TEXT_STYLE}">
        A continuación, te detallamos los datos del comprobante de tu transacción realizada a través de <strong>TekoApp</strong>:
      </p>
      <table width="100%" border="0" cellspacing="0" cellpadding="10" style="border: 1px solid ${COLOR.border}; border-radius: 8px; font-size: 14px; color: ${COLOR.navy};">
        ${detailRows}
        <tr bgcolor="${COLOR.background}" style="font-size: 16px; font-weight: bold;">
          <td>Monto Total:</td>
          <td style="color: ${COLOR.primary};">${escapeHtml(String(amount))}</td>
        </tr>
      </table>
    `);
  }

  /** Estructura común: logotipo de texto, cuerpo y pie. */
  private static renderLayout(
    body: string,
    footerNotice: string = DEFAULT_FOOTER_NOTICE,
    supportNotice: string = DEFAULT_SUPPORT_NOTICE,
  ): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; width: 100%; background-color: ${COLOR.background}; font-family: ${FONT_STACK}; -webkit-text-size-adjust: none; -webkit-font-smoothing: antialiased;">
  <table width="100%" bgcolor="${COLOR.background}" border="0" cellspacing="0" cellpadding="16" style="font-family: ${FONT_STACK};">
    <tr>
      <td align="center" valign="top">
        <table width="100%" bgcolor="${COLOR.white}" border="0" cellspacing="0" cellpadding="24" style="max-width: 600px; border: 1px solid ${COLOR.border}; border-radius: 8px;">
          <tr>
            <td align="left" style="border-bottom: 1px solid ${COLOR.border}; font-size: 24px; font-weight: bold; color: ${COLOR.navy};">
              Teko<span style="color: ${COLOR.primary};">App</span>
            </td>
          </tr>
          <tr>
            <td valign="top">
              ${body}
            </td>
          </tr>
          <tr>
            <td style="border-top: 1px solid ${COLOR.border}; color: ${COLOR.textSecondary}; font-size: 12px; line-height: 20px;">
              ${footerNotice} <strong>${supportNotice}</strong>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  private static renderValidity(validity?: string): string {
    return validity
      ? ` Por motivos de seguridad, este enlace tendrá una vigencia de ${escapeHtml(validity)}.`
      : '';
  }

  private static renderButton(link: string, label: string): string {
    return `
      <table align="center" border="0" cellspacing="0" cellpadding="0">
        <tr>
          <td align="center" style="border-radius: 8px; background-color: ${COLOR.primary};">
            <a href="${escapeHtml(link)}" style="background-color: ${COLOR.primary}; border-radius: 8px; color: ${COLOR.white}; display: inline-block; font-size: 16px; font-weight: bold; line-height: 45px; padding: 0 32px; text-decoration: none; -webkit-text-size-adjust: none;">${label}</a>
          </td>
        </tr>
      </table>`;
  }
}
