/**
 * Suite: actor de auditoría en acciones de staff (`app.current_user_id`).
 * Casos: CP-BE-ADM-011 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: request simulado; sin base.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { auditStorage } from '@core/database/services/prisma.service';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { STAFF_PRINCIPAL, toStaffActor } from './staff-principal';

const contextFor = (request: object) =>
  ({
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const handler: CallHandler = {
  handle: () => of(auditStorage.getStore()?.userId ?? 'sin-actor'),
};

describe('AdminAuditInterceptor', () => {
  const interceptor = new AdminAuditInterceptor();

  it('deja el referenceId del staff como actor de la request', async () => {
    const context = contextFor({
      headers: {},
      [STAFF_PRINCIPAL]: { referenceId: 'staff-ref' },
    });

    const actor = await firstValueFrom(interceptor.intercept(context, handler));

    expect(actor).toBe('staff-ref');
  });

  it('no fija actor fuera de las rutas de staff', async () => {
    const context = contextFor({ headers: {} });

    const actor = await firstValueFrom(interceptor.intercept(context, handler));

    expect(actor).toBe('sin-actor');
  });

  it('distingue el actor de StaffMembers del de Users', () => {
    const external = { referenceId: 's', staffId: 4, id: -1 };
    const own = { referenceId: 'u', id: 9 };

    expect(toStaffActor(external as never)).toEqual({
      referenceId: 's',
      staffId: 4,
    });
    expect(toStaffActor(own as never)).toEqual({ referenceId: 'u', userId: 9 });
  });
});
