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
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';

// ─── Mocks de UsersDBService ──────────────────────────────────────────────────

const mockFindCredentialsByEmail = jest.fn();
const mockFindActiveUserByEmail = jest.fn();
const mockUpdateLastLogin = jest.fn();
const mockGetUserRoles = jest.fn();
const mockGetUserPermissions = jest.fn();
const mockGetRolePermissions = jest.fn();
const mockVerifyUser = jest.fn();
const mockFindById = jest.fn();

// ─── Mocks de AuthPasswordService ────────────────────────────────────────────

const mockValidateEncryptedPassword = jest.fn();
const mockValidatePassword = jest.fn();
const mockDecryptLoginPayload = jest.fn();
const mockHandleFailedAttempt = jest.fn();
const mockResetFailedAttempts = jest.fn();
const mockCreateOrUpdateEncryptedPassword = jest.fn();
const mockChangeEncryptedPassword = jest.fn();
const mockDecryptPassword = jest.fn();
const mockCreateOrUpdatePassword = jest.fn();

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
          provide: UsersDBService,
          useValue: {
            findCredentialsByEmail: mockFindCredentialsByEmail,
            findActiveUserByEmail: mockFindActiveUserByEmail,
            updateLastLogin: mockUpdateLastLogin,
            getUserRoles: mockGetUserRoles,
            getUserPermissions: mockGetUserPermissions,
            getRolePermissions: mockGetRolePermissions,
            verifyUser: mockVerifyUser,
            findById: mockFindById,
          },
        },
        {
          provide: AuthPasswordService,
          useValue: {
            validateEncryptedPassword: mockValidateEncryptedPassword,
            validatePassword: mockValidatePassword,
            decryptLoginPayload: mockDecryptLoginPayload,
            handleFailedAttempt: mockHandleFailedAttempt,
            resetFailedAttempts: mockResetFailedAttempts,
            createOrUpdateEncryptedPassword:
              mockCreateOrUpdateEncryptedPassword,
            changeEncryptedPassword: mockChangeEncryptedPassword,
            decryptPassword: mockDecryptPassword,
            createOrUpdatePassword: mockCreateOrUpdatePassword,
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
      expect(result.requiresPasswordCreation).toBe(false);
      expect(mockNonceConsume).toHaveBeenCalledWith('nonce-123');
      // Tarea 6: el user se devuelve para el aviso de seguridad de nuevo login (AuthApiService).
      expect(result.user).toEqual(credentials.user);
    });

    it('debe retornar requiresPasswordCreation true cuando existe usuario pero sin credenciales', async () => {
      // Arrange
      mockFindCredentialsByEmail.mockResolvedValue(null);
      mockFindActiveUserByEmail.mockResolvedValue(buildUser());

      // Act
      const result = await service.login(loginPayload);

      // Assert
      expect(result.success).toBe(false);
      expect(result.requiresPasswordCreation).toBe(true);
    });

    // DEF-BE-003: antes devolvía 200 {login:false}, distinguible del 401 de password incorrecta
    it('debe lanzar UnauthorizedException (mismo mensaje que password incorrecta) cuando no hay credenciales ni usuario activo', async () => {
      // Arrange
      mockFindCredentialsByEmail.mockResolvedValue(null);
      mockFindActiveUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login(loginPayload)).rejects.toThrow(
        t('auth.INVALID_CREDENTIALS'),
      );
    });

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

      // Act & Assert
      await expect(service.login(loginPayload)).rejects.toMatchObject({
        response: { errorCode: 'USER_BLOCKED' },
      });
    });

    it('debe lanzar UnauthorizedException cuando el usuario está eliminado', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.DELETED);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);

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

    it('debe cambiar la contraseña reutilizando el flujo de changePassword aunque haya expirado', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(buildUser());
      mockFindCredentialsByEmail.mockResolvedValue(buildCredentials());
      mockChangeEncryptedPassword.mockResolvedValue(undefined);

      // Act
      const result = await service.changeExpiredPassword(payload);

      // Assert
      expect(result.success).toBe(true);
      expect(mockChangeEncryptedPassword).toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockFindActiveUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(service.changeExpiredPassword(payload)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // createPassword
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
  // ──────────────────────────────────────────────────────────────────────────

  describe('checkVerificationStatus', () => {
    it('debe retornar verified true cuando el usuario está activo', async () => {
      // Arrange
      mockFindById.mockResolvedValue(buildUser(UserStatus.ACTIVE));
      const user = buildUser();

      // Act
      const result = await service.checkVerificationStatus(user);

      // Assert
      expect(result.verified).toBe(true);
      expect(result.email).toBe('user@test.com');
    });

    it('debe retornar verified false cuando el usuario está pendiente de verificación', async () => {
      // Arrange
      mockFindById.mockResolvedValue(
        buildUser(UserStatus.PENDING_VERIFICATION),
      );
      const user = buildUser();

      // Act
      const result = await service.checkVerificationStatus(user);

      // Assert
      expect(result.verified).toBe(false);
    });

    it('debe retornar verified false cuando el usuario no existe en DB', async () => {
      // Arrange
      mockFindById.mockResolvedValue(null);
      const user = buildUser();

      // Act
      const result = await service.checkVerificationStatus(user);

      // Assert
      expect(result.verified).toBe(false);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // validateUser
  // ──────────────────────────────────────────────────────────────────────────

  describe('validateUser', () => {
    it('debe retornar las credenciales cuando el usuario y la contraseña son válidos', async () => {
      // Arrange
      const credentials = buildCredentials();
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockValidateEncryptedPassword.mockReturnValue(true);

      // Act
      const result = await service.validateUser('user@test.com', 'enc_pass');

      // Assert
      expect(result).toBe(credentials);
    });

    it('debe lanzar UnauthorizedException cuando no se encuentran credenciales', async () => {
      // Arrange
      mockFindCredentialsByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.validateUser('noexiste@test.com', 'enc_pass'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar UnauthorizedException cuando la contraseña es incorrecta', async () => {
      // Arrange
      const credentials = buildCredentials();
      mockFindCredentialsByEmail.mockResolvedValue(credentials);
      mockValidateEncryptedPassword.mockReturnValue(false);
      mockHandleFailedAttempt.mockResolvedValue(NOT_LOCKED);

      // Act & Assert
      await expect(
        service.validateUser('user@test.com', 'wrong_pass'),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockHandleFailedAttempt).toHaveBeenCalledWith(credentials);
    });

    it('debe lanzar UnauthorizedException cuando el usuario está bloqueado', async () => {
      // Arrange
      const credentials = buildCredentials(UserStatus.BLOCKED);
      mockFindCredentialsByEmail.mockResolvedValue(credentials);

      // Act & Assert
      await expect(
        service.validateUser('user@test.com', 'enc_pass'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
