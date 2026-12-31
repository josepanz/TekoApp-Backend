import { Injectable, Logger } from '@nestjs/common';
import { SessionRevocationReason } from '@prisma/client';

import * as DTO from '@api/auth/dtos';
import { MFA_MANAGE_MAX_FAILURES } from '@modules/auth/constants';
import {
  MfaInvalidCredentialsException,
  MfaTooManyAttemptsException,
} from '@modules/auth/exceptions/mfa.exceptions';
import { MfaThrottleRepository } from '@modules/auth/repositories';
import { AuthService } from '@modules/auth/services/auth.service';
import { MfaService } from '@modules/auth/services/mfa.service';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { EmailService } from '@modules/email/services/email.service';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';

/** Administración del MFA propio, con freno a los intentos fallidos. */
@Injectable()
export class AuthMfaApiService {
  private readonly logger = new Logger(AuthMfaApiService.name);

  constructor(
    private readonly mfaService: MfaService,
    private readonly authService: AuthService,
    private readonly throttle: MfaThrottleRepository,
    private readonly userService: UsersDBService,
    private readonly emailService: EmailService,
    private readonly sessions: UserSessionsDbService,
  ) {}

  async status(userId: number): Promise<DTO.MfaStatusResponseDTO> {
    return await this.mfaService.status(userId);
  }

  /** Pide la contraseña: un access token robado no alcanza para dejar afuera al dueño. */
  async enroll(
    userId: number,
    email: string,
    encryptedPassword: string,
  ): Promise<DTO.MfaEnrollmentResponseDTO> {
    return await this.throttled(userId, async () => {
      if (
        !(await this.authService.verifyOwnPassword(email, encryptedPassword))
      ) {
        throw new MfaInvalidCredentialsException();
      }
      return await this.mfaService.enroll(userId, email);
    });
  }

  async confirm(
    userId: number,
    code: string,
    currentSid: string | undefined,
  ): Promise<DTO.MfaRecoveryCodesResponseDTO> {
    const recoveryCodes = await this.throttled(userId, () =>
      this.mfaService.confirm(userId, code),
    );
    await this.revokeOtherSessions(userId, currentSid);
    this.notify(userId, EmailTypeEnum.MFA_ENABLED);
    return { recoveryCodes };
  }

  /** Contraseña y código fallan igual: no se puede saber cuál de los dos estuvo mal. */
  async disable(
    userId: number,
    email: string,
    dto: DTO.DisableMfaRequestDTO,
  ): Promise<void> {
    const method = await this.throttled(userId, async () => {
      const passwordOk = await this.authService.verifyOwnPassword(
        email,
        dto.password,
      );
      const mfa = passwordOk ? await this.mfaService.findEnabled(userId) : null;
      const used = mfa ? await this.mfaService.verify(mfa, dto, email) : null;
      if (!used) throw new MfaInvalidCredentialsException();
      await this.mfaService.disable(mfa.id);
      return used;
    });
    if (method === 'RECOVERY_CODE') {
      this.logger.warn(
        `Código de recuperación MFA usado para desactivar, usuario ${userId}`,
      );
      this.notify(userId, EmailTypeEnum.MFA_RECOVERY_CODE_USED);
    }
    this.notify(userId, EmailTypeEnum.MFA_DISABLED);
  }

  async regenerateRecoveryCodes(
    userId: number,
    code: string,
  ): Promise<DTO.MfaRecoveryCodesResponseDTO> {
    const recoveryCodes = await this.throttled(userId, () =>
      this.mfaService.regenerateRecoveryCodes(userId, code),
    );
    return { recoveryCodes };
  }

  /**
   * Al activar el MFA, las sesiones abiertas sin segundo factor no se pueden renovar más. Un token
   * sin `sid` no identifica la actual, así que se cierran todas. Si falla no se pierde la
   * respuesta: el MFA ya quedó activo y los códigos se muestran una sola vez.
   */
  private async revokeOtherSessions(
    userId: number,
    currentSid: string | undefined,
  ): Promise<void> {
    try {
      await this.sessions.revokeOthers(
        userId,
        currentSid ?? '',
        SessionRevocationReason.USER_REVOKED,
      );
    } catch (error) {
      this.logger.error(
        `No se pudieron cerrar las otras sesiones del usuario ${userId} al activar el MFA: ${String(error)}`,
      );
    }
  }

  /** El intento se cuenta antes de ejecutar (vale para pedidos en paralelo) y se borra al acertar. */
  private async throttled<T>(
    userId: number,
    operation: () => Promise<T>,
  ): Promise<T> {
    const { count, retryAfterSeconds } = await this.throttle.register(userId);
    if (count > MFA_MANAGE_MAX_FAILURES) {
      throw new MfaTooManyAttemptsException(retryAfterSeconds);
    }
    const result = await operation();
    await this.throttle.clear(userId);
    return result;
  }

  /** Aviso por correo sin demorar ni tumbar la respuesta. */
  private notify(userId: number, emailType: EmailTypeEnum): void {
    void (async () => {
      try {
        const user = await this.userService.findUserById(userId);
        await this.emailService.sendEmailByType(user.email, emailType, user);
      } catch (error) {
        this.logger.error(
          `Error enviando el aviso de seguridad ${emailType} al usuario ${userId}: ${String(error)}`,
        );
      }
    })();
  }
}
