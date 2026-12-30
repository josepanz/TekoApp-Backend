import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';

import { Users } from '@prisma/client';

import { AuthApiController } from './auth-api.controller';
import { AuthApiService } from '@api/auth/services/auth-api.service';
import { AuthCookieService } from '@api/auth/services/auth-cookie.service';
import { IAuthenticatedRequest } from '@api/auth/interfaces';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { BasicAuthGuard } from '@modules/auth/guards/basic-auth.guard';
import { UserByEmailLoaderGuard } from '@modules/auth/guards/user-by-email-loader.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import * as DTO from '@api/auth/dtos';

const passGuard = { canActivate: jest.fn().mockReturnValue(true) };

// Mock functions independientes — evitan @typescript-eslint/unbound-method
const mockHandleLogin = jest.fn();
const mockCreatePasswordWithToken = jest.fn();
const mockUpdatePassword = jest.fn();
const mockChangeExpiredPassword = jest.fn();
const mockForgotPassword = jest.fn();
const mockGenerateNonce = jest.fn();
const mockPublicKey = jest.fn();
const mockMe = jest.fn();
const mockUpdateMe = jest.fn();
const mockRefreshAccessToken = jest.fn();
const mockLogout = jest.fn();
const mockClearSession = jest.fn();
const mockScope = jest.fn();
const mockVerifyEmail = jest.fn();
const mockUserVerificationStatus = jest.fn();
const mockSendVerificationEmail = jest.fn();
const mockSendPasswordCreationEmail = jest.fn();
const mockSendPasswordResetEmail = jest.fn();

const mockSetAccessToken = jest.fn();
const mockSetRefreshToken = jest.fn();
const mockSetRotatedRefreshToken = jest.fn();

describe('AuthApiController', () => {
  let controller: AuthApiController;
  let res: { cookie: jest.Mock };

  beforeEach(async () => {
    res = { cookie: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthApiController],
      providers: [
        {
          provide: AuthApiService,
          useValue: {
            handleLogin: mockHandleLogin,
            createPasswordWithToken: mockCreatePasswordWithToken,
            updatePassword: mockUpdatePassword,
            changeExpiredPassword: mockChangeExpiredPassword,
            forgotPassword: mockForgotPassword,
            generateNonce: mockGenerateNonce,
            publicKey: mockPublicKey,
            me: mockMe,
            updateMe: mockUpdateMe,
            refreshAccessToken: mockRefreshAccessToken,
            logout: mockLogout,
            scope: mockScope,
            verifyEmail: mockVerifyEmail,
            userVerificationStatus: mockUserVerificationStatus,
            sendVerificationEmail: mockSendVerificationEmail,
            sendPasswordCreationEmail: mockSendPasswordCreationEmail,
            sendPasswordResetEmail: mockSendPasswordResetEmail,
          },
        },
        {
          provide: AuthCookieService,
          useValue: {
            setAccessToken: mockSetAccessToken,
            setRefreshToken: mockSetRefreshToken,
            setRotatedRefreshToken: mockSetRotatedRefreshToken,
            clearSession: mockClearSession,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(passGuard)
      .overrideGuard(PermissionsGuard)
      .useValue(passGuard)
      .overrideGuard(BasicAuthGuard)
      .useValue(passGuard)
      .overrideGuard(UserByEmailLoaderGuard)
      .useValue(passGuard)
      .overrideGuard(AuthGuard('jwt-refresh'))
      .useValue(passGuard)
      .compile();

    controller = module.get(AuthApiController);
  });

  afterEach(() => jest.clearAllMocks());

  // ── login ──────────────────────────────────────────────────────────────────

  describe('login', () => {
    const dto: DTO.LoginUserDTO = {
      email: 'user@test.com',
      encryptedPassword: 'enc123',
      rememberMe: false,
    };
    const req = {
      headers: { 'user-agent': 'Mozilla/5.0' },
      ip: '10.0.0.9',
    } as unknown as Request;

    it('debe establecer accessToken y refreshToken via cookieService y retornar datos de sesión cuando el login es exitoso', async () => {
      mockHandleLogin.mockResolvedValue({
        login: true,
        accessToken: 'at-token',
        refreshToken: 'rt-token',
        requiredNewPassword: false,
      });

      const result = await controller.login(
        dto,
        req,
        res as unknown as Response,
      );

      expect(mockHandleLogin).toHaveBeenCalledWith(
        dto,
        'Mozilla/5.0',
        '10.0.0.9',
      );
      expect(mockSetAccessToken).toHaveBeenCalledWith(res, 'at-token');
      expect(mockSetRefreshToken).toHaveBeenCalledWith(res, 'rt-token', false);
      expect(result).toEqual({
        login: true,
        requiredNewPassword: false,
        accessToken: 'at-token',
      });
    });

    it('debe pasar rememberMe=true a cookieService.setRefreshToken cuando el DTO lo indica', async () => {
      mockHandleLogin.mockResolvedValue({
        login: true,
        accessToken: 'at',
        refreshToken: 'rt',
        requiredNewPassword: false,
      });

      await controller.login(
        { ...dto, rememberMe: true },
        req,
        res as unknown as Response,
      );

      expect(mockSetRefreshToken).toHaveBeenCalledWith(res, 'rt', true);
    });

    it('no debe llamar a setRefreshToken cuando el servicio no devuelve refreshToken', async () => {
      mockHandleLogin.mockResolvedValue({
        login: false,
        requiredNewPassword: true,
      });

      await controller.login(dto, req, res as unknown as Response);

      expect(mockSetRefreshToken).not.toHaveBeenCalled();
    });

    it('no debe llamar a setAccessToken cuando el servicio no devuelve accessToken', async () => {
      mockHandleLogin.mockResolvedValue({
        login: false,
        requiredNewPassword: true,
      });

      await controller.login(dto, req, res as unknown as Response);

      expect(mockSetAccessToken).not.toHaveBeenCalled();
    });

    it('debe asumir rememberMe=false cuando el DTO no lo incluye', async () => {
      mockHandleLogin.mockResolvedValue({
        login: true,
        accessToken: 'at',
        refreshToken: 'rt',
        requiredNewPassword: false,
      });

      await controller.login(
        { email: 'a@b.com', encryptedPassword: 'x' },
        req,
        res as unknown as Response,
      );

      expect(mockSetRefreshToken).toHaveBeenCalledWith(res, 'rt', false);
    });

    it('debe propagar la excepción cuando el servicio falla', async () => {
      mockHandleLogin.mockRejectedValue(new UnauthorizedException());

      await expect(
        controller.login(dto, req, res as unknown as Response),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── createPassword ─────────────────────────────────────────────────────────

  describe('createPassword', () => {
    it('debe delegar al servicio y retornar su respuesta sin modificarla', async () => {
      const dto: DTO.CreatePasswordDTO = {
        token: 'tok',
        email: 'u@t.com',
        encryptedPassword: 'enc',
      };
      mockCreatePasswordWithToken.mockResolvedValue({
        success: true,
        message: 'OK',
      });

      const result = await controller.createPassword(dto);

      expect(mockCreatePasswordWithToken).toHaveBeenCalledWith(dto);
      expect(result).toEqual({ success: true, message: 'OK' });
    });

    it('debe propagar UnauthorizedException cuando el token es inválido', async () => {
      mockCreatePasswordWithToken.mockRejectedValue(
        new UnauthorizedException('Token inválido o expirado.'),
      );

      await expect(
        controller.createPassword({} as unknown as DTO.CreatePasswordDTO),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── changePassword ─────────────────────────────────────────────────────────

  describe('changePassword', () => {
    const sessionUser = { email: 'u@t.com' } as IUserDataOnJwt;
    const dto: DTO.UpdateUserPasswordDTO = {
      email: 'u@t.com',
      encryptedOldPassword: 'old',
      encryptedNewPassword: 'new',
    };

    it('debe mapear exactamente los tres campos del DTO al servicio', async () => {
      mockUpdatePassword.mockResolvedValue({
        success: true,
        message: 'Actualizado.',
      });

      const result = await controller.changePassword(dto, sessionUser);

      expect(mockUpdatePassword).toHaveBeenCalledWith(
        {
          email: 'u@t.com',
          encryptedOldPassword: 'old',
          encryptedNewPassword: 'new',
        },
        'u@t.com',
      );
      expect(result).toEqual({ success: true, message: 'Actualizado.' });
    });

    it('debe propagar errores del servicio', async () => {
      mockUpdatePassword.mockRejectedValue(new UnauthorizedException());

      await expect(controller.changePassword(dto, sessionUser)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ── changeExpiredPassword ──────────────────────────────────────────────────

  describe('changeExpiredPassword', () => {
    const dto: DTO.ChangeExpiredPasswordDTO = {
      email: 'u@t.com',
      encryptedOldPassword: 'old',
      encryptedNewPassword: 'new',
    };

    it('debe delegar el cambio de contraseña expirada al servicio y retornar su respuesta', async () => {
      mockChangeExpiredPassword.mockResolvedValue({
        success: true,
        message: 'Actualizado.',
      });

      const result = await controller.changeExpiredPassword(dto);

      expect(mockChangeExpiredPassword).toHaveBeenCalledWith(dto);
      expect(result).toEqual({ success: true, message: 'Actualizado.' });
    });

    it('debe propagar UnauthorizedException cuando la contraseña vieja es incorrecta', async () => {
      mockChangeExpiredPassword.mockRejectedValue(new UnauthorizedException());

      await expect(controller.changeExpiredPassword(dto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ── nonce ────────────────────────────────────────────────────────────────────

  describe('nonce', () => {
    it('debe retornar el nonce generado por el servicio', async () => {
      mockGenerateNonce.mockResolvedValue({ nonce: 'abc123' });

      const result = await controller.nonce();

      expect(mockGenerateNonce).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ nonce: 'abc123' });
    });
  });

  // ── public-key ─────────────────────────────────────────────────────────────

  describe('publicKey', () => {
    it('debe retornar la clave pública generada por el servicio', () => {
      mockPublicKey.mockReturnValue({
        publicKeyPem:
          '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----',
      });

      const result = controller.publicKey();

      expect(mockPublicKey).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        publicKeyPem:
          '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----',
      });
    });
  });

  // ── me ─────────────────────────────────────────────────────────────────────

  describe('me', () => {
    it('debe retornar el perfil del usuario autenticado delegando el user del JWT', () => {
      const user = {
        referenceId: 'ref-1',
        email: 'u@t.com',
      } as unknown as IUserDataOnJwt;
      const profile = {
        id: 'ref-1',
        email: 'u@t.com',
        firstName: 'Juan',
        lastName: 'Perez',
        status: 'ACTIVE',
        profileStatus: 'COMPLETE',
        accessLevelId: null,
        roles: [],
        permissions: [],
      };
      mockMe.mockReturnValue(profile);

      const result = controller.me(user);

      expect(mockMe).toHaveBeenCalledWith(user);
      expect(result).toEqual(profile);
    });
  });

  // ── updateMe ───────────────────────────────────────────────────────────────

  describe('updateMe', () => {
    it('debe delegar la autoedición de perfil al service con el user del JWT y el body', async () => {
      const user = {
        referenceId: 'ref-1',
        email: 'u@t.com',
      } as unknown as IUserDataOnJwt;
      const dto = { firstName: 'Juana' };
      const profile = {
        id: 'ref-1',
        email: 'u@t.com',
        firstName: 'Juana',
        lastName: 'Perez',
        avatarUrl: null,
        status: 'ACTIVE',
        profileStatus: 'COMPLETE',
        accessLevelId: null,
        roles: [],
        permissions: [],
      };
      mockUpdateMe.mockResolvedValue(profile);

      const result = await controller.updateMe(user, dto);

      expect(mockUpdateMe).toHaveBeenCalledWith(user, dto);
      expect(result).toEqual(profile);
    });
  });

  // ── forgotPassword ─────────────────────────────────────────────────────────

  describe('forgotPassword', () => {
    it('debe pasar el payload completo al servicio y retornar su respuesta', async () => {
      const dto: DTO.ForgotUserPasswordDTO = {
        token: 'reset-tok',
        encryptedNewPassword: 'new',
        encryptedConfirmPassword: 'confirm',
      };
      mockForgotPassword.mockResolvedValue({
        success: true,
        message: 'Reset OK.',
      });

      const result = await controller.forgotPassword(dto);

      expect(mockForgotPassword).toHaveBeenCalledWith({
        token: 'reset-tok',
        encryptedNewPassword: 'new',
        encryptedConfirmPassword: 'confirm',
      });
      expect(result).toEqual({ success: true, message: 'Reset OK.' });
    });
  });

  // ── refreshToken ───────────────────────────────────────────────────────────

  describe('refreshToken', () => {
    it('debe generar nuevo accessToken via authApiService, establecer su cookie y retornar el token', async () => {
      const req = {
        cookies: { refreshToken: 'old-rt' },
        headers: { 'user-agent': 'ua' },
        ip: '10.0.0.9',
      } as unknown as IAuthenticatedRequest;
      mockRefreshAccessToken.mockResolvedValue({ accessToken: 'new-at' });

      const result = await controller.refreshToken(
        req,
        res as unknown as Response,
      );

      expect(mockRefreshAccessToken).toHaveBeenCalledWith('old-rt', {
        userAgent: 'ua',
        ipAddress: '10.0.0.9',
      });
      expect(mockSetRotatedRefreshToken).not.toHaveBeenCalled();
      expect(mockSetAccessToken).toHaveBeenCalledWith(res, 'new-at');
      expect(result).toEqual({
        message: 'Token actualizado',
        accessToken: 'new-at',
      });
    });

    it('debe lanzar UnauthorizedException cuando la cookie refreshToken no está presente', async () => {
      const req = { cookies: {} } as unknown as IAuthenticatedRequest;

      await expect(
        controller.refreshToken(req, res as unknown as Response),
      ).rejects.toThrow(new UnauthorizedException('No se provee el token.'));
      expect(mockRefreshAccessToken).not.toHaveBeenCalled();
    });

    it('debe setear la cookie de refresh rotada sin exponerla en el cuerpo', async () => {
      const req = {
        cookies: { refreshToken: 'old-rt' },
        headers: {},
      } as unknown as IAuthenticatedRequest;
      const refreshExpiresAt = new Date(Date.now() + 60_000);
      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-at',
        refreshToken: 'new-rt',
        refreshExpiresAt,
      });

      const result = await controller.refreshToken(
        req,
        res as unknown as Response,
      );

      expect(mockSetRotatedRefreshToken).toHaveBeenCalledWith(
        res,
        'new-rt',
        refreshExpiresAt,
      );
      expect(result).toEqual({
        message: 'Token actualizado',
        accessToken: 'new-at',
      });
    });

    it('debe lanzar UnauthorizedException cuando cookies es undefined', async () => {
      const req = { cookies: undefined } as unknown as IAuthenticatedRequest;

      await expect(
        controller.refreshToken(req, res as unknown as Response),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── scope ──────────────────────────────────────────────────────────────────

  describe('scope', () => {
    it('debe retornar el scope del usuario extraído del JWT', async () => {
      const user = { id: 1, email: 'u@t.com' } as unknown as IUserDataOnJwt;
      const scopeData = { user: { id: 1 }, roles: [], permissions: [] };
      mockScope.mockResolvedValue(scopeData);

      const result = await controller.scope(user);

      expect(mockScope).toHaveBeenCalledWith(user);
      expect(result).toEqual(scopeData);
    });
  });

  // ── verifyEmail ────────────────────────────────────────────────────────────

  describe('verifyEmail', () => {
    it('debe delegar el token del link al servicio', async () => {
      mockVerifyEmail.mockResolvedValue({ message: 'ok' });

      await expect(controller.verifyEmail({ token: 'link' })).resolves.toEqual({
        message: 'ok',
      });
      expect(mockVerifyEmail).toHaveBeenCalledWith({ token: 'link' });
    });
  });

  // ── userVerificationStatus ─────────────────────────────────────────────────

  describe('userVerificationStatus', () => {
    it('debe retornar el estado de verificación usando el user del guard, no el query', async () => {
      const query: DTO.VerificationStatusQueryDTO = { email: 'u@t.com' };
      const user = { email: 'u@t.com' } as unknown as Users;
      mockUserVerificationStatus.mockResolvedValue({
        verified: true,
        email: 'u@t.com',
      });

      const result = await controller.userVerificationStatus(query, user);

      expect(mockUserVerificationStatus).toHaveBeenCalledWith(user);
      expect(result).toEqual({ verified: true, email: 'u@t.com' });
    });
  });

  // ── sendVerificationEmail ──────────────────────────────────────────────────

  describe('sendVerificationEmail', () => {
    it('debe invocar el servicio con email y user, y retornar el mensaje fijo de confirmación', async () => {
      const dto: DTO.EmailSendRequestDTO = { email: 'u@t.com' };
      const user = { id: 1 } as unknown as Users;
      mockSendVerificationEmail.mockResolvedValue(undefined);

      const result = await controller.sendVerificationEmail(dto, user);

      expect(mockSendVerificationEmail).toHaveBeenCalledWith('u@t.com', user);
      expect(result).toEqual({
        message: 'Email de verificación enviado correctamente.',
      });
    });
  });

  // ── sendCreatePasswordEmail ────────────────────────────────────────────────

  describe('sendCreatePasswordEmail', () => {
    it('debe invocar el servicio y retornar el mensaje fijo de confirmación', async () => {
      const dto: DTO.EmailSendRequestDTO = { email: 'u@t.com' };
      const user = { id: 2 } as unknown as Users;
      mockSendPasswordCreationEmail.mockResolvedValue(undefined);

      const result = await controller.sendCreatePasswordEmail(dto, user);

      expect(mockSendPasswordCreationEmail).toHaveBeenCalledWith(
        'u@t.com',
        user,
      );
      expect(result).toEqual({
        message: 'Email para creación de contraseña enviado correctamente.',
      });
    });
  });

  // ── sendPasswordResetEmail ─────────────────────────────────────────────────

  describe('sendPasswordResetEmail', () => {
    it('debe invocar el servicio y retornar el mensaje fijo de confirmación', async () => {
      const dto: DTO.EmailSendRequestDTO = { email: 'u@t.com' };
      const user = { id: 3 } as unknown as Users;
      mockSendPasswordResetEmail.mockResolvedValue(undefined);

      const result = await controller.sendPasswordResetEmail(dto, user);

      expect(mockSendPasswordResetEmail).toHaveBeenCalledWith('u@t.com', user);
      expect(result).toEqual({
        message: 'Email para recuperación de cuenta enviado correctamente.',
      });
    });
  });

  // ── logout (DEF-BE-006) ─────────────────────────────────────────────────────

  describe('logout', () => {
    it('revoca el refresh de la cookie y limpia las cookies de sesión', async () => {
      const req = {
        cookies: { refreshToken: 'rt' },
      } as unknown as IAuthenticatedRequest;
      mockLogout.mockResolvedValue(undefined);

      await controller.logout(req, res as unknown as Response);

      expect(mockLogout).toHaveBeenCalledWith('rt');
      expect(mockClearSession).toHaveBeenCalledWith(res);
    });

    it('lanza UnauthorizedException si no hay cookie refreshToken', async () => {
      const req = { cookies: {} } as unknown as IAuthenticatedRequest;

      await expect(
        controller.logout(req, res as unknown as Response),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockLogout).not.toHaveBeenCalled();
    });

    it('responde 204', () => {
      const code = Reflect.getMetadata(
        '__httpCode__',
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        AuthApiController.prototype.logout,
      ) as number;
      expect(code).toBe(204);
    });
  });
});
