import { describeValue, isJsonObject, unknownPropertiesMessage } from '../messages.js';
import type { FieldSchema, ObjectSchema } from '../schema/format.js';
import type { SchemaIssue } from '../schema/validate.js';
import { type FieldValue, type RecordValues, SYSTEM_FIELD_NAMES } from './record.js';

export type RecordValidationResult =
  | { ok: true; values: RecordValues }
  | { ok: false; issues: SchemaIssue[] };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a `YYYY-MM-DD` string that names a real calendar date. */
export function isCalendarDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC maps years 0–99 to 1900–1999, so set the year explicitly.
  date.setUTCFullYear(year);
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Checks one present, non-null value. Returns an error message, or nothing when valid. */
function checkValue(field: FieldSchema, value: unknown): string | undefined {
  switch (field.type) {
    case 'text':
      if (typeof value !== 'string') return `expected a string, got ${describeValue(value)}`;
      if (field.required && value.trim() === '') return 'must not be empty';
      return undefined;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `expected a number, got ${describeValue(value)}`;
      }
      return undefined;
    case 'boolean':
      if (typeof value !== 'boolean') return `expected true or false, got ${describeValue(value)}`;
      return undefined;
    case 'date':
      if (typeof value !== 'string' || !isCalendarDate(value)) {
        return `expected a date as YYYY-MM-DD, got ${describeValue(value)}`;
      }
      return undefined;
  }
}

/**
 * Validates a record sent by a client (the parsed JSON body of a create or
 * replace) against an object schema. Returns every schema field's value, in
 * schema order, with missing optional fields set to `null`.
 *
 * System fields (`id`, `created_at`, `updated_at`) in the body are ignored, so
 * a record read from the API can be sent back unchanged. Any other property
 * the schema does not define is an error. Reports every problem found.
 */
export function validateRecord(schema: ObjectSchema, body: unknown): RecordValidationResult {
  if (!isJsonObject(body)) {
    return {
      ok: false,
      issues: [{ path: '', message: `expected a JSON object, got ${describeValue(body)}` }],
    };
  }

  const issues: SchemaIssue[] = [];
  const values: RecordValues = {};

  const known = new Set<string>([
    ...SYSTEM_FIELD_NAMES,
    ...schema.fields.map((field) => field.name),
  ]);
  const unknown = Object.keys(body).filter((key) => !known.has(key));
  if (unknown.length > 0) {
    issues.push({ path: '', message: unknownPropertiesMessage(unknown) });
  }

  for (const field of schema.fields) {
    const value = Object.hasOwn(body, field.name) ? body[field.name] : undefined;

    if (value === undefined || value === null) {
      if (field.required) issues.push({ path: field.name, message: 'is required' });
      values[field.name] = null;
      continue;
    }

    const message = checkValue(field, value);
    if (message === undefined) {
      values[field.name] = value as FieldValue;
    } else {
      issues.push({ path: field.name, message });
    }
  }

  return issues.length > 0 ? { ok: false, issues } : { ok: true, values };
}
