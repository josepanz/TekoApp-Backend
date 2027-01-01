import { ExecutionContext } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';

const ADMIN_SEGMENT = 'admin';

function toPaths(metadata: unknown): string[] {
  if (Array.isArray(metadata)) return metadata as string[];
  return [typeof metadata === 'string' ? metadata : ''];
}

export function isAdminPath(
  controllerPath: string,
  methodPath: string,
): boolean {
  const [first] = `${controllerPath}/${methodPath}`
    .split('/')
    .filter((segment) => segment.length > 0);
  return first?.toLowerCase() === ADMIN_SEGMENT;
}

/**
 * `true` si el handler está bajo `admin/`. Se decide por la ruta DECLARADA (controller + método) y no
 * por la URL recibida: Express no distingue mayúsculas ni barras finales, los metadatos sí son fijos.
 */
export function isAdminRoute(context: ExecutionContext): boolean {
  if (context.getType() !== 'http') return false;
  const handler = context.getHandler();

  return toPaths(Reflect.getMetadata(PATH_METADATA, context.getClass())).some(
    (controllerPath) =>
      toPaths(Reflect.getMetadata(PATH_METADATA, handler)).some((methodPath) =>
        isAdminPath(controllerPath, methodPath),
      ),
  );
}
