import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AccountDeletionDbService } from '@modules/account-deletion-db/services/account-deletion-db.service';
import { AccountPurgeService } from '../services/account-purge.service';

/**
 * Barrido diario de cuentas con la ventana de gracia de borrado vencida — mismo mecanismo
 * (`@Cron`, no un `@Processor` de Bull) que `ProfessionalDocumentsExpirationJob` y por la misma
 * razón: es un barrido periódico, no un consumidor reactivo de cola. Corre a las 4am, una hora
 * después de ese job, para no competir por los mismos recursos.
 */
@Injectable()
export class AccountDeletionAnonymizationJob {
  private readonly logger = new Logger(AccountDeletionAnonymizationJob.name);

  constructor(
    private readonly accountDeletionDb: AccountDeletionDbService,
    private readonly purgeService: AccountPurgeService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async run(): Promise<void> {
    const dueUsers = await this.accountDeletionDb.findDueForAnonymization();
    if (dueUsers.length === 0) return;

    this.logger.log(`Anonimizando ${dueUsers.length} cuenta(s) vencida(s).`);

    for (const user of dueUsers) {
      try {
        const data = await this.accountDeletionDb.anonymizeUser(user);
        if (data === null) continue; // se canceló entre el barrido y esta llamada
        await this.purgeService.schedule(data);
      } catch (error) {
        // La cuenta sigue PENDING_DELETION: el próximo barrido la reintenta. Sin el mensaje del
        // error, que puede repetir valores de las filas.
        this.logger.error(
          `No se pudo anonimizar la cuenta ${user.id} (${error instanceof Error ? error.name : 'Error'})`,
        );
      }
    }
  }
}
