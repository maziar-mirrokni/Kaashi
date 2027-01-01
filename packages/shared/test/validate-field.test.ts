import { describe, expect, it } from 'vitest';
import { type ObjectSchema, validateNewField, validateObjectSchema } from '../src/index.js';

const result = validateObjectSchema({
  formatVersion: 1,
  name: 'vendor',
  fields: [{ name: 'name', type: 'text', required: true }],
});
if (!result.ok) throw new Error('invalid test schema');
const vendor: ObjectSchema = result.schema;

describe('validateNewField', () => {
  it('accepts a field and applies the defaults', () => {
    expect(validateNewField(vendor, { name: 'contact_email', type: 'text' })).toEqual({
      ok: true,
      field: { name: 'contact_email', label: 'Contact email', type: 'text', required: false },
    });
  });

  it('keeps a label and required flag that are given', () => {
    expect(
      validateNewField(vendor, {
        name: 'since',
        label: 'Vendor since',
        type: 'date',
        required: true,
      }),
    ).toEqual({
      ok: true,
      field: { name: 'since', label: 'Vendor since', type: 'date', required: true },
    });
  });

  it('reports every problem with paths relative to the field', () => {
    expect(validateNewField(vendor, { name: 'Rating', type: 'decimal', requird: true })).toEqual({
      ok: false,
      issues: [
        { path: '', message: 'unknown property "requird"' },
        {
          path: 'name',
          message:
            '"Rating" is not a valid name: use lowercase letters, digits and underscores, starting with a letter',
        },
        {
          path: 'type',
          message:
            'unknown field type "decimal"; expected one of text, number, boolean, date, choice, multi_choice',
        },
      ],
    });
  });

  it('rejects a field that is not an object', () => {
    expect(validateNewField(vendor, 'rating')).toEqual({
      ok: false,
      issues: [{ path: '', message: 'expected a field object, got the string "rating"' }],
    });
  });

  it('rejects a reserved name', () => {
    expect(validateNewField(vendor, { name: 'created_at', type: 'date' })).toEqual({
      ok: false,
      issues: [
        {
          path: 'name',
          message: '"created_at" is reserved: the platform adds this field to every object',
        },
      ],
    });
  });

  it('rejects a name the object already uses', () => {
    const outcome = validateNewField(vendor, { name: 'name', type: 'text' });
    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? [] : outcome.issues).toEqual([
      { path: 'name', message: 'duplicate field name "name" (already used by fields[0])' },
    ]);
  });
});
