/**
 * Suite: guards de autorización de roles y asignación de permisos (regresión de seguridad)
 * Casos: CP-BE-AUTH-041..043 (ver test/qa/casos/CP-AUTH.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: solo metadata de decoradores, sin mocks
 * Trazabilidad: DEF-BE-067 (roles y asignación de permisos sin PermissionsGuard)
 */
import { JwtAuthGuard, PermissionsGuard } from '@modules/auth/guards';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';

import { AdminRolesApiController } from './admin-roles-api.controller';
import { AdminUsersRolesApiController } from './admin-users-roles-api.controller';

type Ctor = new (...args: never[]) => object;

const guardsOf = (controller: Ctor): unknown[] =>
  (Reflect.getMetadata('__guards__', controller) as unknown[]) ?? [];

const handlerFn = (controller: Ctor, name: string): object =>
  (controller.prototype as Record<string, object>)[name];

const handlersOf = (controller: Ctor): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter(
    (name) => name !== 'constructor',
  );

describe.each([
  ['AdminRolesApiController', AdminRolesApiController],
  ['AdminUsersRolesApiController', AdminUsersRolesApiController],
])('%s', (_name, controller) => {
  it('debe declarar JwtAuthGuard y PermissionsGuard a nivel de clase', () => {
    // Arrange & Act
    const guards = guardsOf(controller);

    // Assert
    expect(guards).toContain(JwtAuthGuard);
    expect(guards).toContain(PermissionsGuard);
  });

  it('debe exigir @Permissions en cada handler (el guard no hace nada sin metadata)', () => {
    // Arrange & Act
    const sinPermisos = handlersOf(controller).filter(
      (handler) =>
        !Reflect.getMetadata(PERMISSIONS_KEY, handlerFn(controller, handler)),
    );

    // Assert
    expect(sinPermisos).toEqual([]);
  });
});
