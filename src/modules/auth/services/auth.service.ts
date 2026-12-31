import {
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Users, UserStatus } from '@prisma/client';

import { AuthTokenService } from '@modules/auth/services/auth-token.service';
import { AuthPasswordService } from '@modules/auth/services/auth-password.service';
import { NonceService } from '@modules/auth/services/nonce.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { UserCredentialsWithUser } from '@/modules/auth/types';
import {
  LoginLockoutHelper,
  PasswordExpirationHelper,
} from '@modules/auth/helpers';
import {
  IRefreshResult,
  ISessionClient,
} from '@modules/auth/interfaces/session.interface';
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';
import {
  InvalidCredentialsException,
  UnverifiedEmailException,
} from '@modules/auth/exceptions/invalid-credentials.exception';
import {
  LoginAttemptsRepository,
  MfaChallengeRepository,
} from '@modules/auth/repositories';
import { MfaService } from '@modules/auth/services/mfa.service';
import {
  IMfaSecondFactor,
  MfaMethod,
} from '@modules/auth/interfaces/mfa.interface';
import {
  MfaChallengeExpiredException,
  MfaLoginCodeException,
} from '@modules/auth/exceptions/mfa.exceptions';

import { t } from '@common/i18n/i18n.helper';
/**
 * Servicio principal de autenticación - Lógica de Negocio
 * Usa helpers especializados para mantener el código organizado
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userRepository: UsersDBService,
    private readonly authTokenService: AuthTokenService,
    private readonly authPasswordService: AuthPasswordService,
    private readonly nonceService: NonceService,
    private readonly loginAttempts: LoginAttemptsRepository,
    private readonly mfaService: MfaService,
    private readonly mfaChallenges: MfaChallengeRepository,
  ) {}

  /**
   * Procesa el login completo de un usuario.
   *
   * Un correo sin credencial (inexistente o sin contraseña) o sin verificar recorre los mismos pasos
   * que una cuenta real y devuelve `success: false`; `pending` dice qué correo falta mandarle. El
   * estado de la cuenta solo se revela con la contraseña correcta.
   *
   * Esos correos cuentan sus fallos por correo y no en la credencial, también con la contraseña
   * correcta: si no, registrar un correo y probar la contraseña delataría si ya tenía cuenta.
   *
   * Con MFA activo no abre sesión: devuelve `mfaToken` y el login se completa en `loginWithMfa`.
   */
  async login(payload: {
    email: string;
    encryptedPassword: string;
    userAgent?: string;
    ipAddress?: string;
    rembemberMe: boolean;
  }): Promise<{
    success: boolean;
    pending?: 'PASSWORD_CREATION' | 'EMAIL_VERIFICATION';
    accessToken?: string;
    refreshToken?: string;
    /** Desafío MFA pendiente; con él no hay tokens. */
    mfaToken?: string;
    // Tarea 6 (platform-hardening-2026-09): el caller (AuthApiService) lo usa para el aviso de
    // seguridad "nuevo inicio de sesión" — evita un segundo lookup, el user ya está resuelto acá.
    user?: Users;
  }> {
    const userCredentials = await this.userRepository.findCredentialsByEmail(
      payload.email,
    );

    const unverified =
      userCredentials?.user.status === UserStatus.PENDING_VERIFICATION;
    // Credencial que puede abrir sesión; sin ella el contador va por correo.
    const loginCredentials = unverified ? null : userCredentials;

    // DEF-BE-070: bloqueo temporal vigente => se rechaza SIN mirar la contraseña ni contar el intento.
    this.assertNotLocked(
      loginCredentials
        ? loginCredentials.lockedUntil
        : await this.loginAttempts.findLockedUntil(payload.email),
      loginCredentials?.user,
    );

    // Desencriptar y parsear el payload: { password, nonce }
    const { password, nonce } = this.authPasswordService.decryptLoginPayload(
      payload.encryptedPassword,
    );

    // Nonce anti-replay de uso único: se valida y consume atómicamente ANTES de
    // validar la contraseña. Si no existe (nunca emitido, ya usado o expirado),
    // se rechaza con el mismo mensaje genérico para no filtrar la causa.
    const nonceValid = await this.nonceService.consume(nonce);
    if (!nonceValid) {
      throw new InvalidCredentialsException();
    }

    if (!userCredentials) {
      this.authPasswordService.simulatePasswordCheck(password);
      await this.countUnknownFailure(payload.email);
      return { success: false, pending: 'PASSWORD_CREATION' };
    }

    // Validar contraseña (texto plano ya extraído del payload)
    const isPasswordValid = this.authPasswordService.validatePassword(
      password,
      userCredentials.passwordHash,
    );

    if (unverified) {
      await this.countUnknownFailure(payload.email);
      return isPasswordValid
        ? { success: false, pending: 'EMAIL_VERIFICATION' }
        : { success: false };
    }

    if (!isPasswordValid) {
      await this.rejectFailedPassword(userCredentials);
    }

    this.validateUserStatus(userCredentials.user.status);

    // Rechazar el login si la contraseña de la credencial activa expiró
    PasswordExpirationHelper.assertNotExpired(userCredentials.expiredAt);

    // El contador de fallos no se reinicia acá: con la contraseña sola se podría limpiar entre
    // tandas de códigos y el bloqueo nunca llegaría.
    if (await this.mfaService.findEnabled(userCredentials.userId)) {
      const mfaToken = await this.mfaChallenges.create({
        userId: userCredentials.userId,
        credentialId: userCredentials.id,
        email: payload.email,
        rememberMe: payload.rembemberMe ?? false,
        userAgent: payload.userAgent,
        ipAddress: payload.ipAddress,
      });
      return { success: true, mfaToken };
    }

    return {
      success: true,
      ...(await this.openSession(userCredentials, {
        rememberMe: payload.rembemberMe,
        userAgent: payload.userAgent,
        ipAddress: payload.ipAddress,
      })),
      user: userCredentials.user,
    };
  }

  /**
   * Segundo paso del login con MFA. Cada pedido gasta un intento del desafío y cada código
   * incorrecto suma además al bloqueo temporal de la cuenta.
   */
  async loginWithMfa(
    payload: IMfaSecondFactor & {
      mfaToken: string;
      rememberMe?: boolean;
      userAgent?: string;
      ipAddress?: string;
    },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    rememberMe: boolean;
    method: MfaMethod;
    user: Users;
  }> {
    const challenge = await this.mfaChallenges.takeAttempt(payload.mfaToken);
    if (!challenge) {
      throw new MfaChallengeExpiredException();
    }

    const userCredentials = await this.userRepository.findCredentialsByEmail(
      challenge.email,
    );
    const mfa = await this.mfaService.findEnabled(challenge.userId);
    if (userCredentials?.id !== challenge.credentialId || !mfa) {
      await this.mfaChallenges.consume(payload.mfaToken);
      throw new MfaChallengeExpiredException();
    }
    this.validateUserStatus(userCredentials.user.status);
    PasswordExpirationHelper.assertNotExpired(userCredentials.expiredAt);

    const method = await this.mfaService.verify(
      mfa,
      payload,
      userCredentials.user.email,
    );
    if (!method) {
      await this.authPasswordService.handleFailedAttempt(userCredentials);
      if (challenge.remaining === 0) {
        await this.mfaChallenges.consume(payload.mfaToken);
        throw new MfaChallengeExpiredException();
      }
      throw new MfaLoginCodeException();
    }

    if (!(await this.mfaChallenges.consume(payload.mfaToken))) {
      throw new MfaChallengeExpiredException();
    }
    if (method === 'RECOVERY_CODE') {
      this.logger.warn(
        `Código de recuperación MFA usado para iniciar sesión, usuario ${challenge.userId}`,
      );
    }

    const rememberMe = payload.rememberMe ?? challenge.rememberMe;
    const tokens = await this.openSession(userCredentials, {
      rememberMe,
      userAgent: payload.userAgent ?? challenge.userAgent,
      ipAddress: payload.ipAddress ?? challenge.ipAddress,
    });
    return { ...tokens, rememberMe, method, user: userCredentials.user };
  }

  /**
   * Reautenticación con sesión iniciada, con el mismo cifrado `{ password, nonce }` del login.
   */
  async verifyOwnPassword(
    email: string,
    encryptedPassword: string,
  ): Promise<boolean> {
    let password: string;
    let nonce: string;
    try {
      ({ password, nonce } =
        this.authPasswordService.decryptLoginPayload(encryptedPassword));
    } catch {
      return false;
    }
    if (!(await this.nonceService.consume(nonce))) return false;

    const userCredentials =
      await this.userRepository.findCredentialsByEmail(email);
    return (
      !!userCredentials &&
      this.authPasswordService.validatePassword(
        password,
        userCredentials.passwordHash,
      )
    );
  }

  /**
   * Crea una contraseña para un usuario
   */
  async createPassword(payload: {
    email: string;
    encryptedPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    const user = await this.userRepository.findActiveUserByEmail(payload.email);

    if (!user) {
      throw new NotFoundException(t('auth.USER_NOT_FOUND'));
    }

    await this.authPasswordService.createOrUpdateEncryptedPassword(
      user.id,
      payload.encryptedPassword,
    );

    return {
      success: true,
      message: t('auth.PASSWORD_CREATED'),
    };
  }

  /**
   * Cambia la contraseña de un usuario
   */
  async changePassword(payload: {
    email: string;
    encryptedOldPassword: string;
    encryptedNewPassword: string;
  }): Promise<{ success: boolean; message: string; user: Users }> {
    const user = await this.userRepository.findActiveUserByEmail(payload.email);

    if (!user) {
      throw new NotFoundException(t('auth.USER_NOT_FOUND'));
    }

    const userCredentials = await this.userRepository.findCredentialsByEmail(
      payload.email,
    );

    if (!userCredentials) {
      throw new NotFoundException(t('auth.CREDENTIALS_NOT_FOUND'));
    }

    await this.authPasswordService.changeEncryptedPassword(
      userCredentials,
      payload.encryptedOldPassword,
      payload.encryptedNewPassword,
    );

    return {
      success: true,
      message: t('auth.PASSWORD_UPDATED'),
      user,
    };
  }

  /**
   * Cambia la contraseña de un usuario cuya contraseña YA expiró.
   *
   * Flujo pre-login (sin sesión JWT): valida la contraseña vieja contra el hash
   * de la credencial activa MÁS RECIENTE (aunque `expiredAt` ya pasó — la
   * expiración bloquea el login normal, no este flujo de recuperación), aplica
   * complejidad a la nueva y rota manteniendo el histórico. La nueva credencial
   * queda con `expiredAt = null`, restaurando el acceso.
   *
   * Cualquier fallo de identificación (usuario, credencial, contraseña actual, cifrado o correo
   * sin verificar) responde el mismo 401.
   */
  async changeExpiredPassword(payload: {
    email: string;
    encryptedOldPassword: string;
    encryptedNewPassword: string;
  }): Promise<{ success: boolean; message: string; user: Users }> {
    let oldPassword: string;
    let newPassword: string;
    try {
      oldPassword = this.authPasswordService.decryptPassword(
        payload.encryptedOldPassword,
      );
      newPassword = this.authPasswordService.decryptPassword(
        payload.encryptedNewPassword,
      );
    } catch {
      throw new InvalidCredentialsException();
    }

    const user = await this.userRepository.findActiveUserByEmail(payload.email);
    const userCredentials = await this.userRepository.findCredentialsByEmail(
      payload.email,
    );

    if (!user || !userCredentials) {
      this.authPasswordService.simulatePasswordCheck(oldPassword);
      throw new InvalidCredentialsException();
    }

    if (
      !this.authPasswordService.validatePassword(
        oldPassword,
        userCredentials.passwordHash,
      )
    ) {
      throw new InvalidCredentialsException();
    }

    if (user.status === UserStatus.PENDING_VERIFICATION) {
      throw new UnverifiedEmailException();
    }

    await this.authPasswordService.changePassword(
      userCredentials,
      oldPassword,
      newPassword,
    );

    return { success: true, message: t('auth.PASSWORD_UPDATED'), user };
  }

  /**
   * Genera un nonce anti-replay de uso único para el login.
   */
  async generateNonce(): Promise<{ nonce: string }> {
    const nonce = await this.nonceService.issue();
    return { nonce };
  }

  /**
   * Resetea la contraseña (forgot password)
   */
  async resetPassword(payload: {
    email: string;
    encryptedNewPassword: string;
    encryptedConfirmPassword: string;
  }): Promise<{ success: boolean; message: string; user: Users }> {
    // Desencriptar y validar que coincidan
    const newPassword = this.authPasswordService.decryptPassword(
      payload.encryptedNewPassword,
    );
    const confirmPassword = this.authPasswordService.decryptPassword(
      payload.encryptedConfirmPassword,
    );

    if (newPassword !== confirmPassword) {
      throw new UnauthorizedException(t('auth.PASSWORDS_DO_NOT_MATCH'));
    }

    const user = await this.userRepository.findActiveUserByEmail(payload.email);

    if (!user) {
      throw new NotFoundException(t('auth.USER_NOT_FOUND'));
    }

    const userCredentials = await this.userRepository.findCredentialsByEmail(
      payload.email,
    );

    if (!userCredentials) {
      throw new NotFoundException(t('auth.CREDENTIALS_NOT_FOUND'));
    }

    await this.authPasswordService.createOrUpdatePassword(user.id, newPassword);

    return {
      success: true,
      message: t('auth.PASSWORD_UPDATED'),
      user,
    };
  }

  /** Renueva la sesión (rota el refresh token). Ver `AuthTokenService.refreshSession`. */
  async refreshAccessToken(
    refreshToken: string,
    client?: ISessionClient,
  ): Promise<IRefreshResult> {
    return await this.authTokenService.refreshSession(refreshToken, client);
  }

  /** Cierra la sesión (logout). Ver `AuthTokenService.revokeRefreshToken`. */
  async logout(refreshToken: string): Promise<void> {
    await this.authTokenService.revokeRefreshToken(refreshToken);
  }

  /**
   * Obtiene el scope del usuario (roles y permisos)
   */
  async getUserScope(userId: number): Promise<{
    roles: Array<{ name: string; description: string | null }>;
    permissions: Array<{ name: string }>;
  }> {
    const roles = await this.userRepository.getUserRoles(userId);

    const userPermissions =
      await this.userRepository.getUserPermissions(userId);

    //  Obtener permisos de los roles
    const roleIds = roles.map((role) => role.id);
    const rolePermissions =
      await this.userRepository.getRolePermissions(roleIds);

    // Combinar permisos (roles + directos)
    const allPermissions = [...rolePermissions, ...userPermissions];

    // Deduplicar por 'name' (movements:read, customers:update, etc)
    const uniquePermissions = allPermissions.filter(
      (perm, index, self) =>
        index === self.findIndex((p) => p.name === perm.name),
    );

    return {
      roles: roles.map((role) => ({
        name: role.name,
        description: role.description,
      })),
      permissions: uniquePermissions,
    };
  }

  /**
   * Verifica un usuario
   */
  async verifyUser(userId: number): Promise<void> {
    await this.userRepository.verifyUser(userId);
  }

  /**
   * Valida el estado de un usuario
   */
  private validateUserStatus(status: UserStatus): void {
    switch (status) {
      case UserStatus.BLOCKED:
        // errorCode estable para que los clientes distingan el bloqueo administrativo (DEF-BE-082).
        throw new UnauthorizedException({
          message: t('auth.USER_BLOCKED'),
          errorCode: 'USER_BLOCKED',
        });
      case UserStatus.INACTIVE:
      case UserStatus.REFUSED:
        throw new UnauthorizedException(t('auth.USER_NOT_ACTIVE'));
      case UserStatus.DELETED:
        throw new UnauthorizedException(t('auth.USER_DELETED'));
      case UserStatus.PENDING_VERIFICATION:
        // El login lo corta antes, con la respuesta genérica.
        throw new InvalidCredentialsException();
      case UserStatus.PENDING_DELETION:
        // Ventana de gracia de borrado de cuenta (I-01) — login permitido a propósito: alguien
        // que se arrepiente necesita poder entrar para cancelar el pedido.
        return;
      case UserStatus.ACTIVE:
        return;
    }
  }

  /**
   * Lanza 429 si hay un bloqueo temporal vigente (DEF-BE-070).
   */
  private assertNotLocked(lockedUntil: Date | null, user?: Users): void {
    const now = new Date();
    if (lockedUntil && LoginLockoutHelper.isLocked(lockedUntil, now)) {
      throw new AccountLockedException(
        lockedUntil,
        LoginLockoutHelper.retryAfterSeconds(lockedUntil, now),
        false,
        user,
      );
    }
  }

  private async openSession(
    userCredentials: UserCredentialsWithUser,
    client: { rememberMe: boolean } & ISessionClient,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    // Resetear intentos fallidos
    await this.authPasswordService.resetFailedAttempts(userCredentials);

    // Actualizar último login
    await this.userRepository.updateLastLogin(userCredentials.userId);

    // Generar tokens
    return await this.authTokenService.generateTokens({
      user: userCredentials.user,
      ...client,
    });
  }

  /** Equivalente a `rejectFailedPassword` para un correo sin credencial. */
  private async countUnknownFailure(email: string): Promise<void> {
    const now = new Date();
    const { lockedUntil, newlyLocked } =
      await this.loginAttempts.registerFailedAttempt(email, now);
    if (lockedUntil && LoginLockoutHelper.isLocked(lockedUntil, now)) {
      throw new AccountLockedException(
        lockedUntil,
        LoginLockoutHelper.retryAfterSeconds(lockedUntil, now),
        newlyLocked,
      );
    }
  }

  /**
   * Registra el fallo (atómico) y lanza 429 si ese intento dejó la cuenta bloqueada, o el 401
   * genérico en caso contrario.
   */
  private async rejectFailedPassword(
    userCredentials: UserCredentialsWithUser,
  ): Promise<never> {
    const result =
      await this.authPasswordService.handleFailedAttempt(userCredentials);
    if (result.locked && result.lockedUntil) {
      throw new AccountLockedException(
        result.lockedUntil,
        result.retryAfterSeconds,
        result.newlyLocked,
        userCredentials.user,
      );
    }
    throw new InvalidCredentialsException();
  }
}
