/** Small building blocks to check data that arrives from other devices before using it. */
export type Check<T> = (value: unknown) => value is T;

export type Shape<T> = { [K in keyof T]-?: Check<T[K]> };

export const isString: Check<string> = (v): v is string => typeof v === 'string' && v.length <= 200;
export const isBoolean: Check<boolean> = (v): v is boolean => typeof v === 'boolean';
export const isNumber: Check<number> = (v): v is number => Number.isFinite(v);

export function isOneOf<const T extends readonly unknown[]>(...options: T): Check<T[number]> {
  return (v): v is T[number] => options.includes(v);
}

export function isIndex(size: number): Check<number> {
  return (v): v is number => Number.isInteger(v) && Number(v) >= 0 && Number(v) < size;
}

export function isNullOr<T>(check: Check<T>): Check<T | null> {
  return (v): v is T | null => v === null || check(v);
}

export function isListOf<T>(check: Check<T>, maxLength: number): Check<T[]> {
  return (v): v is T[] => Array.isArray(v) && v.length <= maxLength && v.every(check);
}

export function isObject<T extends object>(shape: Shape<T>): Check<T> {
  const checks = Object.entries<Check<unknown>>(shape);
  return (v): v is T =>
    isRecord(v) && checks.every(([key, check]) => Object.hasOwn(v, key) && check(v[key]));
}

/** Checks a union of objects that differ by one field, such as `t` or `kind`. */
export function isTagged<Tag extends string, T extends Record<Tag, string>>(
  tag: Tag,
  shapes: { [K in T[Tag]]: Shape<Omit<Extract<T, Record<Tag, K>>, Tag>> },
): Check<T> {
  const checks = new Map(
    Object.entries(shapes).map(([key, shape]) => [key, isObject(shape as Shape<object>)]),
  );
  return (v): v is T => isRecord(v) && (checks.get(String(v[tag]))?.(v) ?? false);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
