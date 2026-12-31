import { Request, Response } from 'express';
import { AuthGuard } from '@nestjs/passport';

import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Res,
  Req,
  UseGuards,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiClientAuth } from '@api/auth/docs/client-auth.docs';

import * as DTO from '@api/auth/dtos';

import { IAuthenticatedRequest } from '@api/auth/interfaces';

import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { AllowPublicClient } from '@modules/auth/client/allow-public-client.decorator';
import { CLIENT_SCOPES } from '@modules/auth/client/client-auth.constants';
import { ClientAuthGuard } from '@modules/auth/client/client-auth.guard';
import { RequireClientScope } from '@modules/auth/client/require-client-scope.decorator';

import { CaptchaAction } from '@modules/captcha/decorators/captcha-action.decorator';
import { CaptchaGuard } from '@modules/captcha/guards/captcha.guard';
import { CaptchaService } from '@modules/captcha/services/captcha.service';

import { User } from '@common/decorators/user.decorator';
import { getClientIp } from '@common/helpers/client-ip.helper';

import { AuthApiService } from '@api/auth/services/auth-api.service';
import { AuthCookieService } from '@api/auth/services/auth-cookie.service';
import { AuthDocs } from '@api/auth/docs/auth-api.docs';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

import { t } from '@common/i18n/i18n.helper';
@ApiTags('Auth')
@Controller('auth')
export class AuthApiController {
  constructor(
    private readonly authApiService: AuthApiService,
    private readonly cookieService: AuthCookieService,
    private readonly captchaService: CaptchaService,
  ) {}

  @Get('captcha-config')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('captchaConfig')
  captchaConfig(): DTO.CaptchaConfigResponseDTO {
    return this.captchaService.publicConfig();
  }

  @Post('login')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('login')
  @AuthDocs('login')
  async login(
    @Body() dto: DTO.LoginUserDTO,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DTO.LoginUserResponseDTO> {
    const userAgent = req.headers['user-agent'];
    const data = await this.authApiService.handleLogin(
      dto,
      userAgent,
      getClientIp(req),
    );

    if (data.mfaRequired) {
      return { mfaRequired: true, mfaToken: data.mfaToken };
    }

    if (data.accessToken) {
      this.cookieService.setAccessToken(res, data.accessToken);
    }

    if (data.refreshToken) {
      this.cookieService.setRefreshToken(
        res,
        data.refreshToken,
        dto.rememberMe ?? false,
      );
    }

    return { login: data.login, accessToken: data.accessToken };
  }

  @Post('login/mfa')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('loginMfa')
  async loginMfa(
    @Body() dto: DTO.LoginMfaDTO,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DTO.LoginUserResponseDTO> {
    const data = await this.authApiService.handleMfaLogin(
      dto,
      req.headers['user-agent'],
      getClientIp(req),
    );
    this.cookieService.setAccessToken(res, data.accessToken);
    this.cookieService.setRefreshToken(res, data.refreshToken, data.rememberMe);
    return { login: data.login, accessToken: data.accessToken };
  }

  @Post('create-password')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('createPassword')
  async createPassword(
    @Body() dto: DTO.CreatePasswordDTO,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.createPasswordWithToken(dto);
  }

  @Put('change-password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @AuthDocs('changePassword')
  async changePassword(
    @Body() dto: DTO.UpdateUserPasswordDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.updatePassword(dto, user.email);
  }

  @Put('change-expired-password')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('login')
  @AuthDocs('changeExpiredPassword')
  async changeExpiredPassword(
    @Body() dto: DTO.ChangeExpiredPasswordDTO,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.changeExpiredPassword(dto);
  }

  @Put('forgot-password')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('forgotPassword')
  async forgotPassword(
    @Body() dto: DTO.ForgotUserPasswordDTO,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.forgotPassword(dto);
  }

  @Post('nonce')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('nonce')
  async nonce(): Promise<DTO.NonceResponseDTO> {
    return await this.authApiService.generateNonce();
  }

  @Get('public-key')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('publicKey')
  publicKey(): DTO.PublicKeyResponseDTO {
    return this.authApiService.publicKey();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @AuthDocs('me')
  me(@User() user: IUserDataOnJwt): DTO.MeResponseDTO {
    return this.authApiService.me(user);
  }

  @Put('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @AuthDocs('updateMe')
  async updateMe(
    @User() user: IUserDataOnJwt,
    @Body() dto: DTO.UpdateMeRequestDTO,
  ): Promise<DTO.MeResponseDTO> {
    return await this.authApiService.updateMe(user, dto);
  }

  @Post('refresh-token')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(AuthGuard('jwt-refresh'), ClientAuthGuard)
  @AuthDocs('refreshToken')
  async refreshToken(
    @Req() req: IAuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DTO.RefreshTokenResponseDTO> {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException(t('auth.TOKEN_NOT_PROVIDED'));
    }

    const {
      accessToken,
      refreshToken: rotated,
      refreshExpiresAt,
    } = await this.authApiService.refreshAccessToken(refreshToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: getClientIp(req),
    });
    this.cookieService.setAccessToken(res, accessToken);
    if (rotated && refreshExpiresAt) {
      this.cookieService.setRotatedRefreshToken(res, rotated, refreshExpiresAt);
    }

    return { message: t('auth.TOKEN_REFRESHED'), accessToken };
  }

  /**
   * DEF-BE-006: cierra la sesión del refresh token de la cookie (y deja su `jti` en la denylist). Misma autenticación
   * que `refresh-token` (cookie de refresh + cliente identificado): la posesión del refresh es la
   * credencial, así que funciona aunque el access token ya haya vencido. Idempotente: repetirlo
   * con el mismo refresh responde 204 igual. Limpia las cookies de sesión.
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(AuthGuard('jwt-refresh'), ClientAuthGuard)
  async logout(
    @Req() req: IAuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      throw new UnauthorizedException(t('auth.TOKEN_NOT_PROVIDED'));
    }
    await this.authApiService.logout(refreshToken);
    this.cookieService.clearSession(res);
  }

  @Get('scope')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @AuthDocs('scope')
  async scope(@User() user: IUserDataOnJwt): Promise<DTO.UserScopeResponseDTO> {
    return this.authApiService.scope(user);
  }

  @Post('email/verify')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @AuthDocs('verifyEmail')
  async verifyEmail(
    @Body() dto: DTO.VerifyEmailDTO,
  ): Promise<DTO.PasswordOnlyMessageResponseDTO> {
    return await this.authApiService.verifyEmail(dto);
  }

  @Post('email/send-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('email')
  @AuthDocs('sendVerificationEmail')
  sendVerificationEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
  ): DTO.AccountEmailAcceptedResponseDTO {
    return this.authApiService.sendVerificationEmail(dto.email);
  }

  @Post('email/send-create-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('email')
  @AuthDocs('sendCreatePasswordEmail')
  sendCreatePasswordEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
  ): DTO.AccountEmailAcceptedResponseDTO {
    return this.authApiService.sendPasswordCreationEmail(dto.email);
  }

  @Post('email/send-password-reset')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard, CaptchaGuard)
  @CaptchaAction('reset')
  @AuthDocs('sendPasswordResetEmail')
  sendPasswordResetEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
  ): DTO.AccountEmailAcceptedResponseDTO {
    return this.authApiService.sendPasswordResetEmail(dto.email);
  }
}
