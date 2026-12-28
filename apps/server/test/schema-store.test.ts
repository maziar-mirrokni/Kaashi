// The schema store on each database: rows, tables and columns change together.

import type { ObjectSchema } from '@kaashi/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../src/db/database.js';
import { PostgresSchemaStore } from '../src/schema/postgres-store.js';
import { SchemaConflictError } from '../src/schema/store.js';
import { type TestDatabase, testEngines } from './helpers/databases.js';
import { item, vendor } from './helpers/schemas.js';

async function columnsOf(db: Database, table: string): Promise<string[]> {
  const rows = await db.query<{ column_name: string; data_type: string }>(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'data' AND table_name = $1
      ORDER BY ordinal_position`,
    [table],
  );
  return rows.map((row) => `${row.column_name} ${row.data_type}`);
}

async function storedNames(db: Database): Promise<string[]> {
  const rows = await db.query<{ name: string }>(
    'SELECT name FROM kaashi.object_schemas ORDER BY created_at, name',
  );
  return rows.map((row) => row.name);
}

const SYSTEM = [
  'id uuid',
  'created_at timestamp with time zone',
  'updated_at timestamp with time zone',
];

describe.each(testEngines)('the schema store on $name', (engine) => {
  let test: TestDatabase;
  let store: PostgresSchemaStore;

  beforeEach(async () => {
    test = await engine.create();
    store = await PostgresSchemaStore.open(test.db);
  });

  afterEach(async () => {
    await test.dispose();
  });

  /** Opens the store again on a new connection, as a server restart does. */
  async function reopen(): Promise<PostgresSchemaStore> {
    store = await PostgresSchemaStore.open(await test.restart());
    return store;
  }

  it('creates an object: its row and its table', async () => {
    await store.createObject(vendor);

    expect(await storedNames(test.db)).toEqual(['vendor']);
    expect(await columnsOf(test.db, 'vendor')).toEqual([
      ...SYSTEM,
      'name text',
      'rating double precision',
    ]);
    expect((await reopen()).schemas).toEqual(new Map([['vendor', vendor]]));
  });

  it('loads objects oldest first', async () => {
    await store.createObject(vendor);
    await store.createObject(item);

    expect([...(await reopen()).schemas.keys()]).toEqual(['vendor', 'item']);
  });

  it('deletes an object: its row, its table and its records', async () => {
    await store.createObject(vendor);
    await test.db.query(
      `INSERT INTO data.vendor (id, created_at, updated_at, name)
       VALUES ('01a22fa4-9699-75ef-b410-645009f031a1', now(), now(), 'Acme')`,
    );

    expect(await store.deleteObject('vendor')).toBe(true);

    expect(await storedNames(test.db)).toEqual([]);
    expect(await columnsOf(test.db, 'vendor')).toEqual([]);
    expect(store.schemas.has('vendor')).toBe(false);
    expect(await store.deleteObject('vendor')).toBe(false);
  });

  it('adds a field: the document and the column', async () => {
    await store.createObject(vendor);

    const updated = await store.addField('vendor', {
      name: 'since',
      label: 'Since',
      type: 'date',
      required: false,
    });

    expect(updated?.fields.map((field) => field.name)).toEqual(['name', 'rating', 'since']);
    expect(await columnsOf(test.db, 'vendor')).toEqual([
      ...SYSTEM,
      'name text',
      'rating double precision',
      'since date',
    ]);
    expect((await reopen()).schemas.get('vendor')).toEqual(updated);
  });

  it('deletes a field: the document and the column', async () => {
    await store.createObject(vendor);

    const updated = await store.deleteField('vendor', 'rating');

    expect(updated?.fields.map((field) => field.name)).toEqual(['name']);
    expect(await columnsOf(test.db, 'vendor')).toEqual([...SYSTEM, 'name text']);
    expect((await reopen()).schemas.get('vendor')).toEqual(updated);
  });

  it('refuses a table left without a schema that has records, and changes nothing', async () => {
    await test.db.query('CREATE TABLE data.vendor (id uuid PRIMARY KEY, legacy text)');
    await test.db.query(
      `INSERT INTO data.vendor VALUES ('01a22fa4-9699-75ef-b410-645009f031a1', 'kept')`,
    );

    const attempt = store.createObject(vendor);

    await expect(attempt).rejects.toThrow(SchemaConflictError);
    await expect(attempt).rejects.toMatchObject({ conflict: 'table-exists' });
    expect(await storedNames(test.db)).toEqual([]);
    expect(await columnsOf(test.db, 'vendor')).toEqual(['id uuid', 'legacy text']);
    expect(await test.db.query('SELECT legacy FROM data.vendor')).toEqual([{ legacy: 'kept' }]);
    expect(store.schemas.size).toBe(0);
  });

  it('replaces an empty table left without a schema', async () => {
    await test.db.query('CREATE TABLE data.vendor (id uuid PRIMARY KEY, legacy text)');

    await store.createObject(vendor);

    expect(await storedNames(test.db)).toEqual(['vendor']);
    expect(await columnsOf(test.db, 'vendor')).toEqual([
      ...SYSTEM,
      'name text',
      'rating double precision',
    ]);
  });

  it('keeps the row and the table in step when a change fails', async () => {
    await store.createObject(vendor);
    // Simulate a failure halfway through a change: the column exists already.
    await test.db.query('ALTER TABLE data.vendor ADD COLUMN since date');

    const field = { name: 'since', label: 'Since', type: 'text', required: false } as const;
    await expect(store.addField('vendor', field)).rejects.toThrow();

    expect(store.schemas.get('vendor')).toEqual(vendor);
    const reopened: ObjectSchema | undefined = (await reopen()).schemas.get('vendor');
    expect(reopened).toEqual(vendor);
  });
});
