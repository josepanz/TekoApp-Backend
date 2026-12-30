/**
 * Suite: ActiveSessionGuard (la sesión del access token sigue vigente)
 * Casos: CP-BE-SES-039 (ver test/qa/casos/CP-SES.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: UserSessionsDbService mockeado
 * Trazabilidad: AUTH-1
 */
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';

import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

import { ActiveSessionGuard } from './active-session.guard';

const mockFind = jest.fn();

const contextFor = (user: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const session = (overrides: Record<string, unknown> = {}) => ({
  userId: 7,
  revokedAt: null,
  expiresAt: new Date(Date.now() + 60_000),
  ...overrides,
});

describe('ActiveSessionGuard', () => {
  const guard = new ActiveSessionGuard({
    findByFamilyId: mockFind,
  } as unknown as UserSessionsDbService);

  afterEach(() => jest.clearAllMocks());

  it('deja pasar la sesión vigente del usuario', async () => {
    mockFind.mockResolvedValue(session());

    await expect(
      guard.canActivate(contextFor({ id: 7, sid: 'fam-1' })),
    ).resolves.toBe(true);

    expect(mockFind).toHaveBeenCalledWith('fam-1');
  });

  it('deja pasar un token sin sid, sin consultar la base', async () => {
    await expect(guard.canActivate(contextFor({ id: 7 }))).resolves.toBe(true);

    expect(mockFind).not.toHaveBeenCalled();
  });

  it.each([
    ['no existe', null],
    ['está revocada', session({ revokedAt: new Date() })],
    ['venció', session({ expiresAt: new Date(Date.now() - 1000) })],
    ['es de otro usuario', session({ userId: 99 })],
  ])(
    'responde el mismo 401 que un token expirado si la sesión %s',
    async (_name, found) => {
      mockFind.mockResolvedValue(found);

      const error: unknown = await guard
        .canActivate(contextFor({ id: 7, sid: 'fam-1' }))
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).getResponse()).toMatchObject({
        statusCode: 401,
        error: 'Unauthorized',
        code: 'TOKEN_EXPIRED',
      });
    },
  );
});
