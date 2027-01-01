import { PERMISSIONS } from '@common/enum/permissions.enum';

function flatten(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(flatten);
  }
  return [];
}

/** La contraseña propia es un acto de cualquier usuario: tener ese permiso no convierte en staff. */
const OWN_ACCOUNT_PERMISSIONS = new Set(flatten(PERMISSIONS.USER.PASSWORD));

export const STAFF_PERMISSIONS: ReadonlySet<string> = new Set(
  flatten(PERMISSIONS).filter((code) => !OWN_ACCOUNT_PERMISSIONS.has(code)),
);

export function hasStaffPermission(permissions: string[] | undefined): boolean {
  return (permissions ?? []).some((code) => STAFF_PERMISSIONS.has(code));
}
