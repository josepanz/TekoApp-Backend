import { NextFunction, Request, Response } from 'express';

/**
 * La API no usa funciones del navegador: todas quedan negadas. Helmet no envía esta cabecera.
 * La página fake de checkout (solo e2e/local) tampoco las necesita.
 */
export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), payment=()';

export function permissionsPolicyMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
  next();
}
