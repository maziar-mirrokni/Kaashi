import { type ObjectSchema, validateObjectSchema } from '@kaashi/shared';
import { describe, expect, it } from 'vitest';
import { checkForm, draftOf, type FormRule } from '../src/records/form';

function schemaOf(data: unknown): ObjectSchema {
  const result = validateObjectSchema(data);
  if (!result.ok) throw new Error('invalid test schema');
  return result.schema;
}

const request = schemaOf({
  formatVersion: 1,
  name: 'request',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'notes', type: 'text' },
    { name: 'amount', type: 'number' },
    { name: 'needed_by', type: 'date' },
    { name: 'urgent', type: 'boolean' },
    { name: 'terms_accepted', type: 'boolean', required: true },
    { name: 'decision', type: 'choice', options: [{ value: 'yes' }, { value: 'no' }] },
  ],
});

const filled = {
  title: 'Chairs',
  notes: '',
  amount: ' 12.5 ',
  needed_by: '2027-01-31',
  urgent: false,
  terms_accepted: true,
  decision: '',
};

describe('draftOf', () => {
  it('starts a new record with empty inputs and unchecked boxes', () => {
    expect(draftOf(request)).toEqual({
      title: '',
      notes: '',
      amount: '',
      needed_by: '',
      urgent: false,
      terms_accepted: false,
      decision: '',
    });
  });

  it('fills the inputs from a stored record', () => {
    const draft = draftOf(request, {
      title: 'Chairs',
      notes: null,
      amount: 3,
      needed_by: '2027-01-31',
      urgent: null,
      terms_accepted: true,
      decision: 'no',
    });
    expect(draft).toMatchObject({ notes: '', amount: '3', urgent: false, decision: 'no' });
  });
});

describe('checkForm', () => {
  it('reads the inputs into record values: empty inputs are null', () => {
    expect(checkForm(request, filled)).toEqual({
      ok: true,
      values: {
        title: 'Chairs',
        notes: null,
        amount: 12.5,
        needed_by: '2027-01-31',
        urgent: false,
        terms_accepted: true,
        decision: null,
      },
    });
  });

  it.each(['12,5', 'twelve', '1.2.3', 'Infinity'])('asks for a number instead of %j', (amount) => {
    expect(checkForm(request, { ...filled, amount })).toEqual({
      ok: false,
      issues: [{ path: 'amount', message: 'Enter a number, such as 12 or 12.5' }],
    });
  });

  it.each(['-3', '+4', '.5', '1e3', '0'])('accepts the number %j', (amount) => {
    expect(checkForm(request, { ...filled, amount }).ok).toBe(true);
  });

  it('applies the record rules: required text and a required checkbox', () => {
    expect(checkForm(request, { ...filled, title: '  ', terms_accepted: false })).toEqual({
      ok: false,
      issues: [
        { path: 'title', message: 'must not be empty' },
        { path: 'terms_accepted', message: 'must be true' },
      ],
    });
  });

  it('reports an unreadable required number once', () => {
    const schema = schemaOf({
      formatVersion: 1,
      name: 'line',
      fields: [{ name: 'quantity', type: 'number', required: true }],
    });
    expect(checkForm(schema, { quantity: 'ten' })).toEqual({
      ok: false,
      issues: [{ path: 'quantity', message: 'Enter a number, such as 12 or 12.5' }],
    });
  });

  it('runs form rules after the record rules pass', () => {
    const needsNotesWhenUrgent: FormRule = (_schema, values) =>
      values.urgent === true && values.notes === null
        ? [{ path: 'notes', message: 'Say why it is urgent' }]
        : [];

    expect(checkForm(request, { ...filled, urgent: true }, {}, [needsNotesWhenUrgent])).toEqual({
      ok: false,
      issues: [{ path: 'notes', message: 'Say why it is urgent' }],
    });
    expect(
      checkForm(request, { ...filled, urgent: true, notes: 'Broken' }, {}, [needsNotesWhenUrgent])
        .ok,
    ).toBe(true);
  });

  it('still requires a required field that was empty in the stored record (strict rule)', () => {
    const existing = { ...draftValues(), title: null };
    expect(checkForm(request, { ...filled, title: '' }, { existing })).toEqual({
      ok: false,
      issues: [{ path: 'title', message: 'is required' }],
    });
  });
});

function draftValues() {
  return {
    title: 'Chairs',
    notes: null,
    amount: null,
    needed_by: null,
    urgent: false,
    terms_accepted: true,
    decision: null,
  };
}

describe('checkForm: multiple choice', () => {
  const survey = schemaOf({
    formatVersion: 1,
    name: 'survey',
    fields: [
      {
        name: 'departments',
        type: 'multi_choice',
        options: [{ value: 'it' }, { value: 'finance' }],
      },
    ],
  });

  it('starts with nothing chosen and reads the chosen values in option order', () => {
    expect(draftOf(survey)).toEqual({ departments: [] });
    expect(draftOf(survey, { departments: ['finance'] })).toEqual({ departments: ['finance'] });
    expect(checkForm(survey, { departments: ['finance', 'it'] })).toEqual({
      ok: true,
      values: { departments: ['it', 'finance'] },
    });
  });
});
