import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';
import { EmailHelper } from '@modules/email/helpers/email.helper';
import { formatLinkValidity } from '@modules/email/helpers/link-validity.helper';
import { ISendEmailOptions } from '@modules/email/interfaces/email.interface';
import { TokenType } from '@common/enum/token-type.enum';
import { LinkTokenService } from '@modules/link-token/link-token.service';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { ConfigType } from '@nestjs/config';
import { Users } from '@prisma/client';
import { formatInTimeZone } from 'date-fns-tz';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';

import { t } from '@common/i18n/i18n.helper';
import {
  maskEmail,
  redactSensitive,
} from '@common/helpers/log-redaction.helper';
@Injectable()
export class EmailService {
  private transporter: Transporter;
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @Inject(APP_CONFIG.KEY)
    private configService: ConfigType<AppConfigType>,
    private readonly linkTokenService: LinkTokenService,
  ) {
    this.initializeTransporter();
  }

  /**
   * Inicializa el transporter de nodemailer con la configuración del servicio de correo.
   * @remarks
   * Esta función configura el transporter utilizando los parámetros definidos en la configuración
   * de la aplicación, como el host, puerto, usuario y contraseña del servidor SMTP.
   * @returns void
   * @throws Error si la configuración del correo es inválida.
   */
  private initializeTransporter() {
    this.transporter = nodemailer.createTransport({
      host: this.configService.email.host,
      port: this.configService.email.port,
      secure: false, // true for 465, false for other ports
      requireTLS: this.configService.email.requireTls, // STARTTLS o no se envía
      auth: {
        user: this.configService.email.user,
        pass: this.configService.email.password,
      },
    });
  }

  /**
   * Función que se encarga del envio de correo.
   * @param ISendEmailOptions Objeto que contiene: to (a quien), subject (asunto), content (contenido del correo).
   * @throws InternalServerErrorException si ocurre un error al enviar el correo.
   * @remarks
   * Este método utiliza nodemailer para enviar un correo electrónico con el contenido enviado
   * @returns void
   */
  async send({ to, subject, content }: ISendEmailOptions): Promise<void> {
    try {
      const mailOptions = {
        from: `Soporte TekoApp <${this.configService.email.dir}>`,
        to: to,
        subject: subject,
        html: content,
      };

      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Correo enviado a: ${maskEmail(to)}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(
        `Error al enviar el correo a ${maskEmail(to)}: ${errorMessage}`,
      );
      throw new InternalServerErrorException(
        t('email.SET_PASSWORD_SEND_ERROR'),
      );
    }
  }

  /**
   * Envía un correo electrónico basado en el tipo especificado.
   * @param to Dirección de correo del destinatario.
   * @param emailType Tipo de correo a enviar (por ejemplo, 'VERIFICATION').
   * @param user Usuario.
   * @throws NotFoundException si el usuario no es encontrado o está inactivo.
   * @throws InternalServerErrorException si el tipo de correo no es reconocido.
   * @remarks
   * Este método maneja diferentes tipos de correos electrónicos. Actualmente, soporta
   * el envío de correos de verificación de usuario, generando un token temporal y
   * utilizando el servicio de usuarios para obtener la información necesaria.
   * El correo incluye una plantilla HTML personalizada.
   * @returns void
   */
  async sendEmailByType(
    to: string,
    emailType: EmailTypeEnum,
    user?: Users,
    tokenExpiresOverride?: string,
    extraData?: { dto: Record<string, unknown>; description: string },
  ): Promise<void> {
    if (extraData) {
      this.logger.debug(
        `Datos adicionales para el correo: ${extraData.description} - ${JSON.stringify(redactSensitive(extraData.dto))}`,
      );
    }
    switch (emailType) {
      case EmailTypeEnum.VERIFICATION: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }

        const ttl = this.configService.authentication.linkTtl.emailVerification;
        const linkToken = await this.linkTokenService.issue(
          TokenType.EMAIL_VERIFICATION,
          user.referenceId,
          ttl,
        );

        const userVerificationLink = `${this.configService.frontendUrl}/auth/verify-email/confirm?token=${linkToken}`;
        await this.send({
          to,
          subject: 'Verificación de correo',
          content: EmailHelper.createUserVerificationTemplate(
            user.firstName + ' ' + user.lastName,
            userVerificationLink,
            formatLinkValidity(ttl),
          ),
        });
        break;
      }
      case EmailTypeEnum.FORGOT_PASSWORD: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }

        const ttl =
          tokenExpiresOverride ??
          this.configService.authentication.linkTtl.passwordReset;
        const linkToken = await this.linkTokenService.issue(
          TokenType.PASSWORD_RESET,
          user.referenceId,
          ttl,
        );

        const forgotPasswordLink = `${this.configService.frontendUrl}/auth/reset-password?token=${linkToken}`;
        await this.send({
          to,
          subject: 'Olvidé mi contraseña',
          content: EmailHelper.createUserForgotPasswordTemplate(
            user.firstName + ' ' + user.lastName,
            forgotPasswordLink,
            formatLinkValidity(ttl),
          ),
        });
        break;
      }
      case EmailTypeEnum.CREATE_PASSWORD: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }

        const ttl = this.configService.authentication.linkTtl.passwordCreate;
        const linkToken = await this.linkTokenService.issue(
          TokenType.PASSWORD_CREATE,
          user.referenceId,
          ttl,
        );

        const createPasswordLink = `${this.configService.frontendUrl}/auth/set-password?token=${linkToken}`;

        await this.send({
          to,
          subject: 'Creá tu contraseña',
          content: EmailHelper.createPasswordCreationTemplate(
            user.firstName + ' ' + user.lastName,
            createPasswordLink,
            formatLinkValidity(ttl),
          ),
        });
        break;
      }

      // Tarea 6 (platform-hardening-2026-09, 2026-09-14): avisos de seguridad — reusan
      // `createGenericNotificationTemplate` (I-05) en vez de una plantilla propia por evento,
      // porque ninguno lleva un link de acción (a diferencia de VERIFICATION/FORGOT_PASSWORD/
      // CREATE_PASSWORD, que sí son botón-con-token).
      case EmailTypeEnum.LOGIN: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        await this.send({
          to,
          subject: 'Nuevo inicio de sesión',
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            'Nuevo inicio de sesión',
            'Detectamos un inicio de sesión en tu cuenta. Si fuiste vos, no necesitás hacer nada.',
          ),
        });
        break;
      }

      case EmailTypeEnum.PASSWORD_CHANGED: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        await this.send({
          to,
          subject: 'Tu contraseña cambió',
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            'Tu contraseña cambió',
            'Confirmamos que la contraseña de tu cuenta fue actualizada. Si no fuiste vos, contactanos de inmediato.',
          ),
        });
        break;
      }

      case EmailTypeEnum.PASSWORD_RESET: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        await this.send({
          to,
          subject: 'Tu contraseña fue restablecida',
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            'Tu contraseña fue restablecida',
            'Tu contraseña se restableció correctamente. Si no fuiste vos, contactanos de inmediato.',
          ),
        });
        break;
      }

      case EmailTypeEnum.ACCOUNT_LOCKED: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        const rawLockedUntil = extraData?.dto?.lockedUntil;
        const until =
          typeof rawLockedUntil === 'string'
            ? formatInTimeZone(
                new Date(rawLockedUntil),
                'Etc/GMT+3',
                "dd/MM/yyyy 'a las' HH:mm",
              )
            : null;
        await this.send({
          to,
          subject: 'Bloqueamos tu acceso temporalmente',
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            'Acceso bloqueado temporalmente',
            `Por varios intentos fallidos de inicio de sesión bloqueamos el acceso a tu cuenta temporalmente${until ? ` hasta el ${until} (hora de Paraguay)` : ''}. Si no fuiste vos, cambiá tu contraseña desde "Olvidé mi contraseña".`,
          ),
        });
        break;
      }

      case EmailTypeEnum.REGISTRATION_ATTEMPT: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        await this.send({
          to,
          subject: t('email.REGISTRATION_ATTEMPT_SUBJECT'),
          content: EmailHelper.createRegistrationAttemptTemplate(
            `${user.firstName} ${user.lastName}`,
            `${this.configService.frontendUrl}/auth/forgot-password`,
          ),
        });
        break;
      }

      case EmailTypeEnum.MFA_ENABLED:
      case EmailTypeEnum.MFA_DISABLED:
      case EmailTypeEnum.MFA_RECOVERY_CODE_USED: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        const key = `email.${emailType.replace(/-/g, '_')}`;
        const subject = t(`${key}_SUBJECT`);
        await this.send({
          to,
          subject,
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            subject,
            t(`${key}_MESSAGE`),
          ),
        });
        break;
      }

      case EmailTypeEnum.PAYMENT_METHOD_CREATED: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        const methodLabel =
          typeof extraData?.dto?.methodLabel === 'string'
            ? extraData.dto.methodLabel
            : undefined;
        await this.send({
          to,
          subject: 'Agregaste un nuevo medio de pago',
          content: EmailHelper.createGenericNotificationTemplate(
            `${user.firstName} ${user.lastName}`,
            'Medio de pago agregado',
            methodLabel
              ? `Agregaste ${methodLabel} como medio de pago.`
              : 'Agregaste un nuevo medio de pago a tu cuenta.',
          ),
        });
        break;
      }

      // Comprobante de pago (I-05/tarea 6): el switch queda listo, pero HOY no hay ningún
      // llamador real — `PaymentStatus.COMPLETED` no tiene ningún escritor en el código
      // (bloqueado por I-02/0014-dinelco-checkout-integration, mismo motivo que dejó
      // `PAYMENT_RECEIVED` sin implementar en la spec de notificaciones I-05). Se deja
      // enganchado (no solo declarado) para no repetir este trabajo cuando el pago real exista.
      case EmailTypeEnum.PAYMENT_RECEIPT: {
        if (!user) {
          this.logger.warn(
            `Usuario con email ${maskEmail(to)} no encontrado o inactivo.`,
          );
          throw new NotFoundException(t('email.USER_NOT_FOUND_OR_INACTIVE'));
        }
        const receipt = extraData?.dto as
          | {
              operationNumber: string;
              authorizationCode: string;
              merchantName: string;
              transactionDate: string;
              amount: number | string;
              paymentMethod: string;
              description: string;
            }
          | undefined;
        if (!receipt) {
          throw new InternalServerErrorException(
            t('email.PAYMENT_RECEIPT_DATA_REQUIRED'),
          );
        }
        await this.send({
          to,
          subject: 'Comprobante de pago',
          content: EmailHelper.createPaymentReceiptTemplate(
            receipt.operationNumber,
            receipt.authorizationCode,
            receipt.merchantName,
            receipt.transactionDate,
            receipt.amount,
            receipt.paymentMethod,
            receipt.description,
          ),
        });
        break;
      }

      default: {
        this.logger.warn(`Tipo de email no reconocido`);
        throw new InternalServerErrorException(t('email.UNKNOWN_EMAIL_TYPE'));
      }
    }
  }
}
