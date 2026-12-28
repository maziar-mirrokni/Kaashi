// Object schemas kept in PostgreSQL (or PGlite). See docs/database.md.

import { type FieldSchema, type ObjectSchema, validateObjectSchema } from '@kaashi/shared';
import { type Database, type Queryable, quoteIdentifier } from '../db/database.js';
import { COLUMN_TYPES, createTableSql, DATA_SCHEMA, tableName } from '../db/sync.js';
import { BaseSchemaStore, SchemaConflictError } from './store.js';

/** The Postgres schema (namespace) for Kaashi's own tables. */
export const PLATFORM_SCHEMA = 'kaashi';

/** One row per object: its schema document, as the schema API returns it. */
const SCHEMAS_TABLE = `${quoteIdentifier(PLATFORM_SCHEMA)}.object_schemas`;

/** A stored schema is invalid: the database was changed by hand. */
export class StoredSchemaError extends Error {
  override readonly name = 'StoredSchemaError';

  constructor(readonly problems: readonly string[]) {
    const noun = problems.length === 1 ? 'schema is' : 'schemas are';
    super(
      `${problems.length} stored ${noun} invalid in ${SCHEMAS_TABLE}:${problems
        .map((problem) => `\n  - ${problem}`)
        .join('')}`,
    );
  }
}

/**
 * Keeps each object's schema as a row in `kaashi.object_schemas`. Every change
 * updates the row and the object's table in one transaction, so they can't
 * get out of step.
 */
export class PostgresSchemaStore extends BaseSchemaStore {
  private constructor(
    private readonly db: Database,
    schemas: ObjectSchema[],
  ) {
    super(schemas);
  }

  /**
   * Creates Kaashi's tables if needed, then loads every stored schema.
   * @throws {StoredSchemaError} when a stored schema is invalid.
   */
  static async open(db: Database): Promise<PostgresSchemaStore> {
    await db.transaction(async (tx) => {
      await tx.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(PLATFORM_SCHEMA)}`);
      await tx.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(DATA_SCHEMA)}`);
      await tx.query(
        `CREATE TABLE IF NOT EXISTS ${SCHEMAS_TABLE} (
           name text PRIMARY KEY,
           document jsonb NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           updated_at timestamptz NOT NULL DEFAULT now()
         )`,
      );
    });

    const rows = await db.query<{ name: string; document: unknown }>(
      `SELECT name, document FROM ${SCHEMAS_TABLE} ORDER BY created_at, name`,
    );
    const schemas: ObjectSchema[] = [];
    const problems: string[] = [];
    for (const row of rows) {
      const result = validateObjectSchema(row.document);
      if (!result.ok) {
        const issues = result.issues.map(
          (issue) => `${issue.path || '(document)'}: ${issue.message}`,
        );
        problems.push(`${row.name}: ${issues.join('; ')}`);
      } else if (result.schema.name !== row.name) {
        problems.push(`${row.name}: the document is named "${result.schema.name}"`);
      } else {
        schemas.push(result.schema);
      }
    }
    if (problems.length > 0) throw new StoredSchemaError(problems);

    return new PostgresSchemaStore(db, schemas);
  }

  protected async storeObject(schema: ObjectSchema): Promise<void> {
    await this.db.transaction(async (tx) => {
      // A table without a schema is left from an earlier object of that name,
      // such as one from before schemas were stored here. An empty one is
      // replaced; one with records is kept with its data (ADR-0040).
      const [table] = await tx.query<{ exists: boolean }>(
        `SELECT to_regclass($1) IS NOT NULL AS exists`,
        [tableName(schema.name)],
      );
      if (table?.exists) {
        const [rows] = await tx.query<{ has_rows: boolean }>(
          `SELECT EXISTS (SELECT 1 FROM ${tableName(schema.name)}) AS has_rows`,
        );
        if (rows?.has_rows) {
          throw new SchemaConflictError(
            'table-exists',
            `The database already has a table ${DATA_SCHEMA}.${schema.name} with records but no schema. Choose another name, or remove the table first.`,
          );
        }
        await tx.query(`DROP TABLE ${tableName(schema.name)}`);
      }
      await tx.query(`INSERT INTO ${SCHEMAS_TABLE} (name, document) VALUES ($1, $2::jsonb)`, [
        schema.name,
        JSON.stringify(schema),
      ]);
      await tx.query(createTableSql(schema));
    });
  }

  protected async removeObject(object: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(`DELETE FROM ${SCHEMAS_TABLE} WHERE name = $1`, [object]);
      await tx.query(`DROP TABLE IF EXISTS ${tableName(object)}`);
    });
  }

  protected async storeField(schema: ObjectSchema, field: FieldSchema): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.#updateDocument(tx, schema);
      await tx.query(
        `ALTER TABLE ${tableName(schema.name)} ADD COLUMN ${quoteIdentifier(field.name)} ${COLUMN_TYPES[field.type]}`,
      );
    });
  }

  protected async removeField(schema: ObjectSchema, field: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.#updateDocument(tx, schema);
      await tx.query(
        `ALTER TABLE ${tableName(schema.name)} DROP COLUMN IF EXISTS ${quoteIdentifier(field)}`,
      );
    });
  }

  async #updateDocument(tx: Queryable, schema: ObjectSchema): Promise<void> {
    await tx.query(
      `UPDATE ${SCHEMAS_TABLE} SET document = $2::jsonb, updated_at = now() WHERE name = $1`,
      [schema.name, JSON.stringify(schema)],
    );
  }
}
