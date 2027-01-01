export const REALTIME_TICKET_REDIS_CLIENT = 'REALTIME_TICKET_REDIS_CLIENT';

/** Claves dentro del namespace `tekoapp:` del cliente Redis. */
export const REALTIME_TICKET_KEY_PREFIX = 'realtime:ticket:';
export const REALTIME_TICKET_RATE_KEY_PREFIX = 'realtime:ticket-rate:';

/** 32 bytes -> 43 caracteres base64url. */
export const REALTIME_TICKET_RANDOM_BYTES = 32;
export const REALTIME_TICKET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Tickets que un mismo usuario puede pedir por ventana. */
export const REALTIME_TICKET_RATE_MAX = 20;
export const REALTIME_TICKET_RATE_WINDOW_SEC = 60;
