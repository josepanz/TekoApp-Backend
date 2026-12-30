import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AccountLockedException } from '@modules/auth/exceptions/account-locked.exception';
import { UserProfileStatus, UserStatus, Users } from '@prisma/client';

import { AuthApiService } from './auth-api.service';
import { LinkTokenService } from '@modules/link-token/link-token.service';
import { TokenType } from '@common/enum/token-type.enum';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthService } from '@modules/auth/services/auth.service';
import { EmailQuotaService } from '@modules/email/services/email-quota.service';
import { EmailService } from '@modules/email/services/email.service';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { UploadsAccessService } from '@api/uploads/services/uploads-access.service';
import { APP_CONFIG } from '@core/config/config-loader';
import * as DTO from '@api/auth/dtos';
import { UnverifiedEmailException } from '@modules/auth/exceptions/invalid-credentials.exception';
import { t } from '@common/i18n/i18n.helper';

// ─── Mock functions (module-scope standalone, evita @typescript-eslint/unbound-method) ───

const mockLogin = jest.fn();
const mockLoginWithMfa = jest.fn();
const mockCreatePassword = jest.fn();
const mockChangePassword = jest.fn();
const mockChangeExpiredPassword = jest.fn();
const mockGenerateNonce = jest.fn();
const mockResetPassword = jest.fn();
const mockAuthRefreshAccessToken = jest.fn();
const mockGetUserScope = jest.fn();
const mockVerifyUser = jest.fn();

const mockFindUserById = jest.fn();
const mockUpdateUser = jest.fn();

const mockRedeem = jest.fn();
const mockFindActiveUserByEmail = jest.fn();
const mockFindActiveUserByReferenceId = jest.fn();

const mockSendEmailByType = jest.fn();
const mockGetPresignedUrl = jest.fn();
const mockAssertOwnAvatarKey = jest.fn();
const mockTryAcquire = jest.fn();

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

const flush = () => new Promise((resolve) => setImmediate(resolve));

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
            findActiveUserByEmail: mockFindActiveUserByEmail,
            findActiveUserByReferenceId: mockFindActiveUserByReferenceId,
          },
        },
        {
          provide: AuthService,
          useValue: {
            login: mockLogin,
            loginWithMfa: mockLoginWithMfa,
            createPassword: mockCreatePassword,
            changePassword: mockChangePassword,
            changeExpiredPassword: mockChangeExpiredPassword,
            generateNonce: mockGenerateNonce,
            resetPassword: mockResetPassword,
            refreshAccessToken: mockAuthRefreshAccessToken,
            getUserScope: mockGetUserScope,
            verifyUser: mockVerifyUser,
          },
        },
        {
          provide: EmailService,
          useValue: { sendEmailByType: mockSendEmailByType },
        },
        {
          provide: EmailQuotaService,
          useValue: { tryAcquire: mockTryAcquire },
        },
        { provide: LinkTokenService, useValue: { redeem: mockRedeem } },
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

  // ─── MFA ──────────────────────────────────────────────────────────────────

  describe('login con MFA', () => {
    const loginDto: DTO.LoginUserDTO = {
      email: 'usuario@test.com',
      encryptedPassword: 'enc',
    };
    const sentTypes = () =>
      mockSendEmailByType.mock.calls.map((call: unknown[]) => call[1]);
    const mfaResult = {
      accessToken: 'at',
      refreshToken: 'rt',
      rememberMe: true,
      user: mockUser,
    };

    it('debe devolver solo el desafío y no avisar de un inicio de sesión', async () => {
      mockLogin.mockResolvedValue({ success: true, mfaToken: 'm' });

      const result = await service.handleLogin(loginDto);
      await flush();

      expect(result).toEqual({ mfaRequired: true, mfaToken: 'm' });
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });

    it('debe completar el login y avisar del nuevo inicio de sesión', async () => {
      mockLoginWithMfa.mockResolvedValue({ ...mfaResult, method: 'TOTP' });

      const result = await service.handleMfaLogin(
        { mfaToken: 'm', code: '123456' },
        'UA',
        '10.0.0.1',
      );
      await flush();

      expect(result).toEqual({
        login: true,
        accessToken: 'at',
        refreshToken: 'rt',
        rememberMe: true,
      });
      expect(mockLoginWithMfa).toHaveBeenCalledWith(
        expect.objectContaining({
          mfaToken: 'm',
          code: '123456',
          userAgent: 'UA',
          ipAddress: '10.0.0.1',
        }),
      );
      expect(sentTypes()).toEqual([EmailTypeEnum.LOGIN]);
    });

    it('debe avisar además cuando se usó un código de recuperación', async () => {
      mockLoginWithMfa.mockResolvedValue({
        ...mfaResult,
        method: 'RECOVERY_CODE',
      });

      await service.handleMfaLogin({ mfaToken: 'm', recoveryCode: 'a-b' });
      await flush();

      expect(sentTypes()).toEqual([
        EmailTypeEnum.LOGIN,
        EmailTypeEnum.MFA_RECOVERY_CODE_USED,
      ]);
    });
  });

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
      });

      const result = await service.handleLogin(loginDto);

      expect(result).toEqual({
        login: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });
      expect(mockLogin).toHaveBeenCalledWith({
        email: loginDto.email,
        encryptedPassword: loginDto.encryptedPassword,
        userAgent: undefined,
        ipAddress: undefined,
        rembemberMe: false,
      });
    });

    it('dispara el aviso de seguridad LOGIN sin bloquear la respuesta cuando el login trae user (tarea 6)', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        success: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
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
      });

      await service.handleLogin(loginDto, 'Mozilla/5.0');

      expect(mockLogin).toHaveBeenCalledWith(
        expect.objectContaining({ userAgent: 'Mozilla/5.0' }),
      );
    });

    it.each([
      ['PASSWORD_CREATION', EmailTypeEnum.CREATE_PASSWORD],
      ['EMAIL_VERIFICATION', EmailTypeEnum.VERIFICATION],
    ])(
      'debe responder el 401 genérico y enviar en segundo plano el correo que falta (%s)',
      async (pending, type) => {
        mockLogin.mockResolvedValue({ success: false, pending });
        mockTryAcquire.mockResolvedValue(true);
        mockFindActiveUserByEmail.mockResolvedValue(mockUser);
        mockSendEmailByType.mockResolvedValue(undefined);

        await expect(service.handleLogin(loginDto)).rejects.toMatchObject({
          status: 401,
          response: { errorCode: 'INVALID_CREDENTIALS' },
        });
        await flush();

        expect(mockSendEmailByType).toHaveBeenCalledWith(
          loginDto.email,
          type,
          mockUser,
        );
      },
    );

    it('debe responder el mismo 401 sin enviar nada cuando no falta ningún correo', async () => {
      mockLogin.mockResolvedValue({ success: false });

      await expect(service.handleLogin(loginDto)).rejects.toMatchObject({
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
      await flush();

      expect(mockTryAcquire).not.toHaveBeenCalled();
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });
  });

  // ─── createPasswordWithToken ──────────────────────────────────────────────

  describe('createPasswordWithToken', () => {
    const dto: DTO.CreatePasswordDTO = {
      email: 'usuario@test.com',
      encryptedPassword: 'encryptedPass',
      token: 'valid-token',
    };

    /** Doble de `redeem`: ejecuta la operación con el `sub` del link. */
    const linkFor = (sub: string) =>
      mockRedeem.mockImplementation(
        (_type, _token, action: (s: string) => Promise<unknown>) => action(sub),
      );

    it.each([
      ['sin correo en el pedido', undefined],
      ['con el correo del usuario del link', mockUser.email],
    ])('crea la contraseña del usuario del link %s', async (_caso, email) => {
      linkFor(mockUser.referenceId);
      mockFindActiveUserByReferenceId.mockResolvedValue(mockUser);
      mockCreatePassword.mockResolvedValue({ success: true, message: 'ok' });

      await service.createPasswordWithToken({ ...dto, email });

      expect(mockCreatePassword).toHaveBeenCalledWith({
        email: mockUser.email,
        encryptedPassword: dto.encryptedPassword,
      });
    });

    it('crea la contraseña con un link de creación del mismo usuario', async () => {
      linkFor(mockUser.referenceId);
      mockFindActiveUserByReferenceId.mockResolvedValue(mockUser);
      mockCreatePassword.mockResolvedValue({
        success: true,
        message: 'Contraseña creada.',
      });

      const result = await service.createPasswordWithToken(dto);

      expect(result).toEqual({ success: true, message: 'Contraseña creada.' });
      expect(mockRedeem).toHaveBeenCalledWith(
        TokenType.PASSWORD_CREATE,
        dto.token,
        expect.any(Function),
      );
    });

    it.each([
      ['el correo del pedido es de otro', mockUser, 'otro@test.com'],
      ['el usuario del link ya no está activo', null, mockUser.email],
    ])('rechaza con 401 si %s', async (_caso, user, email) => {
      linkFor(mockUser.referenceId);
      mockFindActiveUserByReferenceId.mockResolvedValue(user);

      await expect(
        service.createPasswordWithToken({ ...dto, email }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockCreatePassword).not.toHaveBeenCalled();
    });
  });

  // ─── el link de correo confirma la dirección ──────────────────────────────

  describe.each([
    [
      'createPasswordWithToken',
      () =>
        service.createPasswordWithToken({
          token: 'link',
          encryptedPassword: 'x',
        }),
      mockCreatePassword,
    ],
    [
      'forgotPassword',
      () =>
        service.forgotPassword({
          token: 'link',
          encryptedNewPassword: 'x',
          encryptedConfirmPassword: 'x',
        }),
      mockResetPassword,
    ],
  ] as const)('%s', (_name, run, operation) => {
    const arrange = (status: UserStatus) => {
      mockRedeem.mockImplementation(
        (_type, _token, action: (s: string) => Promise<unknown>) =>
          action(mockUser.referenceId),
      );
      mockFindActiveUserByReferenceId.mockResolvedValue({
        ...mockUser,
        status,
      });
      operation.mockResolvedValue({ success: true, user: mockUser });
    };

    it('debe marcar el correo como verificado al completarse', async () => {
      arrange(UserStatus.PENDING_VERIFICATION);

      await run();

      expect(mockVerifyUser).toHaveBeenCalledWith(mockUser.id);
    });

    it.each([UserStatus.ACTIVE, UserStatus.PENDING_DELETION])(
      'no debe cambiar el estado de una cuenta %s',
      async (status) => {
        arrange(status);

        await run();

        expect(mockVerifyUser).not.toHaveBeenCalled();
      },
    );

    it('no debe verificar el correo si la contraseña se rechaza', async () => {
      arrange(UserStatus.PENDING_VERIFICATION);
      operation.mockRejectedValue(new Error('contraseña débil'));

      await expect(run()).rejects.toThrow('contraseña débil');
      expect(mockVerifyUser).not.toHaveBeenCalled();
    });
  });

  // ─── forgotPassword ───────────────────────────────────────────────────────

  describe('forgotPassword', () => {
    const dto: DTO.ForgotUserPasswordDTO = {
      token: 'link',
      encryptedNewPassword: 'a',
      encryptedConfirmPassword: 'a',
    };

    beforeEach(() => {
      mockRedeem.mockImplementation(
        (_type, _token, action: (s: string) => Promise<unknown>) =>
          action(mockUser.referenceId),
      );
    });

    it('resetea la contraseña del usuario del link, resuelto por referenceId', async () => {
      mockFindActiveUserByReferenceId.mockResolvedValue(mockUser);
      mockResetPassword.mockResolvedValue({
        success: true,
        message: 'ok',
        user: mockUser,
      });

      await service.forgotPassword(dto);

      expect(mockRedeem).toHaveBeenCalledWith(
        TokenType.PASSWORD_RESET,
        dto.token,
        expect.any(Function),
      );
      expect(mockResetPassword).toHaveBeenCalledWith({
        email: mockUser.email,
        encryptedNewPassword: 'a',
        encryptedConfirmPassword: 'a',
      });
    });

    it('dispara la confirmación PASSWORD_RESET, distinta del email de solicitud', async () => {
      mockFindActiveUserByReferenceId.mockResolvedValue(mockUser);
      mockResetPassword.mockResolvedValue({
        success: true,
        message: 'ok',
        user: mockUser,
      });
      mockSendEmailByType.mockResolvedValue(undefined);

      await service.forgotPassword(dto);
      await Promise.resolve();

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.PASSWORD_RESET,
        mockUser,
      );
    });

    it('rechaza con 401 si el usuario del link ya no está activo', async () => {
      mockFindActiveUserByReferenceId.mockResolvedValue(null);

      await expect(service.forgotPassword(dto)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockResetPassword).not.toHaveBeenCalled();
    });
  });

  // ─── updatePassword ───────────────────────────────────────────────────────

  describe('updatePassword', () => {
    it('rechaza cambiar la contraseña de un email distinto al de la sesión', async () => {
      const payload = {
        email: 'otro@test.com',
        encryptedOldPassword: 'oldPass',
        encryptedNewPassword: 'newPass',
      };

      await expect(
        service.updatePassword(payload, 'usuario@test.com'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockChangePassword).not.toHaveBeenCalled();
    });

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

      const result = await service.updatePassword(payload, payload.email);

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
      await service.updatePassword(payload, payload.email);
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

  describe('changeExpiredPassword con el correo sin verificar', () => {
    it('debe propagar el 401 genérico y reenviar la verificación en segundo plano', async () => {
      mockChangeExpiredPassword.mockRejectedValue(
        new UnverifiedEmailException(),
      );
      mockTryAcquire.mockResolvedValue(true);
      mockFindActiveUserByEmail.mockResolvedValue(mockUser);
      mockSendEmailByType.mockResolvedValue(undefined);

      await expect(
        service.changeExpiredPassword({
          email: mockUser.email,
          encryptedOldPassword: 'a',
          encryptedNewPassword: 'b',
        }),
      ).rejects.toMatchObject({
        response: { errorCode: 'INVALID_CREDENTIALS' },
      });
      await flush();

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        EmailTypeEnum.VERIFICATION,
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

  // ─── refreshAccessToken ───────────────────────────────────────────────────

  describe('refreshAccessToken', () => {
    it('retorna un nuevo access token delegando al AuthService', async () => {
      mockAuthRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-access-token',
      });

      const result = await service.refreshAccessToken('valid-refresh-token', {
        ipAddress: '1.1.1.1',
      });

      expect(result).toEqual({ accessToken: 'new-access-token' });
      expect(mockAuthRefreshAccessToken).toHaveBeenCalledWith(
        'valid-refresh-token',
        { ipAddress: '1.1.1.1' },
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

  // ─── verifyEmail ──────────────────────────────────────────────────────────

  describe('verifyEmail', () => {
    beforeEach(() => {
      mockRedeem.mockImplementation(
        (_type, _token, action: (s: string) => Promise<unknown>) =>
          action(mockUser.referenceId),
      );
    });

    it('consume un link de verificación y activa al usuario pendiente', async () => {
      mockFindActiveUserByReferenceId.mockResolvedValue({
        ...mockUser,
        status: UserStatus.PENDING_VERIFICATION,
      });

      await service.verifyEmail({ token: 'link' });

      expect(mockRedeem).toHaveBeenCalledWith(
        TokenType.EMAIL_VERIFICATION,
        'link',
        expect.any(Function),
      );
      expect(mockVerifyUser).toHaveBeenCalledWith(mockUser.id);
    });

    it.each([UserStatus.ACTIVE, UserStatus.PENDING_DELETION])(
      'responde bien sin cambiar el estado de un usuario %s',
      async (status) => {
        mockFindActiveUserByReferenceId.mockResolvedValue({
          ...mockUser,
          status,
        });

        await expect(
          service.verifyEmail({ token: 'link' }),
        ).resolves.toBeDefined();
        expect(mockVerifyUser).not.toHaveBeenCalled();
      },
    );

    it('rechaza con 401 si el usuario del link ya no está activo', async () => {
      mockFindActiveUserByReferenceId.mockResolvedValue(null);

      await expect(service.verifyEmail({ token: 'link' })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockVerifyUser).not.toHaveBeenCalled();
    });
  });

  // ─── envíos de correo sin sesión ──────────────────────────────────────────

  describe.each([
    ['sendVerificationEmail', EmailTypeEnum.VERIFICATION],
    ['sendPasswordResetEmail', EmailTypeEnum.FORGOT_PASSWORD],
    ['sendPasswordCreationEmail', EmailTypeEnum.CREATE_PASSWORD],
  ] as const)('%s', (method, type) => {
    const accepted = {
      accepted: true,
      message: t('auth.ACCOUNT_EMAIL_ACCEPTED'),
    };

    it('debe aceptar de inmediato y enviar después al dueño de la cuenta', async () => {
      mockTryAcquire.mockResolvedValue(true);
      mockFindActiveUserByEmail.mockResolvedValue(mockUser);
      mockSendEmailByType.mockResolvedValue(undefined);

      expect(service[method](mockUser.email)).toEqual(accepted);
      expect(mockSendEmailByType).not.toHaveBeenCalled();
      await flush();

      expect(mockSendEmailByType).toHaveBeenCalledWith(
        mockUser.email,
        type,
        mockUser,
      );
    });

    it('debe aceptar igual un correo inexistente, contándolo en el cupo y sin enviar', async () => {
      mockTryAcquire.mockResolvedValue(true);
      mockFindActiveUserByEmail.mockResolvedValue(null);

      expect(service[method]('nadie@test.com')).toEqual(accepted);
      await flush();

      expect(mockTryAcquire).toHaveBeenCalledWith('nadie@test.com');
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });

    it('debe descartar en silencio el envío que supera el cupo de la dirección', async () => {
      mockTryAcquire.mockResolvedValue(false);

      expect(service[method](mockUser.email)).toEqual(accepted);
      await flush();

      expect(mockFindActiveUserByEmail).not.toHaveBeenCalled();
      expect(mockSendEmailByType).not.toHaveBeenCalled();
    });

    it('debe aceptar aunque falle el envío en segundo plano', async () => {
      mockTryAcquire.mockResolvedValue(true);
      mockFindActiveUserByEmail.mockResolvedValue(mockUser);
      mockSendEmailByType.mockRejectedValue(new Error('smtp caído'));

      expect(service[method](mockUser.email)).toEqual(accepted);
      await flush();
    });
  });
});
