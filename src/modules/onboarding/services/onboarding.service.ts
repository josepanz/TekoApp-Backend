import { Prisma, UserStatus, UserProfileStatus } from '@prisma/client';
import { Injectable, Logger } from '@nestjs/common';

import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthPasswordService } from '@modules/auth/services/auth-password.service';
import { EmailService } from '@modules/email/services/email.service';
import { EmailQuotaService } from '@modules/email/services/email-quota.service';
import { PasswordPolicyHelper } from '@modules/auth/helpers';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';
import { EmailRulesService } from '@modules/email-rules/services/email-rules.service';
import { maskEmail } from '@common/helpers/log-redaction.helper';

/**
 * Servicio de Onboarding - Lógica de Negocio
 * Maneja el registro público de nuevos usuarios
 */
@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly usersRepository: UsersDBService,
    private readonly passwordService: AuthPasswordService,
    private readonly emailService: EmailService,
    private readonly emailQuota: EmailQuotaService,
    private readonly emailRules: EmailRulesService,
  ) {}

  /**
   * Registra un nuevo usuario en el sistema.
   *
   * Si el correo ya está registrado no falla ni toca esa cuenta: avisa a su dueño. Quien se
   * registra recibe la misma respuesta en los dos casos, y también si las reglas de email rechazan
   * la dirección (no se crea la cuenta ni se manda correo).
   */
  async registerUser(data: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
    password: string;
    acceptedTerms: boolean;
  }): Promise<void> {
    // Antes de tocar la base: una contraseña débil tiene que fallar igual exista o no el correo.
    PasswordPolicyHelper.assertComplexity(data.password);

    // También antes de la base, para que la consulta cueste lo mismo exista o no el correo.
    if (!(await this.emailRules.isAllowed(data.email, 'onboarding'))) {
      // Mismo costo de bcrypt que el alta.
      this.passwordService.hashPassword(data.password);
      return;
    }

    try {
      // 1. Crear usuario
      const createdUser = await this.usersRepository.create({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        createdBy: data.email,
        status: UserStatus.PENDING_VERIFICATION,
        profileStatus: UserProfileStatus.DOCUMENT_PENDING,
        isEmployee: false,
        isLdap: false,
        acceptedTermsAt: data.acceptedTerms ? new Date() : null,
        documentTypeId: 1,
      });

      // 2. Crear credenciales (reutilizar lógica de passwords)
      await this.passwordService.createOrUpdatePassword(
        createdUser.id,
        data.password,
      );

      // 3. Enviar email de verificación (sin esperar)
      void this.emailService
        .sendEmailByType(data.email, EmailTypeEnum.VERIFICATION, createdUser)
        .catch((error: Error) => {
          this.logger.error(
            `Error enviando email de verificación: ${error.message}`,
          );
        });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === (PrismaErrorCodes.UniqueConstraintFailed as string)
      ) {
        // Mismo costo de bcrypt que el alta, para que el tiempo no delate la cuenta.
        this.passwordService.hashPassword(data.password);
        void this.notifyRegistrationAttempt(data.email);
        return;
      }
      throw error;
    }
  }

  private async notifyRegistrationAttempt(email: string): Promise<void> {
    try {
      if (!(await this.emailQuota.tryAcquire(email))) return;
      const owner = await this.usersRepository.findByEmail(email);
      if (!owner) return;
      await this.emailService.sendEmailByType(
        email,
        EmailTypeEnum.REGISTRATION_ATTEMPT,
        owner,
      );
    } catch (error) {
      this.logger.error(
        `Error avisando el intento de registro a ${maskEmail(email)}: ${String(error)}`,
      );
    }
  }
}
