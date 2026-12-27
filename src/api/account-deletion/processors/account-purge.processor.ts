import { Process, Processor } from '@nestjs/bull';
import type { Job } from 'bull';
import type { AccountPurgeData } from '@modules/account-deletion-db/services/account-deletion-db.service';
import {
  ACCOUNT_PURGE_QUEUE,
  AccountPurgeService,
} from '../services/account-purge.service';

@Processor(ACCOUNT_PURGE_QUEUE)
export class AccountPurgeProcessor {
  constructor(private readonly purgeService: AccountPurgeService) {}

  /** Un error relanzado hace que Bull reintente según las opciones del job. */
  @Process()
  async handle(job: Job<AccountPurgeData>): Promise<void> {
    await this.purgeService.purge(job.data);
  }
}
