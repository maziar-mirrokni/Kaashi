// The schema API over HTTP, with in-memory stores. Database effects are
// covered by schema-store.test.ts.

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

const PROBLEM_TYPE = /^application\/problem\+json/;

const vendor = {
  formatVersion: 1,
  name: 'vendor',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'rating', type: 'number' },
  ],
};

/** The vendor schema as the API returns it, with defaults applied. */
const vendorOut = {
  formatVersion: 1,
  name: 'vendor',
  label: 'Vendor',
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'rating', label: 'Rating', type: 'number', required: false },
  ],
};

let app: FastifyInstance;

beforeEach(() => {
  app = buildApp();
});

afterEach(async () => {
  await app.close();
});

function request(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown) {
  return app.inject(body === undefined ? { method, url } : { method, url, body: body as object });
}

async function createVendor(): Promise<void> {
  expect((await request('POST', '/api/schemas', vendor)).statusCode).toBe(201);
}

function expectProblem(
  response: Awaited<ReturnType<typeof request>>,
  status: number,
  type: string,
): void {
  expect(response.statusCode).toBe(status);
  expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
  expect(response.json()).toMatchObject({ type: `https://kaashi.dev/problems/${type}`, status });
}

describe('objects', () => {
  it('lists no objects at first', async () => {
    expect((await request('GET', '/api/schemas')).json()).toEqual({ items: [] });
  });

  it('creates an object, with defaults applied, and serves it', async () => {
    const created = await request('POST', '/api/schemas', vendor);

    expect(created.statusCode).toBe(201);
    expect(created.headers.location).toBe('/api/schemas/vendor');
    expect(created.json()).toEqual(vendorOut);
    expect((await request('GET', '/api/schemas/vendor')).json()).toEqual(vendorOut);
    expect((await request('GET', '/api/schemas')).json()).toEqual({ items: [vendorOut] });
  });

  it('lists objects oldest first', async () => {
    await request('POST', '/api/schemas', { ...vendor, name: 'zebra' });
    await request('POST', '/api/schemas', vendor);

    const names = (await request('GET', '/api/schemas'))
      .json()
      .items.map((schema: { name: string }) => schema.name);
    expect(names).toEqual(['zebra', 'vendor']);
  });

  it('serves records of a new object straight away', async () => {
    await createVendor();

    const record = await request('POST', '/api/data/vendor', { name: 'Acme' });
    expect(record.statusCode).toBe(201);
    expect(record.json()).toMatchObject({ name: 'Acme', rating: null });
  });

  it('rejects an invalid schema, listing every problem', async () => {
    const response = await request('POST', '/api/schemas', {
      formatVersion: 1,
      name: 'Vendor',
      fields: [{ name: 'name', type: 'txt' }],
    });

    expectProblem(response, 400, 'validation-failed');
    expect(response.json()).toMatchObject({
      detail: 'The schema has 2 problems.',
      issues: [
        { path: 'name', message: expect.stringContaining('is not a valid name') },
        { path: 'fields[0].type', message: expect.stringContaining('unknown field type "txt"') },
      ],
    });
    expect((await request('GET', '/api/schemas')).json()).toEqual({ items: [] });
  });

  it('rejects a body that is not JSON', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/schemas',
      headers: { 'content-type': 'application/json' },
      payload: '{"name": ',
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM_TYPE);
  });

  it('refuses a name that is taken', async () => {
    await createVendor();

    const response = await request('POST', '/api/schemas', {
      ...vendor,
      fields: [{ name: 'title', type: 'text' }],
    });

    expectProblem(response, 409, 'object-exists');
    expect((await request('GET', '/api/schemas/vendor')).json()).toEqual(vendorOut);
  });

  it('reports an unknown object', async () => {
    expectProblem(await request('GET', '/api/schemas/vendor'), 404, 'unknown-object');
    expectProblem(await request('DELETE', '/api/schemas/vendor'), 404, 'unknown-object');
  });

  it('deletes an object and its records', async () => {
    await createVendor();
    await request('POST', '/api/data/vendor', { name: 'Acme' });

    const deleted = await request('DELETE', '/api/schemas/vendor');

    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');
    expectProblem(await request('GET', '/api/schemas/vendor'), 404, 'unknown-object');
    expectProblem(await request('GET', '/api/data/vendor'), 404, 'unknown-object');

    // Created again under the same name, it starts empty.
    await createVendor();
    expect((await request('GET', '/api/data/vendor')).json()).toEqual({ items: [] });
  });
});

describe('fields', () => {
  beforeEach(createVendor);

  it('adds a field at the end, with defaults applied', async () => {
    const added = await request('POST', '/api/schemas/vendor/fields', {
      name: 'since',
      type: 'date',
    });

    expect(added.statusCode).toBe(201);
    expect(added.headers.location).toBe('/api/schemas/vendor/fields/since');
    const since = { name: 'since', label: 'Since', type: 'date', required: false };
    expect(added.json()).toEqual(since);
    expect((await request('GET', '/api/schemas/vendor/fields/since')).json()).toEqual(since);
    expect((await request('GET', '/api/schemas/vendor')).json().fields).toEqual([
      ...vendorOut.fields,
      since,
    ]);
  });

  it('gives existing records an empty value for a new field', async () => {
    const record = (await request('POST', '/api/data/vendor', { name: 'Acme' })).json();

    await request('POST', '/api/schemas/vendor/fields', { name: 'country', type: 'text' });

    expect((await request('GET', `/api/data/vendor/${record.id}`)).json()).toEqual({
      ...record,
      country: null,
    });
  });

  it('rejects an invalid field, with paths relative to the field', async () => {
    const response = await request('POST', '/api/schemas/vendor/fields', {
      name: 'since',
      type: 'datetime',
      requird: true,
    });

    expectProblem(response, 400, 'validation-failed');
    expect(response.json()).toMatchObject({
      detail: 'The field has 2 problems.',
      issues: [
        { path: '', message: 'unknown property "requird"' },
        { path: 'type', message: expect.stringContaining('unknown field type "datetime"') },
      ],
    });
  });

  it('rejects a reserved field name', async () => {
    const response = await request('POST', '/api/schemas/vendor/fields', {
      name: 'id',
      type: 'text',
    });

    expectProblem(response, 400, 'validation-failed');
    expect(response.json().issues).toEqual([
      { path: 'name', message: '"id" is reserved: the platform adds this field to every object' },
    ]);
  });

  it('refuses a field name the object already uses', async () => {
    const response = await request('POST', '/api/schemas/vendor/fields', {
      name: 'rating',
      type: 'text',
    });

    expectProblem(response, 409, 'field-exists');
    expect((await request('GET', '/api/schemas/vendor')).json()).toEqual(vendorOut);
  });

  it('reports an unknown object or field', async () => {
    expectProblem(
      await request('POST', '/api/schemas/item/fields', { name: 'title', type: 'text' }),
      404,
      'unknown-object',
    );
    expectProblem(await request('GET', '/api/schemas/vendor/fields/since'), 404, 'unknown-field');
    expectProblem(
      await request('DELETE', '/api/schemas/vendor/fields/since'),
      404,
      'unknown-field',
    );
    expectProblem(await request('DELETE', '/api/schemas/item/fields/title'), 404, 'unknown-object');
  });

  it('deletes a field and its values', async () => {
    const record = (await request('POST', '/api/data/vendor', { name: 'Acme', rating: 4 })).json();

    const deleted = await request('DELETE', '/api/schemas/vendor/fields/rating');

    expect(deleted.statusCode).toBe(204);
    expect((await request('GET', '/api/schemas/vendor')).json().fields).toEqual([
      vendorOut.fields[0],
    ]);
    const { rating: _rating, ...rest } = record;
    expect((await request('GET', `/api/data/vendor/${record.id}`)).json()).toEqual(rest);

    // A record sent with the deleted field is now rejected.
    const save = await request('PUT', `/api/data/vendor/${record.id}`, { name: 'Acme', rating: 4 });
    expect(save.statusCode).toBe(400);
  });

  it("refuses to delete an object's last field", async () => {
    await request('DELETE', '/api/schemas/vendor/fields/rating');

    const response = await request('DELETE', '/api/schemas/vendor/fields/name');

    expectProblem(response, 409, 'last-field');
    expect(response.json().detail).toMatch(/Delete the object instead/);
    expect((await request('GET', '/api/schemas/vendor')).json().fields).toHaveLength(1);
  });

  it('applies changes made at the same time one after another', async () => {
    const responses = await Promise.all(
      ['a', 'b', 'c', 'd'].map((name) =>
        request('POST', '/api/schemas/vendor/fields', { name, type: 'text' }),
      ),
    );

    expect(responses.map((response) => response.statusCode)).toEqual([201, 201, 201, 201]);
    const names = (await request('GET', '/api/schemas/vendor'))
      .json()
      .fields.map((field: { name: string }) => field.name);
    expect(names).toEqual(['name', 'rating', 'a', 'b', 'c', 'd']);
  });
});
