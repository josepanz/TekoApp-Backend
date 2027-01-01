import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import {
  HISTORY_FLUSH_BATCH,
  HISTORY_FLUSH_INTERVAL_MS,
  HISTORY_MAX_BUFFER,
  HISTORY_SAMPLE_MAP_LIMIT,
  LOCATION_PINGS_COLLECTION,
  MONGO_NAMESPACE_EXISTS,
  SECONDS_PER_DAY,
} from '../constants/location-history.constants';
import { LocationPing } from '../interfaces/location-ping.interface';

/**
 * Histórico de posiciones en una colección time-series con retención. Escribe en lotes y nunca
 * hace fallar un ping: un error de Mongo se registra y se cuenta.
 */
@Injectable()
export class LocationHistoryDbService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LocationHistoryDbService.name);
  private readonly lastSample = new Map<number, number>();
  private buffer: LocationPing[] = [];
  private flushing: Promise<void> | null = null;
  private flushTimer?: NodeJS.Timeout;
  private ready = false;
  private dropped = 0;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureCollection();
    } catch (error) {
      this.logger.error(
        `No se preparó ${LOCATION_PINGS_COLLECTION}: ${String(error)}`,
      );
    }
    this.flushTimer = setInterval(
      () => void this.flush(),
      HISTORY_FLUSH_INTERVAL_MS,
    );
    this.flushTimer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.flushTimer);
    await this.flush();
  }

  /** Muestrea por profesional y deja el punto en el buffer; no espera a Mongo. */
  record(
    professionalId: number,
    latitude: number,
    longitude: number,
    ts: Date = new Date(),
  ): void {
    const minIntervalMs =
      this.config.geolocation.locationHistoryMinIntervalSec * 1000;
    const last = this.lastSample.get(professionalId);
    if (last !== undefined && ts.getTime() - last < minIntervalMs) return;

    this.pruneSamples(ts.getTime() - minIntervalMs);
    this.lastSample.set(professionalId, ts.getTime());
    this.buffer.push({ ts, meta: { professionalId }, latitude, longitude });
    this.trimBuffer();
    if (this.buffer.length >= HISTORY_FLUSH_BATCH) void this.flush();
  }

  /** Escribe lo pendiente. Las llamadas concurrentes comparten la misma escritura. */
  flush(): Promise<void> {
    this.flushing ??= this.writeBuffer().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  /** Purga de cuenta. Lanza si Mongo falla, para que la cola reintente. */
  async deleteByProfessionalId(professionalId: number): Promise<void> {
    const isOther = (ping: LocationPing) =>
      ping.meta.professionalId !== professionalId;
    this.buffer = this.buffer.filter(isOther);
    // Una escritura en curso podría insertar después del borrado.
    await this.flushing;
    this.buffer = this.buffer.filter(isOther);
    this.lastSample.delete(professionalId);
    await this.collection().deleteMany({
      'meta.professionalId': professionalId,
    });
  }

  /** Crea la colección time-series o ajusta su retención. Idempotente. */
  async ensureCollection(): Promise<void> {
    const db = this.connection.db;
    const expireAfterSeconds =
      this.config.geolocation.locationHistoryRetentionDays * SECONDS_PER_DAY;
    const find = async () => {
      const [info] = await db
        .listCollections(
          { name: LOCATION_PINGS_COLLECTION },
          { nameOnly: false },
        )
        .toArray();
      return info as
        | { type?: string; options?: { expireAfterSeconds?: number } }
        | undefined;
    };

    let info = await find();
    if (!info) {
      try {
        await db.createCollection(LOCATION_PINGS_COLLECTION, {
          timeseries: {
            timeField: 'ts',
            metaField: 'meta',
            granularity: 'seconds',
          },
          expireAfterSeconds,
        });
        this.ready = true;
        return;
      } catch (error) {
        // Otra instancia la creó entre la consulta y la creación.
        if ((error as { code?: number }).code !== MONGO_NAMESPACE_EXISTS) {
          throw error;
        }
        info = await find();
      }
    }
    if (info?.type !== 'timeseries') {
      // Sin time-series no hay retención: mejor no escribir.
      throw new Error(`${LOCATION_PINGS_COLLECTION} no es time-series`);
    }
    if (info.options?.expireAfterSeconds !== expireAfterSeconds) {
      await db.command({
        collMod: LOCATION_PINGS_COLLECTION,
        expireAfterSeconds,
      });
    }
    this.ready = true;
  }

  private async writeBuffer(): Promise<void> {
    try {
      // Nunca insertar antes: Mongo crearía una colección común, sin retención.
      if (!this.ready) await this.ensureCollection();
      while (this.buffer.length > 0) {
        const batch = this.buffer.splice(0, HISTORY_FLUSH_BATCH);
        try {
          await this.collection().insertMany(batch, { ordered: false });
        } catch (error) {
          this.dropped += batch.length;
          this.logger.error(
            `Histórico de posiciones: ${batch.length} puntos perdidos ` +
              `(total ${this.dropped}): ${String(error)}`,
          );
          return;
        }
      }
    } catch (error) {
      this.logger.error(`Histórico de posiciones en espera: ${String(error)}`);
    }
  }

  private collection() {
    return this.connection.db.collection(LOCATION_PINGS_COLLECTION);
  }

  private trimBuffer(): void {
    const excess = this.buffer.length - HISTORY_MAX_BUFFER;
    if (excess <= 0) return;
    this.buffer.splice(0, excess);
    this.dropped += excess;
  }

  private pruneSamples(olderThan: number): void {
    if (this.lastSample.size < HISTORY_SAMPLE_MAP_LIMIT) return;
    for (const [id, ts] of this.lastSample) {
      if (ts <= olderThan) this.lastSample.delete(id);
    }
  }
}
