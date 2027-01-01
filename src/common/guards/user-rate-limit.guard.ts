import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import { RateLimitRequestHandler } from 'express-rate-limit';

import {
  RateLimitConfig,
  USER_RATE_LIMITS,
  UserRateLimitName,
} from '@core/config/rate-limit.config';
import { USER_RATE_LIMIT_KEY } from '@common/decorators/user-rate-limit.decorator';

/**
 * Límite por usuario. Va en `@UseGuards` después de la autenticación (necesita `req.user`); sin
 * usuario cuenta por IP. Los limitadores se crean una sola vez, con el guard.
 */
@Injectable()
export class UserRateLimitGuard implements CanActivate {
  private readonly limiters: Map<UserRateLimitName, RateLimitRequestHandler>;

  constructor(
    private readonly reflector: Reflector,
    configService: ConfigService,
  ) {
    const names = Object.keys(USER_RATE_LIMITS) as UserRateLimitName[];
    this.limiters = new Map(
      names.map((name) => [
        name,
        RateLimitConfig.createUserLimiter(configService, name),
      ]),
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const name = this.reflector.get<UserRateLimitName | undefined>(
      USER_RATE_LIMIT_KEY,
      context.getHandler(),
    );
    const limiter = name && this.limiters.get(name);
    if (!limiter) return true;

    const http = context.switchToHttp();
    await new Promise<void>((resolve, reject) => {
      void limiter(
        http.getRequest<Request>(),
        http.getResponse<Response>(),
        (error?: unknown) => {
          if (!error) return resolve();
          reject(error instanceof Error ? error : new Error('rate-limit'));
        },
      );
    });
    return true;
  }
}
