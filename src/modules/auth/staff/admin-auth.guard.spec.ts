/**
 * Suite: guard global de `/admin/*` (qué emisor entra según la ruta).
 * Casos: CP-BE-ADM-005..009 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: verificador, repositorio de staff y passport mockeados.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import {
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  UnauthorizedException,
} from '@nestjs/common';
import { errors } from 'jose';
import { AdminAuthGuard } from './admin-auth.guard';
import { GuardianUnavailableError } from './guardian-token.verifier';
import { STAFF_PRINCIPAL, StaffRequest } from './staff-principal';

const mockVerifier = {
  claimsToBeIssuer: jest.fn(),
  verify: jest.fn(),
};
const mockStaffDb = { resolveOnAccess: jest.fn() };
const mockConfig = { adminAuth: { legacyStaffTokens: true } };

@Controller('admin/cosas')
class AdminStub {
  @Get()
  list() {}
}

@Controller('cosas')
class UserStub {
  @Get()
  list() {}

  @Get('admin')
  nested() {}
}

@Controller()
class RootStub {
  @Get('admin/cosas')
  list() {}
}

const staffRow = {
  id: 7,
  referenceId: 'staff-ref',
  email: 'staff@guardian.test',
  displayName: 'Staff Uno',
  status: 'ACTIVE',
};

function contextFor(
  controller: new () => object,
  handler: string,
  request: StaffRequest,
): ExecutionContext {
  return {
    getType: () => 'http',
    getClass: () => controller,
    getHandler: () =>
      (controller.prototype as Record<string, unknown>)[handler],
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('AdminAuthGuard', () => {
  let guard: AdminAuthGuard;
  let ownCanActivate: jest.Mock;

  beforeEach(() => {
    jest.resetAllMocks();
    mockConfig.adminAuth.legacyStaffTokens = true;
    mockStaffDb.resolveOnAccess.mockResolvedValue(staffRow);
    guard = new AdminAuthGuard(
      mockConfig as never,
      mockVerifier as never,
      mockStaffDb as never,
      { fetchProfile: jest.fn() } as never,
    );
    ownCanActivate = jest.fn();
    (guard as unknown as { ownJwt: unknown }).ownJwt = {
      canActivate: ownCanActivate,
    };
  });

  const request = (token = 'abc'): StaffRequest => ({
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

  const asOwnUser = (req: StaffRequest, permissions: string[]) =>
    ownCanActivate.mockImplementation(() => {
      req.user = { id: 3, referenceId: 'user-ref', permissions } as never;
      return Promise.resolve(true);
    });

  it('responde 503 si las claves del emisor no se pueden obtener', async () => {
    mockVerifier.claimsToBeIssuer.mockReturnValue(true);
    mockVerifier.verify.mockRejectedValue(new GuardianUnavailableError('x'));
    const context = contextFor(AdminStub, 'list', request());

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 503,
      response: { errorCode: 'AUTH_PROVIDER_UNAVAILABLE' },
    });
  });

  it('no actúa fuera de admin/, ni con un segmento admin que no es el primero', async () => {
    const req = request('');

    await expect(
      guard.canActivate(contextFor(UserStub, 'list', req)),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor(UserStub, 'nested', req)),
    ).resolves.toBe(true);
    expect(req[STAFF_PRINCIPAL]).toBeUndefined();
  });

  it.each<[string, new () => object]>([
    ['declarada en el controller', AdminStub],
    ['declarada en el método', RootStub],
  ])('exige token en una ruta admin %s', async (_caso, controller) => {
    const context = contextFor(controller, 'list', request(''));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('autentica al staff del emisor externo y lo deja como usuario del request', async () => {
    mockVerifier.claimsToBeIssuer.mockReturnValue(true);
    mockVerifier.verify.mockResolvedValue({
      sub: 'sub-1',
      permissions: ['disputes.adjudication:manage'],
    });
    const req = request();

    await guard.canActivate(contextFor(AdminStub, 'list', req));

    expect(mockStaffDb.resolveOnAccess).toHaveBeenCalledWith(
      {
        guardianSub: 'sub-1',
        email: undefined,
        displayName: undefined,
      },
      expect.any(Function),
    );
    expect(req.user).toMatchObject({
      id: -1,
      staffId: 7,
      referenceId: 'staff-ref',
      permissions: ['disputes.adjudication:manage'],
    });
    expect(req[STAFF_PRINCIPAL]).toBe(req.user);
    expect(ownCanActivate).not.toHaveBeenCalled();
  });

  it('responde 403 a un staff deshabilitado', async () => {
    mockVerifier.claimsToBeIssuer.mockReturnValue(true);
    mockVerifier.verify.mockResolvedValue({ sub: 'sub-1', permissions: [] });
    mockStaffDb.resolveOnAccess.mockResolvedValue({
      ...staffRow,
      status: 'DISABLED',
    });

    await expect(
      guard.canActivate(contextFor(AdminStub, 'list', request())),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each<[string, Error, string]>([
    ['vencido', new errors.JWTExpired('exp', {}), 'TOKEN_EXPIRED'],
    ['inválido', new errors.JWSSignatureVerificationFailed(), 'INVALID_TOKEN'],
  ])('responde 401 con un token externo %s', async (_caso, error, code) => {
    mockVerifier.claimsToBeIssuer.mockReturnValue(true);
    mockVerifier.verify.mockRejectedValue(error);

    const result = guard.canActivate(contextFor(AdminStub, 'list', request()));

    await expect(result).rejects.toMatchObject({ response: { code } });
    expect(mockStaffDb.resolveOnAccess).not.toHaveBeenCalled();
  });

  it('en transición acepta el JWT propio de un usuario con permisos de staff', async () => {
    const req = request();
    asOwnUser(req, ['admin:all']);

    await guard.canActivate(contextFor(AdminStub, 'list', req));

    expect(req[STAFF_PRINCIPAL]).toMatchObject({ referenceId: 'user-ref' });
  });

  it.each<[string, string[]]>([
    ['sin permisos', []],
    ['solo con el de su propia contraseña', ['user.password:update']],
  ])('responde 403 a un usuario %s', async (_caso, permissions) => {
    const req = request();
    asOwnUser(req, permissions);

    await expect(
      guard.canActivate(contextFor(AdminStub, 'list', req)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(req[STAFF_PRINCIPAL]).toBeUndefined();
  });

  it('con la transición apagada responde 401 sin verificar el JWT propio', async () => {
    mockConfig.adminAuth.legacyStaffTokens = false;
    const req = request();
    asOwnUser(req, ['admin:all']);

    await expect(
      guard.canActivate(contextFor(AdminStub, 'list', req)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(ownCanActivate).not.toHaveBeenCalled();
  });
});
