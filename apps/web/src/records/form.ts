// What the record form holds while it is being filled in, and how it is
// checked before saving (ADR-0065): the inputs are read into record values,
// then the record rules run (the shared validator, the same as the API's),
// then the form rules.

import {
  type FieldSchema,
  type FieldValue,
  type ObjectSchema,
  type RecordContext,
  type RecordValues,
  type SchemaIssue,
  validateRecord,
} from '@kaashi/shared';

/**
 * An input's state: text for text boxes and dropdowns, true or false for a
 * checkbox, the chosen option values for a multiple choice.
 */
export type InputValue = string | boolean | string[];

/** Every field's input state, keyed by field name. */
export type FormDraft = Record<string, InputValue>;

/** The input state for a stored value: empty values become empty inputs. */
export function toInput(field: FieldSchema, value: FieldValue | undefined): InputValue {
  if (field.type === 'boolean') return value === true;
  if (field.type === 'multi_choice') return Array.isArray(value) ? value : [];
  return value === null || value === undefined ? '' : String(value);
}

/** The form's starting state: a stored record's values, or empty inputs for a new one. */
export function draftOf(schema: ObjectSchema, values?: RecordValues): FormDraft {
  return Object.fromEntries(
    schema.fields.map((field) => [field.name, toInput(field, values?.[field.name])]),
  );
}

// A number as people type it: 12, -3, 12.5, .5 or 1e3. Commas are not accepted.
const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;

/** Reads one input into a record value, or a message when it can't be read. */
function readInput(
  field: FieldSchema,
  input: InputValue,
): { value: FieldValue } | { message: string } {
  if (field.type === 'boolean') return { value: input === true };
  if (field.type === 'multi_choice') return { value: Array.isArray(input) ? input : [] };
  const text = typeof input === 'string' ? input : '';
  if (field.type === 'number') {
    const trimmed = text.trim();
    if (trimmed === '') return { value: null };
    const number = Number(trimmed);
    return NUMBER.test(trimmed) && Number.isFinite(number)
      ? { value: number }
      : { message: 'Enter a number, such as 12 or 12.5' };
  }
  // Text, dates and choices: an empty input is no value. Text is kept as typed.
  return { value: text === '' ? null : text };
}

/**
 * A check that only this form makes, on top of the record rules: it receives
 * the values the record rules accepted and returns problems by field name.
 */
export type FormRule = (schema: ObjectSchema, values: RecordValues) => SchemaIssue[];

/** The form's own rules. None yet: every rule so far applies however a record is saved. */
export const FORM_RULES: readonly FormRule[] = [];

export type FormCheck = { ok: true; values: RecordValues } | { ok: false; issues: SchemaIssue[] };

/** Checks a filled-in form: inputs first, then the record rules, then the form rules. */
export function checkForm(
  schema: ObjectSchema,
  draft: FormDraft,
  context: RecordContext = {},
  rules: readonly FormRule[] = FORM_RULES,
): FormCheck {
  const issues: SchemaIssue[] = [];
  const values: RecordValues = {};
  for (const field of schema.fields) {
    const read = readInput(field, draft[field.name] ?? toInput(field, null));
    if ('message' in read) {
      issues.push({ path: field.name, message: read.message });
    } else {
      values[field.name] = read.value;
    }
  }

  // Fields that could not be read are left out, so the record rules don't
  // report them a second time.
  const unreadable = new Set(issues.map((issue) => issue.path));
  const record = validateRecord(schema, values, context);
  if (!record.ok) {
    issues.push(...record.issues.filter((issue) => !unreadable.has(issue.path)));
  }
  if (issues.length > 0 || !record.ok) {
    return { ok: false, issues };
  }

  const ruleIssues = rules.flatMap((rule) => rule(schema, record.values));
  return ruleIssues.length > 0 ? { ok: false, issues: ruleIssues } : record;
}
