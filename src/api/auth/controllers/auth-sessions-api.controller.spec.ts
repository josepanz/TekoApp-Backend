/**
 * Suite: AuthSessionsApiController (rutas /auth/sessions)
 * Casos: CP-BE-SES-034 (ver test/qa/casos/CP-SES.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: AuthSessionsApiService mockeado, guard reemplazado
 * Trazabilidad: AUTH-1
 */
import { Test } from '@nestjs/testing';

import { ActiveSessionGuard } from '@modules/auth/guards/active-session.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { AuthSessionsApiService } from '@api/auth/services/auth-sessions-api.service';

import { AuthSessionsApiController } from './auth-sessions-api.controller';

const mockList = jest.fn();
const mockRevoke = jest.fn();
const mockRevokeOthers = jest.fn();

describe('AuthSessionsApiController', () => {
  const user = { id: 7, sid: 'fam-1' } as IUserDataOnJwt;
  let controller: AuthSessionsApiController;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthSessionsApiController],
      providers: [
        {
          provide: AuthSessionsApiService,
          useValue: {
            list: mockList,
            revoke: mockRevoke,
            revokeOthers: mockRevokeOthers,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ActiveSessionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AuthSessionsApiController);
  });

  afterEach(() => jest.clearAllMocks());

  it('exige token y sesión vigente en todas las rutas', () => {
    expect(
      Reflect.getMetadata('__guards__', AuthSessionsApiController),
    ).toEqual([JwtAuthGuard, ActiveSessionGuard]);
  });

  it('lista las sesiones del usuario del token con su sid', async () => {
    mockList.mockResolvedValue([]);

    await expect(controller.list(user)).resolves.toEqual([]);

    expect(mockList).toHaveBeenCalledWith(7, 'fam-1');
  });

  it('cierra una sesión del usuario del token', async () => {
    await controller.revoke(user, 'ref-1');

    expect(mockRevoke).toHaveBeenCalledWith(7, 'ref-1');
  });

  it('cierra las demás sesiones', async () => {
    mockRevokeOthers.mockResolvedValue({ revoked: 2 });

    await expect(controller.revokeOthers(user)).resolves.toEqual({
      revoked: 2,
    });

    expect(mockRevokeOthers).toHaveBeenCalledWith(7, 'fam-1');
  });
});
