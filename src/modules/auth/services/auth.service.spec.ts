import { Test, TestingModule } from '@nestjs/testing';
import { t } from '@common/i18n/i18n.helper';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Users, UserProfileStatus, UserStatus } from '@prisma/client';

import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';
import { AuthPasswordService } from './auth-password.service';
import { NonceService } from './nonce.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { UserCredentialsWithUser } from '@/modules/auth/types';
import { UnverifiedEmailException } from '@modules/auth/exceptions/invalid-credentials.exception';
import {
  LoginAttemptsRepository,
  MfaChallengeRepository,
} from '@modules/auth/repositories';
import { MfaService } from './mfa.service';
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';

// ─── Mocks de UsersDBService ──────────────────────────────────────────────────

const mockFindCredentialsByEmail = jest.fn();
const mockFindActiveUserByEmail = jest.fn();
const mockUpdateLastLogin = jest.fn();
const mockGetUserRoles = jest.fn();
const mockGetUserPermissions = jest.fn();
const mockGetRolePermissions = jest.fn();
const mockVerifyUser = jest.fn();

// ─── Mocks de AuthPasswordService ────────────────────────────────────────────

const mockValidatePassword = jest.fn();
const mockDecryptLoginPayload = jest.fn();
const mockHandleFailedAttempt = jest.fn();
const mockResetFailedAttempts = jest.fn();
const mockCreateOrUpdateEncryptedPassword = jest.fn();
const mockChangeEncryptedPassword = jest.fn();
const mockDecryptPassword = jest.fn();
const mockCreateOrUpdatePassword = jest.fn();
const mockSimulatePasswordCheck = jest.fn();
const mockChangePasswordPlain = jest.fn();

// ─── Mocks de LoginAttemptsRepository ─────────────────────────────────────────

const mockFindLockedUntil = jest.fn();
const mockRegisterUnknownFailure = jest.fn();

// ─── Mocks de MFA ─────────────────────────────────────────────────────────────

const mockMfaFindEnabled = jest.fn();
const mockMfaVerify = jest.fn();
const mockChallengeCreate = jest.fn();
const mockChallengeTake = jest.fn();
const mockChallengeConsume = jest.fn();

// ─── Mocks de AuthTokenService ────────────────────────────────────────────────

const mockGenerateTokens = jest.fn();
const mockRefreshSession = jest.fn();

// ─── Mocks de NonceService ────────────────────────────────────────────────────

const mockNonceIssue = jest.fn();
const mockNonceConsume = jest.fn();

const NOT_LOCKED = {
  locked: false,
  newlyLocked: false,
  lockedUntil: null,
  retryAfterSeconds: 0,
};

// ─── Fixtures ────────────────────────────────────────────────────────────────

function buildCredentials(
  statusOverride: UserStatus = UserStatus.ACTIVE,
  attemptsOverride = 0,
): UserCredentialsWithUser {
  return {
    id: 1,
    userId: 10,
    passwordHash: 'hashed',
    attempts: attemptsOverride,
    lockedUntil: null,
    lockCount: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: 'system',
    lastChangedBy: null,
    lastChangedAt: null,
    user: {
      id: 10,
      referenceId: 'ref-123',
      email: 'user@test.com',
      status: statusOverride,
      isEmployee: false,
      isLdap: false,
      firstName: 'Carlos',
      lastName: 'Gomez',
      phoneNumber: null,
      documentNumber: null,
      documentTypeId: 1,
      profileStatus: UserProfileStatus.COMPLETE,
      accessLevelId: null,
      lastLogin: null,
      acceptedTermsAt: null,
      unverifiedEmail: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      lastChangedBy: null,
      lastChangedAt: null,
      changedReason: null,
      roles: [],
      permissions: [],
      credentials: [],
    },
  } as unknown as UserCredentialsWithUser;
}

function buildUser(statusOverride: UserStatus = UserStatus.ACTIVE): Users {
  return {
    id: 10,
    referenceId: 'ref-123',
    email: 'user@test.com',
    status: statusOverride,
    isEmployee: false,
    isLdap: false,
    firstName: 'Carlos',
    lastName: 'Gomez',
    phoneNumber: null,
    documentNumber: null,
    documentTypeId: 1,
    profileStatus: UserProfileStatus.COMPLETE,
    accessLevelId: null,
    lastLogin: null,
    acceptedTermsAt: null,
    unverifiedEmail: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: 'system',
    lastChangedBy: null,
    lastChangedAt: null,
    changedReason: null,
  } as unknown as Users;
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: MfaService,
          useValue: {
            findEnabled: mockMfaFindEnabled,
            verify: mockMfaVerify,
          },
        },
        {
          provide: MfaChallengeRepository,
          useValue: {
            create: mockChallengeCreate,
            takeAttempt: mockChallengeTake,
            consume: mockChallengeConsume,
          },
        },
        {
          provide: LoginAttemptsRepository,
          useValue: {
            findLockedUntil: mockFindLockedUntil,
            registerFailedAttempt: mockRegisterUnknownFailure,
          },
        },
        {
          provide: UsersDBService,
          useValue: {
            findCredentialsByEmail: mockFindCredentialsByEmail,
            findActiveUserByEmail: mockFindActiveUserByEmail,
            updateLastLogin: mockUpdateLastLogin,
            getUserRoles: mockGetUserRoles,
            getUserPermissions: mockGetUserPermissions,
            getRolePermissions: mockGetRolePermissions,
            verifyUser: mockVerifyUser,
          },
        },
        {
          provide: AuthPasswordService,
          useValue: {
            validatePassword: mockValidatePassword,
            decryptLoginPayload: mockDecryptLoginPayload,
            handleFailedAttempt: mockHandleFailedAttempt,
            resetFailedAttempts: mockResetFailedAttempts,
            createOrUpdateEncryptedPassword:
              mockCreateOrUpdateEncryptedPassword,
            changeEncryptedPassword: mockChangeEncryptedPassword,
            decryptPassword: mockDecryptPassword,
            createOrUpdatePassword: mockCreateOrUpdatePassword,
            simulatePasswordCheck: mockSimulatePasswordCheck,
            changePassword: mockChangePasswordPlain,
          },
        },
        {
          provide: AuthTokenService,
          useValue: {
            generateTokens: mockGenerateTokens,
            refreshSession: mockRefreshSession,
          },
        },
        {
          provide: NonceService,
          useValue: {
            issue: mockNonceIssue,
            consume: mockNonceConsume,
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  // ──────────────────────────────────────────────────────────────────────────
  // login
  // ──────────────────────────────────────────────────────────────────────────

  describe('login', () => {
    const loginPayload = {
      email: 'user@test.com',
      encryptedPassword: 'enc_pass',
      rembemberMe: false,
    };

    it('debe retornar tokens cuando el login es exitoso', async () => {
      // Arrange
      const credentials = buildCredentials();
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);
      mockResetFailedAttempts.mockResolvedValue(undefined);
      mockUpdateLastLogin.mockResolvedValue(undefined);
      mockGenerateTokens.mockReturnValue({
        accessToken: 'access_tok',
        refreshToken: 'refresh_tok',
      });

      // Act
      const result = await service.login(loginPayload);

      // Assert
      expect(result.success).toBe(true);
      expect(result.accessToken).toBe('access_tok');
      expect(result.refreshToken).toBe('refresh_tok');
      expect(mockNonceConsume).toHaveBeenCalledWith('nonce-123');
      // Tarea 6: el user se devuelve para el aviso de seguridad de nuevo login (AuthApiService).
      expect(result.user).toEqual(credentials.user);
    });

    describe('correos sin credencial (anti enumeración)', () => {
      const arrange = () => {
        mockFindCredentialsByEmail.mockResolvedValue(null);
        mockFindLockedUntil.mockResolvedValue(null);
        mockDecryptLoginPayload.mockReturnValue({
          password: 'plain',
          nonce: 'nonce-123',
        });
        mockNonceConsume.mockResolvedValue(true);
        mockRegisterUnknownFailure.mockResolvedValue({
          lockedUntil: null,
          newlyLocked: false,
        });
      };

      it('debe fallar sin distinguir si la cuenta existe, comparando contra un hash ficticio y contando el intento por correo', async () => {
        arrange();

        const result = await service.login(loginPayload);

        expect(result).toEqual({
          success: false,
          pending: 'PASSWORD_CREATION',
        });
        expect(mockNonceConsume).toHaveBeenCalledWith('nonce-123');
        expect(mockSimulatePasswordCheck).toHaveBeenCalledWith('plain');
        expect(mockRegisterUnknownFailure).toHaveBeenCalledWith(
          'user@test.com',
          expect.any(Date),
        );
        expect(mockFindActiveUserByEmail).not.toHaveBeenCalled();
      });

      it('debe lanzar el mismo 429 que una cuenta real cuando el intento dispara el bloqueo', async () => {
        arrange();
        mockRegisterUnknownFailure.mockResolvedValue({
          lockedUntil: new Date(Date.now() + 300_000),
          newlyLocked: true,
        });

        const error = await service
          .login(loginPayload)
          .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(AccountLockedException);
        expect((error as AccountLockedException).getStatus()).toBe(429);
        expect((error as AccountLockedException).user).toBeUndefined();
      });

      it('debe rechazar con 429 durante el bloqueo sin consumir el nonce ni contar el intento', async () => {
        arrange();
        mockFindLockedUntil.mockResolvedValue(new Date(Date.now() + 120_000));

        await expect(service.login(loginPayload)).rejects.toBeInstanceOf(
          AccountLockedException,
        );
        expect(mockNonceConsume).not.toHaveBeenCalled();
        expect(mockRegisterUnknownFailure).not.toHaveBeenCalled();
      });

      it('debe responder el 401 genérico con nonce inválido sin contar el intento', async () => {
        arrange();
        mockNonceConsume.mockResolvedValue(false);

        await expect(service.login(loginPayload)).rejects.toMatchObject({
          response: { errorCode: 'INVALID_CREDENTIALS' },
        });
        expect(mockRegisterUnknownFailure).not.toHaveBeenCalled();
      });
    });

    describe('cuenta con el correo sin verificar (anti enumeración)', () => {
      const arrange = (passwordOk: boolean) => {
        mockFindCredentialsByEmail.mockResolvedValue(
          buildCredentials(UserStatus.PENDING_VERIFICATION),
        );
        mockFindLockedUntil.mockResolvedValue(null);
        mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
        mockNonceConsume.mockResolvedValue(true);
        mockValidatePassword.mockReturnValue(passwordOk);
        mockRegisterUnknownFailure.mockResolvedValue({
          lockedUntil: null,
          newlyLocked: false,
        });
      };

      it('no debe abrir sesión con la contraseña correcta: la cuenta como un fallo y pide reenviar la verificación', async () => {
        arrange(true);

        await expect(service.login(loginPayload)).resolves.toEqual({
          success: false,
          pending: 'EMAIL_VERIFICATION',
        });
        expect(mockRegisterUnknownFailure).toHaveBeenCalledWith(
          'user@test.com',
          expect.any(Date),
        );
        expect(mockGenerateTokens).not.toHaveBeenCalled();
        expect(mockResetFailedAttempts).not.toHaveBeenCalled();
      });

      it('no debe pedir ningún correo con la contraseña incorrecta', async () => {
        arrange(false);

        await expect(service.login(loginPayload)).resolves.toEqual({
          success: false,
        });
        expect(mockRegisterUnknownFailure).toHaveBeenCalled();
        expect(mockHandleFailedAttempt).not.toHaveBeenCalled();
      });

      it('debe bloquear por el contador del correo, como si la cuenta no existiera', async () => {
        arrange(true);
        mockFindLockedUntil.mockResolvedValue(new Date(Date.now() + 60_000));

        await expect(service.login(loginPayload)).rejects.toBeInstanceOf(
          AccountLockedException,
        );
        expect(mockValidatePassword).not.toHaveBeenCalled();
      });
    });

    it('debe informar errorCode INVALID_CREDENTIALS cuando la contraseña es incorrecta', async () => {
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(false);
      mockHandleFailedAttempt.mockResolvedValue(NOT_LOCKED);

      await expect(service.login(loginPayload)).rejects.toMatchObject({
        response: {
          message: t('auth.INVALID_LOGIN_CREDENTIALS'),
          errorCode: 'INVALID_CREDENTIALS',
        },
      });
    });

    it.each([UserStatus.BLOCKED, UserStatus.DELETED, UserStatus.INACTIVE])(
      'no debe revelar el estado %s cuando la contraseña es incorrecta',
      async (status) => {
        mockFindCredentialsByEmail.mockResolvedValue(buildCredentials(status));
        mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
        mockNonceConsume.mockResolvedValue(true);
        mockValidatePassword.mockReturnValue(false);
        mockHandleFailedAttempt.mockResolvedValue(NOT_LOCKED);

        await expect(service.login(loginPayload)).rejects.toMatchObject({
          response: { errorCode: 'INVALID_CREDENTIALS' },
        });
      },
    );

    it('debe lanzar UnauthorizedException cuando el nonce es inválido o ya fue usado', async () => {
      // Arrange
      const credentials = buildCredentials();
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-usado',
      });
      mockNonceConsume.mockResolvedValue(false);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockValidatePassword).not.toHaveBeenCalled();
    });

    it('debe lanzar UnauthorizedException cuando la contraseña es incorrecta', async () => {
      // Arrange
      const credentials = buildCredentials();
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(false);
      mockHandleFailedAttempt.mockResolvedValue(NOT_LOCKED);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockHandleFailedAttempt).toHaveBeenCalledWith(credentials);
    });

    it('debe lanzar 429 AccountLockedException cuando el intento fallido dispara el bloqueo temporal', async () => {
      // Arrange
      const credentials = buildCredentials();
      const lockedUntil = new Date(Date.now() + 300_000);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(false);
      mockHandleFailedAttempt.mockResolvedValue({
        locked: true,
        newlyLocked: true,
        lockedUntil,
        retryAfterSeconds: 300,
      });

      // Act
      const error = await service.login(loginPayload).catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(AccountLockedException);
      expect((error as AccountLockedException).getStatus()).toBe(429);
      expect((error as AccountLockedException).newlyLocked).toBe(true);
    });

    it('debe rechazar con 429 un login con contraseña correcta durante el bloqueo, sin validarla ni contar el intento', async () => {
      // Arrange
      const credentials = buildCredentials();
      credentials.lockedUntil = new Date(Date.now() + 120_000);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);

      // Act
      const error = await service.login(loginPayload).catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(AccountLockedException);
      expect((error as AccountLockedException).newlyLocked).toBe(false);
      expect(
        (error as AccountLockedException).retryAfterSeconds,
      ).toBeGreaterThan(110);
      expect(mockValidatePassword).not.toHaveBeenCalled();
      expect(mockNonceConsume).not.toHaveBeenCalled();
      expect(mockHandleFailedAttempt).not.toHaveBeenCalled();
    });

    it('debe permitir el login y resetear el bloqueo cuando lockedUntil ya expiró', async () => {
      // Arrange
      const credentials = buildCredentials();
      credentials.lockedUntil = new Date(Date.now() - 1000);
      credentials.lockCount = 2;
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);
      mockGenerateTokens.mockReturnValue({
        accessToken: 'a',
        refreshToken: 'r',
      });

      // Act
      const result = await service.login(loginPayload);

      // Assert
      expect(result.success).toBe(true);
      expect(mockResetFailedAttempts).toHaveBeenCalledWith(credentials);
    });

    it('debe lanzar PASSWORD_EXPIRED cuando la contraseña activa expiró', async () => {
      // Arrange
      const credentials = buildCredentials();
      credentials.expiredAt = new Date(Date.now() - 1000);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toMatchObject({
        response: { code: 'PASSWORD_EXPIRED' },
      });
      expect(mockGenerateTokens).not.toHaveBeenCalled();
    });

    it('debe lanzar UnauthorizedException cuando el usuario está bloqueado', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.BLOCKED);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    // DEF-BE-082
    it('debe informar errorCode USER_BLOCKED cuando el usuario está bloqueado por un admin', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.BLOCKED);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toMatchObject({
        response: { errorCode: 'USER_BLOCKED' },
      });
    });

    it('debe lanzar UnauthorizedException cuando el usuario está eliminado', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.DELETED);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe permitir el login normalmente durante la ventana de gracia de borrado de cuenta (I-01)', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.PENDING_DELETION);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockDecryptLoginPayload.mockReturnValue({
        password: 'plain',
        nonce: 'nonce-123',
      });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);
      mockResetFailedAttempts.mockResolvedValue(undefined);
      mockUpdateLastLogin.mockResolvedValue(undefined);
      mockGenerateTokens.mockReturnValue({
        accessToken: 'access_tok',
        refreshToken: 'refresh_tok',
      });

      // Act
      const result = await service.login(loginPayload);

      // Assert
      expect(result.success).toBe(true);
      expect(result.accessToken).toBe('access_tok');
      expect(mockGenerateTokens).toHaveBeenCalledWith(
        expect.objectContaining({ user: credentials.user }),
      );
    });

    it('debe rechazar a un usuario REFUSED, igual que el refresh', async () => {
      mockFindCredentialsByEmail.mockResolvedValue(
        buildCredentials(UserStatus.REFUSED),
      );
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);

      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockGenerateTokens).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // generateNonce
  // ──────────────────────────────────────────────────────────────────────────

  describe('generateNonce', () => {
    it('debe delegar en NonceService y retornar el nonce emitido', async () => {
      // Arrange
      mockNonceIssue.mockResolvedValue('nonce-generado');

      // Act
      const result = await service.generateNonce();

      // Assert
      expect(result).toEqual({ nonce: 'nonce-generado' });
      expect(mockNonceIssue).toHaveBeenCalledTimes(1);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // changeExpiredPassword
  // ──────────────────────────────────────────────────────────────────────────

  describe('changeExpiredPassword', () => {
    const payload = {
      email: 'user@test.com',
      encryptedOldPassword: 'enc_old',
      encryptedNewPassword: 'enc_new',
    };
    const arrange = (user: Users | null = buildUser()) => {
      mockDecryptPassword.mockImplementation((v: string) => `plain:${v}`);
      mockFindActiveUserByEmail.mockResolvedValue(user);
      mockFindCredentialsByEmail.mockResolvedValue(
        user ? buildCredentials() : null,
      );
      mockValidatePassword.mockReturnValue(true);
    };

    it('debe cambiar la contraseña aunque haya expirado', async () => {
      arrange();

      const result = await service.changeExpiredPassword(payload);

      expect(result.success).toBe(true);
      expect(mockChangePasswordPlain).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 10 }),
        'plain:enc_old',
        'plain:enc_new',
      );
    });

    it('debe responder el 401 genérico, comparando contra un hash ficticio, cuando el usuario no existe', async () => {
      arrange(null);

      await expect(
        service.changeExpiredPassword(payload),
      ).rejects.toMatchObject({
        status: 401,
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
      expect(mockSimulatePasswordCheck).toHaveBeenCalledWith('plain:enc_old');
      expect(mockChangePasswordPlain).not.toHaveBeenCalled();
    });

    it('debe responder el mismo 401 con la contraseña actual incorrecta', async () => {
      arrange();
      mockValidatePassword.mockReturnValue(false);

      await expect(
        service.changeExpiredPassword(payload),
      ).rejects.toMatchObject({
        status: 401,
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
      expect(mockChangePasswordPlain).not.toHaveBeenCalled();
    });

    it('debe responder el mismo 401 con la contraseña correcta de una cuenta sin verificar, sin cambiarla', async () => {
      arrange(buildUser(UserStatus.PENDING_VERIFICATION));

      const error = await service
        .changeExpiredPassword(payload)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(UnverifiedEmailException);
      expect(error).toMatchObject({
        status: 401,
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
      expect(mockChangePasswordPlain).not.toHaveBeenCalled();
    });

    it('debe responder el mismo 401 cuando no se puede descifrar la contraseña', async () => {
      arrange();
      mockDecryptPassword.mockImplementation(() => {
        throw new UnauthorizedException('x');
      });

      await expect(
        service.changeExpiredPassword(payload),
      ).rejects.toMatchObject({
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────────

  describe('createPassword', () => {
    it('debe retornar success true cuando el usuario existe y la contraseña se crea', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(buildUser());
      mockCreateOrUpdateEncryptedPassword.mockResolvedValue(undefined);

      // Act
      const result = await service.createPassword({
        email: 'user@test.com',
        encryptedPassword: 'enc_pass',
      });

      // Assert
      expect(result.success).toBe(true);
      expect(mockCreateOrUpdateEncryptedPassword).toHaveBeenCalledWith(
        10,
        'enc_pass',
      );
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createPassword({
          email: 'noexiste@test.com',
          encryptedPassword: 'enc',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // changePassword
  // ──────────────────────────────────────────────────────────────────────────

  describe('changePassword', () => {
    const changePayload = {
      email: 'user@test.com',
      encryptedOldPassword: 'enc_old',
      encryptedNewPassword: 'enc_new',
    };

    it('debe retornar success true cuando el cambio de contraseña es exitoso', async () => {
      // Arrange
      const user = buildUser();
      mockFindActiveUserByEmail.mockResolvedValue(user);
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockChangeEncryptedPassword.mockResolvedValue(undefined);

      // Act
      const result = await service.changePassword(changePayload);

      // Assert
      expect(result.success).toBe(true);
      expect(mockChangeEncryptedPassword).toHaveBeenCalled();
      // Tarea 6: el user se devuelve para el aviso de seguridad de cambio de contraseña.
      expect(result.user).toEqual(user);
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(service.changePassword(changePayload)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe lanzar NotFoundException cuando el usuario no tiene credenciales', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(buildUser());
      mockFindCredentialsByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(service.changePassword(changePayload)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // resetPassword
  // ──────────────────────────────────────────────────────────────────────────

  describe('resetPassword', () => {
    it('debe resetear la contraseña cuando las contraseñas nuevas coinciden', async () => {
      // Arrange
      mockDecryptPassword
        .mockReturnValueOnce('newpass')
        .mockReturnValueOnce('newpass');
      const user = buildUser();
      mockFindActiveUserByEmail.mockResolvedValue(user);
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockCreateOrUpdatePassword.mockResolvedValue(undefined);

      // Act
      const result = await service.resetPassword({
        email: 'user@test.com',
        encryptedNewPassword: 'enc_new',
        encryptedConfirmPassword: 'enc_confirm',
      });

      // Assert
      expect(result.success).toBe(true);
      expect(mockCreateOrUpdatePassword).toHaveBeenCalledWith(10, 'newpass');
      // Tarea 6: el user se devuelve para el aviso de confirmación de reseteo de contraseña.
      expect(result.user).toEqual(user);
    });

    it('debe lanzar UnauthorizedException cuando las contraseñas nuevas no coinciden', async () => {
      // Arrange
      mockDecryptPassword
        .mockReturnValueOnce('newpass1')
        .mockReturnValueOnce('newpass2');

      // Act & Assert
      await expect(
        service.resetPassword({
          email: 'user@test.com',
          encryptedNewPassword: 'enc_new',
          encryptedConfirmPassword: 'enc_confirm_wrong',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockDecryptPassword.mockReturnValue('same_pass');
      mockFindActiveUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.resetPassword({
          email: 'noexiste@test.com',
          encryptedNewPassword: 'enc',
          encryptedConfirmPassword: 'enc',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // refreshAccessToken
  // ──────────────────────────────────────────────────────────────────────────

  describe('refreshAccessToken', () => {
    it('debe retornar un nuevo accessToken cuando el refresh token es válido', async () => {
      // Arrange
      mockRefreshSession.mockResolvedValue({ accessToken: 'new_access_tok' });

      // Act
      const result = await service.refreshAccessToken('refresh_tok');

      // Assert
      expect(result.accessToken).toBe('new_access_tok');
      expect(mockRefreshSession).toHaveBeenCalledWith('refresh_tok', undefined);
    });

    it('debe propagar UnauthorizedException si el refresh token es inválido', async () => {
      // Arrange
      mockRefreshSession.mockRejectedValue(
        new UnauthorizedException('Token inválido'),
      );

      // Act & Assert
      await expect(service.refreshAccessToken('bad_tok')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // getUserScope
  // ──────────────────────────────────────────────────────────────────────────

  describe('getUserScope', () => {
    it('debe retornar roles y permisos únicos del usuario', async () => {
      // Arrange
      mockGetUserRoles.mockResolvedValue([
        { id: 1, name: 'ADMIN', description: 'Administrador' },
      ]);
      mockGetUserPermissions.mockResolvedValue([{ name: 'users:read' }]);
      mockGetRolePermissions.mockResolvedValue([
        { name: 'users:read' },
        { name: 'users:write' },
      ]);

      // Act
      const result = await service.getUserScope(10);

      // Assert
      expect(result.roles).toEqual([
        { name: 'ADMIN', description: 'Administrador' },
      ]);
      // users:read duplicado debe deduplicarse
      expect(result.permissions).toHaveLength(2);
      expect(result.permissions.map((p) => p.name)).toContain('users:read');
      expect(result.permissions.map((p) => p.name)).toContain('users:write');
    });

    it('debe retornar permisos vacíos cuando el usuario no tiene roles ni permisos', async () => {
      // Arrange
      mockGetUserRoles.mockResolvedValue([]);
      mockGetUserPermissions.mockResolvedValue([]);
      mockGetRolePermissions.mockResolvedValue([]);

      // Act
      const result = await service.getUserScope(10);

      // Assert
      expect(result.roles).toHaveLength(0);
      expect(result.permissions).toHaveLength(0);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // verifyUser
  // ──────────────────────────────────────────────────────────────────────────

  describe('verifyUser', () => {
    it('debe delegar la verificación al repositorio de usuarios', async () => {
      // Arrange
      mockVerifyUser.mockResolvedValue(undefined);

      // Act
      await service.verifyUser(10);

      // Assert
      expect(mockVerifyUser).toHaveBeenCalledWith(10);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // checkVerificationStatus

  // ── MFA ────────────────────────────────────────────────────────────────────

  describe('login con MFA activo', () => {
    const payload = {
      email: 'user@test.com',
      encryptedPassword: 'enc',
      rembemberMe: true,
    };

    beforeEach(() => {
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockValidatePassword.mockReturnValue(true);
      mockMfaFindEnabled.mockResolvedValue({ id: 1 });
      mockChallengeCreate.mockResolvedValue('mfa-token');
    });

    afterEach(() => jest.resetAllMocks());

    it('debe devolver el desafío sin emitir tokens ni reiniciar los intentos', async () => {
      const result = await service.login(payload);

      expect(result).toEqual({ success: true, mfaToken: 'mfa-token' });
      expect(mockGenerateTokens).not.toHaveBeenCalled();
      expect(mockResetFailedAttempts).not.toHaveBeenCalled();
      expect(mockUpdateLastLogin).not.toHaveBeenCalled();
      expect(mockChallengeCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 10,
          credentialId: 1,
          rememberMe: true,
        }),
      );
    });
  });

  describe('loginWithMfa', () => {
    const challenge = {
      userId: 10,
      credentialId: 1,
      email: 'user@test.com',
      rememberMe: true,
      userAgent: 'UA',
      ipAddress: '10.0.0.1',
      remaining: 4,
    };
    const run = () =>
      service.loginWithMfa({ mfaToken: 'mfa-token', code: '123456' });
    const errorCodeOf = async (promise: Promise<unknown>) => {
      const error = (await promise.catch((e: unknown) => e)) as {
        getResponse: () => { errorCode: string };
      };
      return error.getResponse().errorCode;
    };

    beforeEach(() => {
      mockChallengeTake.mockResolvedValue(challenge);
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockMfaFindEnabled.mockResolvedValue({ id: 1 });
      mockMfaVerify.mockResolvedValue('TOTP');
      mockChallengeConsume.mockResolvedValue(true);
      mockHandleFailedAttempt.mockResolvedValue(NOT_LOCKED);
      mockGenerateTokens.mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
      });
    });

    afterEach(() => jest.resetAllMocks());

    it('debe abrir la sesión, reiniciar los intentos y consumir el desafío', async () => {
      const result = await run();

      expect(result).toMatchObject({
        accessToken: 'at',
        refreshToken: 'rt',
        rememberMe: true,
        method: 'TOTP',
      });
      expect(mockChallengeConsume).toHaveBeenCalledWith('mfa-token');
      expect(mockResetFailedAttempts).toHaveBeenCalled();
      expect(mockGenerateTokens).toHaveBeenCalledWith(
        expect.objectContaining({ userAgent: 'UA', ipAddress: '10.0.0.1' }),
      );
    });

    it('debe aceptar un código de recuperación y dar prioridad al rememberMe del pedido', async () => {
      mockMfaVerify.mockResolvedValue('RECOVERY_CODE');

      const result = await service.loginWithMfa({
        mfaToken: 'mfa-token',
        recoveryCode: 'abcde-fghij',
        rememberMe: false,
      });

      expect(result).toMatchObject({
        rememberMe: false,
        method: 'RECOVERY_CODE',
      });
    });

    it('debe responder MFA_INVALID_CODE y sumar al bloqueo de la cuenta', async () => {
      mockMfaVerify.mockResolvedValue(null);

      await expect(errorCodeOf(run())).resolves.toBe('MFA_INVALID_CODE');
      expect(mockHandleFailedAttempt).toHaveBeenCalled();
      expect(mockChallengeConsume).not.toHaveBeenCalled();
      expect(mockGenerateTokens).not.toHaveBeenCalled();
    });

    it('debe vencer el desafío al gastar el último intento', async () => {
      mockMfaVerify.mockResolvedValue(null);
      mockChallengeTake.mockResolvedValue({ ...challenge, remaining: 0 });

      await expect(errorCodeOf(run())).resolves.toBe('MFA_CHALLENGE_EXPIRED');
      expect(mockChallengeConsume).toHaveBeenCalled();
    });

    it('debe rechazar un desafío inexistente', async () => {
      mockChallengeTake.mockResolvedValue(null);

      await expect(errorCodeOf(run())).resolves.toBe('MFA_CHALLENGE_EXPIRED');
      expect(mockMfaVerify).not.toHaveBeenCalled();
    });

    it.each([
      ['la contraseña cambió', () => ({ ...challenge, credentialId: 99 })],
      ['la cuenta quedó sin credencial', () => challenge],
    ])('debe vencer el desafío si %s', async (_case, build) => {
      mockChallengeTake.mockResolvedValue(build());
      if (build().credentialId === 1) {
        mockFindCredentialsByEmail.mockResolvedValue(null);
      }

      await expect(errorCodeOf(run())).resolves.toBe('MFA_CHALLENGE_EXPIRED');
      expect(mockMfaVerify).not.toHaveBeenCalled();
    });

    it('debe rechazar al usuario bloqueado entre los dos pasos', async () => {
      mockFindCredentialsByEmail.mockResolvedValue(
        buildCredentials(UserStatus.BLOCKED),
      );

      await expect(run()).rejects.toThrow(UnauthorizedException);
      expect(mockGenerateTokens).not.toHaveBeenCalled();
    });

    it('no debe abrir sesión si otro pedido ya consumió el desafío', async () => {
      mockChallengeConsume.mockResolvedValue(false);

      await expect(errorCodeOf(run())).resolves.toBe('MFA_CHALLENGE_EXPIRED');
      expect(mockGenerateTokens).not.toHaveBeenCalled();
    });
  });

  describe('verifyOwnPassword', () => {
    beforeEach(() => {
      mockDecryptLoginPayload.mockReturnValue({ password: 'p', nonce: 'n' });
      mockNonceConsume.mockResolvedValue(true);
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockValidatePassword.mockReturnValue(true);
    });

    afterEach(() => jest.resetAllMocks());

    it('debe aceptar la contraseña correcta', async () => {
      await expect(service.verifyOwnPassword('a@b.com', 'e')).resolves.toBe(
        true,
      );
    });

    it('debe rechazar un cifrado inválido, un nonce usado, una cuenta sin contraseña y una contraseña errónea', async () => {
      mockDecryptLoginPayload.mockImplementationOnce(() => {
        throw new UnauthorizedException();
      });
      await expect(service.verifyOwnPassword('a', 'e')).resolves.toBe(false);

      mockNonceConsume.mockResolvedValueOnce(false);
      await expect(service.verifyOwnPassword('a', 'e')).resolves.toBe(false);

      mockFindCredentialsByEmail.mockResolvedValueOnce(null);
      await expect(service.verifyOwnPassword('a', 'e')).resolves.toBe(false);

      mockValidatePassword.mockReturnValueOnce(false);
      await expect(service.verifyOwnPassword('a', 'e')).resolves.toBe(false);
    });
  });
});
