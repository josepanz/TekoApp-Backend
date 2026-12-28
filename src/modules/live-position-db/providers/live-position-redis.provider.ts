import { FactoryProvider, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import Redis from 'ioredis';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import {
  LIVE_COMMAND_TIMEOUT_MS,
  LIVE_POSITION_REDIS_CLIENT,
} from '../constants/live-position.constants';

/**
 * Cliente propio (mismo patrón que el de nonces): sin cola offline y con timeout corto, para que
 * un Redis caído falle rápido y las búsquedas caigan a Postgres.
 */
export const livePositionRedisProvider: FactoryProvider<Redis> = {
  provide: LIVE_POSITION_REDIS_CLIENT,
  inject: [APP_CONFIG.KEY],
  useFactory: (config: ConfigType<AppConfigType>): Redis => {
    const logger = new Logger('LivePositionRedis');
    const client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      keyPrefix: 'tekoapp:',
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      commandTimeout: LIVE_COMMAND_TIMEOUT_MS,
    });
    client.on('error', (error) => logger.warn(`Redis: ${error.message}`));
    return client;
  },
};
