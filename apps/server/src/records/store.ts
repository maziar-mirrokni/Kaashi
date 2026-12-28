import type { DataRecord, RecordValues } from '@kaashi/shared';
import { v7 as uuidv7 } from 'uuid';

/**
 * Where records are kept. The API talks only to this interface, so the
 * in-memory store can be replaced by a database (V1-05) without changing the
 * routes. Records are returned as copies: changing one does not change the store.
 */
export interface RecordStore {
  /** Every record of an object, oldest first. */
  list(object: string): Promise<DataRecord[]>;
  get(object: string, id: string): Promise<DataRecord | undefined>;
  /** Adds a record, assigning its id and timestamps. */
  create(object: string, values: RecordValues): Promise<DataRecord>;
  /** Replaces a record's values. Returns nothing when the record does not exist. */
  replace(object: string, id: string, values: RecordValues): Promise<DataRecord | undefined>;
  /** Returns false when the record does not exist. */
  delete(object: string, id: string): Promise<boolean>;
}

/** Options for every record store. */
export interface RecordStoreOptions {
  /** Generates record ids. Defaults to time-ordered UUID v7. */
  generateId?: () => string;
  /** The current time. Defaults to the system clock. */
  now?: () => Date;
}

/** Keeps records in memory. Everything is lost when the server stops. */
export class MemoryRecordStore implements RecordStore {
  readonly #records = new Map<string, Map<string, DataRecord>>();
  readonly #generateId: () => string;
  readonly #now: () => Date;

  constructor(options: RecordStoreOptions = {}) {
    this.#generateId = options.generateId ?? uuidv7;
    this.#now = options.now ?? (() => new Date());
  }

  #recordsOf(object: string): Map<string, DataRecord> {
    let records = this.#records.get(object);
    if (!records) {
      records = new Map();
      this.#records.set(object, records);
    }
    return records;
  }

  async list(object: string): Promise<DataRecord[]> {
    return [...(this.#records.get(object)?.values() ?? [])].map((record) => ({ ...record }));
  }

  async get(object: string, id: string): Promise<DataRecord | undefined> {
    const record = this.#records.get(object)?.get(id);
    return record && { ...record };
  }

  async create(object: string, values: RecordValues): Promise<DataRecord> {
    const timestamp = this.#now().toISOString();
    // Schema fields can never be named like system fields (they are reserved),
    // so spreading the values after the system fields cannot overwrite them.
    const record: DataRecord = {
      id: this.#generateId(),
      created_at: timestamp,
      updated_at: timestamp,
      ...values,
    };
    this.#recordsOf(object).set(record.id, record);
    return { ...record };
  }

  async replace(object: string, id: string, values: RecordValues): Promise<DataRecord | undefined> {
    const records = this.#records.get(object);
    const existing = records?.get(id);
    if (!records || !existing) return undefined;

    const record: DataRecord = {
      id: existing.id,
      created_at: existing.created_at,
      updated_at: this.#now().toISOString(),
      ...values,
    };
    records.set(id, record);
    return { ...record };
  }

  async delete(object: string, id: string): Promise<boolean> {
    return this.#records.get(object)?.delete(id) ?? false;
  }

  // Schema changes, as the database applies them to a table. Called by
  // MemorySchemaStore; the routes never call these.

  /** Removes every record of an object. */
  dropObject(object: string): void {
    this.#records.delete(object);
  }

  /** Gives every record of an object an empty value for a new field. */
  addField(object: string, field: string): void {
    for (const record of this.#records.get(object)?.values() ?? []) {
      record[field] = null;
    }
  }

  /** Removes a field's values from every record of an object. */
  dropField(object: string, field: string): void {
    for (const record of this.#records.get(object)?.values() ?? []) {
      delete record[field];
    }
  }
}
