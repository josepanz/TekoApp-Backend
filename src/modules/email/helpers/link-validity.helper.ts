const UNIT_NAMES: Record<string, [string, string]> = {
  s: ['segundo', 'segundos'],
  m: ['minuto', 'minutos'],
  h: ['hora', 'horas'],
  d: ['día', 'días'],
};

/**
 * Convierte el TTL de un link (`30m`, `24h`, `7d`; sin unidad son segundos, igual que en
 * `LinkTokenService`) a texto en español. Devuelve `undefined` si el formato no es válido.
 */
export function formatLinkValidity(ttl: string): string | undefined {
  const match = /^([1-9]\d*)([smhd])?$/.exec(ttl.trim());
  if (!match) return undefined;

  const amount = Number(match[1]);
  const [singular, plural] = UNIT_NAMES[match[2] ?? 's'];
  return `${amount} ${amount === 1 ? singular : plural}`;
}
