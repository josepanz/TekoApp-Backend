export const LIVE_POSITION_REDIS_CLIENT = 'LIVE_POSITION_REDIS_CLIENT';

/** Índice geoespacial de la posición viva (miembro = id interno del profesional). */
export const LIVE_GEO_KEY = 'geo:professionals:live';
/** ZSET de última señal (score = epoch ms), para barrer lo vencido. */
export const LIVE_SEEN_KEY = 'geo:professionals:seen';
/** HASH id -> "lat,lng" tal cual llegó: el geohash de Redis redondea y acá va la exacta. */
export const LIVE_POS_KEY = 'geo:professionals:pos';

/** Límite de latitud que admite GEOADD. */
export const REDIS_GEO_MAX_LATITUDE = 85.05112878;
export const LIVE_SWEEP_BATCH = 1000;
export const LIVE_COMMAND_TIMEOUT_MS = 1000;

export const SWEEP_STALE_SCRIPT = `
local ids = redis.call('zrangebyscore', KEYS[2], '-inf', ARGV[1], 'LIMIT', 0, ARGV[2])
if #ids > 0 then
  redis.call('zrem', KEYS[1], unpack(ids))
  redis.call('zrem', KEYS[2], unpack(ids))
  redis.call('hdel', KEYS[3], unpack(ids))
end
return #ids`;
