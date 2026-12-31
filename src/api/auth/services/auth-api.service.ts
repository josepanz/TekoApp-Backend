import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Users, UserStatus } from '@prisma/client';

import * as DTO from '@api/auth/dtos';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthService } from '@modules/auth/services/auth.service';
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';
import { EmailService } from '@modules/email/services/email.service';
import { EmailQuotaService } from '@modules/email/services/email-quota.service';
import {
  InvalidCredentialsException,
  UnverifiedEmailException,
} from '@modules/auth/exceptions/invalid-credentials.exception';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { UploadsAccessService } from '@api/uploads/services/uploads-access.service';
import { LinkTokenService } from '@modules/link-token/link-token.service';
import {
  IRefreshResult,
  ISessionClient,
} from '@modules/auth/interfaces/session.interface';
import { TokenType } from '@common/enum/token-type.enum';
import { t } from '@common/i18n/i18n.helper';

@Injectable()
export class AuthApiService {
  private readonly logger = new Logger(AuthApiService.name);

  constructor(
    private readonly userService: UsersDBService,
    private readonly authService: AuthService,
    private readonly emailService: EmailService,
    private readonly emailQuota: EmailQuotaService,
    private readonly linkTokenService: LinkTokenService,
    private readonly uploadsService: UploadsService,
    private readonly uploadsAccessService: UploadsAccessService,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {}

  /**
   * Tarea 6 (platform-hardening-2026-09, 2026-09-14): avisos de seguridad por email — nunca
   * deben poder tumbar el flujo principal (login/cambio de contraseña) si el SMTP falla, así
   * que se atrapan acá y solo se loguean. Mismo criterio que `UsersDBService.createUser` ya usa
   * para el email de verificación.
   */
  private sendSecurityEmail(
    to: string,
    emailType: EmailTypeEnum,
    user: Users,
    extraData?: { dto: Record<string, unknown>; description: string },
  ): void {
    void (async () => {
      try {
        if (extraData) {
          await this.emailService.sendEmailByType(
            to,
            emailType,
            user,
            undefined,
            extraData,
          );
        } else {
          await this.emailService.sendEmailByType(to, emailType, user);
        }
      } catch (error) {
        this.logger.error(
          `Error enviando el aviso de seguridad ${emailType} a ${to}: ${String(error)}`,
        );
      }
    })();
  }

  /**
   * Clave pública RSA (PEM) para que un cliente sin servidor propio (mobile) pueda cifrar el
   * login sin llevarla hardcodeada — ver `PublicKeyResponseDTO`.
   */
  publicKey(): DTO.PublicKeyResponseDTO {
    return { publicKeyPem: this.configService.authentication.publicKey };
  }

  /**
   * `avatarKey` es la key de S3 (permanente); acá se resuelve a una URL presignada fresca (expira
   * en 900s) en el momento de la respuesta — nunca se persiste ni cachea esta URL.
   */
  private resolveAvatarUrl(avatarKey: string | null): Promise<string | null> {
    if (!avatarKey) return Promise.resolve(null);
    return this.uploadsService.getPresignedUrl(avatarKey);
  }

  async handleLogin(
    dto: DTO.LoginUserDTO,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<DTO.LoginUserResponseDTO> {
    let loginResult: Awaited<ReturnType<AuthService['login']>>;
    try {
      loginResult = await this.authService.login({
        email: dto.email,
        encryptedPassword: dto.encryptedPassword,
        userAgent,
        ipAddress,
        rembemberMe: dto.rememberMe,
      });
    } catch (error) {
      // DEF-BE-070: aviso al dueño solo en el intento que dispara el bloqueo temporal.
      if (
        error instanceof AccountLockedException &&
        error.newlyLocked &&
        error.user
      ) {
        this.sendSecurityEmail(
          error.user.email,
          EmailTypeEnum.ACCOUNT_LOCKED,
          error.user,
          {
            dto: { lockedUntil: error.lockedUntil.toISOString() },
            description: 'Bloqueo temporal de login',
          },
        );
      }
      throw error;
    }

    if (!loginResult.success) {
      // El correo que le falta a la cuenta (crear la contraseña o verificarse) sale después de
      // responder, con el mismo 401 que recibe un correo inexistente.
      if (loginResult.pending) {
        this.sendAccountEmail(
          dto.email,
          loginResult.pending === 'EMAIL_VERIFICATION'
            ? EmailTypeEnum.VERIFICATION
            : EmailTypeEnum.CREATE_PASSWORD,
        );
      }
      throw new InvalidCredentialsException();
    }

    if (loginResult.mfaToken) {
      return { mfaRequired: true, mfaToken: loginResult.mfaToken };
    }

    // Tarea 6: aviso de seguridad de "nuevo inicio de sesión" — no bloquea la respuesta del
    // login (fire-and-forget vía sendSecurityEmail).
    if (loginResult.user) {
      this.sendSecurityEmail(
        loginResult.user.email,
        EmailTypeEnum.LOGIN,
        loginResult.user,
      );
    }
    return {
      login: true,
      accessToken: loginResult.accessToken,
      refreshToken: loginResult.refreshToken,
    };
  }

  /** Segundo paso del login con MFA: mismos avisos que un login sin MFA. */
  async handleMfaLogin(
    dto: DTO.LoginMfaDTO,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<DTO.LoginUserResponseDTO & { rememberMe: boolean }> {
    const result = await this.authService.loginWithMfa({
      mfaToken: dto.mfaToken,
      code: dto.code,
      recoveryCode: dto.recoveryCode,
      rememberMe: dto.rememberMe,
      userAgent,
      ipAddress,
    });
    this.sendSecurityEmail(result.user.email, EmailTypeEnum.LOGIN, result.user);
    if (result.method === 'RECOVERY_CODE') {
      this.sendSecurityEmail(
        result.user.email,
        EmailTypeEnum.MFA_RECOVERY_CODE_USED,
        result.user,
      );
    }
    return {
      login: true,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      rememberMe: result.rememberMe,
    };
  }

  async createPasswordWithToken(dto: DTO.CreatePasswordDTO): Promise<{
    success: boolean;
    message: string;
  }> {
    return await this.linkTokenService.redeem(
      TokenType.PASSWORD_CREATE,
      dto.token,
      async (sub) => {
        const user = await this.userService.findActiveUserByReferenceId(sub);
        // El usuario sale del link; un correo en el pedido (clientes previos) debe coincidir.
        if (!user || (dto.email && dto.email !== user.email)) {
          throw new UnauthorizedException(t('auth.INVALID_OR_EXPIRED_TOKEN'));
        }
        const created = await this.authService.createPassword({
          email: user.email,
          encryptedPassword: dto.encryptedPassword,
        });
        await this.confirmEmail(user);
        return created;
      },
    );
  }

  /**
   * Quien completa una operación desde un link enviado a su correo demostró que la dirección es
   * suya. Solo pasa a ACTIVE quien está pendiente de verificar.
   */
  private async confirmEmail(user: Users): Promise<void> {
    if (user.status === UserStatus.PENDING_VERIFICATION) {
      await this.authService.verifyUser(user.id);
    }
  }

  async updatePassword(
    dto: DTO.UpdateUserPasswordDTO,
    sessionEmail: string,
  ): Promise<{ success: boolean; message: string }> {
    // Solo la contraseña propia: el email del cuerpo tiene que ser el de la sesión.
    if (dto.email.toLowerCase() !== sessionEmail.toLowerCase()) {
      throw new ForbiddenException(t('auth.INVALID_CREDENTIALS'));
    }
    const result = await this.authService.changePassword(dto);
    // Tarea 6: confirmación de "tu contraseña cambió" — si no fue el usuario, tiene rastro.
    this.sendSecurityEmail(
      result.user.email,
      EmailTypeEnum.PASSWORD_CHANGED,
      result.user,
    );
    return result;
  }

  async changeExpiredPassword(
    dto: DTO.ChangeExpiredPasswordDTO,
  ): Promise<{ success: boolean; message: string }> {
    let result: Awaited<ReturnType<AuthService['changeExpiredPassword']>>;
    try {
      result = await this.authService.changeExpiredPassword(dto);
    } catch (error) {
      if (error instanceof UnverifiedEmailException) {
        this.sendAccountEmail(dto.email, EmailTypeEnum.VERIFICATION);
      }
      throw error;
    }
    this.sendSecurityEmail(
      result.user.email,
      EmailTypeEnum.PASSWORD_CHANGED,
      result.user,
    );
    return result;
  }

  async generateNonce(): Promise<DTO.NonceResponseDTO> {
    return await this.authService.generateNonce();
  }

  me(user: IUserDataOnJwt): DTO.MeResponseDTO {
    return {
      id: user.referenceId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.userStatus,
      profileStatus: user.profileStatus,
      accessLevelId: user.accessLevelId,
      roles: user.roles,
      permissions: user.permissions,
    };
  }

  /**
   * Autoedición de perfil — el propio usuario actualiza sus datos básicos (nunca email, status,
   * ni nada administrativo, ver `UpdateMeRequestDTO`). No requiere `USER.UPDATE`: la propiedad
   * viene de `user.id` (JWT), no de un permiso.
   */
  async updateMe(
    user: IUserDataOnJwt,
    dto: DTO.UpdateMeRequestDTO,
  ): Promise<DTO.MeResponseDTO> {
    if (dto.avatarKey) {
      await this.uploadsAccessService.assertOwnAvatarKey(dto.avatarKey, user);
    }
    const updated = await this.userService.updateUser(
      user.id,
      {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phoneNumber: dto.phoneNumber,
        avatarKey: dto.avatarKey,
        shareContactInfo: dto.shareContactInfo,
      },
      user.email,
    );

    return {
      id: updated.referenceId,
      email: updated.email,
      firstName: updated.firstName,
      lastName: updated.lastName,
      avatarUrl: await this.resolveAvatarUrl(updated.avatarKey),
      status: updated.status,
      profileStatus: updated.profileStatus,
      accessLevelId: updated.accessLevelId,
      roles: user.roles,
      permissions: user.permissions,
      shareContactInfo: updated.shareContactInfo,
    };
  }

  async forgotPassword(
    dto: DTO.ForgotUserPasswordDTO,
  ): Promise<{ success: boolean; message: string }> {
    const result = await this.linkTokenService.redeem(
      TokenType.PASSWORD_RESET,
      dto.token,
      async (sub) => {
        const user = await this.userService.findActiveUserByReferenceId(sub);
        if (!user) {
          throw new UnauthorizedException(t('auth.INVALID_OR_EXPIRED_TOKEN'));
        }
        const reset = await this.authService.resetPassword({
          email: user.email,
          encryptedNewPassword: dto.encryptedNewPassword,
          encryptedConfirmPassword: dto.encryptedConfirmPassword,
        });
        await this.confirmEmail(user);
        return reset;
      },
    );
    // Tarea 6: confirmación de que el reseteo se completó — distinto del email FORGOT_PASSWORD
    // que ya se manda en la SOLICITUD del reseteo (sendPasswordResetEmail, más abajo en este
    // mismo archivo), no en la finalización.
    this.sendSecurityEmail(
      result.user.email,
      EmailTypeEnum.PASSWORD_RESET,
      result.user,
    );
    return result;
  }

  async refreshAccessToken(
    refreshToken: string,
    client?: ISessionClient,
  ): Promise<IRefreshResult> {
    return await this.authService.refreshAccessToken(refreshToken, client);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.authService.logout(refreshToken);
  }

  async scope(user: IUserDataOnJwt): Promise<DTO.UserScopeResponseDTO> {
    const [fullUser, { roles, permissions }] = await Promise.all([
      this.userService.findUserById(user.id),
      this.authService.getUserScope(user.id),
    ]);
    const avatarUrl = await this.resolveAvatarUrl(fullUser.avatarKey);

    return {
      user: {
        id: fullUser.referenceId,
        email: fullUser.email,
        phoneNumber: fullUser.phoneNumber,
        avatarUrl,
        firstName: fullUser.firstName,
        lastName: fullUser.lastName,
        status: fullUser.status,
        profileStatus: fullUser.profileStatus,
        accessLevelId: fullUser.accessLevelId,
        isEmployee: fullUser.isEmployee,
        // I-01 (borrado de cuenta): fresco desde DB — a diferencia de `me()` (GET /auth/me), que
        // solo ecoa el JWT y quedaría desactualizado durante la ventana de gracia (el JWT no se
        // reemite al pedir/cancelar el borrado). Este endpoint ya hace un `findUserById` propio,
        // no es una consulta nueva.
        deletionScheduledAt: fullUser.deletionScheduledAt,
      },
      roles,
      permissions,
    };
  }

  /**
   * Click del link de verificación (sin sesión). Solo pasa a ACTIVE a quien está pendiente: un
   * usuario ya verificado o con borrado pedido conserva su estado, pero el link se consume igual.
   */
  async verifyEmail(dto: DTO.VerifyEmailDTO): Promise<{ message: string }> {
    await this.linkTokenService.redeem(
      TokenType.EMAIL_VERIFICATION,
      dto.token,
      async (sub) => {
        const user = await this.userService.findActiveUserByReferenceId(sub);
        if (!user) {
          throw new UnauthorizedException(t('auth.INVALID_OR_EXPIRED_TOKEN'));
        }
        await this.confirmEmail(user);
      },
    );
    return { message: t('auth.EMAIL_VERIFIED') };
  }

  sendVerificationEmail(to: string): DTO.AccountEmailAcceptedResponseDTO {
    return this.acceptAccountEmail(to, EmailTypeEnum.VERIFICATION);
  }

  sendPasswordResetEmail(to: string): DTO.AccountEmailAcceptedResponseDTO {
    return this.acceptAccountEmail(to, EmailTypeEnum.FORGOT_PASSWORD);
  }

  sendPasswordCreationEmail(to: string): DTO.AccountEmailAcceptedResponseDTO {
    return this.acceptAccountEmail(to, EmailTypeEnum.CREATE_PASSWORD);
  }

  private acceptAccountEmail(
    to: string,
    emailType: EmailTypeEnum,
  ): DTO.AccountEmailAcceptedResponseDTO {
    this.sendAccountEmail(to, emailType);
    return { accepted: true, message: t('auth.ACCOUNT_EMAIL_ACCEPTED') };
  }

  /**
   * Busca la cuenta y envía el correo sin que la respuesta lo espere: ni el resultado ni el tiempo
   * de respuesta dependen de que exista. El cupo por dirección se cuenta antes de buscarla.
   */
  private sendAccountEmail(to: string, emailType: EmailTypeEnum): void {
    void (async () => {
      try {
        if (!(await this.emailQuota.tryAcquire(to))) return;
        const user = await this.userService.findActiveUserByEmail(to);
        if (!user) return;
        await this.emailService.sendEmailByType(to, emailType, user);
      } catch (error) {
        this.logger.error(
          `Error enviando el correo ${emailType} a ${to}: ${String(error)}`,
        );
      }
    })();
  }
}
