// Helpers for writing validation messages in one consistent style.

/** Describes a parsed JSON value for an error message, such as `the string "x"`. */
export function describeValue(value: unknown): string {
  if (value === undefined) return 'nothing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  switch (typeof value) {
    case 'string':
      return `the string ${JSON.stringify(value)}`;
    case 'number':
      return `the number ${value}`;
    case 'boolean':
      return `${value}`;
    case 'object':
      return 'an object';
    default:
      return typeof value;
  }
}

/** Quotes and joins names: `"a", "b"`. */
export function quoteList(values: readonly string[]): string {
  return values.map((value) => `"${value}"`).join(', ');
}

/** `unknown property "x"` or `unknown properties "x", "y"`. */
export function unknownPropertiesMessage(keys: readonly string[]): string {
  const noun = keys.length === 1 ? 'property' : 'properties';
  return `unknown ${noun} ${quoteList(keys)}`;
}

/** True for a plain JSON object (not null and not an array). */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
