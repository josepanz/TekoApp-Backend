import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { UserStatus } from '@prisma/client';

import * as DTO from '@api/users/dtos';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { SupportedLanguage, t } from '@common/i18n/i18n.helper';
import { MfaNotEnabledException } from '@modules/auth/exceptions/mfa.exceptions';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { MfaService } from '@modules/auth/services/mfa.service';
import { hasStaffPermission } from '@modules/auth/staff/staff-permissions';
import { EmailHelper } from '@modules/email/helpers/email.helper';
import { EmailService } from '@modules/email/services/email.service';
import { IMfaResetTarget } from '@modules/user-mfa-db/interfaces/user-mfa-db.interface';
import { UserMfaDbService } from '@modules/user-mfa-db/services/user-mfa-db.service';

/** Operaciones de soporte sobre la verificación en dos pasos. */
@Injectable()
export class UsersMfaSupportService {
  private readonly logger = new Logger(UsersMfaSupportService.name);

  constructor(
    private readonly mfaDb: UserMfaDbService,
    private readonly mfaService: MfaService,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Da de baja el MFA de un usuario que perdió su segundo factor, cierra sus sesiones y le avisa.
   * Nadie restablece el propio, y una cuenta de staff solo la restablece `admin:all`.
   */
  async reset(
    referenceId: string,
    reason: string,
    operator: IUserDataOnJwt,
  ): Promise<void> {
    const target = await this.mfaDb.findResetTarget(referenceId);
    if (!target || target.status === UserStatus.DELETED) {
      throw new NotFoundException(t('users.NOT_FOUND'));
    }
    this.assertAllowed(target, operator);
    if (!target.mfa?.enabledAt) throw new MfaNotEnabledException();

    const sessions = await this.mfaService.supportReset({
      mfaId: target.mfa.id,
      userId: target.id,
      actor: operator.referenceId,
      reason: `MFA_SUPPORT_RESET: ${reason}`,
    });
    this.logger.warn(
      `MFA restablecido por soporte: usuario=${referenceId} actor=${operator.referenceId} sesiones=${sessions}`,
    );
    void this.notify(target);
  }

  async reencryptSecrets(): Promise<DTO.MfaReencryptResponseDTO> {
    return await this.mfaService.reencryptAll();
  }

  private assertAllowed(
    target: IMfaResetTarget,
    operator: IUserDataOnJwt,
  ): void {
    const permissions = [
      ...target.permissions.map((p) => p.permission.name),
      ...target.roles.flatMap((r) =>
        r.role.rolePermissions.map((p) => p.permission.name),
      ),
    ];
    const isOwnAccount = operator.id === target.id;
    const needsAdmin =
      hasStaffPermission(permissions) &&
      !operator.permissions.includes(PERMISSIONS.ADMIN.ALL);
    if (isOwnAccount || needsAdmin) {
      throw new ForbiddenException(t('auth.NO_PERMISSIONS_ASSIGNED'));
    }
  }

  /** Aviso en el idioma del usuario, sin demorar ni tumbar la respuesta. */
  private async notify(target: IMfaResetTarget): Promise<void> {
    const lang: SupportedLanguage = target.preferredLanguage?.code.startsWith(
      'en',
    )
      ? 'en'
      : 'es';
    try {
      await this.emailService.send({
        to: target.email,
        subject: t('email.MFA_RESET_SUBJECT', undefined, lang),
        content: EmailHelper.createMfaResetTemplate(
          `${target.firstName} ${target.lastName}`,
          lang,
        ),
      });
    } catch (error) {
      this.logger.error(
        `No se pudo avisar el restablecimiento de MFA al usuario ${target.id}: ${String(error)}`,
      );
    }
  }
}
