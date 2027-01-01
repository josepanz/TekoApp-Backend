export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Máximo que acepta `setTimeout`. */
export const MAX_TIMER_DELAY_MS = 2_147_483_647;

export const LOCATION_ERROR_CODE = {
  THROTTLED: 'THROTTLED',
  INVALID: 'INVALID',
  NOT_PROFESSIONAL: 'NOT_PROFESSIONAL',
} as const;
