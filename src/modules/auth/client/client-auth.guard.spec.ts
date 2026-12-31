/**
 * Suite: ClientAuthGuard y sus decoradores.
 * Casos: CP-BE-M2M-012 (ver test/qa/casos/CP-M2M.md)
 * Tipo: unitaria   Prioridad: P0
 */
import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AllowPublicClient } from './allow-public-client.decorator';
import { CLIENT_SCOPES } from './client-auth.constants';
import { ClientAuthGuard } from './client-auth.guard';
import { JwksUnavailableError } from './jwks-key-resolver';
import { RequireClientScope } from './require-client-scope.decorator';

const mockVerify = jest.fn();
const config = { clientAuth: { publicClientIds: ['tekoapp-mobile'] } };

class Routes {
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  open(): void {}

  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  confidentialOnly(): void {}

  undeclared(): void {}
}

describe('ClientAuthGuard', () => {
  const guard = new ClientAuthGuard(
    new Reflector(),
    { verify: mockVerify } as never,
    config as never,
  );
  const principal = {
    id: 'cl_bff',
    kind: 'confidential',
    scopes: [CLIENT_SCOPES.AUTH_PUBLIC],
  };

  const run = async (
    headers: Record<string, string>,
    route: keyof Routes = 'open',
  ) => {
    const request: { headers: Record<string, string>; apiClient?: unknown } = {
      headers,
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      // Solo se usa como portador de metadatos; nunca se invoca.
      getHandler: () =>
        Object.getOwnPropertyDescriptor(Routes.prototype, route)
          ?.value as () => void,
      getClass: () => Routes,
    } as unknown as ExecutionContext;
    await guard.canActivate(context);
    return request.apiClient;
  };

  afterEach(() => jest.clearAllMocks());

  const rejection = (errorCode: string) => ({ response: { errorCode } });

  it('debe adjuntar el cliente confidencial de un token con el scope de la ruta', async () => {
    mockVerify.mockResolvedValue(principal);

    await expect(run({ authorization: 'Bearer abc' })).resolves.toEqual(
      principal,
    );
    expect(mockVerify).toHaveBeenCalledWith('abc');
  });

  it('debe responder 403 si el token no trae el scope', async () => {
    mockVerify.mockResolvedValue({ ...principal, scopes: [] });

    await expect(run({ authorization: 'Bearer abc' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(run({ authorization: 'Bearer abc' })).rejects.toMatchObject(
      rejection('CLIENT_SCOPE_MISSING'),
    );
  });

  it('debe fallar cerrado en una ruta sin scope declarado', async () => {
    mockVerify.mockResolvedValue(principal);

    await expect(
      run({ authorization: 'Bearer abc' }, 'undeclared'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe responder 401 ante un token inválido, sin caer al modo público', async () => {
    mockVerify.mockRejectedValue(new Error('firma'));

    await expect(
      run({ authorization: 'Bearer abc', 'x-client-id': 'tekoapp-mobile' }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(run({ authorization: 'Bearer abc' })).rejects.toMatchObject(
      rejection('CLIENT_UNAUTHORIZED'),
    );
  });

  it('debe responder 503 si no hay claves para verificar', async () => {
    mockVerify.mockRejectedValue(new JwksUnavailableError());

    await expect(run({ authorization: 'Bearer abc' })).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(run({ authorization: 'Bearer abc' })).rejects.toMatchObject(
      rejection('CLIENT_AUTH_UNAVAILABLE'),
    );
  });

  it('debe rechazar Basic', async () => {
    await expect(run({ authorization: 'Basic abc' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('debe identificar a un cliente público de la lista', async () => {
    await expect(run({ 'x-client-id': 'tekoapp-mobile' })).resolves.toEqual({
      id: 'tekoapp-mobile',
      kind: 'public',
      scopes: [],
    });
  });

  it.each<[string, Record<string, string>, keyof Routes]>([
    ['sin identificación', {}, 'open'],
    ['con un id fuera de la lista', { 'x-client-id': 'otro' }, 'open'],
    [
      'en una ruta que no admite clientes públicos',
      { 'x-client-id': 'tekoapp-mobile' },
      'confidentialOnly',
    ],
  ])('debe responder 401 %s', async (_case, headers, route) => {
    await expect(run(headers, route)).rejects.toThrow(UnauthorizedException);
    await expect(run(headers, route)).rejects.toMatchObject(
      rejection('CLIENT_UNAUTHORIZED'),
    );
  });
});
