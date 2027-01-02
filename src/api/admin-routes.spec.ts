/**
 * Suite: las rutas de staff viven bajo /admin (ver openspec/decisions.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: solo metadata de decoradores, sin mocks ni arranque de la app
 */
import { readdirSync } from 'fs';
import { join, resolve } from 'path';
import { RequestMethod, Type } from '@nestjs/common';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';

interface Route {
  route: string;
  handler: string;
  hasPermissions: boolean;
}

const controllerFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });

const isController = (value: unknown): value is Type<object> =>
  typeof value === 'function' &&
  Reflect.getMetadata('path', value) !== undefined;

const routesOf = (controller: Type<object>): Route[] => {
  const base = Reflect.getMetadata('path', controller) as string;
  const classPermissions = Reflect.hasMetadata(PERMISSIONS_KEY, controller);
  const prototype = controller.prototype as Record<string, object>;

  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler = prototype[name];
    const method = Reflect.getMetadata('method', handler) as
      RequestMethod | undefined;
    if (method === undefined) return [];
    const path = [base, Reflect.getMetadata('path', handler) as string]
      .flatMap((segment) => segment.split('/'))
      .filter(Boolean)
      .join('/');
    return [
      {
        route: `${RequestMethod[method]} /${path}`,
        handler: `${controller.name}.${name}`,
        hasPermissions:
          classPermissions || Reflect.hasMetadata(PERMISSIONS_KEY, handler),
      },
    ];
  });
};

const loadRoutes = (): Route[] =>
  ['.', '../modules']
    .flatMap((dir) => controllerFiles(resolve(__dirname, dir)))
    .flatMap((file) =>
      Object.values(jest.requireActual<Record<string, unknown>>(file)).filter(
        isController,
      ),
    )
    .flatMap(routesOf);

const STAFF_ROUTES = [
  'GET /admin/analytics/dashboard',
  'GET /admin/analytics/categories',
  'POST /admin/categories',
  'GET /admin/categories/all',
  'PATCH /admin/categories/:referenceId',
  'PATCH /admin/categories/:referenceId/status',
  'PATCH /admin/categories/:referenceId/toggle-visibility',
  'DELETE /admin/categories/:referenceId',
  'POST /admin/material-catalog',
  'PATCH /admin/material-catalog/:referenceId',
  'GET /admin/payments',
  'GET /admin/payments/summary',
  'GET /admin/payments/trends',
  'POST /admin/payments/:id/refund',
  'POST /admin/professional-document-types',
  'PATCH /admin/professional-document-types/:referenceId',
  'GET /admin/professionals',
  'GET /admin/professionals/:referenceId/status-history',
  'POST /admin/professionals/:referenceId/verify',
  'POST /admin/professionals/:referenceId/suspend',
  'POST /admin/professionals/:referenceId/reactivate',
  'POST /admin/promotions',
  'GET /admin/promotions/stats',
  'PUT /admin/promotions/:id',
  'DELETE /admin/promotions/:id',
  'GET /admin/ratings',
  'POST /admin/roles',
  'GET /admin/roles',
  'GET /admin/roles/:referenceId',
  'PUT /admin/roles/:referenceId',
  'POST /admin/users/:userReferenceId/roles',
  'GET /admin/users/:userReferenceId/roles',
  'POST /admin/users/:userReferenceId/permissions',
  'GET /admin/users',
  'GET /admin/users/reference/:referenceId/edit-context',
  'PUT /admin/users/reference/:referenceId/edit-context',
  'GET /admin/users/reference/:referenceId',
  'PUT /admin/users/reference/:referenceId',
  'DELETE /admin/users/reference/:referenceId',
  'PATCH /admin/users/reference/:referenceId/block',
  'PATCH /admin/users/reference/:referenceId/unblock',
  'GET /admin/healthcheck/details',
];

const USER_ROUTES = [
  'GET /categories',
  'GET /categories/:referenceId',
  'GET /material-catalog',
  'GET /payments/me',
  'GET /payments/methods',
  'GET /payments/:id',
  'GET /professional-document-types',
  'GET /professionals/reference/:referenceId',
  'GET /promotions',
  'GET /promotions/active',
  'GET /promotions/:id',
  'POST /ratings',
  'GET /healthcheck',
];

/** Rutas de staff cuyo path sin /admin es otra ruta de usuario (no un alias viejo). */
const OWN_USER_ROUTE = ['GET /admin/professionals'];

/** Contraseña propia del usuario: es una ruta de usuario, no de staff. */
const PERMISSION_EXCEPTIONS = ['PUT /auth/change-password'];

describe('Rutas de staff bajo /admin', () => {
  let routes: Route[];
  let paths: string[];

  beforeAll(() => {
    routes = loadRoutes();
    paths = routes.map(({ route }) => route);
  });

  it.each(STAFF_ROUTES)('debe exponer %s exigiendo permisos', (expected) => {
    // Act
    const matches = routes.filter(({ route }) => route === expected);

    // Assert
    expect(matches).toHaveLength(1);
    expect(matches[0].hasPermissions).toBe(true);
  });

  it.each(STAFF_ROUTES.filter((route) => !OWN_USER_ROUTE.includes(route)))(
    'no debe conservar el alias anterior de %s',
    (route) => {
      // Act
      const previous = route.replace(' /admin/', ' /');

      // Assert
      expect(paths).not.toContain(previous);
    },
  );

  it.each(USER_ROUTES)('debe mantener %s fuera de /admin', (route) => {
    // Assert
    expect(paths).toContain(route);
  });

  it('no debe exigir permisos de staff en ninguna ruta fuera de /admin', () => {
    // Act
    const outside = routes
      .filter(({ hasPermissions }) => hasPermissions)
      .map(({ route }) => route)
      .filter((route) => !route.includes(' /admin/'))
      .filter((route) => !PERMISSION_EXCEPTIONS.includes(route));

    // Assert
    expect(outside).toEqual([]);
  });
});
