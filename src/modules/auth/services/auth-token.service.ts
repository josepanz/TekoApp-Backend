import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { createHash, randomUUID } from 'crypto';
import {
  Prisma,
  SessionRevocationReason,
  UserSession,
  Users,
  UserStatus,
} from '@prisma/client';

import { PrismaDatasource } from '@core/database/services/prisma.service';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { parseTime } from '@common/helpers/date.helper';
import { TokenType } from '@common/enum/token-type.enum';
import { IJwtPayload } from '@api/auth/interfaces/jwt-payload.interface';
import {
  SESSION_IP_MAX_LENGTH,
  SESSION_USER_AGENT_MAX_LENGTH,
  SESSION_USER_STATUSES,
} from '@modules/auth/constants/session.constants';
import { PasswordExpirationHelper } from '@modules/auth/helpers';
import {
  IRefreshResult,
  ISessionClient,
} from '@modules/auth/interfaces/session.interface';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

import { TokenRevocationService } from './token-revocation.service';
import { t } from '@common/i18n/i18n.helper';

type SessionUser = Pick<
  Users,
  | 'id'
  | 'referenceId'
  | 'email'
  | 'status'
  | 'isEmployee'
  | 'firstName'
  | 'lastName'
>;

/**
 * Tokens de autenticación JWT. El refresh token pertenece a una sesión (`sid`) y se rota en cada
 * uso: reusar uno ya rotado revoca la sesión. El access token lleva el mismo `sid` para que el
 * usuario reconozca su sesión actual, pero es stateless: cerrar una sesión impide renovarla y los
 * access token ya emitidos siguen valiendo hasta vencer.
 */
@Injectable()
export class AuthTokenService {
  private readonly logger = new Logger(AuthTokenService.name);

  constructor(
    private readonly prisma: PrismaDatasource,
    @Inject(APP_CONFIG.KEY)
    private configService: ConfigType<AppConfigType>,
    private readonly tokenRevocation: TokenRevocationService,
    private readonly sessions: UserSessionsDbService,
  ) {
    CryptoHelper.initConfigService(configService);
  }

  /** Login: abre una sesión y emite access + refresh token. */
  async generateTokens(
    payload: { user: Users; rememberMe: boolean } & ISessionClient,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const lifetime = payload.rememberMe
      ? this.configService.authentication.refreshTokenExpires
      : this.configService.authentication.shortRefreshTokenExpires;
    const familyId = randomUUID();
    const jti = randomUUID();

    const accessToken = CryptoHelper.generateToken(
      TokenType.ACCESS,
      {
        sub: payload.user.referenceId,
        email: payload.user.email,
        status: payload.user.status,
        isEmployee: payload.user.isEmployee,
        firstName: payload.user.firstName,
        lastName: payload.user.lastName,
        accessLevelId: payload.user.accessLevelId,
        userStatus: payload.user.status,
        profileStatus: payload.user.profileStatus,
        sid: familyId,
      },
      'RS256',
      this.configService.authentication.accessTokenExpires,
    );
    const refreshToken = this.signRefreshToken(
      payload.user.referenceId,
      familyId,
      jti,
      lifetime,
    );

    await this.sessions.create({
      userId: payload.user.id,
      familyId,
      currentTokenHash: this.hash(jti),
      ...this.clientColumns(payload),
      expiresAt: new Date(Date.now() + parseTime(lifetime)),
    });

    return { accessToken, refreshToken };
  }

  /**
   * Renueva la sesión. Token vigente: rota. Token anterior dentro de la ventana de gracia (petición
   * paralela): solo access token. Cualquier otro: reuso, se revoca la sesión.
   */
  async refreshSession(
    refreshToken: string,
    client: ISessionClient = {},
  ): Promise<IRefreshResult> {
    const payload = this.verifyRefresh(refreshToken);

    // DEF-BE-006: refresh revocado por logout.
    if (payload.jti && (await this.tokenRevocation.isRevoked(payload.jti))) {
      throw new UnauthorizedException(t('auth.REFRESH_TOKEN_REVOKED'));
    }

    const { user, passwordChangedAt } = await this.assertRefreshableUser(
      payload.sub,
    );
    const presentedHash = this.hash(payload.jti ?? refreshToken);

    if (payload.sid) {
      const session = await this.sessions.findByFamilyId(payload.sid);
      return this.useSession(session, user, presentedHash);
    }

    // Token anterior a las sesiones: no lo alcanza la revocación por cambio de contraseña, así que
    // se rechaza si la contraseña cambió después de emitirlo.
    if (
      passwordChangedAt &&
      payload.iat < Math.floor(passwordChangedAt.getTime() / 1000)
    ) {
      throw new UnauthorizedException(t('auth.REFRESH_TOKEN_REVOKED'));
    }
    return this.adoptLegacyToken(refreshToken, payload, user, client);
  }

  /**
   * Logout: revoca la sesión y deja el `jti` en la denylist (TTL = vida restante). Idempotente.
   * Si la base o Redis fallan responde 500 (fail-closed: no se debe aparentar una sesión cerrada
   * que sigue viva).
   */
  async revokeRefreshToken(refreshToken: string): Promise<void> {
    const payload = this.verifyRefresh(refreshToken);
    const ttl = payload.exp - Math.floor(Date.now() / 1000);
    try {
      await this.sessions.revokeByFamilyId(
        payload.sid ?? this.legacyFamilyId(refreshToken, payload),
        SessionRevocationReason.LOGOUT,
      );
      if (payload.jti && ttl > 0) {
        await this.tokenRevocation.revoke(payload.jti, ttl);
      }
    } catch (error) {
      this.logger.error(
        `No se pudo revocar la sesión: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new InternalServerErrorException(t('auth.LOGOUT_FAILED'));
    }
  }

  private verifyRefresh(refreshToken: string): IJwtPayload {
    const payload = CryptoHelper.verifyRefreshToken(refreshToken);
    if (payload.tokenType !== TokenType.REFRESH) {
      throw new UnauthorizedException(t('auth.INVALID_REFRESH_TOKEN'));
    }
    return payload;
  }

  /** Mismos estados y vencimiento de contraseña que exige el login. */
  private async assertRefreshableUser(
    referenceId: string,
  ): Promise<{ user: SessionUser; passwordChangedAt?: Date }> {
    const user = await this.prisma.extended.users.findUnique({
      where: { referenceId },
      select: {
        id: true,
        referenceId: true,
        email: true,
        status: true,
        isEmployee: true,
        firstName: true,
        lastName: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException(t('auth.USER_DOES_NOT_EXIST'));
    }
    // Sin el correo verificado no se renueva la sesión, igual que no se puede abrir.
    if (
      !SESSION_USER_STATUSES.includes(user.status) ||
      user.status === UserStatus.PENDING_VERIFICATION
    ) {
      throw new UnauthorizedException(t('auth.USER_INACTIVE_CONTACT_SUPPORT'));
    }

    const credential = await this.prisma.extended.userCredentials.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { createdAt: 'desc' },
      select: { expiredAt: true, createdAt: true },
    });
    PasswordExpirationHelper.assertNotExpired(credential?.expiredAt);

    return { user, passwordChangedAt: credential?.createdAt };
  }

  private async useSession(
    session: UserSession | null,
    user: SessionUser,
    presentedHash: string,
  ): Promise<IRefreshResult> {
    this.assertUsable(session, user);

    if (session.currentTokenHash !== presentedHash) {
      return this.handleRotatedToken(session, user, presentedHash);
    }

    const jti = randomUUID();
    const rotated = await this.sessions.rotate({
      id: session.id,
      expectedHash: presentedHash,
      newHash: this.hash(jti),
    });
    if (!rotated) {
      // Otra petición rotó primero: se evalúa el estado nuevo.
      const current = await this.sessions.findByFamilyId(session.familyId);
      this.assertUsable(current, user);
      return this.handleRotatedToken(current, user, presentedHash);
    }

    return this.rotatedResult(user, session.familyId, jti, session.expiresAt);
  }

  private assertUsable(
    session: UserSession | null,
    user: SessionUser,
  ): asserts session is UserSession {
    if (session?.revokedAt) {
      throw new UnauthorizedException(t('auth.REFRESH_TOKEN_REVOKED'));
    }
    if (
      !session ||
      session.userId !== user.id ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException(
        t('auth.INVALID_OR_EXPIRED_REFRESH_TOKEN'),
      );
    }
  }

  private async handleRotatedToken(
    session: UserSession,
    user: SessionUser,
    presentedHash: string,
  ): Promise<IRefreshResult> {
    const graceMs =
      this.configService.authentication.refreshReuseGraceSeconds * 1000;
    if (
      session.previousTokenHash === presentedHash &&
      session.rotatedAt &&
      Date.now() - session.rotatedAt.getTime() <= graceMs
    ) {
      return {
        accessToken: this.signRefreshedAccessToken(user, session.familyId),
      };
    }

    await this.sessions.revokeByFamilyId(
      session.familyId,
      SessionRevocationReason.REUSE_DETECTED,
    );
    this.logger.warn(
      `Reuso de refresh token: sesión ${session.id} del usuario ${user.id} revocada`,
    );
    throw new UnauthorizedException(t('auth.REFRESH_TOKEN_REVOKED'));
  }

  /**
   * Acepta una sola vez un refresh token sin `sid`: la familia se deriva del token, así que la
   * unicidad en la base garantiza una única sesión y los reusos caen en la regla de rotación.
   */
  private async adoptLegacyToken(
    refreshToken: string,
    payload: IJwtPayload,
    user: SessionUser,
    client: ISessionClient,
  ): Promise<IRefreshResult> {
    const familyId = this.legacyFamilyId(refreshToken, payload);
    const presentedHash = this.hash(payload.jti ?? refreshToken);
    const existing = await this.sessions.findByFamilyId(familyId);
    if (existing) return this.useSession(existing, user, presentedHash);

    const jti = randomUUID();
    const expiresAt = new Date(payload.exp * 1000);
    try {
      await this.sessions.create({
        userId: user.id,
        familyId,
        currentTokenHash: this.hash(jti),
        previousTokenHash: presentedHash,
        rotatedAt: new Date(),
        ...this.clientColumns(client),
        expiresAt,
      });
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code !== 'P2002') {
        throw error;
      }
      const concurrent = await this.sessions.findByFamilyId(familyId);
      return this.useSession(concurrent, user, presentedHash);
    }
    return this.rotatedResult(user, familyId, jti, expiresAt);
  }

  /** El refresh rotado vence cuando vence la sesión: rotar no la extiende. */
  private rotatedResult(
    user: SessionUser,
    familyId: string,
    jti: string,
    expiresAt: Date,
  ): IRefreshResult {
    const seconds = Math.max(
      1,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );
    return {
      accessToken: this.signRefreshedAccessToken(user, familyId),
      refreshToken: this.signRefreshToken(
        user.referenceId,
        familyId,
        jti,
        `${seconds}s`,
      ),
      refreshExpiresAt: expiresAt,
    };
  }

  private signRefreshToken(
    sub: string,
    sid: string,
    jti: string,
    expires: string,
  ): string {
    return CryptoHelper.generateToken(
      TokenType.REFRESH,
      { sub, type: 'refresh', sid, jti },
      'RS256',
      expires,
    );
  }

  private signRefreshedAccessToken(user: SessionUser, sid: string): string {
    return CryptoHelper.generateToken(
      TokenType.ACCESS,
      {
        sub: user.referenceId,
        email: user.email,
        status: user.status,
        isEmployee: user.isEmployee,
        firstName: user.firstName,
        lastName: user.lastName,
        sid,
      },
      'RS256',
      this.configService.authentication.accessTokenExpires,
    );
  }

  private clientColumns(client: ISessionClient): ISessionClient {
    return {
      userAgent: client.userAgent?.slice(0, SESSION_USER_AGENT_MAX_LENGTH),
      ipAddress: client.ipAddress?.slice(0, SESSION_IP_MAX_LENGTH),
    };
  }

  private legacyFamilyId(refreshToken: string, payload: IJwtPayload): string {
    const hex = this.hash(`legacy:${payload.jti ?? refreshToken}`);
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20, 32),
    ].join('-');
  }

  private hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
