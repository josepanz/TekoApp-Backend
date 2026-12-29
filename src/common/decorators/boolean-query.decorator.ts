import { Transform } from 'class-transformer';

const VALUES: Record<string, boolean> = {
  true: true,
  '1': true,
  false: false,
  '0': false,
};

/**
 * Booleano recibido por query string: `true|1` y `false|0`; cualquier otro valor queda como llegó
 * para que `@IsBoolean()` lo rechace. Lee el valor crudo (`obj[key]`) porque la conversión implícita
 * (`Boolean('false') === true`) ya alteró `value`.
 */
export function BooleanQuery(): PropertyDecorator {
  return Transform(({ obj, key }) => {
    const raw = (obj as Record<string, unknown>)[key];
    return typeof raw === 'string' ? (VALUES[raw] ?? raw) : raw;
  });
}
