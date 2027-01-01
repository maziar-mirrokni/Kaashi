import type { ObjectSchema } from '@kaashi/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../src/db/database.js';
import { SchemaSyncError, syncTables } from '../src/db/sync.js';
import { resetDatabase, type TestDatabase, testEngines } from './helpers/databases.js';
import { item, schemaMap, schemaOf, vendor } from './helpers/schemas.js';

const allTypes = schemaOf({
  formatVersion: 1,
  name: 'sample',
  fields: [
    { name: 'a_text', type: 'text', required: true },
    { name: 'a_number', type: 'number' },
    { name: 'a_boolean', type: 'boolean' },
    { name: 'a_date', type: 'date' },
  ],
});

function withFields(schema: ObjectSchema, fields: ObjectSchema['fields']): ObjectSchema {
  return { ...schema, fields };
}

describe.each(testEngines)('syncTables on $name', (engine) => {
  let test: TestDatabase;
  let db: Database;

  beforeAll(async () => {
    test = await engine.create();
    db = test.db;
  });

  afterAll(async () => {
    await test?.dispose();
  });

  beforeEach(async () => {
    await resetDatabase(db);
  });

  async function columnsOf(table: string) {
    return db.query<{ column_name: string; data_type: string; is_nullable: string }>(
      `SELECT column_name, data_type, is_nullable
         FROM information_schema.columns
        WHERE table_schema = 'data' AND table_name = $1
        ORDER BY ordinal_position`,
      [table],
    );
  }

  async function primaryKeyOf(table: string) {
    const rows = await db.query<{ column_name: string }>(
      `SELECT kcu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
        WHERE tc.table_schema = 'data' AND tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY'`,
      [table],
    );
    return rows.map((row) => row.column_name);
  }

  it('creates a table per object in the data schema, with typed, nullable field columns', async () => {
    const report = await syncTables(db, schemaMap(allTypes, item));

    expect(report).toEqual({ createdTables: ['sample', 'item'], addedColumns: [], warnings: [] });
    expect(await columnsOf('sample')).toEqual([
      { column_name: 'id', data_type: 'uuid', is_nullable: 'NO' },
      { column_name: 'created_at', data_type: 'timestamp with time zone', is_nullable: 'NO' },
      { column_name: 'updated_at', data_type: 'timestamp with time zone', is_nullable: 'NO' },
      { column_name: 'a_text', data_type: 'text', is_nullable: 'YES' },
      { column_name: 'a_number', data_type: 'double precision', is_nullable: 'YES' },
      { column_name: 'a_boolean', data_type: 'boolean', is_nullable: 'YES' },
      { column_name: 'a_date', data_type: 'date', is_nullable: 'YES' },
    ]);
    expect(await primaryKeyOf('sample')).toEqual(['id']);
  });

  it('changes nothing when the tables already match', async () => {
    await syncTables(db, schemaMap(vendor));

    expect(await syncTables(db, schemaMap(vendor))).toEqual({
      createdTables: [],
      addedColumns: [],
      warnings: [],
    });
  });

  it('adds columns for new fields, required ones included, keeping existing rows', async () => {
    await syncTables(db, schemaMap(vendor));
    await db.query(
      `INSERT INTO data.vendor (id, created_at, updated_at, name)
       VALUES ('01a22fa4-9699-75ef-b410-645009f031a1', now(), now(), 'Acme')`,
    );

    const changed = withFields(vendor, [
      ...vendor.fields,
      { name: 'since', label: 'Since', type: 'date', required: false },
      { name: 'is_active', label: 'Active', type: 'boolean', required: false },
    ]);
    const report = await syncTables(db, schemaMap(changed));

    expect(report.addedColumns).toEqual(['vendor.since', 'vendor.is_active']);
    expect(await db.query('SELECT name, since, is_active FROM data.vendor')).toEqual([
      { name: 'Acme', since: null, is_active: null },
    ]);
  });

  it('keeps the columns of removed fields and tables of removed objects, with warnings', async () => {
    await syncTables(db, schemaMap(vendor, item));

    const report = await syncTables(
      db,
      schemaMap(
        withFields(
          vendor,
          vendor.fields.filter((field) => field.name !== 'rating'),
        ),
      ),
    );

    expect(report.warnings).toEqual([
      'vendor.rating: no field in the schema uses this column; it is kept with its data',
      'item: no schema defines this object; its table is kept with its data',
    ]);
    expect((await columnsOf('vendor')).map((column) => column.column_name)).toContain('rating');
    expect(await columnsOf('item')).not.toEqual([]);
  });

  it('accepts a field made required, as required is enforced by the API', async () => {
    await syncTables(db, schemaMap(vendor));

    const required = withFields(
      vendor,
      vendor.fields.map((field) => ({ ...field, required: true })),
    );

    expect(await syncTables(db, schemaMap(required))).toEqual({
      createdTables: [],
      addedColumns: [],
      warnings: [],
    });
  });

  it('refuses a changed field type, reports every conflict and changes nothing', async () => {
    await syncTables(db, schemaMap(vendor));

    const changed = withFields(vendor, [
      { name: 'name', label: 'Name', type: 'number', required: true },
      { name: 'rating', label: 'Rating', type: 'text', required: false },
      { name: 'notes', label: 'Notes', type: 'text', required: false },
    ]);
    const error = await syncTables(db, schemaMap(changed, item)).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(SchemaSyncError);
    expect((error as SchemaSyncError).conflicts).toEqual([
      'vendor.name: the column has type text, but the field type number needs double precision',
      'vendor.rating: the column has type double precision, but the field type text needs text',
    ]);
    // The transaction rolled back: no new table and no new column.
    expect(await columnsOf('item')).toEqual([]);
    expect((await columnsOf('vendor')).map((column) => column.column_name)).not.toContain('notes');
  });

  it('refuses a table whose system columns are wrong', async () => {
    await db.query('CREATE SCHEMA data');
    await db.query(
      'CREATE TABLE data.vendor (id text PRIMARY KEY, name text, rating double precision)',
    );

    await expect(syncTables(db, schemaMap(vendor))).rejects.toThrow(
      /vendor\.id: the system column has type text; expected uuid[\s\S]*vendor\.created_at: the system column is missing/,
    );
  });
});
