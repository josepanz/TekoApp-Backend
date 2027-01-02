import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import {
  clientCredentials,
  createEmailRulesClient,
  EmailRulesClient,
} from '@josepanz/guardian-client';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { EmailRulesContext } from '@modules/email-rules/types/email-rules.types';
import { redactSensitive } from '@common/helpers/log-redaction.helper';

const SCOPE = 'email-rules:evaluate';

/**
 * Reglas de email de guardian (dominios descartables, etc.). Falla abierta: un guardian dormido o
 * caído no frena altas. Los logs nunca llevan el email.
 */
@Injectable()
export class EmailRulesService {
  private readonly logger = new Logger(EmailRulesService.name);
  private readonly client: EmailRulesClient | null;

  constructor(
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {
    this.client = this.createClient();
  }

  /** `false` solo en modo `enforce` y con un deny explícito de guardian. */
  async isAllowed(email: string, context: EmailRulesContext): Promise<boolean> {
    if (!this.client) return true;
    try {
      const result = await this.client.evaluate(
        this.config.emailRules.ruleset,
        email,
      );
      if (!result.allowed) {
        this.logger.warn(
          `Email rechazado (${context}): reason=${result.reason} matchedBy=${result.matchedBy ?? '-'} version=${result.version}`,
        );
      }
      return result.allowed;
    } catch (error) {
      this.logger.error(
        `No se pudieron evaluar las reglas de email (${context}), se permite: ${error instanceof Error ? error.message : String(error)}`,
      );
      return true;
    }
  }

  private createClient(): EmailRulesClient | null {
    const { mode, issuer, clientId, clientSecret } = this.config.emailRules;
    if (mode === 'off') return null;

    const allowInsecureHttp = issuer.startsWith('http://');
    return createEmailRulesClient({
      connection: {
        baseUrl: issuer,
        allowInsecureHttp,
        auth: clientCredentials({
          tokenUrl: `${issuer}/oauth2/token`,
          clientId,
          clientSecret,
          scope: SCOPE,
          allowInsecureHttp,
        }),
      },
      mode,
      failMode: 'open',
      log: (event) =>
        this.logger.warn(
          `Reglas de email ${JSON.stringify(redactSensitive(event))}`,
        ),
    });
  }
}
