import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { auditStorage } from '@core/database/services/prisma.service';
import { getClientIp } from '@common/helpers/client-ip.helper';
import { STAFF_PRINCIPAL, StaffRequest } from './staff-principal';

/**
 * Deja al staff autenticado como actor de auditoría (`app.current_user_id`) durante la request:
 * `StaffMembers.referenceId` o, con el JWT propio, `Users.referenceId`.
 */
@Injectable()
export class AdminAuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const staff = request[STAFF_PRINCIPAL];
    if (!staff) return next.handle();

    const userAgent = request.headers['user-agent'];
    return auditStorage.run(
      {
        userId: staff.referenceId,
        ip: getClientIp(request as never) ?? 'unknown',
        userAgent:
          (Array.isArray(userAgent) ? userAgent[0] : userAgent) ?? 'unknown',
        applicationName: 'tekoapp-backend',
      },
      () => next.handle(),
    );
  }
}
