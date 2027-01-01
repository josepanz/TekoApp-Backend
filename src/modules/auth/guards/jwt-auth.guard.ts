import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { t } from '@common/i18n/i18n.helper';
import { isAdminRoute } from '../staff/admin-route.helper';
import { STAFF_PRINCIPAL, StaffRequest } from '../staff/staff-principal';
import { OwnJwtGuard } from './own-jwt.guard';

/**
 * Guard de sesión de los controllers. Bajo `admin/` la autenticación ya la hizo `AdminAuthGuard`
 * (global) y acá solo se exige su resultado; en el resto de las rutas vale únicamente el JWT propio.
 */
@Injectable()
export class JwtAuthGuard extends OwnJwtGuard {
  canActivate(context: ExecutionContext) {
    if (!isAdminRoute(context)) return super.canActivate(context);

    const request = context.switchToHttp().getRequest<StaffRequest>();
    if (request[STAFF_PRINCIPAL]) return true;
    throw new UnauthorizedException({
      statusCode: 401,
      message: t('auth.INVALID_ACCESS_TOKEN'),
      error: 'Unauthorized',
      code: 'INVALID_TOKEN',
    });
  }
}
