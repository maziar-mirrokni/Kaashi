import { type DataRecord, type ObjectSchema, validateObjectSchema } from '@kaashi/shared';
import type { FastifyInstance } from 'fastify';
import { validate as isUuid, version as uuidVersion } from 'uuid';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { MemoryRecordStore } from '../src/records/store.js';

// Two objects with different fields, to show that the API comes from the
// schemas and is not written per object.
function schemaOf(data: unknown): ObjectSchema {
  const result = validateObjectSchema(data);
  if (!result.ok) throw new Error(`invalid test schema: ${JSON.stringify(result.issues)}`);
  return result.schema;
}
const vendor = schemaOf({
  formatVersion: 1,
  name: 'vendor',
  label: 'Vendor',
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'contact_email', label: 'Contact email', type: 'text' },
    { name: 'rating', label: 'Rating', type: 'number' },
    { name: 'is_active', label: 'Active', type: 'boolean', required: false },
    { name: 'since', label: 'Vendor since', type: 'date' },
  ],
});
const item = schemaOf({
  formatVersion: 1,
  name: 'item',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'quantity', type: 'number', required: true },
  ],
});
const schemas = new Map<string, ObjectSchema>([
  ['vendor', vendor],
  ['item', item],
]);

const PROBLEM_TYPE = /^application\/problem\+json/;
const UUID_V7 = '01a22fa4-9699-75ef-b410-645009f031a1';

let app: FastifyInstance;

beforeEach(() => {
  app = buildApp({ schemas, store: new MemoryRecordStore() });
});

afterEach(async () => {
  await app.close();
});

const acme = { name: 'Acme Supplies', rating: 4.5, is_active: true };

async function createVendor(body: Record<string, unknown> = acme) {
  const response = await app.inject({ method: 'POST', url: '/api/data/vendor', body });
  expect(response.statusCode).toBe(201);
  return response.json<DataRecord>();
}

describe('POST /api/data/:object', () => {
  it('creates a record and returns it with system fields and every field', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/data/vendor', body: acme });

    expect(response.statusCode).toBe(201);
    expect(response.headers['content-type']).toMatch(/^application\/json/);
    const record = response.json();
    expect(record).toEqual({
      id: expect.any(String),
      created_at: expect.any(String),
      updated_at: record.created_at,
      name: 'Acme Supplies',
      contact_email: null,
      rating: 4.5,
      is_active: true,
      since: null,
    });
    expect(Object.keys(record).slice(0, 3)).toEqual(['id', 'created_at', 'updated_at']);
    expect(isUuid(record.id) && uuidVersion(record.id)).toBe(7);
    expect(new Date(record.created_at).toISOString()).toBe(record.created_at);
    expect(response.headers.location).toBe(`/api/data/vendor/${record.id}`);
  });

  it('serves every object in the schemas', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/item',
      body: { title: 'Paper', quantity: 10 },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ title: 'Paper', quantity: 10 });
  });

  it('rejects an invalid record with every problem', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/vendor',
      body: {
        name: '',
        rating: 'high',
        is_active: 'yes',
        since: '2026-02-30',
        website: 'acme.example',
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
    expect(response.json()).toEqual({
      type: 'https://kaashi.dev/problems/validation-failed',
      title: 'Validation failed',
      status: 400,
      detail: 'The Vendor record has 5 problems.',
      issues: [
        { path: '', message: 'unknown property "website"' },
        { path: 'name', message: 'must not be empty' },
        { path: 'rating', message: 'expected a number, got the string "high"' },
        { path: 'is_active', message: 'expected true or false, got the string "yes"' },
        { path: 'since', message: 'expected a date as YYYY-MM-DD, got the string "2026-02-30"' },
      ],
    });
  });

  it('validates against the requested object schema', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/item',
      body: acme,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().issues).toEqual([
      { path: '', message: 'unknown properties "name", "rating", "is_active"' },
      { path: 'title', message: 'is required' },
      { path: 'quantity', message: 'is required' },
    ]);
  });

  it('ignores system fields sent in the body', async () => {
    const record = await createVendor({
      ...acme,
      id: 'my-own-id',
      created_at: '2000-01-01T00:00:00.000Z',
    });

    expect(record.id).not.toBe('my-own-id');
    expect(record.created_at).not.toBe('2000-01-01T00:00:00.000Z');
  });

  it('rejects a body that is not a JSON object', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/data/vendor', body: [acme] });

    expect(response.statusCode).toBe(400);
    expect(response.json().issues).toEqual([
      { path: '', message: 'expected a JSON object, got an array' },
    ]);
  });

  it('rejects malformed JSON as a problem', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/vendor',
      headers: { 'content-type': 'application/json' },
      payload: '{ "name": ',
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
    expect(response.json()).toMatchObject({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
    });
  });

  it('rejects a request without a body', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/data/vendor' });

    expect(response.statusCode).toBe(400);
    expect(response.json().issues).toEqual([
      { path: '', message: 'expected a JSON object, got nothing' },
    ]);
  });
});

describe('GET /api/data/:object', () => {
  it('returns an empty list', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/data/vendor' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ items: [] });
  });

  it('lists the object records, oldest first', async () => {
    const first = await createVendor();
    const second = await createVendor({ name: 'Globex', is_active: false });
    await app.inject({
      method: 'POST',
      url: '/api/data/item',
      body: { title: 'Paper', quantity: 1 },
    });

    const response = await app.inject({ method: 'GET', url: '/api/data/vendor' });

    expect(response.json()).toEqual({ items: [first, second] });
  });
});

describe('GET /api/data/:object/:id', () => {
  it('returns a record', async () => {
    const created = await createVendor();

    const response = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(created);
  });

  it.each([UUID_V7, 'not-a-uuid'])('returns 404 for the unknown id %s', async (id) => {
    const response = await app.inject({ method: 'GET', url: `/api/data/vendor/${id}` });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
    expect(response.json()).toEqual({
      type: 'https://kaashi.dev/problems/record-not-found',
      title: 'Record not found',
      status: 404,
      detail: `There is no Vendor record with id "${id}".`,
    });
  });

  it('does not find a record under another object', async () => {
    const created = await createVendor();

    const response = await app.inject({ method: 'GET', url: `/api/data/item/${created.id}` });

    expect(response.statusCode).toBe(404);
  });
});

describe('PUT /api/data/:object/:id', () => {
  it('replaces a record and sets optional fields left out to null', async () => {
    const created = await createVendor({ ...acme, contact_email: 'sales@acme.example' });

    const response = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: { name: 'Acme Ltd', is_active: false, since: '2024-03-01' },
    });

    expect(response.statusCode).toBe(200);
    const record = response.json();
    expect(record).toEqual({
      id: created.id,
      created_at: created.created_at,
      updated_at: expect.any(String),
      name: 'Acme Ltd',
      contact_email: null,
      rating: null,
      is_active: false,
      since: '2024-03-01',
    });
    expect(record.updated_at >= created.created_at).toBe(true);
    const fetched = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(fetched.json()).toEqual(record);
  });

  it('accepts a record read from the API and sent back with a change', async () => {
    const created = await createVendor();

    const response = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: { ...created, rating: 5 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: created.id, rating: 5 });
  });

  it('rejects an invalid record and keeps the stored one', async () => {
    const created = await createVendor();

    const response = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: { name: 'Acme', is_active: 'no' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      type: 'https://kaashi.dev/problems/validation-failed',
      detail: 'The Vendor record has 1 problem.',
      issues: [{ path: 'is_active', message: 'expected true or false, got the string "no"' }],
    });
    const fetched = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(fetched.json()).toEqual(created);
  });

  it('returns 404 for an unknown id instead of creating a record', async () => {
    const response = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${UUID_V7}`,
      body: acme,
    });

    expect(response.statusCode).toBe(404);
    const list = await app.inject({ method: 'GET', url: '/api/data/vendor' });
    expect(list.json()).toEqual({ items: [] });
  });
});

describe('DELETE /api/data/:object/:id', () => {
  it('deletes a record', async () => {
    const created = await createVendor();

    const response = await app.inject({ method: 'DELETE', url: `/api/data/vendor/${created.id}` });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    const fetched = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(fetched.statusCode).toBe(404);
  });

  it('returns 404 for an unknown id', async () => {
    const response = await app.inject({ method: 'DELETE', url: `/api/data/vendor/${UUID_V7}` });

    expect(response.statusCode).toBe(404);
    expect(response.json().type).toBe('https://kaashi.dev/problems/record-not-found');
  });
});

describe('unknown objects and routes', () => {
  it.each([
    ['GET', '/api/data/customer'],
    ['POST', '/api/data/customer'],
    ['GET', `/api/data/customer/${UUID_V7}`],
    ['PUT', `/api/data/customer/${UUID_V7}`],
    ['DELETE', `/api/data/customer/${UUID_V7}`],
  ] as const)('%s %s returns 404 unknown object', async (method, url) => {
    const response = await app.inject({ method, url, body: acme });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
    expect(response.json()).toEqual({
      type: 'https://kaashi.dev/problems/unknown-object',
      title: 'Unknown object',
      status: 404,
      detail: 'There is no object named "customer".',
    });
  });

  it('returns a problem for a route that does not exist', async () => {
    const response = await app.inject({ method: 'PATCH', url: '/api/data/vendor/x' });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
    expect(response.json()).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'No route for PATCH /api/data/vendor/x',
    });
  });

  it('hides the details of unexpected server errors', async () => {
    const failing = new MemoryRecordStore();
    failing.list = () => Promise.reject(new Error('disk on fire'));
    const brokenApp = buildApp({ schemas, store: failing });

    const response = await brokenApp.inject({ method: 'GET', url: '/api/data/vendor' });
    await brokenApp.close();

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
    });
  });
});

describe('checkbox and choice fields', () => {
  const request = schemaOf({
    formatVersion: 1,
    name: 'request',
    fields: [
      { name: 'title', type: 'text', required: true },
      { name: 'urgent', type: 'boolean' },
      { name: 'terms_accepted', type: 'boolean', required: true },
      {
        name: 'decision',
        type: 'choice',
        options: [{ value: 'yes' }, { value: 'no' }, { value: 'needs_review' }],
      },
      {
        name: 'departments',
        type: 'multi_choice',
        options: [{ value: 'it' }, { value: 'finance' }],
      },
    ],
  });

  beforeEach(async () => {
    await app.close();
    app = buildApp({ schemas: new Map([['request', request]]), store: new MemoryRecordStore() });
  });

  it('stores an unchecked checkbox as false and an empty choice as null', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/request',
      body: { title: 'Chairs', terms_accepted: true },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      title: 'Chairs',
      urgent: false,
      terms_accepted: true,
      decision: null,
      departments: [],
    });
  });

  it('rejects an unchecked required checkbox and a value that is not an option', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/data/request',
      body: { title: 'Chairs', terms_accepted: false, decision: 'maybe', departments: ['hr'] },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().issues).toEqual([
      { path: 'terms_accepted', message: 'must be true' },
      {
        path: 'decision',
        message: 'expected one of "yes", "no", "needs_review", got the string "maybe"',
      },
      {
        path: 'departments',
        message: 'expected each value to be one of "it", "finance", got the string "hr"',
      },
    ]);
  });

  it('accepts an option value on replace', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/data/request',
      body: { title: 'Chairs', terms_accepted: true },
    });
    const { id } = created.json<DataRecord>();

    const replaced = await app.inject({
      method: 'PUT',
      url: `/api/data/request/${id}`,
      body: {
        title: 'Chairs',
        terms_accepted: true,
        decision: 'needs_review',
        urgent: true,
        departments: ['finance', 'it'],
      },
    });

    expect(replaced.statusCode).toBe(200);
    expect(replaced.json()).toMatchObject({
      decision: 'needs_review',
      urgent: true,
      departments: ['it', 'finance'],
    });
  });
});
