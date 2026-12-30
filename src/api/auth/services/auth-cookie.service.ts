import { Injectable, Inject } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Response } from 'express';

import { APP_CONFIG } from '@core/config/config-loader';
import { parseTime } from '@common/helpers/date.helper';

@Injectable()
export class AuthCookieService {
  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<typeof APP_CONFIG>,
  ) {}

  setAccessToken(res: Response, token: string): void {
    res.cookie('accessToken', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: parseTime(this.config.authentication.accessTokenExpires),
    });
  }

  setRefreshToken(res: Response, token: string, rememberMe: boolean): void {
    const expiry = rememberMe
      ? this.config.authentication.refreshTokenExpires
      : this.config.authentication.shortRefreshTokenExpires;

    this.writeRefreshCookie(res, token, parseTime(expiry));
  }

  /** Refresh token rotado: la cookie dura lo que le queda a la sesión. */
  setRotatedRefreshToken(res: Response, token: string, expiresAt: Date): void {
    this.writeRefreshCookie(
      res,
      token,
      Math.max(0, expiresAt.getTime() - Date.now()),
    );
  }

  private writeRefreshCookie(
    res: Response,
    token: string,
    maxAge: number,
  ): void {
    res.cookie('refreshToken', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge,
    });
  }

  /** Borra las cookies de sesión (mismos atributos que al setearlas para que el navegador las quite). */
  clearSession(res: Response): void {
    for (const name of ['accessToken', 'refreshToken']) {
      res.clearCookie(name, {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
      });
    }
  }
}
