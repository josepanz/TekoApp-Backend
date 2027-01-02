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
 * Deja a quien hace la petición como actor de auditoría (`app.current_user_id`): el staff de las
 * rutas `/admin/*` (`StaffMembers.referenceId` o, con el JWT propio, `Users.referenceId`) o el
 * usuario autenticado. El actor sale solo de lo que verificó un guard, nunca del body ni la query.
 * Sin sesión (rutas públicas, jobs, sockets) no hay actor.
 */
@Injectable()
export class RequestAuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const actor = (request[STAFF_PRINCIPAL] ?? request.user)?.referenceId;
    if (!actor) return next.handle();

    const userAgent = request.headers['user-agent'];
    return auditStorage.run(
      {
        userId: actor,
        ip: getClientIp(request as never) ?? 'unknown',
        userAgent:
          (Array.isArray(userAgent) ? userAgent[0] : userAgent) ?? 'unknown',
        applicationName: 'tekoapp-backend',
      },
      () => next.handle(),
    );
  }
}
