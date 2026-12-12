import type { DataRecord, ObjectSchema, RecordValues } from '@kaashi/shared';
import { validate as isUuid, v7 as uuidv7 } from 'uuid';
import { type Database, quoteIdentifier } from '../db/database.js';
import { tableName } from '../db/sync.js';
import type { RecordStore, RecordStoreOptions } from './store.js';

const SYSTEM_COLUMNS = ['id', 'created_at', 'updated_at'];

/**
 * Keeps records in PostgreSQL (or PGlite), one table per object, as created by
 * `syncTables`. Reads only the columns of the current schema, so columns left
 * behind by removed fields are never returned.
 */
export class PostgresRecordStore implements RecordStore {
  readonly #generateId: () => string;
  readonly #now: () => Date;

  constructor(
    private readonly db: Database,
    /** Object schemas by name: the same map the routes use. */
    private readonly schemas: ReadonlyMap<string, ObjectSchema>,
    options: RecordStoreOptions = {},
  ) {
    this.#generateId = options.generateId ?? uuidv7;
    this.#now = options.now ?? (() => new Date());
  }

  #schema(object: string): ObjectSchema {
    const schema = this.schemas.get(object);
    if (!schema) throw new Error(`No schema for object "${object}"`);
    return schema;
  }

  /** The record's columns in order: system fields, then fields in schema order. */
  #columns(schema: ObjectSchema): string {
    return [...SYSTEM_COLUMNS, ...schema.fields.map((field) => field.name)]
      .map(quoteIdentifier)
      .join(', ');
  }

  #fieldValues(schema: ObjectSchema, values: RecordValues): unknown[] {
    return schema.fields.map((field) => values[field.name] ?? null);
  }

  async list(object: string): Promise<DataRecord[]> {
    const schema = this.#schema(object);
    // UUID v7 ids sort in creation order.
    return this.db.query<DataRecord>(
      `SELECT ${this.#columns(schema)} FROM ${tableName(object)} ORDER BY id`,
    );
  }

  async get(object: string, id: string): Promise<DataRecord | undefined> {
    const schema = this.#schema(object);
    // Postgres rejects malformed UUIDs with an error; such an id simply does not exist.
    if (!isUuid(id)) return undefined;
    const rows = await this.db.query<DataRecord>(
      `SELECT ${this.#columns(schema)} FROM ${tableName(object)} WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  async create(object: string, values: RecordValues): Promise<DataRecord> {
    const schema = this.#schema(object);
    const timestamp = this.#now().toISOString();
    const params = [this.#generateId(), timestamp, timestamp, ...this.#fieldValues(schema, values)];
    const placeholders = params.map((_, index) => `$${index + 1}`).join(', ');
    const rows = await this.db.query<DataRecord>(
      `INSERT INTO ${tableName(object)} (${this.#columns(schema)})
       VALUES (${placeholders})
       RETURNING ${this.#columns(schema)}`,
      params,
    );
    const record = rows[0];
    if (!record) throw new Error(`Inserting a ${object} record returned no row`);
    return record;
  }

  async replace(object: string, id: string, values: RecordValues): Promise<DataRecord | undefined> {
    const schema = this.#schema(object);
    if (!isUuid(id)) return undefined;
    const assignments = ['updated_at', ...schema.fields.map((field) => field.name)]
      .map((column, index) => `${quoteIdentifier(column)} = $${index + 2}`)
      .join(', ');
    const rows = await this.db.query<DataRecord>(
      `UPDATE ${tableName(object)} SET ${assignments}
        WHERE id = $1
       RETURNING ${this.#columns(schema)}`,
      [id, this.#now().toISOString(), ...this.#fieldValues(schema, values)],
    );
    return rows[0];
  }

  async delete(object: string, id: string): Promise<boolean> {
    this.#schema(object);
    if (!isUuid(id)) return false;
    const rows = await this.db.query(
      `DELETE FROM ${tableName(object)} WHERE id = $1 RETURNING id`,
      [id],
    );
    return rows.length > 0;
  }
}
