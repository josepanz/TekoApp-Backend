import { Test, TestingModule } from '@nestjs/testing';
import { Response } from 'express';

import { AuthCookieService } from './auth-cookie.service';
import { APP_CONFIG } from '@core/config/config-loader';

describe('AuthCookieService', () => {
  let service: AuthCookieService;
  let res: { cookie: jest.Mock; clearCookie: jest.Mock };

  const mockConfig = {
    authentication: {
      accessTokenExpires: '15m',
      refreshTokenExpires: '30d',
      shortRefreshTokenExpires: '1d',
    },
  };

  beforeEach(async () => {
    res = { cookie: jest.fn(), clearCookie: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthCookieService,
        { provide: APP_CONFIG.KEY, useValue: mockConfig },
      ],
    }).compile();

    service = module.get(AuthCookieService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('setAccessToken', () => {
    it('debe establecer la cookie accessToken con opciones seguras y maxAge calculado desde config', () => {
      service.setAccessToken(res as unknown as Response, 'access-token-abc');

      expect(res.cookie).toHaveBeenCalledWith(
        'accessToken',
        'access-token-abc',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 15 * 60 * 1000,
        },
      );
    });

    it('debe llamar a res.cookie exactamente una vez', () => {
      service.setAccessToken(res as unknown as Response, 'tok');

      expect(res.cookie).toHaveBeenCalledTimes(1);
    });
  });

  describe('setRefreshToken', () => {
    it('debe usar refreshTokenExpires cuando rememberMe es true', () => {
      service.setRefreshToken(
        res as unknown as Response,
        'refresh-token-abc',
        true,
      );

      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'refresh-token-abc',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 30 * 24 * 60 * 60 * 1000,
        },
      );
    });

    it('debe usar shortRefreshTokenExpires cuando rememberMe es false', () => {
      service.setRefreshToken(
        res as unknown as Response,
        'refresh-token-abc',
        false,
      );

      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'refresh-token-abc',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 1 * 24 * 60 * 60 * 1000,
        },
      );
    });

    it('el maxAge con rememberMe=true debe ser mayor que con rememberMe=false', () => {
      service.setRefreshToken(res as unknown as Response, 'tok-a', true);
      const [, , optsTrue] = res.cookie.mock.calls[0] as [
        unknown,
        unknown,
        { maxAge: number },
      ];

      res.cookie.mockClear();

      service.setRefreshToken(res as unknown as Response, 'tok-b', false);
      const [, , optsFalse] = res.cookie.mock.calls[0] as [
        unknown,
        unknown,
        { maxAge: number },
      ];

      expect(optsTrue.maxAge).toBeGreaterThan(optsFalse.maxAge);
    });

    it('debe usar httpOnly, secure y sameSite=strict en ambos modos', () => {
      service.setRefreshToken(res as unknown as Response, 'tok', true);

      const [, , opts] = res.cookie.mock.calls[0] as [
        unknown,
        unknown,
        Record<string, unknown>,
      ];
      expect(opts).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
      });
    });
  });

  describe('setRotatedRefreshToken', () => {
    it('setea la cookie de refresh con la vida restante de la sesión', () => {
      service.setRotatedRefreshToken(
        res as unknown as Response,
        'rotado',
        new Date(Date.now() + 60_000),
      );

      const [name, value, opts] = res.cookie.mock.calls[0] as [
        string,
        string,
        { maxAge: number },
      ];
      expect([name, value]).toEqual(['refreshToken', 'rotado']);
      expect(opts).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
      });
      expect(opts.maxAge).toBeGreaterThan(55_000);
      expect(opts.maxAge).toBeLessThanOrEqual(60_000);
    });
  });

  describe('clearSession', () => {
    it('borra accessToken y refreshToken con los mismos atributos con que se setean', () => {
      service.clearSession(res as unknown as Response);

      for (const name of ['accessToken', 'refreshToken']) {
        expect(res.clearCookie).toHaveBeenCalledWith(name, {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
        });
      }
    });
  });
});
