/**
 * Emisor y audiencia de los JWT propios (sesión y links de un solo uso). No confundir con los
 * tokens de guardian (`GUARDIAN_ISSUER` / `GUARDIAN_API_AUDIENCE`).
 */
export const JWT_ISSUER = 'urn:tekoapp:backend';
export const JWT_AUDIENCE = 'urn:tekoapp:session';
