import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';
import { UserProfileStatus, UserStatus, Users } from '@prisma/client';

import { AuthApiService } from './auth-api.service';
import { AuthMigrationService } from './auth-migration.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthService } from '@modules/auth/services/auth.service';
import { EmailService } from '@modules/email/services/email.service';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { UploadsAccessService } from '@api/uploads/services/uploads-access.service';
import { APP_CONFIG } from '@core/config/config-loader';
import * as DTO from '@api/auth/dtos';

// ─── Mock functions (module-scope standalone, evita @typescript-eslint/unbound-method) ───

const mockLogin = jest.fn();
const mockCreatePassword = jest.fn();
const mockChangePassword = jest.fn();
const mockChangeExpiredPassword = jest.fn();
const mockGenerateNonce = jest.fn();
const mockResetPassword = jest.fn();
const mockAuthRefreshAccessToken = jest.fn();
const mockGetUserScope = jest.fn();
const mockVerifyUser = jest.fn();
const mockCheckVerificationStatus = jest.fn();

const mockFindUserById = jest.fn();
const mockUpdateUser = jest.fn();

const mockLoginAndVerifyLegacyUser = jest.fn();

const mockMigrateAndLogin = jest.fn();
const mockVerifyTempToken = jest.fn();
const mockVerifyForgotPasswordToken = jest.fn();

const mockSendEmailByType = jest.fn();
const mockGetPresignedUrl = jest.fn();
const mockAssertOwnAvatarKey = jest.fn();

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockUser = {
  id: 1,
  referenceId: 'ref-uuid-001',
  email: 'usuario@test.com',
  firstName: 'Juan',
  lastName: 'Pérez',
  phoneNumber: '+595981234567',
  status: UserStatus.ACTIVE,
  profileStatus: UserProfileStatus.COMPLETE,
  accessLevelId: 1,
  isEmployee: false,
  documentNumber: '12345678',
  documentTypeId: 1,
  isLdap: false,
  lastLogin: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  createdBy: 'test',
  updatedBy: null,
  deletedAt: null,
  acceptedTermsAt: null,
  deletionRequestedAt: null,
  deletionScheduledAt: null,
} as unknown as Users;

const mockJwtUser: IUserDataOnJwt = {
  id: 1,
  referenceId: 'ref-uuid-001',
  email: 'usuario@test.com',
  firstName: 'Juan',
  lastName: 'Pérez',
  accessLevelId: 1,
  userStatus: UserStatus.ACTIVE,
  profileStatus: UserProfileStatus.COMPLETE,
  permissions: [],
  roles: [],
};

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('AuthApiService', () => {
  let service: AuthApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthApiService,
        {
          provide: UsersDBService,
          useValue: {
            findUserById: mockFindUserById,
            updateUser: mockUpdateUser,
          },
        },
        {
          provide: AuthService,
          useValue: {
            login: mockLogin,
            createPassword: mockCreatePassword,
            changePassword: mockChangePassword,
            changeExpiredPassword: mockChangeExpiredPassword,
            generateNonce: mockGenerateNonce,
            resetPassword: mockResetPassword,
            refreshAccessToken: mockAuthRefreshAccessToken,
            getUserScope: mockGetUserScope,
            verifyUser: mockVerifyUser,
            checkVerificationStatus: mockCheckVerificationStatus,
          },
        },
        {
          provide: EmailService,
          useValue: { sendEmailByType: mockSendEmailByType },
        },
        {
          provide: AuthMigrationService,
          useValue: {
            migrateAndLogin: mockMigrateAndLogin,
            verifyTempToken: mockVerifyTempToken,
            verifyForgotPasswordToken: mockVerifyForgotPasswordToken,
          },
        },
        {
          provide: UploadsService,
          useValue: { getPresignedUrl: mockGetPresignedUrl },
        },
        {
          provide: UploadsAccessService,
          useValue: { assertOwnAvatarKey: mockAssertOwnAvatarKey },
        },
        {
          provide: APP_CONFIG.KEY,
          useValue: {
            authentication: {
              publicKey:
                '-----BEGIN PUBLIC KEY-----\nMOCK\n-----END PUBLIC KEY-----',
            },
          },
        },
      ],
    }).compile();

    service = module.get<AuthApiService>(AuthApiService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── handleLogin ──────────────────────────────────────────────────────────

  describe('handleLogin', () => {
    const loginDto: DTO.LoginUserDTO = {
      email: 'usuario@test.com',
      encryptedPassword: 'encryptedPass123',
      rememberMe: false,
    };

    it('retorna login exitoso con tokens cuando las credenciales son válidas', async () => {
      mockLogin.mockResolvedValue({
        success: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        requiresPasswordCreation: false,
      });

      const result = await service.handleLogin(loginDto);

      expect(result).toEqual({
        login: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        requiredNewPassword: false,
      });
      expect(mockLogin).toHaveBeenCalledWith({
        email: loginDto.email,
        encryptedPassword: loginDto.encryptedPassword,
        userAgent: undefined,
        rembemberMe: false,
      });
    });

    it('dispara el aviso de seguridad LOGIN sin bloquear la respuesta cuando el login trae user (tarea 6)', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        success: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        requiresPasswordCreation: false,
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      const result = await service.handleLogin(loginDto);

      // Assert: la respuesta no espera al email (fire-and-forget) — se verifica con un flush.
      expect(result.login).toBe(true);
      await Promise.resolve();
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.LOGIN,
        mockUser,
      );
    });

    it('avisa por email al dueño solo cuando el intento dispara el bloqueo temporal y propaga el 429', async () => {
      // Arrange
      const lockedUntil = new Date('2026-12-20T15:00:00.000Z');
      mockLogin.mockRejectedValue(
        new AccountLockedException(lockedUntil, 300, true, mockUser),
      );
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      const error = await service
        .handleLogin(loginDto)
        .catch((e: unknown) => e);
      await Promise.resolve();

      // Assert
      expect(error).toBeInstanceOf(AccountLockedException);
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.ACCOUNT_LOCKED,
        mockUser,
        undefined,
        expect.objectContaining({
          dto: { lockedUntil: lockedUntil.toISOString() },
        }),
      );
    });

    it('no envía email cuando el login se rechaza por un bloqueo ya vigente', async () => {
      // Arrange
      mockLogin.mockRejectedValue(
        new AccountLockedException(
          new Date(Date.now() + 1000),
          1,
          false,
          mockUser,
        ),
      );

      // Act
      const error = await service
        .handleLogin(loginDto)
        .catch((e: unknown) => e);
      await Promise.resolve();

      // Assert
      expect(error).toBeInstanceOf(AccountLockedException);
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });

    it('no rompe el login si falla el envío del aviso de bloqueo', async () => {
      // Arrange
      mockLogin.mockRejectedValue(
        new AccountLockedException(
          new Date(Date.now() + 1000),
          1,
          true,
          mockUser,
        ),
      );
      mockSendEmailByType.mockRejectedValue(new Error('smtp caído'));

      // Act
      const error = await service
        .handleLogin(loginDto)
        .catch((e: unknown) => e);
      await Promise.resolve();

      // Assert
      expect(error).toBeInstanceOf(AccountLockedException);
    });

    it('propaga el userAgent al AuthService cuando es proporcionado', async () => {
      mockLogin.mockResolvedValue({
        success: true,
        accessToken: 'token',
        refreshToken: 'refresh',
        requiresPasswordCreation: false,
      });

      await service.handleLogin(loginDto, 'Mozilla/5.0');

      expect(mockLogin).toHaveBeenCalledWith(
        expect.objectContaining({ userAgent: 'Mozilla/5.0' }),
      );
    });

    it('retorna requiredNewPassword cuando el usuario existe pero no tiene contraseña', async () => {
      mockLogin.mockResolvedValue({
        success: false,
        requiresPasswordCreation: true,
      });

      const result = await service.handleLogin(loginDto);

      expect(result).toEqual({ login: false, requiredNewPassword: true });
    });

    it('retorna login fallido cuando no existe usuario legacy', async () => {
      mockLogin.mockResolvedValue({
        success: false,
        requiresPasswordCreation: false,
      });
      mockLoginAndVerifyLegacyUser.mockResolvedValue(undefined);

      const result = await service.handleLogin(loginDto);

      expect(result).toEqual({ login: false, requiredNewPassword: false });
    });

    it('retorna login fallido si el usuario no se encuentra tras migrar el usuario legacy', async () => {
      mockLogin.mockResolvedValue({
        success: false,
        requiresPasswordCreation: false,
      });

      const result = await service.handleLogin(loginDto);

      expect(result).toEqual({ login: false, requiredNewPassword: false });
    });
  });

  // ─── createPasswordWithToken ──────────────────────────────────────────────

  describe('createPasswordWithToken', () => {
    const dto: DTO.CreatePasswordDTO = {
      email: 'usuario@test.com',
      encryptedPassword: 'encryptedPass',
      token: 'valid-token',
    };

    it('crea contraseña cuando el token es válido y el email coincide', async () => {
      mockVerifyTempToken.mockReturnValue(undefined);
      mockCreatePassword.mockResolvedValue({
        success: true,
        message: 'Contraseña creada.',
      });

      const result = await service.createPasswordWithToken(dto);

      expect(result).toEqual({ success: true, message: 'Contraseña creada.' });
      expect(mockVerifyTempToken).toHaveBeenCalledWith(dto.token, dto.email);
      expect(mockCreatePassword).toHaveBeenCalledWith({
        email: dto.email,
        encryptedPassword: dto.encryptedPassword,
      });
    });

    it('lanza UnauthorizedException cuando el token es inválido', async () => {
      mockVerifyTempToken.mockImplementation(() => {
        throw new UnauthorizedException('Token inválido o expirado.');
      });

      await expect(service.createPasswordWithToken(dto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ─── updatePassword ───────────────────────────────────────────────────────

  describe('updatePassword', () => {
    it('delega el cambio de contraseña al AuthService y retorna el resultado', async () => {
      const payload = {
        email: 'usuario@test.com',
        encryptedOldPassword: 'oldPass',
        encryptedNewPassword: 'newPass',
      };
      mockChangePassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      const result = await service.updatePassword(payload);

      expect(result).toEqual({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      expect(mockChangePassword).toHaveBeenCalledWith(payload);
    });

    it('dispara el aviso de seguridad PASSWORD_CHANGED (tarea 6)', async () => {
      // Arrange
      const payload = {
        email: 'usuario@test.com',
        encryptedOldPassword: 'oldPass',
        encryptedNewPassword: 'newPass',
      };
      mockChangePassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.updatePassword(payload);
      await Promise.resolve();

      // Assert
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.PASSWORD_CHANGED,
        mockUser,
      );
    });
  });

  // ─── changeExpiredPassword ────────────────────────────────────────────────

  describe('changeExpiredPassword', () => {
    it('delega el cambio de contraseña expirada al AuthService y retorna el resultado', async () => {
      const payload: DTO.ChangeExpiredPasswordDTO = {
        email: 'usuario@test.com',
        encryptedOldPassword: 'oldPass',
        encryptedNewPassword: 'newPass',
      };
      mockChangeExpiredPassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      const result = await service.changeExpiredPassword(payload);

      expect(result).toEqual({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      expect(mockChangeExpiredPassword).toHaveBeenCalledWith(payload);
    });

    it('dispara el aviso de seguridad PASSWORD_CHANGED (tarea 6)', async () => {
      // Arrange
      const payload: DTO.ChangeExpiredPasswordDTO = {
        email: 'usuario@test.com',
        encryptedOldPassword: 'oldPass',
        encryptedNewPassword: 'newPass',
      };
      mockChangeExpiredPassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.changeExpiredPassword(payload);
      await Promise.resolve();

      // Assert
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.PASSWORD_CHANGED,
        mockUser,
      );
    });
  });

  // ─── generateNonce ────────────────────────────────────────────────────────

  describe('generateNonce', () => {
    it('retorna el nonce emitido por el AuthService', async () => {
      mockGenerateNonce.mockResolvedValue({ nonce: 'nonce-abc' });

      const result = await service.generateNonce();

      expect(result).toEqual({ nonce: 'nonce-abc' });
      expect(mockGenerateNonce).toHaveBeenCalledTimes(1);
    });
  });

  // ─── publicKey ────────────────────────────────────────────────────────────

  describe('publicKey', () => {
    it('retorna la clave pública configurada para autenticación', () => {
      const result = service.publicKey();

      expect(result).toEqual({
        publicKeyPem:
          '-----BEGIN PUBLIC KEY-----\nMOCK\n-----END PUBLIC KEY-----',
      });
    });
  });

  // ─── me ───────────────────────────────────────────────────────────────────

  describe('me', () => {
    it('mapea el usuario del JWT al perfil público sin exponer el id interno', () => {
      const result = service.me(mockJwtUser);

      expect(result).toEqual({
        id: mockJwtUser.referenceId,
        email: mockJwtUser.email,
        firstName: mockJwtUser.firstName,
        lastName: mockJwtUser.lastName,
        status: mockJwtUser.userStatus,
        profileStatus: mockJwtUser.profileStatus,
        accessLevelId: mockJwtUser.accessLevelId,
        roles: mockJwtUser.roles,
        permissions: mockJwtUser.permissions,
      });
    });
  });

  // ─── updateMe ─────────────────────────────────────────────────────────────

  describe('updateMe', () => {
    it('no debe persistir un avatar que el usuario no puede asignarse', async () => {
      mockAssertOwnAvatarKey.mockRejectedValueOnce(new ForbiddenException());

      await expect(
        service.updateMe(mockJwtUser, { avatarKey: 'avatar_otro_x.jpg' }),
      ).rejects.toThrow(ForbiddenException);

      expect(mockUpdateUser).not.toHaveBeenCalled();
    });

    it('debe actualizar los datos propios del usuario y devolver el perfil con la URL del avatar resuelta fresca', async () => {
      // Arrange
      const dto: DTO.UpdateMeRequestDTO = {
        firstName: 'Juana',
        avatarKey: 'a1b2c3.jpg',
      };
      const updatedUser = {
        ...mockUser,
        firstName: 'Juana',
        avatarKey: 'a1b2c3.jpg',
      };
      mockUpdateUser.mockResolvedValue(updatedUser);
      mockGetPresignedUrl.mockResolvedValue(
        'https://s3.amazonaws.com/tekoapp/a1b2c3.jpg?X-Amz-Signature=...',
      );

      // Act
      const result = await service.updateMe(mockJwtUser, dto);

      // Assert
      expect(mockUpdateUser).toHaveBeenCalledWith(
        mockJwtUser.id,
        {
          firstName: dto.firstName,
          lastName: dto.lastName,
          phoneNumber: dto.phoneNumber,
          avatarKey: dto.avatarKey,
        },
        mockJwtUser.email,
      );
      expect(mockGetPresignedUrl).toHaveBeenCalledWith('a1b2c3.jpg');
      expect(result).toEqual({
        id: updatedUser.referenceId,
        email: updatedUser.email,
        firstName: 'Juana',
        lastName: updatedUser.lastName,
        avatarUrl:
          'https://s3.amazonaws.com/tekoapp/a1b2c3.jpg?X-Amz-Signature=...',
        status: updatedUser.status,
        profileStatus: updatedUser.profileStatus,
        accessLevelId: updatedUser.accessLevelId,
        roles: mockJwtUser.roles,
        permissions: mockJwtUser.permissions,
      });
    });

    it('debe propagar shareContactInfo al UsersDBService y devolver el valor fresco (tarea 8)', async () => {
      // Arrange
      const dto: DTO.UpdateMeRequestDTO = { shareContactInfo: false };
      const updatedUser = { ...mockUser, shareContactInfo: false };
      mockUpdateUser.mockResolvedValue(updatedUser);
      mockGetPresignedUrl.mockResolvedValue(null);

      // Act
      const result = await service.updateMe(mockJwtUser, dto);

      // Assert
      expect(mockUpdateUser).toHaveBeenCalledWith(
        mockJwtUser.id,
        expect.objectContaining({ shareContactInfo: false }),
        mockJwtUser.email,
      );
      expect(result.shareContactInfo).toBe(false);
    });
  });

  // ─── forgotPassword ───────────────────────────────────────────────────────

  describe('forgotPassword', () => {
    const payload = {
      token: 'valid-reset-token',
      encryptedNewPassword: 'newPass',
      encryptedConfirmPassword: 'newPass',
    };

    it('resetea la contraseña cuando el token de recuperación es válido', async () => {
      mockVerifyForgotPasswordToken.mockReturnValue('usuario@test.com');
      mockResetPassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      const result = await service.forgotPassword(payload);

      expect(result).toEqual({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      expect(mockVerifyForgotPasswordToken).toHaveBeenCalledWith(payload.token);
      expect(mockResetPassword).toHaveBeenCalledWith({
        email: 'usuario@test.com',
        encryptedNewPassword: payload.encryptedNewPassword,
        encryptedConfirmPassword: payload.encryptedConfirmPassword,
      });
    });

    it('dispara la confirmación PASSWORD_RESET (tarea 6), distinta del email de solicitud', async () => {
      // Arrange
      mockVerifyForgotPasswordToken.mockReturnValue('usuario@test.com');
      mockResetPassword.mockResolvedValue({
        success: true,
        message: 'Contraseña actualizada correctamente.',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.forgotPassword(payload);
      await Promise.resolve();

      // Assert
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.PASSWORD_RESET,
        mockUser,
      );
    });

    it('lanza UnauthorizedException cuando el token es inválido o expirado', async () => {
      mockVerifyForgotPasswordToken.mockImplementation(() => {
        throw new UnauthorizedException('Token inválido o expirado.');
      });

      await expect(service.forgotPassword(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ─── refreshAccessToken ───────────────────────────────────────────────────

  describe('refreshAccessToken', () => {
    it('retorna un nuevo access token delegando al AuthService', async () => {
      mockAuthRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-access-token',
      });

      const result = await service.refreshAccessToken('valid-refresh-token');

      expect(result).toEqual({ accessToken: 'new-access-token' });
      expect(mockAuthRefreshAccessToken).toHaveBeenCalledWith(
        'valid-refresh-token',
      );
    });
  });

  // ─── scope ────────────────────────────────────────────────────────────────

  describe('scope', () => {
    it('retorna el scope completo del usuario con roles y permisos', async () => {
      mockFindUserById.mockResolvedValue(mockUser);
      mockGetUserScope.mockResolvedValue({
        roles: [{ name: 'merchant-admin', description: 'Administrador' }],
        permissions: [{ name: 'dashboard:read' }],
      });

      const result = await service.scope(mockJwtUser);

      expect(result.user).toEqual({
        id: mockUser.referenceId,
        email: mockUser.email,
        phoneNumber: mockUser.phoneNumber,
        avatarUrl: null,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName,
        status: mockUser.status,
        profileStatus: mockUser.profileStatus,
        accessLevelId: mockUser.accessLevelId,
        isEmployee: mockUser.isEmployee,
        deletionScheduledAt: null,
      });
      expect(result.roles).toHaveLength(1);
      expect(result.permissions).toHaveLength(1);
    });

    it('expone deletionScheduledAt fresco de DB cuando la cuenta tiene un borrado pendiente (I-01)', async () => {
      // Arrange
      const scheduledAt = new Date('2026-09-21');
      mockFindUserById.mockResolvedValue({
        ...mockUser,
        status: UserStatus.PENDING_DELETION,
        deletionScheduledAt: scheduledAt,
      });
      mockGetUserScope.mockResolvedValue({ roles: [], permissions: [] });

      // Act
      const result = await service.scope(mockJwtUser);

      // Assert
      expect(result.user.deletionScheduledAt).toBe(scheduledAt);
    });

    it('consulta usuario y scope en paralelo', async () => {
      mockFindUserById.mockResolvedValue(mockUser);
      mockGetUserScope.mockResolvedValue({ roles: [], permissions: [] });

      await service.scope(mockJwtUser);

      expect(mockFindUserById).toHaveBeenCalledWith(mockJwtUser.id);
      expect(mockGetUserScope).toHaveBeenCalledWith(mockJwtUser.id);
    });
  });

  // ─── userVerify ───────────────────────────────────────────────────────────

  describe('userVerify', () => {
    it('delega la verificación del usuario al AuthService con su ID', async () => {
      mockVerifyUser.mockResolvedValue(undefined);

      await service.userVerify(mockUser);

      expect(mockVerifyUser).toHaveBeenCalledWith(mockUser.id);
    });
  });

  // ─── userVerificationStatus ───────────────────────────────────────────────

  describe('userVerificationStatus', () => {
    it('retorna el estado de verificación del usuario', async () => {
      mockCheckVerificationStatus.mockResolvedValue({
        verified: true,
        email: mockUser.email,
      });

      const result = await service.userVerificationStatus(mockUser);

      expect(result).toEqual({ verified: true, email: mockUser.email });
      expect(mockCheckVerificationStatus).toHaveBeenCalledWith(mockUser);
    });
  });

  // ─── sendVerificationEmail ────────────────────────────────────────────────

  describe('sendVerificationEmail', () => {
    it('envía email de verificación al destino indicado', async () => {
      mockSendEmailByType.mockResolvedValue(undefined);

      await service.sendVerificationEmail(mockUser.email, mockUser);

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.VERIFICATION,
        mockUser,
      );
    });
  });

  // ─── sendPasswordResetEmail ───────────────────────────────────────────────

  describe('sendPasswordResetEmail', () => {
    it('envía email de recuperación de contraseña con expiración de 24h', async () => {
      mockSendEmailByType.mockResolvedValue(undefined);

      await service.sendPasswordResetEmail(mockUser.email, mockUser);

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.FORGOT_PASSWORD,
        mockUser,
        '24h',
      );
    });
  });

  // ─── sendPasswordCreationEmail ────────────────────────────────────────────

  describe('sendPasswordCreationEmail', () => {
    it('envía email de creación de contraseña al usuario', async () => {
      mockSendEmailByType.mockResolvedValue(undefined);

      await service.sendPasswordCreationEmail(mockUser.email, mockUser);

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.CREATE_PASSWORD,
        mockUser,
      );
    });
  });
});
