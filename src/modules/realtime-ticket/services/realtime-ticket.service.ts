import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { randomBytes } from 'crypto';
import Redis from 'ioredis';

import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { t } from '@common/i18n/i18n.helper';
import {
  REALTIME_TICKET_KEY_PREFIX,
  REALTIME_TICKET_PATTERN,
  REALTIME_TICKET_RANDOM_BYTES,
  REALTIME_TICKET_RATE_KEY_PREFIX,
  REALTIME_TICKET_RATE_MAX,
  REALTIME_TICKET_RATE_WINDOW_SEC,
  REALTIME_TICKET_REDIS_CLIENT,
} from '../constants/realtime-ticket.constants';
import {
  IIssuedRealtimeTicket,
  IRealtimeTicketData,
} from '../interfaces/realtime-ticket.interface';

/**
 * Tickets opacos de un solo uso para abrir el WebSocket sin exponer el access token en el
 * navegador. En Redis: `realtime:ticket:<id>` -> `{sub, accessExp}`, consumo atómico (GETDEL).
 */
@Injectable()
export class RealtimeTicketService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimeTicketService.name);

  constructor(
    @Inject(REALTIME_TICKET_REDIS_CLIENT) private readonly redis: Redis,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {}

  async onModuleInit(): Promise<void> {
    // Con `lazyConnect` y sin cola offline, el primer comando tras el arranque fallaría.
    try {
      await this.redis.connect();
    } catch (error) {
      this.logger.error(
        `No se pudo conectar el cliente Redis de realtime: ${String(error)}`,
      );
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }

  async issue(sub: string, accessExp: number): Promise<IIssuedRealtimeTicket> {
    const requests = await this.available(() => this.countRequest(sub));
    if (requests > REALTIME_TICKET_RATE_MAX) {
      throw new HttpException(
        t('locations.REALTIME_TICKET_LIMIT'),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const ticket = randomBytes(REALTIME_TICKET_RANDOM_BYTES).toString(
      'base64url',
    );
    const expiresIn = this.configService.realtime.ticketTtlSec;
    const data: IRealtimeTicketData = { sub, accessExp };
    await this.available(() =>
      this.redis.set(
        `${REALTIME_TICKET_KEY_PREFIX}${ticket}`,
        JSON.stringify(data),
        'EX',
        expiresIn,
      ),
    );
    return { ticket, expiresIn };
  }

  /** Quema el ticket. `null` si no sirve (formato, inexistente, usado, vencido o sin Redis). */
  async consume(ticket: string): Promise<IRealtimeTicketData | null> {
    if (!REALTIME_TICKET_PATTERN.test(ticket)) return null;
    try {
      const raw = await this.redis.getdel(
        `${REALTIME_TICKET_KEY_PREFIX}${ticket}`,
      );
      if (!raw) return null;
      const data = JSON.parse(raw) as IRealtimeTicketData;
      return data.accessExp * 1000 > Date.now() ? data : null;
    } catch (error) {
      this.logger.error(`No se pudo validar el ticket: ${String(error)}`);
      return null;
    }
  }

  private async countRequest(sub: string): Promise<number> {
    const key = `${REALTIME_TICKET_RATE_KEY_PREFIX}${sub}`;
    // SET NX fija la ventana solo en el primer pedido; INCR cuenta.
    const results = await this.redis
      .multi()
      .set(key, 0, 'EX', REALTIME_TICKET_RATE_WINDOW_SEC, 'NX')
      .incr(key)
      .exec();
    return Number(results?.[1]?.[1]);
  }

  private async available<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      this.logger.error(`No se pudo emitir el ticket: ${String(error)}`);
      throw new ServiceUnavailableException(
        t('locations.REALTIME_UNAVAILABLE'),
      );
    }
  }
}
