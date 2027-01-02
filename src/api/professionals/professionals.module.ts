import { UploadsModule } from '@api/uploads/uploads.module';
import { Module } from '@nestjs/common';
import { ProfessionalsDbModule } from '@modules/professionals-db/professionals-db.module';
import { ProfessionalPositionDbModule } from '@modules/professional-position-db/professional-position-db.module';
import { ReportModule } from '@modules/report/report.module';
import { NotificationsApiModule } from '@api/notifications/notifications.module';
import { ProfessionalsController } from './controllers/professionals.controller';
import { AdminProfessionalsController } from './controllers/admin-professionals.controller';
import { AdminProfessionalsExportController } from './controllers/admin-professionals-export.controller';
import { ProfessionalsService } from './services/professionals.service';

import { LivePositionDbModule } from '@modules/live-position-db/live-position-db.module';
import { LocationHistoryDbModule } from '@modules/location-history-db/location-history-db.module';

@Module({
  imports: [
    ProfessionalsDbModule,
    ProfessionalPositionDbModule,
    LivePositionDbModule,
    LocationHistoryDbModule,
    ReportModule,
    NotificationsApiModule,
    UploadsModule,
  ],
  controllers: [
    ProfessionalsController,
    AdminProfessionalsController,
    AdminProfessionalsExportController,
  ],
  providers: [ProfessionalsService],
  exports: [ProfessionalsService],
})
export class ProfessionalsModule {}
