import { describe, expect, it } from 'vitest';
import {
  isCalendarDate,
  type ObjectSchema,
  readRecord,
  type SchemaIssue,
  validateObjectSchema,
  validateRecord,
} from '../src/index.js';

function schemaOf(data: unknown): ObjectSchema {
  const result = validateObjectSchema(data);
  if (!result.ok) throw new Error('invalid test schema');
  return result.schema;
}

const vendor = schemaOf({
  formatVersion: 1,
  name: 'vendor',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'contact_email', type: 'text' },
    { name: 'rating', type: 'number' },
    { name: 'is_active', type: 'boolean' },
    { name: 'since', type: 'date' },
  ],
});

function issuesOf(body: unknown, schema: ObjectSchema = vendor): SchemaIssue[] {
  const result = validateRecord(schema, body);
  if (result.ok) throw new Error('expected the record to be invalid');
  return result.issues;
}

describe('validateRecord: valid records', () => {
  it('returns every field in schema order, with missing optional fields as null', () => {
    const result = validateRecord(vendor, { is_active: true, name: 'Acme' });

    expect(result).toEqual({
      ok: true,
      values: { name: 'Acme', contact_email: null, rating: null, is_active: true, since: null },
    });
    expect(result.ok && Object.keys(result.values)).toEqual([
      'name',
      'contact_email',
      'rating',
      'is_active',
      'since',
    ]);
  });

  it('accepts a value of every type and keeps values as sent', () => {
    const values = {
      name: '  Acme  ',
      contact_email: 'sales@acme.example',
      rating: -4.5,
      is_active: false,
      since: '2024-02-29',
    };

    expect(validateRecord(vendor, values)).toEqual({ ok: true, values });
  });

  it('accepts null for optional fields and an empty string for optional text', () => {
    const result = validateRecord(vendor, {
      name: 'Acme',
      is_active: true,
      contact_email: '',
      rating: null,
    });

    expect(result.ok && result.values).toMatchObject({ contact_email: '', rating: null });
  });

  it('ignores system fields in the body', () => {
    const result = validateRecord(vendor, {
      id: 'anything',
      created_at: 'x',
      updated_at: 42,
      name: 'Acme',
      is_active: true,
    });

    expect(result.ok && result.values).not.toHaveProperty('id');
    expect(result.ok && result.values).not.toHaveProperty('created_at');
  });
});

describe('validateRecord: invalid records', () => {
  it.each([
    [null, 'null'],
    [[1], 'an array'],
    ['Acme', 'the string "Acme"'],
    [undefined, 'nothing'],
  ])('rejects the body %j', (body, description) => {
    expect(issuesOf(body)).toEqual([
      { path: '', message: `expected a JSON object, got ${description}` },
    ]);
  });

  it('reports missing and null required fields', () => {
    expect(issuesOf({ name: null })).toEqual([{ path: 'name', message: 'is required' }]);
    expect(issuesOf({})).toEqual([{ path: 'name', message: 'is required' }]);
  });

  it('rejects blank required text', () => {
    expect(issuesOf({ name: '   ', is_active: true })).toEqual([
      { path: 'name', message: 'must not be empty' },
    ]);
  });

  it('rejects values of the wrong type', () => {
    expect(issuesOf({ name: 42, rating: '4.5', is_active: 'yes', since: 20240101 })).toEqual([
      { path: 'name', message: 'expected a string, got the number 42' },
      { path: 'rating', message: 'expected a number, got the string "4.5"' },
      { path: 'is_active', message: 'expected true or false, got the string "yes"' },
      { path: 'since', message: 'expected a date as YYYY-MM-DD, got the number 20240101' },
    ]);
  });

  it.each(['2026-02-30', '2026-13-01', '2025-02-29', '2026-1-5', '2026-01-05T00:00:00Z', ''])(
    'rejects the date %j',
    (since) => {
      expect(issuesOf({ name: 'Acme', is_active: true, since })).toEqual([
        {
          path: 'since',
          message: `expected a date as YYYY-MM-DD, got the string ${JSON.stringify(since)}`,
        },
      ]);
    },
  );

  it('rejects unknown properties', () => {
    expect(issuesOf({ name: 'Acme', is_active: true, nmae: 'x', notes: 'y' })).toEqual([
      { path: '', message: 'unknown properties "nmae", "notes"' },
    ]);
  });

  it('reports every problem at once', () => {
    expect(issuesOf({ extra: 1, rating: true }).map((issue) => issue.path)).toEqual([
      '',
      'name',
      'rating',
    ]);
  });
});

describe('isCalendarDate', () => {
  it.each(['2024-02-29', '2026-12-31', '0001-01-01', '0099-06-15'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each(['2023-02-29', '2026-04-31', '2026-00-10', '2026-01-00', '26-01-01'])(
    'rejects %s',
    (value) => {
      expect(isCalendarDate(value)).toBe(false);
    },
  );
});

describe('validateRecord: checkboxes (boolean)', () => {
  const terms = schemaOf({
    formatVersion: 1,
    name: 'request',
    fields: [
      { name: 'title', type: 'text' },
      { name: 'urgent', type: 'boolean' },
      { name: 'terms_accepted', type: 'boolean', required: true },
    ],
  });

  it('stores an unchecked optional checkbox as false, never null', () => {
    for (const urgent of [undefined, null, false]) {
      const result = validateRecord(terms, { urgent, terms_accepted: true });
      expect(result.ok && result.values.urgent).toBe(false);
    }
  });

  it('requires a required checkbox to be checked', () => {
    expect(issuesOf({ terms_accepted: false }, terms)).toEqual([
      { path: 'terms_accepted', message: 'must be true' },
    ]);
    expect(issuesOf({}, terms)).toEqual([{ path: 'terms_accepted', message: 'must be true' }]);
    expect(validateRecord(terms, { terms_accepted: true }).ok).toBe(true);
  });
});

describe('validateRecord: choice fields', () => {
  const review = schemaOf({
    formatVersion: 1,
    name: 'review',
    fields: [
      {
        name: 'decision',
        type: 'choice',
        required: true,
        options: [
          { value: 'yes' },
          { value: 'no' },
          { value: 'needs_review', label: 'Needs review' },
        ],
      },
      { name: 'priority', type: 'choice', options: [{ value: 'low' }, { value: 'high' }] },
    ],
  });

  it('accepts an option value, and null for an optional choice', () => {
    expect(validateRecord(review, { decision: 'needs_review' })).toEqual({
      ok: true,
      values: { decision: 'needs_review', priority: null },
    });
  });

  it('rejects a value that is not an option', () => {
    expect(issuesOf({ decision: 'Yes', priority: 2 }, review)).toEqual([
      {
        path: 'decision',
        message: 'expected one of "yes", "no", "needs_review", got the string "Yes"',
      },
      { path: 'priority', message: 'expected one of "low", "high", got the number 2' },
    ]);
  });

  it('requires a value for a required choice', () => {
    expect(issuesOf({ decision: null }, review)).toEqual([
      { path: 'decision', message: 'is required' },
    ]);
  });
});

describe('validateRecord: replacing a stored record', () => {
  it('still requires every required field when the stored record had it empty (strict rule)', () => {
    const existing = {
      name: null,
      contact_email: null,
      rating: null,
      is_active: false,
      since: null,
    };
    expect(issuesOf({ rating: 3 }, vendor)).toEqual([{ path: 'name', message: 'is required' }]);
    const result = validateRecord(vendor, { rating: 3 }, { existing });
    expect(result.ok).toBe(false);
  });
});

describe('readRecord', () => {
  it('reads an empty checkbox as false and leaves other values alone', () => {
    const record = {
      id: 'x',
      name: 'Acme',
      contact_email: null,
      rating: null,
      is_active: null,
      since: null,
    };
    expect(readRecord(vendor, record)).toEqual({ ...record, is_active: false });
  });
});

describe('validateRecord: multi_choice fields', () => {
  const survey = schemaOf({
    formatVersion: 1,
    name: 'survey',
    fields: [
      {
        name: 'departments',
        type: 'multi_choice',
        required: true,
        options: [{ value: 'it' }, { value: 'finance' }, { value: 'sales' }],
      },
      { name: 'tags', type: 'multi_choice', options: [{ value: 'urgent' }, { value: 'later' }] },
    ],
  });

  it('accepts option values and stores them in the options order', () => {
    expect(validateRecord(survey, { departments: ['sales', 'it'] })).toEqual({
      ok: true,
      values: { departments: ['it', 'sales'], tags: [] },
    });
  });

  it('stores nothing chosen as an empty array, never null', () => {
    for (const tags of [undefined, null, []]) {
      const result = validateRecord(survey, { departments: ['it'], tags });
      expect(result.ok && result.values.tags).toEqual([]);
    }
  });

  it('requires at least one option for a required field', () => {
    expect(issuesOf({ departments: [] }, survey)).toEqual([
      { path: 'departments', message: 'must have at least one option chosen' },
    ]);
    expect(issuesOf({}, survey)).toEqual([
      { path: 'departments', message: 'must have at least one option chosen' },
    ]);
  });

  it('rejects values that are not an array of distinct options', () => {
    expect(
      issuesOf({ departments: 'it', tags: ['urgent', 'soon'] }, survey).concat(
        issuesOf({ departments: ['it', 'it'] }, survey),
      ),
    ).toEqual([
      { path: 'departments', message: 'expected an array of option values, got the string "it"' },
      {
        path: 'tags',
        message: 'expected each value to be one of "urgent", "later", got the string "soon"',
      },
      { path: 'departments', message: 'contains "it" more than once' },
    ]);
  });

  it('reads a stored null as an empty array', () => {
    expect(readRecord(survey, { departments: ['it'], tags: null })).toEqual({
      departments: ['it'],
      tags: [],
    });
  });
});
