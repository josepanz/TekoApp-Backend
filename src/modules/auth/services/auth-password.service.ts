import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ConfigType } from '@nestjs/config';
import { SessionRevocationReason } from '@prisma/client';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { UserCredentialsWithUser } from '@modules/auth/types';
import { CredentialsRepository } from '@modules/auth/repositories';
import {
  LoginLockoutHelper,
  PasswordExpirationHelper,
  PasswordPolicyHelper,
} from '@modules/auth/helpers';
import { LOGIN_LOCKOUT_THRESHOLD } from '@modules/auth/constants';
import { ILoginPayload } from '@modules/auth/interfaces';
import { InvalidCredentialsException } from '@modules/auth/exceptions/invalid-credentials.exception';
import { t } from '@common/i18n/i18n.helper';

@Injectable()
export class AuthPasswordService {
  private readonly dummyHash = CryptoHelper.hashValue(
    randomBytes(32).toString('hex'),
  );

  constructor(
    private readonly credentialsRepository: CredentialsRepository,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {}

  // ==================== CRYPTO OPERATIONS ====================

  /**
   * Desencripta una contraseña encriptada con RSA
   */
  decryptPassword(encryptedPassword: string): string {
    try {
      const decryptedBuffer = CryptoHelper.decrypt(encryptedPassword, 'sha256');
      return decryptedBuffer.toString('utf-8');
    } catch {
      throw new UnauthorizedException(t('auth.CREDENTIALS_PROCESSING_ERROR'));
    }
  }

  /**
   * Valida una contraseña contra su hash
   */
  validatePassword(plainPassword: string, hashedPassword: string): boolean {
    return CryptoHelper.compareHashes(plainPassword, hashedPassword);
  }

  /**
   * Valida una contraseña encriptada contra su hash
   * (desencripta primero, luego valida)
   */

  validateEncryptedPassword(
    encryptedPassword: string,
    hashedPassword: string,
  ): boolean {
    const plainPassword = this.decryptPassword(encryptedPassword);
    return this.validatePassword(plainPassword, hashedPassword);
  }

  /**
   * Desencripta y parsea el payload del login. Desde el soporte de nonce
   * anti-replay, el valor cifrado es un JSON `{"password":"...","nonce":"..."}`.
   * Si la desencriptación, el `JSON.parse` o la forma del objeto fallan, se
   * responde con el mismo error genérico que el resto del login para no filtrar
   * información al atacante.
   */
  decryptLoginPayload(encryptedPassword: string): ILoginPayload {
    const raw = this.decryptPassword(encryptedPassword);

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new InvalidCredentialsException();
    }

    const payload = parsed as Partial<ILoginPayload>;
    if (
      !payload ||
      typeof payload.password !== 'string' ||
      typeof payload.nonce !== 'string'
    ) {
      throw new InvalidCredentialsException();
    }

    return { password: payload.password, nonce: payload.nonce };
  }

  /**
   * Hace el mismo trabajo de bcrypt que `validatePassword` cuando no hay credencial contra la cual
   * comparar, para que el tiempo de respuesta no delate si la cuenta existe.
   */
  simulatePasswordCheck(plainPassword: string): void {
    this.validatePassword(plainPassword, this.dummyHash);
  }

  /**
   * Genera un hash de una contraseña
   */

  hashPassword(password: string): string {
    return CryptoHelper.hashValue(password);
  }

  // ==================== BUSINESS LOGIC ====================

  /**
   * Maneja un intento fallido de login (DEF-BE-070): cada `LOGIN_LOCKOUT_THRESHOLD` fallos
   * consecutivos bloquea el LOGIN de forma temporal con backoff exponencial (5, 10, 20... min,
   * tope 24 h). Nunca cambia `UserStatus` (BLOCKED queda solo para bloqueo administrativo).
   * Un intento durante un bloqueo vigente no se cuenta.
   */
  async handleFailedAttempt(userCredential: UserCredentialsWithUser): Promise<{
    locked: boolean;
    newlyLocked: boolean;
    lockedUntil: Date | null;
    retryAfterSeconds: number;
  }> {
    const now = new Date();
    const result = await this.credentialsRepository.registerFailedAttempt(
      userCredential.id,
      LOGIN_LOCKOUT_THRESHOLD,
      (lockCount) => LoginLockoutHelper.computeDurationMs(lockCount),
      now,
    );
    const locked = LoginLockoutHelper.isLocked(result.lockedUntil, now);
    return {
      locked,
      newlyLocked: result.newlyLocked,
      lockedUntil: locked ? result.lockedUntil : null,
      retryAfterSeconds:
        locked && result.lockedUntil
          ? LoginLockoutHelper.retryAfterSeconds(result.lockedUntil, now)
          : 0,
    };
  }

  /**
   * Resetea intentos, bloqueo temporal y contador de bloqueos tras un login exitoso.
   */

  async resetFailedAttempts(
    userCredential: UserCredentialsWithUser,
  ): Promise<void> {
    if (
      userCredential.attempts > 0 ||
      userCredential.lockCount > 0 ||
      userCredential.lockedUntil
    ) {
      await this.credentialsRepository.clearLockout(userCredential.id);
    }
  }

  /**
   * Verifica que la contraseña nueva (texto plano) no coincida con ninguna de las
   * últimas `PASSWORD_HISTORY_LIMIT` credenciales del usuario (activas + inactivas).
   * Lanza `BadRequestException` si hay coincidencia. En el flujo de primera
   * contraseña (usuario sin credencial previa) simplemente no encuentra historial
   * y no bloquea nada.
   */
  private async assertNotReused(
    userId: number,
    plainPassword: string,
  ): Promise<void> {
    const limit = this.configService.authentication.passwordHistoryLimit;
    const recentCredentials =
      await this.credentialsRepository.findRecentByUserId(userId, limit);

    const isReused = recentCredentials.some((credential) =>
      CryptoHelper.compareHashes(plainPassword, credential.passwordHash),
    );

    if (isReused) {
      throw new BadRequestException(t('auth.PASSWORD_REUSED', { limit }));
    }
  }

  /**
   * Fecha de expiración para la nueva credencial, según `PASSWORD_EXPIRATION_DAYS`
   * (0/sin setear = indefinida => `null`).
   */
  private resolveExpiresAt(): Date | null {
    return PasswordExpirationHelper.computeExpiresAt(
      this.configService.authentication.passwordExpirationDays,
    );
  }

  /**
   * Crea o rota la contraseña de un usuario manteniendo el histórico.
   * Valida complejidad y no-reuso (texto plano ya desencriptado) antes de hashear
   * e inserta una nueva fila activa, desactivando la(s) anterior(es).
   */
  async createOrUpdatePassword(
    userId: number,
    password: string,
  ): Promise<void> {
    PasswordPolicyHelper.assertComplexity(password);
    await this.assertNotReused(userId, password);
    const hash = this.hashPassword(password);
    await this.credentialsRepository.rotatePassword(
      userId,
      hash,
      this.resolveExpiresAt(),
      SessionRevocationReason.PASSWORD_RESET,
    );
  }

  /**
   * Crea o actualiza la contraseña de un usuario (con password encriptada)
   */
  async createOrUpdateEncryptedPassword(
    userId: number,
    encryptedPassword: string,
  ): Promise<void> {
    const plainPassword = this.decryptPassword(encryptedPassword);
    await this.createOrUpdatePassword(userId, plainPassword);
  }

  /**
   * Cambia la contraseña de un usuario validando la anterior contra el hash de
   * su credencial activa. Valida complejidad de la nueva y rota manteniendo el
   * histórico (nueva fila activa + desactivación de la anterior).
   *
   * Nota: NO valida expiración; sirve tanto para el cambio logueado como para
   * el flujo de contraseña expirada (donde justamente hay que poder cambiarla
   * aunque `expiredAt` ya pasó).
   */
  async changePassword(
    userCredentials: UserCredentialsWithUser,
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    const passwordValid = this.validatePassword(
      oldPassword,
      userCredentials.passwordHash,
    );

    if (!passwordValid) {
      throw new UnauthorizedException(t('auth.INVALID_CREDENTIALS'));
    }

    PasswordPolicyHelper.assertComplexity(newPassword);
    await this.assertNotReused(userCredentials.userId, newPassword);
    const hash = this.hashPassword(newPassword);

    await this.credentialsRepository.rotatePassword(
      userCredentials.userId,
      hash,
      this.resolveExpiresAt(),
      SessionRevocationReason.PASSWORD_CHANGED,
    );
  }

  /**
   * Cambia la contraseña de un usuario validando la anterior (con passwords encriptadas)
   */
  async changeEncryptedPassword(
    userCredentials: UserCredentialsWithUser,
    encryptedOldPassword: string,
    encryptedNewPassword: string,
  ): Promise<void> {
    const oldPassword = this.decryptPassword(encryptedOldPassword);
    const newPassword = this.decryptPassword(encryptedNewPassword);
    await this.changePassword(userCredentials, oldPassword, newPassword);
  }
}
