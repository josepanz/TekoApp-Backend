import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { RateLimitRequestHandler } from 'express-rate-limit';
import { from, Observable, switchMap } from 'rxjs';

import { RateLimitConfig } from '@core/config/rate-limit.config';

/**
 * Cupo global por usuario autenticado (`user-global`). Va como interceptor global porque corre
 * después de los guards: recién ahí existe `req.user`. Las peticiones sin sesión solo tienen el
 * limitador general por IP del middleware.
 */
@Injectable()
export class UserGlobalRateLimitInterceptor implements NestInterceptor {
  private readonly limiter: RateLimitRequestHandler;

  constructor(configService: ConfigService) {
    this.limiter = RateLimitConfig.createUserLimiter(
      configService,
      'user-global',
    );
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const req = http.getRequest<Request & { user?: unknown }>();
    if (!req.user) return next.handle();

    const consume = new Promise<void>((resolve, reject) => {
      void this.limiter(
        req,
        http.getResponse<Response>(),
        (error?: unknown) => {
          if (!error) return resolve();
          reject(error instanceof Error ? error : new Error('rate-limit'));
        },
      );
    });
    return from(consume).pipe(switchMap(() => next.handle()));
  }
}
