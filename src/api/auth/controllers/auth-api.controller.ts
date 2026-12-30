import { Request, Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { Users } from '@prisma/client';

import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Query,
  Res,
  Req,
  UseGuards,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBasicAuth, ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import * as DTO from '@api/auth/dtos';

import { IAuthenticatedRequest } from '@api/auth/interfaces';

import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { BasicAuthGuard } from '@modules/auth/guards/basic-auth.guard';
import { UserByEmailLoaderGuard } from '@modules/auth/guards/user-by-email-loader.guard';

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
  ) {}

  @Post('login')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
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

    return {
      login: data.login,
      requiredNewPassword: data.requiredNewPassword,
      accessToken: data.accessToken,
    };
  }

  @Post('create-password')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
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
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
  @AuthDocs('changeExpiredPassword')
  async changeExpiredPassword(
    @Body() dto: DTO.ChangeExpiredPasswordDTO,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.changeExpiredPassword(dto);
  }

  @Put('forgot-password')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
  @AuthDocs('forgotPassword')
  async forgotPassword(
    @Body() dto: DTO.ForgotUserPasswordDTO,
  ): Promise<DTO.PasswordResponseDTO> {
    return await this.authApiService.forgotPassword(dto);
  }

  @Post('nonce')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
  @AuthDocs('nonce')
  async nonce(): Promise<DTO.NonceResponseDTO> {
    return await this.authApiService.generateNonce();
  }

  @Get('public-key')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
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
  @ApiBasicAuth()
  @UseGuards(AuthGuard('jwt-refresh'), BasicAuthGuard)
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
   * que `refresh-token` (cookie de refresh + Basic Auth): la posesión del refresh es la
   * credencial, así que funciona aunque el access token ya haya vencido. Idempotente: repetirlo
   * con el mismo refresh responde 204 igual. Limpia las cookies de sesión.
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBasicAuth()
  @UseGuards(AuthGuard('jwt-refresh'), BasicAuthGuard)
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
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard)
  @AuthDocs('verifyEmail')
  async verifyEmail(
    @Body() dto: DTO.VerifyEmailDTO,
  ): Promise<DTO.PasswordOnlyMessageResponseDTO> {
    return await this.authApiService.verifyEmail(dto);
  }

  @Get('verification-status')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard, UserByEmailLoaderGuard)
  @AuthDocs('verificationStatus')
  async userVerificationStatus(
    @Query() query: DTO.VerificationStatusQueryDTO,
    @User() user: Users,
  ): Promise<DTO.VerificationStatusResponseDTO> {
    return await this.authApiService.userVerificationStatus(user);
  }

  @Post('email/send-verification')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard, UserByEmailLoaderGuard)
  @AuthDocs('sendVerificationEmail')
  async sendVerificationEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
    @User() user: Users,
  ): Promise<DTO.PasswordOnlyMessageResponseDTO> {
    await this.authApiService.sendVerificationEmail(dto.email, user);
    return { message: t('auth.VERIFICATION_EMAIL_SENT') };
  }

  @Post('email/send-create-password')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard, UserByEmailLoaderGuard)
  @AuthDocs('sendCreatePasswordEmail')
  async sendCreatePasswordEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
    @User() user: Users,
  ): Promise<DTO.PasswordOnlyMessageResponseDTO> {
    await this.authApiService.sendPasswordCreationEmail(dto.email, user);
    return {
      message: t('auth.SET_PASSWORD_EMAIL_SENT'),
    };
  }

  @Post('email/send-password-reset')
  @ApiBasicAuth()
  @UseGuards(BasicAuthGuard, UserByEmailLoaderGuard)
  @AuthDocs('sendPasswordResetEmail')
  async sendPasswordResetEmail(
    @Body() dto: DTO.EmailSendRequestDTO,
    @User() user: Users,
  ): Promise<DTO.PasswordOnlyMessageResponseDTO> {
    await this.authApiService.sendPasswordResetEmail(dto.email, user);
    return {
      message: t('auth.RECOVERY_EMAIL_SENT'),
    };
  }
}
