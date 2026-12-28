import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import Redis from 'ioredis';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import {
  LIVE_GEO_KEY,
  LIVE_POSITION_REDIS_CLIENT,
  LIVE_POS_KEY,
  LIVE_SEEN_KEY,
  LIVE_SWEEP_BATCH,
  REDIS_GEO_MAX_LATITUDE,
  SWEEP_STALE_SCRIPT,
} from '../constants/live-position.constants';
import { toGeoSearchBox } from '../helpers/geo-box.helper';
import {
  GeoBox,
  LivePosition,
  LivePositionWithTimestamp,
} from '../interfaces/live-position.interface';

/**
 * Posición viva exacta en Redis. Salvo `remove` (lo usa la purga, que reintenta), ningún método
 * lanza: una escritura fallida se registra y una lectura fallida devuelve `null` para que el
 * caller caiga a Postgres.
 */
@Injectable()
export class LivePositionDbService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LivePositionDbService.name);
  private sweepTimer?: NodeJS.Timeout;

  constructor(
    @Inject(LIVE_POSITION_REDIS_CLIENT) private readonly redis: Redis,
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.redis.connect();
    } catch (error) {
      this.logger.error(
        `No se pudo conectar Redis de posiciones: ${String(error)}`,
      );
    }
    this.sweepTimer = setInterval(() => void this.sweepQuietly(), this.ttlMs());
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.sweepTimer);
    this.redis.disconnect();
  }

  async upsert(
    professionalId: number,
    latitude: number,
    longitude: number,
    seenAt: Date = new Date(),
  ): Promise<void> {
    try {
      // Fuera del rango de GEOADD: no dejar publicada la posición anterior.
      if (Math.abs(latitude) > REDIS_GEO_MAX_LATITUDE) {
        await this.remove(professionalId);
        return;
      }
      await this.exec(
        this.redis
          .multi()
          .geoadd(LIVE_GEO_KEY, longitude, latitude, professionalId)
          .zadd(LIVE_SEEN_KEY, seenAt.getTime(), professionalId)
          .hset(LIVE_POS_KEY, professionalId, `${latitude},${longitude}`),
      );
    } catch (error) {
      this.logger.warn(`No se guardó la posición viva: ${String(error)}`);
    }
  }

  async remove(professionalId: number): Promise<void> {
    await this.exec(
      this.redis
        .multi()
        .zrem(LIVE_GEO_KEY, professionalId)
        .zrem(LIVE_SEEN_KEY, professionalId)
        .hdel(LIVE_POS_KEY, String(professionalId)),
    );
  }

  async removeQuietly(professionalId: number): Promise<void> {
    try {
      await this.remove(professionalId);
    } catch (error) {
      this.logger.warn(`No se quitó la posición viva: ${String(error)}`);
    }
  }

  /** `null` si no hay señal vigente (o Redis no responde). */
  async getPosition(
    professionalId: number,
  ): Promise<LivePositionWithTimestamp | null> {
    try {
      const score = await this.redis.zscore(LIVE_SEEN_KEY, professionalId);
      if (score === null || Number(score) < Date.now() - this.ttlMs()) {
        return null;
      }
      const [position] = await this.readPositions([String(professionalId)]);
      return position ? { ...position, seenAt: new Date(Number(score)) } : null;
    } catch (error) {
      this.logger.warn(`No se pudo leer la posición viva: ${String(error)}`);
      return null;
    }
  }

  /** Vigentes dentro del radio, de más cerca a más lejos. `null` = usar Postgres. */
  async searchRadius(
    latitude: number,
    longitude: number,
    radiusKm: number,
  ): Promise<LivePosition[] | null> {
    try {
      await this.sweepStale();
      const ids = (await this.redis.geosearch(
        LIVE_GEO_KEY,
        'FROMLONLAT',
        longitude,
        latitude,
        'BYRADIUS',
        radiusKm,
        'km',
        'ASC',
      )) as string[];
      return await this.readPositions(ids);
    } catch (error) {
      this.logger.warn(`Búsqueda por radio sin Redis: ${String(error)}`);
      return null;
    }
  }

  /** Vigentes dentro del rectángulo. `null` = usar Postgres. */
  async searchBox(box: GeoBox): Promise<LivePosition[] | null> {
    const search = toGeoSearchBox(box);
    if (!search) return null;
    try {
      await this.sweepStale();
      const ids = (await this.redis.geosearch(
        LIVE_GEO_KEY,
        'FROMLONLAT',
        search.longitude,
        search.latitude,
        'BYBOX',
        search.widthKm,
        search.heightKm,
        'km',
        'ASC',
      )) as string[];
      const positions = await this.readPositions(ids);
      return positions.filter(
        (p) =>
          p.latitude >= box.minLat &&
          p.latitude <= box.maxLat &&
          p.longitude >= box.minLng &&
          p.longitude <= box.maxLng,
      );
    } catch (error) {
      this.logger.warn(`Búsqueda por área sin Redis: ${String(error)}`);
      return null;
    }
  }

  async sweepStale(): Promise<void> {
    const cutoff = Date.now() - this.ttlMs();
    let removed: number;
    do {
      removed = (await this.redis.eval(
        SWEEP_STALE_SCRIPT,
        3,
        LIVE_GEO_KEY,
        LIVE_SEEN_KEY,
        LIVE_POS_KEY,
        cutoff,
        LIVE_SWEEP_BATCH,
      )) as number;
    } while (removed === LIVE_SWEEP_BATCH);
  }

  private async sweepQuietly(): Promise<void> {
    try {
      await this.sweepStale();
    } catch (error) {
      this.logger.warn(`No se barrieron posiciones: ${String(error)}`);
    }
  }

  private async readPositions(ids: string[]): Promise<LivePosition[]> {
    if (ids.length === 0) return [];
    const values = await this.redis.hmget(LIVE_POS_KEY, ...ids);
    return ids.flatMap((id, index) => {
      const value = values[index];
      if (!value) return [];
      const [latitude, longitude] = value.split(',').map(Number);
      return [{ professionalId: Number(id), latitude, longitude }];
    });
  }

  private async exec(transaction: ReturnType<Redis['multi']>): Promise<void> {
    const results = await transaction.exec();
    const failed = results?.find(([error]) => error);
    if (failed) throw failed[0];
  }

  private ttlMs(): number {
    return this.config.geolocation.locationLiveTtlSec * 1000;
  }
}
