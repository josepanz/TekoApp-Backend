// src/modules/professional-position-db/professional-position-db.module.ts
//
// Última posición DURABLE de cada profesional (Postgres, tabla `professionals`:
// `currentLatitude`/`currentLongitude`/`lastLocationUpdate`), escrita como mucho una vez por
// `LOCATION_DB_WRITE_INTERVAL_SEC`, y los filtros de publicación de `nearby`/`area`.
// La posición viva está en `live-position-db` (Redis) y el histórico en `location-history-db`
// (Mongo). `findNearby` (Haversine) es la consulta de respaldo cuando Redis no responde.
import { Module } from '@nestjs/common';
import { DatabaseModule } from '@core/database/database.module';
import { ProfessionalPositionDbService } from './services/professional-position-db.service';

@Module({
  imports: [DatabaseModule],
  providers: [ProfessionalPositionDbService],
  exports: [ProfessionalPositionDbService],
})
export class ProfessionalPositionDbModule {}
