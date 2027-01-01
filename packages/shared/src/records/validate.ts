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
    case 'choice': {
      const values = optionValues(field);
      if (typeof value !== 'string' || !values.includes(value)) {
        return `expected one of ${quoteList(values)}, got ${describeValue(value)}`;
      }
      return undefined;
    }
    case 'multi_choice': {
      const values = optionValues(field);
      if (!Array.isArray(value)) {
        return `expected an array of option values, got ${describeValue(value)}`;
      }
      const wrong = value.find((item) => typeof item !== 'string' || !values.includes(item));
      if (wrong !== undefined) {
        return `expected each value to be one of ${quoteList(values)}, got ${describeValue(wrong)}`;
      }
      const repeated = value.find((item, index) => value.indexOf(item) !== index);
      if (repeated !== undefined) return `contains "${repeated}" more than once`;
      return undefined;
    }
  }
}

const optionValues = (field: FieldSchema) => (field.options ?? []).map((option) => option.value);

/** The value a field has when nothing is sent: unchecked, nothing chosen, or `null`. */
function emptyValue(field: FieldSchema): FieldValue {
  if (field.type === 'boolean') return false;
  if (field.type === 'multi_choice') return [];
  return null;
}

/** A checked value as stored: a multiple choice keeps its values in the options' order. */
function storedValue(field: FieldSchema, value: FieldValue): FieldValue {
  if (field.type === 'multi_choice' && Array.isArray(value)) {
    return optionValues(field).filter((option) => value.includes(option));
  }
  return value;
}

/**
 * True when a field has no value: `null`, blank text, an unchecked checkbox
 * (`false`) or a multiple choice with nothing chosen. A required field must
 * not be empty.
 */
function isEmpty(field: FieldSchema, value: FieldValue): boolean {
  if (value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (field.type === 'text') return typeof value === 'string' && value.trim() === '';
  if (field.type === 'boolean') return value === false;
  return false;
}

/** The message for a required field left empty. */
function requiredMessage(field: FieldSchema, value: FieldValue): string {
  if (field.type === 'boolean') return 'must be true';
  if (field.type === 'multi_choice') return 'must have at least one option chosen';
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
 * A stored record's values as the API returns them. A checkbox and a multiple
 * choice are never `null`: in rows stored before the field was added, they
 * read as `false` and `[]`.
 */
export function readRecord<T extends Record<string, FieldValue>>(
  schema: ObjectSchema,
  record: T,
): T {
  const read: Record<string, FieldValue> = { ...record };
  for (const field of schema.fields) {
    if (read[field.name] == null && field.type !== 'choice') {
      const empty = emptyValue(field);
      if (empty !== null) read[field.name] = empty;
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
    // A checkbox or a multiple choice is never null: left out or null, it is
    // unchecked (false) or has nothing chosen ([]).
    const value = sent ?? emptyValue(field);

    if (value !== null) {
      const message = checkValue(field, value);
      if (message !== undefined) {
        issues.push({ path: field.name, message });
        continue;
      }
    }

    const checked = storedValue(field, value as FieldValue);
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
