import { describeValue, isJsonObject, quoteList, unknownPropertiesMessage } from '../messages.js';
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
    case 'enum': {
      const values = (field.options ?? []).map((option) => option.value);
      if (typeof value !== 'string' || !values.includes(value)) {
        return `expected one of ${quoteList(values)}, got ${describeValue(value)}`;
      }
      return undefined;
    }
  }
}

/**
 * True when a field has no value: `null`, blank text, or an unchecked
 * checkbox (`false`). A required field must not be empty.
 */
function isEmpty(field: FieldSchema, value: FieldValue): boolean {
  if (value === null) return true;
  if (field.type === 'text') return typeof value === 'string' && value.trim() === '';
  if (field.type === 'boolean') return value === false;
  return false;
}

/** The message for a required field left empty. */
function requiredMessage(field: FieldSchema, value: FieldValue): string {
  if (field.type === 'boolean') return 'must be true';
  if (value !== null) return 'must not be empty';
  return 'is required';
}

/**
 * Whether a required field may be saved empty. This is the one place that
 * decides it (ADR-0065), for the API and the web app alike.
 *
 * The rule is strict: a required field must have a value on every save. When
 * a record is replaced, `existing` holds its stored value, so a lenient rule
 * (a field that was already empty may stay empty) would only change this
 * function.
 */
function mayLeaveRequiredEmpty(_field: FieldSchema, _existing: FieldValue | undefined): boolean {
  return false;
}

/** What the record is checked for. */
export interface RecordContext {
  /** The stored values, when an existing record is being replaced. */
  existing?: RecordValues;
}

/**
 * A stored record's values as the API returns them: a checkbox (`boolean`)
 * is never empty, so `null`, as in rows stored before the field was added,
 * reads as `false`.
 */
export function readRecord<T extends Record<string, FieldValue>>(
  schema: ObjectSchema,
  record: T,
): T {
  const read: Record<string, FieldValue> = { ...record };
  for (const field of schema.fields) {
    if (field.type === 'boolean' && read[field.name] == null) {
      read[field.name] = false;
    }
  }
  return read as T;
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
export function validateRecord(
  schema: ObjectSchema,
  body: unknown,
  context: RecordContext = {},
): RecordValidationResult {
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
    const sent = Object.hasOwn(body, field.name) ? body[field.name] : undefined;
    // A checkbox is never empty: left out or null, it is unchecked.
    const value = sent ?? (field.type === 'boolean' ? false : null);

    if (value !== null) {
      const message = checkValue(field, value);
      if (message !== undefined) {
        issues.push({ path: field.name, message });
        continue;
      }
    }

    const checked = value as FieldValue;
    if (
      field.required &&
      isEmpty(field, checked) &&
      !mayLeaveRequiredEmpty(field, context.existing?.[field.name])
    ) {
      issues.push({ path: field.name, message: requiredMessage(field, checked) });
      continue;
    }
    values[field.name] = checked;
  }

  return issues.length > 0 ? { ok: false, issues } : { ok: true, values };
}
