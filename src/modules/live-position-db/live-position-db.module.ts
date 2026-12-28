import { Module } from '@nestjs/common';
import { livePositionRedisProvider } from './providers/live-position-redis.provider';
import { LivePositionDbService } from './services/live-position-db.service';

@Module({
  providers: [livePositionRedisProvider, LivePositionDbService],
  exports: [LivePositionDbService],
})
export class LivePositionDbModule {}
