// Creates and updates object tables to match the object schemas at startup.
// See docs/database.md for the rules.

import type { FieldType, ObjectSchema } from '@kaashi/shared';
import { type Database, type Queryable, quoteIdentifier } from './database.js';

/** The Postgres schema (namespace) holding one table per object. */
export const DATA_SCHEMA = 'data';

/** Column type for each field type. */
export const COLUMN_TYPES: Record<FieldType, string> = {
  text: 'text',
  number: 'double precision',
  boolean: 'boolean',
  date: 'date',
  // The API checks values against the options; options can change without
  // touching the table.
  choice: 'text',
  // The chosen option values; the API checks them against the options.
  multi_choice: 'text[]',
};

/** Column types of the system fields, as information_schema reports them. */
const SYSTEM_COLUMNS: Record<string, string> = {
  id: 'uuid',
  created_at: 'timestamp with time zone',
  updated_at: 'timestamp with time zone',
};

/** What a sync changed, and what it left alone. */
export interface SyncReport {
  createdTables: string[];
  /** Added columns, as `object.field`. */
  addedColumns: string[];
  /** Columns and tables that no schema uses any more; they are kept. */
  warnings: string[];
}

/** A table that cannot be brought in line with its schema without losing data. */
export class SchemaSyncError extends Error {
  override readonly name = 'SchemaSyncError';

  constructor(readonly conflicts: readonly string[]) {
    const noun = conflicts.length === 1 ? 'conflict' : 'conflicts';
    super(
      `The database does not match the object schemas (${conflicts.length} ${noun}):${conflicts
        .map((conflict) => `\n  - ${conflict}`)
        .join('')}`,
    );
  }
}

export function tableName(object: string): string {
  return `${quoteIdentifier(DATA_SCHEMA)}.${quoteIdentifier(object)}`;
}

async function existingColumns(tx: Queryable): Promise<Map<string, Map<string, string>>> {
  const rows = await tx.query<{
    table_name: string;
    column_name: string;
    data_type: string;
    udt_name: string;
  }>(
    `SELECT table_name, column_name, data_type, udt_name
       FROM information_schema.columns
      WHERE table_schema = $1
      ORDER BY table_name, ordinal_position`,
    [DATA_SCHEMA],
  );
  const tables = new Map<string, Map<string, string>>();
  for (const row of rows) {
    let columns = tables.get(row.table_name);
    if (!columns) {
      columns = new Map();
      tables.set(row.table_name, columns);
    }
    // information_schema reports every array as ARRAY; its element type is the
    // udt_name without the leading underscore (_text is text[]).
    const type = row.data_type === 'ARRAY' ? `${row.udt_name.replace(/^_/, '')}[]` : row.data_type;
    columns.set(row.column_name, type);
  }
  return tables;
}

/** The CREATE TABLE statement for an object: system columns, then a column per field. */
export function createTableSql(schema: ObjectSchema): string {
  const columns = [
    'id uuid PRIMARY KEY',
    'created_at timestamptz NOT NULL',
    'updated_at timestamptz NOT NULL',
    // Field columns are always nullable: required is enforced by the API, so
    // a field can be added or made required on a table that already has rows.
    ...schema.fields.map((field) => `${quoteIdentifier(field.name)} ${COLUMN_TYPES[field.type]}`),
  ];
  return `CREATE TABLE ${tableName(schema.name)} (\n  ${columns.join(',\n  ')}\n)`;
}

/**
 * Brings the database in line with the schemas, in one transaction:
 *
 * - a table is created for each new object, and a column for each new field;
 * - columns and tables that no schema uses are kept, with a warning;
 * - a column whose type differs from its field's type is a conflict.
 *
 * @throws {SchemaSyncError} listing every conflict; nothing is changed then.
 */
export async function syncTables(
  db: Database,
  schemas: ReadonlyMap<string, ObjectSchema>,
): Promise<SyncReport> {
  return db.transaction(async (tx) => {
    await tx.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(DATA_SCHEMA)}`);
    const tables = await existingColumns(tx);
    const report: SyncReport = { createdTables: [], addedColumns: [], warnings: [] };
    const conflicts: string[] = [];

    for (const schema of schemas.values()) {
      const columns = tables.get(schema.name);
      if (!columns) {
        await tx.query(createTableSql(schema));
        report.createdTables.push(schema.name);
        continue;
      }

      for (const [name, type] of Object.entries(SYSTEM_COLUMNS)) {
        const actual = columns.get(name);
        if (actual !== type) {
          conflicts.push(
            `${schema.name}.${name}: the system column ${actual ? `has type ${actual}` : 'is missing'}; expected ${type}`,
          );
        }
      }

      for (const field of schema.fields) {
        const expected = COLUMN_TYPES[field.type];
        const actual = columns.get(field.name);
        if (actual === undefined) {
          await tx.query(
            `ALTER TABLE ${tableName(schema.name)} ADD COLUMN ${quoteIdentifier(field.name)} ${expected}`,
          );
          report.addedColumns.push(`${schema.name}.${field.name}`);
        } else if (actual !== expected) {
          conflicts.push(
            `${schema.name}.${field.name}: the column has type ${actual}, but the field type ${field.type} needs ${expected}`,
          );
        }
      }

      const fieldNames = new Set(schema.fields.map((field) => field.name));
      for (const column of columns.keys()) {
        if (!fieldNames.has(column) && !(column in SYSTEM_COLUMNS)) {
          report.warnings.push(
            `${schema.name}.${column}: no field in the schema uses this column; it is kept with its data`,
          );
        }
      }
    }

    for (const table of tables.keys()) {
      if (!schemas.has(table)) {
        report.warnings.push(
          `${table}: no schema defines this object; its table is kept with its data`,
        );
      }
    }

    if (conflicts.length > 0) throw new SchemaSyncError(conflicts);
    return report;
  });
}
