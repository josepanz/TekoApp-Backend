/**
 * Suite: ninguna ruta `/admin/*` declarada en `src/api` queda sin autenticar.
 * Casos: CP-BE-ADM-010 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: recorre los `*.controller.ts` del repo; no levanta la app.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { readdirSync } from 'fs';
import { join, resolve } from 'path';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { AdminAuthGuard } from './admin-auth.guard';
import { isAdminRoute } from './admin-route.helper';

type Controller = (new (...args: unknown[]) => object) & {
  prototype: Record<string, object>;
};

const API_DIR = resolve(__dirname, '..', '..', '..', 'api');

function controllerFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });
}

function routes(): Array<{ controller: Controller; handler: string }> {
  return controllerFiles(API_DIR).flatMap((file) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const exported = Object.values(require(file) as Record<string, unknown>);
    return exported
      .filter(
        (value): value is Controller =>
          typeof value === 'function' &&
          Reflect.getMetadata(PATH_METADATA, value) !== undefined,
      )
      .flatMap((controller) =>
        Object.getOwnPropertyNames(controller.prototype)
          .filter(
            (name) =>
              name !== 'constructor' &&
              Reflect.getMetadata(
                METHOD_METADATA,
                controller.prototype[name],
              ) !== undefined,
          )
          .map((handler) => ({ controller, handler })),
      );
  });
}

function anonymousContext(
  controller: Controller,
  handler: string,
): ExecutionContext {
  return {
    getType: () => 'http',
    getClass: () => controller,
    getHandler: () => controller.prototype[handler] as () => void,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as unknown as ExecutionContext;
}

describe('Rutas /admin/*', () => {
  const adminRoutes = routes().filter(({ controller, handler }) =>
    isAdminRoute(anonymousContext(controller, handler)),
  );

  it('descubre las rutas admin declaradas en la clase y en el método', () => {
    const names = adminRoutes.map((r) => r.controller.name);

    expect(names).toEqual(
      expect.arrayContaining([
        'AdminDisputesController',
        'AdminProfessionalDocumentsController',
        'AdminProfessionalPortfolioController',
      ]),
    );
    expect(adminRoutes.length).toBeGreaterThan(20);
  });

  it('todas responden 401 sin token, en el guard global y en JwtAuthGuard', async () => {
    const global = new AdminAuthGuard(
      { adminAuth: { legacyStaffTokens: true } } as never,
      { claimsToBeIssuer: () => false } as never,
      {} as never,
    );
    const route = new JwtAuthGuard();

    for (const { controller, handler } of adminRoutes) {
      const context = anonymousContext(controller, handler);
      await expect(global.canActivate(context)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(() => route.canActivate(context)).toThrow(UnauthorizedException);
    }
  });
});
