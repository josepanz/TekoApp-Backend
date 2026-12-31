import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';

import type { UserRateLimitName } from '@core/config/rate-limit.config';

export const USER_RATE_LIMIT_KEY = 'rate-limit:user';

/** Declara el límite por usuario de una ruta; lo aplica `UserRateLimitGuard`. */
export const UserRateLimit = (name: UserRateLimitName) =>
  applyDecorators(
    SetMetadata(USER_RATE_LIMIT_KEY, name),
    ApiTooManyRequestsResponse({
      description: 'Límite por usuario alcanzado; ver `Retry-After`.',
    }),
  );
