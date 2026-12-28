import { describe, expect, it } from 'vitest';
import { issuesByPath, nameFromLabel, readableMessage } from '../src/names';

describe('nameFromLabel', () => {
  it.each([
    ['Purchase order', 'purchase_order'],
    ['Contact e-mail', 'contact_e_mail'],
    ['  Vendor  ', 'vendor'],
    ['Café', 'cafe'],
    ['Price (EUR)', 'price_eur'],
    ['', ''],
    ['!!!', ''],
  ])('turns %j into %j', (label, name) => {
    expect(nameFromLabel(label)).toBe(name);
  });

  it('keeps names within 63 characters, without a trailing underscore', () => {
    const name = nameFromLabel(`${'a'.repeat(62)} b`);
    expect(name).toBe('a'.repeat(62));
  });
});

describe('readableMessage', () => {
  it('names fields by their position, counting from 1', () => {
    expect(readableMessage('duplicate field name "x" (already used by fields[0])')).toBe(
      'Duplicate field name "x" (already used by field 1)',
    );
  });

  it('asks for a missing name', () => {
    expect(readableMessage('"" is not a valid name: use lowercase letters')).toBe('Enter a name');
  });
});

describe('issuesByPath', () => {
  it('keeps the first message for each path', () => {
    const byPath = issuesByPath([
      { path: 'name', message: 'first' },
      { path: 'name', message: 'second' },
      { path: 'fields[0].type', message: 'bad type' },
    ]);
    expect([...byPath]).toEqual([
      ['name', 'First'],
      ['fields[0].type', 'Bad type'],
    ]);
  });
});
