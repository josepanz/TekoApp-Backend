import { Module } from '@nestjs/common';
import { StorageModule } from '@modules/storage/storage.module';
import { UsersDBModule } from '@modules/users-db/users-db.module';
import { UploadsController } from './controllers/uploads.controller';
import { UploadsService } from './services/uploads.service';
import { UploadsAccessService } from './services/uploads-access.service';
import { StorageAccessDbModule } from '@modules/storage-access-db/storage-access-db.module';

@Module({
  imports: [StorageModule, UsersDBModule, StorageAccessDbModule],
  controllers: [UploadsController],
  providers: [UploadsService, UploadsAccessService],
  exports: [UploadsService, UploadsAccessService],
})
export class UploadsModule {}
