import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import {
  AccountDeletionDbService,
  AccountPurgeData,
} from '@modules/account-deletion-db/services/account-deletion-db.service';
import { LivePositionDbService } from '@modules/live-position-db/services/live-position-db.service';
import { LocationHistoryDbService } from '@modules/location-history-db/services/location-history-db.service';
import { NotificationsDbService } from '@modules/notifications-db/services/notifications-db.service';
import { StorageService } from '@modules/storage/services/storage.service';

export const ACCOUNT_PURGE_QUEUE = 'account-purge';

const MERCHANT_PREFIX = 'onboarding/merchants/';
const CONTRACTS_PREFIX = 'contracts/';
// 8 intentos con espera exponencial desde 1 min cubren unas 2 horas de caída de S3 o Mongo.
const PURGE_JOB_OPTIONS = {
  attempts: 8,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true,
};

/**
 * Borra lo que una cuenta anonimizada tiene fuera de Postgres (notificaciones y posiciones en
 * Mongo, posición viva en Redis y archivos en S3). Corre después del commit, por cola para reintentar; es idempotente.
 */
@Injectable()
export class AccountPurgeService {
  private readonly logger = new Logger(AccountPurgeService.name);

  constructor(
    @InjectQueue(ACCOUNT_PURGE_QUEUE)
    private readonly queue: Queue<AccountPurgeData>,
    private readonly notificationsDb: NotificationsDbService,
    private readonly storageService: StorageService,
    private readonly accountDeletionDb: AccountDeletionDbService,
    private readonly livePositions: LivePositionDbService,
    private readonly locationHistory: LocationHistoryDbService,
  ) {}

  /** Nunca lanza: la cuenta ya quedó anonimizada y el pedido no debe fallar por esto. */
  async schedule(data: AccountPurgeData): Promise<void> {
    try {
      await this.queue.add(data, PURGE_JOB_OPTIONS);
    } catch {
      this.logger.warn(
        `Cola no disponible: borrado externo directo de la cuenta ${data.userId}`,
      );
      try {
        await this.purge(data);
      } catch (error) {
        this.logger.error(
          `Borrado externo pendiente de la cuenta ${data.userId} (${error instanceof Error ? error.name : 'Error'})`,
        );
      }
    }
  }

  async purge(data: AccountPurgeData): Promise<void> {
    await this.notificationsDb.deleteByUserId(data.userId);
    if (data.professionalId) {
      await this.livePositions.remove(data.professionalId);
      await this.locationHistory.deleteByProfessionalId(data.professionalId);
    }
    for (const prefix of data.s3Prefixes) {
      await this.storageService.deleteByPrefix(prefix);
    }
    const keys: string[] = [];
    for (const key of data.s3Keys) {
      if (await this.canDelete(key, data.referenceId)) keys.push(key);
    }
    if (keys.length > 0) await this.storageService.deleteFileBatch(keys);
  }

  // Los contratos se conservan y los documentos de comercio de otra cuenta no figuran en la DB:
  // ninguno se borra aunque una lista de keys del usuario los mencione.
  private async canDelete(key: string, referenceId: string): Promise<boolean> {
    const normalized = key.trim().replace(/^\/+|\/+$/g, '');
    if (!normalized) return false;
    if (normalized.startsWith(CONTRACTS_PREFIX)) return false;
    if (
      normalized.startsWith(MERCHANT_PREFIX) &&
      !normalized.startsWith(`${MERCHANT_PREFIX}${referenceId}/`)
    ) {
      return false;
    }
    return !(await this.accountDeletionDb.isKeyReferenced(key));
  }
}
