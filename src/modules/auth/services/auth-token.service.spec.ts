/**
 * Suite: AuthTokenService (emisión, rotación y revocación de refresh tokens con sesión)
 * Casos: CP-BE-SES-001..012 (ver test/qa/casos/CP-SES.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Prisma, sesiones, denylist y CryptoHelper mockeados
 * Trazabilidad: AUTH-1 (sesiones de usuario y rotación de refresh), DEF-BE-006
 */
import { Test, TestingModule } from '@nestjs/testing';
import {
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { Users, UserStatus } from '@prisma/client';

import { AuthTokenService } from './auth-token.service';
import { TokenRevocationService } from './token-revocation.service';
import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { APP_CONFIG } from '@core/config/config-loader';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

// ─── Mocks de dependencias ────────────────────────────────────────────────────

const mockFindUnique = jest.fn();
const mockFindFirstCredentials = jest.fn();
const mockIsRevoked = jest.fn();
const mockRevoke = jest.fn();
const mockSessionCreate = jest.fn();
const mockSessionFind = jest.fn();
const mockSessionRotate = jest.fn();
const mockSessionRevoke = jest.fn();

jest.mock('@common/helpers/crypto-helpers', () => ({
  CryptoHelper: {
    initConfigService: jest.fn(),
    generateToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
  },
}));

const mockAppConfig = {
  authentication: {
    accessTokenExpires: '15m',
    refreshTokenExpires: '7d',
    shortRefreshTokenExpires: '12h',
    refreshReuseGraceSeconds: 30,
    privateKey: 'test-private-key',
    publicKey: 'test-public-key',
  },
  email: {
    host: 'smtp.test.com',
    port: 25,
    user: 'u',
    password: 'p',
    dir: 'd',
  },
  baseUrl: 'http://localhost:3000',
};

function buildUser(overrides: Record<string, unknown> = {}): Users {
  return {
    id: 1,
    referenceId: 'ref-uuid-123',
    email: 'user@test.com',
    status: UserStatus.ACTIVE,
    isEmployee: false,
    firstName: 'Ana',
    lastName: 'Lopez',
    accessLevelId: null,
    profileStatus: 'COMPLETE',
    ...overrides,
  } as unknown as Users;
}

// ─── Suite ───────────────────────────────────────────────────────────────────

const sha = (value: string): string =>
  createHash('sha256').update(value).digest('hex');

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

function sidPayload(overrides: Record<string, unknown> = {}) {
  return {
    tokenType: 'refreshToken',
    sub: 'ref-uuid-123',
    sid: 'fam-1',
    jti: 'jti-current',
    iat: nowSeconds(),
    exp: nowSeconds() + 3600,
    ...overrides,
  };
}

function legacyPayload(overrides: Record<string, unknown> = {}) {
  return {
    tokenType: 'refreshToken',
    sub: 'ref-uuid-123',
    jti: 'jti-legacy',
    iat: nowSeconds(),
    exp: nowSeconds() + 3600,
    ...overrides,
  };
}

function buildSession(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    userId: 1,
    familyId: 'fam-1',
    currentTokenHash: sha('jti-current'),
    previousTokenHash: null,
    rotatedAt: null,
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    ...overrides,
  };
}

interface ISignedPayload {
  sub: string;
  sid?: string;
  jti?: string;
}

const signedCalls = (
  type: string,
): [string, ISignedPayload, string, string][] =>
  (
    (CryptoHelper.generateToken as jest.Mock).mock.calls as [
      string,
      ISignedPayload,
      string,
      string,
    ][]
  ).filter(([tokenType]) => tokenType === type);

describe('AuthTokenService', () => {
  let service: AuthTokenService;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- es un mock de jest
  const verify = CryptoHelper.verifyRefreshToken as jest.Mock;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthTokenService,
        {
          provide: PrismaDatasource,
          useValue: {
            extended: {
              users: { findUnique: mockFindUnique },
              userCredentials: { findFirst: mockFindFirstCredentials },
            },
          },
        },
        { provide: APP_CONFIG.KEY, useValue: mockAppConfig },
        {
          provide: TokenRevocationService,
          useValue: { isRevoked: mockIsRevoked, revoke: mockRevoke },
        },
        {
          provide: UserSessionsDbService,
          useValue: {
            create: mockSessionCreate,
            findByFamilyId: mockSessionFind,
            rotate: mockSessionRotate,
            revokeByFamilyId: mockSessionRevoke,
          },
        },
      ],
    }).compile();

    service = module.get<AuthTokenService>(AuthTokenService);
    mockFindUnique.mockResolvedValue(buildUser());
    mockFindFirstCredentials.mockResolvedValue({
      expiredAt: null,
      createdAt: new Date(Date.now() - 86_400_000),
    });
    mockIsRevoked.mockResolvedValue(false);
    (CryptoHelper.generateToken as jest.Mock).mockImplementation(
      (type: string) => `${type}-signed`,
    );
  });

  afterEach(() => jest.resetAllMocks());

  describe('generateTokens (login)', () => {
    it('debe crear una sesión con el hash del jti, sin guardar el token, y firmar el sid', async () => {
      const result = await service.generateTokens({
        user: buildUser(),
        rememberMe: true,
        userAgent: 'u'.repeat(400),
        ipAddress: '10.0.0.1',
      });

      const [[, refreshPayload, algorithm, expires]] =
        signedCalls('refreshToken');
      expect(algorithm).toBe('RS256');
      expect(expires).toBe('7d');
      expect(refreshPayload.sid).toMatch(/^[0-9a-f-]{36}$/);
      expect(refreshPayload.jti).toMatch(/^[0-9a-f-]{36}$/);
      expect(mockSessionCreate).toHaveBeenCalledWith({
        userId: 1,
        familyId: refreshPayload.sid,
        currentTokenHash: sha(refreshPayload.jti),
        userAgent: 'u'.repeat(255),
        ipAddress: '10.0.0.1',
        expiresAt: expect.any(Date) as Date,
      });
      expect(result).toEqual({
        accessToken: 'accessToken-signed',
        refreshToken: 'refreshToken-signed',
      });
    });

    it('debe usar la vida corta cuando rememberMe es false', async () => {
      await service.generateTokens({ user: buildUser(), rememberMe: false });

      expect(signedCalls('refreshToken')[0][3]).toBe('12h');
      const [[data]] = mockSessionCreate.mock.calls as [[{ expiresAt: Date }]];
      expect(data.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(
        12 * 3600_000,
      );
    });

    it('debe fallar si no se puede persistir la sesión (fail-closed)', async () => {
      mockSessionCreate.mockRejectedValue(new Error('db'));

      await expect(
        service.generateTokens({ user: buildUser(), rememberMe: false }),
      ).rejects.toThrow('db');
    });
  });

  // CP-BE-SES-035
  describe('claim sid del access token', () => {
    const accessSid = () => signedCalls('accessToken')[0][1].sid;

    it('login: el access token lleva la familia de la sesión creada', async () => {
      await service.generateTokens({ user: buildUser(), rememberMe: false });

      expect(accessSid()).toBe(signedCalls('refreshToken')[0][1].sid);
      expect(accessSid()).toEqual(expect.any(String));
    });

    it('refresh con rotación: conserva la familia', async () => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockResolvedValue(buildSession());
      mockSessionRotate.mockResolvedValue(true);

      await service.refreshSession('rt');

      expect(accessSid()).toBe('fam-1');
    });

    it('refresh dentro de la gracia: conserva la familia', async () => {
      verify.mockReturnValue(sidPayload({ jti: 'jti-old' }));
      mockSessionFind.mockResolvedValue(
        buildSession({
          previousTokenHash: sha('jti-old'),
          rotatedAt: new Date(),
        }),
      );

      await service.refreshSession('rt');

      expect(accessSid()).toBe('fam-1');
    });

    // CP-BE-SES-036
    it('una sesión cerrada por el usuario (USER_REVOKED) no se puede renovar', async () => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockResolvedValue(
        buildSession({
          revokedAt: new Date(),
          revokedReason: 'USER_REVOKED',
        }),
      );

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(signedCalls('accessToken')).toHaveLength(0);
      expect(mockSessionRotate).not.toHaveBeenCalled();
    });
  });

  describe('refreshSession: rotación', () => {
    it('debe rotar cuando el jti presentado es el vigente', async () => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockResolvedValue(buildSession());
      mockSessionRotate.mockResolvedValue(true);

      const result = await service.refreshSession('rt');

      const [[, payload, , expires]] = signedCalls('refreshToken');
      expect(payload.sid).toBe('fam-1');
      expect(payload.jti).not.toBe('jti-current');
      expect(Number(expires.replace('s', ''))).toBeGreaterThan(3500);
      expect(Number(expires.replace('s', ''))).toBeLessThanOrEqual(3600);
      expect(mockSessionRotate).toHaveBeenCalledWith({
        id: 10,
        expectedHash: sha('jti-current'),
        newHash: sha(payload.jti),
      });
      expect(result).toEqual({
        accessToken: 'accessToken-signed',
        refreshToken: 'refreshToken-signed',
        refreshExpiresAt: expect.any(Date) as Date,
      });
    });

    it.each([
      ['no existe', null],
      ['está revocada', buildSession({ revokedAt: new Date() })],
      ['expiró', buildSession({ expiresAt: new Date(Date.now() - 1000) })],
      ['es de otro usuario', buildSession({ userId: 99 })],
    ])('debe responder 401 si la sesión %s', async (_name, session) => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockResolvedValue(session);

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionRotate).not.toHaveBeenCalled();
    });

    it('debe fallar cerrado si no se puede leer la sesión', async () => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockRejectedValue(new Error('db'));

      await expect(service.refreshSession('rt')).rejects.toThrow('db');
      expect(signedCalls('accessToken')).toHaveLength(0);
    });

    it('dentro de la gracia, el token anterior da solo un access token', async () => {
      verify.mockReturnValue(sidPayload({ jti: 'jti-old' }));
      mockSessionFind.mockResolvedValue(
        buildSession({
          previousTokenHash: sha('jti-old'),
          rotatedAt: new Date(Date.now() - 5_000),
        }),
      );

      const result = await service.refreshSession('rt');

      expect(result).toEqual({ accessToken: 'accessToken-signed' });
      expect(mockSessionRotate).not.toHaveBeenCalled();
      expect(mockSessionRevoke).not.toHaveBeenCalled();
    });

    it('fuera de la gracia, reusar el token anterior revoca la sesión', async () => {
      verify.mockReturnValue(sidPayload({ jti: 'jti-old' }));
      mockSessionFind.mockResolvedValue(
        buildSession({
          previousTokenHash: sha('jti-old'),
          rotatedAt: new Date(Date.now() - 31_000),
        }),
      );

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionRevoke).toHaveBeenCalledWith('fam-1', 'REUSE_DETECTED');
    });

    it('un jti desconocido de la familia revoca la sesión', async () => {
      verify.mockReturnValue(sidPayload({ jti: 'jti-ancient' }));
      mockSessionFind.mockResolvedValue(buildSession());

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionRevoke).toHaveBeenCalledWith('fam-1', 'REUSE_DETECTED');
    });

    it('si pierde la carrera de rotación, cae en la gracia sin revocar', async () => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind
        .mockResolvedValueOnce(buildSession())
        .mockResolvedValueOnce(
          buildSession({
            currentTokenHash: sha('otro'),
            previousTokenHash: sha('jti-current'),
            rotatedAt: new Date(),
          }),
        );
      mockSessionRotate.mockResolvedValue(false);

      const result = await service.refreshSession('rt');

      expect(result).toEqual({ accessToken: 'accessToken-signed' });
      expect(mockSessionRevoke).not.toHaveBeenCalled();
    });

    it('rechaza un jti en la denylist sin tocar la sesión', async () => {
      verify.mockReturnValue(sidPayload());
      mockIsRevoked.mockResolvedValue(true);

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionFind).not.toHaveBeenCalled();
    });

    it('rechaza un token que no es de refresh', async () => {
      verify.mockReturnValue(sidPayload({ tokenType: 'accessToken' }));

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockFindUnique).not.toHaveBeenCalled();
    });
  });

  describe('refreshSession: estado del usuario', () => {
    beforeEach(() => {
      verify.mockReturnValue(sidPayload());
      mockSessionFind.mockResolvedValue(buildSession());
      mockSessionRotate.mockResolvedValue(true);
    });

    it.each([
      UserStatus.ACTIVE,
      UserStatus.PENDING_VERIFICATION,
      UserStatus.PENDING_DELETION,
    ])(
      'permite refrescar a un usuario %s (igual que el login)',
      async (status) => {
        mockFindUnique.mockResolvedValue(buildUser({ status }));

        await expect(service.refreshSession('rt')).resolves.toHaveProperty(
          'accessToken',
        );
      },
    );

    it.each([
      UserStatus.BLOCKED,
      UserStatus.INACTIVE,
      UserStatus.DELETED,
      UserStatus.REFUSED,
    ])('rechaza a un usuario %s', async (status) => {
      mockFindUnique.mockResolvedValue(buildUser({ status }));

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionRotate).not.toHaveBeenCalled();
    });

    it('rechaza si el usuario no existe', async () => {
      mockFindUnique.mockResolvedValue(null);

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('lanza PASSWORD_EXPIRED si la contraseña activa expiró', async () => {
      mockFindFirstCredentials.mockResolvedValue({
        expiredAt: new Date(Date.now() - 1000),
        createdAt: new Date(0),
      });

      await expect(service.refreshSession('rt')).rejects.toMatchObject({
        response: { code: 'PASSWORD_EXPIRED' },
      });
    });
  });

  describe('refreshSession: tokens previos sin sid', () => {
    it('crea la sesión y rota', async () => {
      verify.mockReturnValue(legacyPayload());
      mockSessionFind.mockResolvedValue(null);

      const result = await service.refreshSession('rt', {
        userAgent: 'ua',
        ipAddress: '1.1.1.1',
      });

      const [[, payload]] = signedCalls('refreshToken');
      expect(mockSessionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          familyId: payload.sid,
          currentTokenHash: sha(payload.jti),
          previousTokenHash: sha('jti-legacy'),
          rotatedAt: expect.any(Date) as Date,
          userAgent: 'ua',
          ipAddress: '1.1.1.1',
        }),
      );
      expect(result.refreshToken).toBe('refreshToken-signed');
    });

    it('usa siempre la misma familia para el mismo token (una sola migración)', async () => {
      verify.mockReturnValue(legacyPayload());
      mockSessionFind.mockResolvedValue(null);

      await service.refreshSession('rt');
      await service.refreshSession('rt');

      const calls = mockSessionCreate.mock.calls as [{ familyId: string }][];
      expect(calls[0][0].familyId).toBe(calls[1][0].familyId);
    });

    it('si otra petición ya lo migró (conflicto único), cae en la gracia', async () => {
      verify.mockReturnValue(legacyPayload());
      mockSessionFind.mockResolvedValueOnce(null).mockResolvedValueOnce(
        buildSession({
          previousTokenHash: sha('jti-legacy'),
          rotatedAt: new Date(),
        }),
      );
      mockSessionCreate.mockRejectedValue(
        Object.assign(new Error('unique'), { code: 'P2002' }),
      );

      await expect(service.refreshSession('rt')).resolves.toEqual({
        accessToken: 'accessToken-signed',
      });
    });

    it('acepta un token anterior a jti identificándolo por su contenido', async () => {
      verify.mockReturnValue(legacyPayload({ jti: undefined }));
      mockSessionFind.mockResolvedValue(null);

      await service.refreshSession('rt-sin-jti');

      expect(mockSessionCreate).toHaveBeenCalledWith(
        expect.objectContaining({ previousTokenHash: sha('rt-sin-jti') }),
      );
      expect(mockIsRevoked).not.toHaveBeenCalled();
    });

    it('rechaza un token emitido antes del último cambio de contraseña', async () => {
      verify.mockReturnValue(legacyPayload({ iat: nowSeconds() - 600 }));
      mockSessionFind.mockResolvedValue(null);
      mockFindFirstCredentials.mockResolvedValue({
        expiredAt: null,
        createdAt: new Date(Date.now() - 60_000),
      });

      await expect(service.refreshSession('rt')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionCreate).not.toHaveBeenCalled();
    });
  });

  describe('revokeRefreshToken (logout)', () => {
    it('revoca la sesión y deja el jti en la denylist con el TTL restante', async () => {
      verify.mockReturnValue(sidPayload());

      await service.revokeRefreshToken('rt');

      expect(mockSessionRevoke).toHaveBeenCalledWith('fam-1', 'LOGOUT');
      const [jti, ttl] = mockRevoke.mock.calls[0] as [string, number];
      expect(jti).toBe('jti-current');
      expect(ttl).toBeGreaterThan(3590);
      expect(ttl).toBeLessThanOrEqual(3600);
    });

    it('token previo sin jti: revoca la sesión migrada y no usa la denylist', async () => {
      verify.mockReturnValue(legacyPayload({ jti: undefined }));

      await expect(service.revokeRefreshToken('rt')).resolves.toBeUndefined();
      expect(mockSessionRevoke).toHaveBeenCalledWith(
        expect.stringMatching(/^[0-9a-f-]{36}$/),
        'LOGOUT',
      );
      expect(mockRevoke).not.toHaveBeenCalled();
    });

    it('rechaza con 401 un token que no es de refresh', async () => {
      verify.mockReturnValue(sidPayload({ tokenType: 'accessToken' }));

      await expect(service.revokeRefreshToken('at')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockSessionRevoke).not.toHaveBeenCalled();
    });

    it.each([
      ['la base', mockSessionRevoke],
      ['Redis', mockRevoke],
    ])('%s caída: 500 explícito (fail-closed)', async (_name, mock) => {
      verify.mockReturnValue(sidPayload());
      mock.mockRejectedValue(new Error('down'));

      await expect(service.revokeRefreshToken('rt')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});
