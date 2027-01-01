import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';

/** Tope total de la consulta: se hace dentro de la primera request del staff. */
export const USERINFO_TIMEOUT_MS = 2000;

export interface GuardianProfile {
  email?: string;
  displayName?: string;
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

@Injectable()
export class GuardianUserInfoClient {
  private readonly logger = new Logger(GuardianUserInfoClient.name);

  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {}

  /**
   * El access token del emisor no trae email ni nombre. Nunca lanza: ante cualquier problema
   * devuelve un perfil vacío y el alta sigue sin esos datos.
   */
  async fetchProfile(token: string, sub: string): Promise<GuardianProfile> {
    const issuer = this.config.adminAuth.guardian.issuer;
    try {
      const response = await fetch(`${issuer.replace(/\/+$/, '')}/userinfo`, {
        headers: { authorization: `Bearer ${token}` },
        // El token no se reenvía a otro destino.
        redirect: 'error',
        signal: AbortSignal.timeout(USERINFO_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as Record<string, unknown>;
      // OIDC: la respuesta solo vale si es del mismo sujeto que el token.
      if (body.sub !== sub) throw new Error('sub distinto');
      return {
        email: text(body.email),
        displayName: text(body.name),
      };
    } catch (error) {
      this.logger.warn(
        `No se pudo obtener el perfil del staff: ${(error as Error).message}`,
      );
      return {};
    }
  }
}
