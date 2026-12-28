// Where object schemas are kept, and how they change at runtime. See
// docs/api.md (schema API) and docs/database.md.

import type { FieldSchema, ObjectSchema } from '@kaashi/shared';
import type { MemoryRecordStore } from '../records/store.js';

/** Why a schema change was refused. */
export type SchemaConflict =
  /** An object with this name exists already. */
  | 'object-exists'
  /** A table with the object's name exists already, with no schema. */
  | 'table-exists'
  /** The object has a field with this name already. */
  | 'field-exists'
  /** The field is the object's only field; an object needs at least one. */
  | 'last-field';

export class SchemaConflictError extends Error {
  override readonly name = 'SchemaConflictError';

  constructor(
    readonly conflict: SchemaConflict,
    message: string,
  ) {
    super(message);
  }
}

/**
 * The object schemas, and the changes the schema API makes to them. Each
 * change also creates or removes the object's storage, and applies at once:
 * `schemas` reflects it as soon as the change resolves.
 */
export interface SchemaStore {
  /** Every object schema by name, oldest first. A live view, read by the record API. */
  readonly schemas: ReadonlyMap<string, ObjectSchema>;
  /** @throws {SchemaConflictError} `object-exists` or `table-exists`. */
  createObject(schema: ObjectSchema): Promise<void>;
  /** Deletes the object and all its records. Returns false when it does not exist. */
  deleteObject(object: string): Promise<boolean>;
  /**
   * Adds a field at the end of the object. Returns the updated schema, or
   * nothing when the object does not exist.
   * @throws {SchemaConflictError} `field-exists`.
   */
  addField(object: string, field: FieldSchema): Promise<ObjectSchema | undefined>;
  /**
   * Deletes a field and its values. Returns the updated schema, or nothing
   * when the object or the field does not exist.
   * @throws {SchemaConflictError} `last-field`.
   */
  deleteField(object: string, field: string): Promise<ObjectSchema | undefined>;
}

/**
 * The rules every schema store shares. Changes run one at a time, so two
 * requests changing the same object can't overwrite each other. Subclasses
 * store each change; the map is updated only once that succeeds.
 */
export abstract class BaseSchemaStore implements SchemaStore {
  readonly #schemas: Map<string, ObjectSchema>;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(schemas: Iterable<ObjectSchema> = []) {
    this.#schemas = new Map([...schemas].map((schema) => [schema.name, schema]));
  }

  get schemas(): ReadonlyMap<string, ObjectSchema> {
    return this.#schemas;
  }

  protected abstract storeObject(schema: ObjectSchema): Promise<void>;
  protected abstract removeObject(object: string): Promise<void>;
  protected abstract storeField(schema: ObjectSchema, field: FieldSchema): Promise<void>;
  protected abstract removeField(schema: ObjectSchema, field: string): Promise<void>;

  /** Runs changes one after another, whether or not the previous one failed. */
  #exclusive<T>(change: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(change, change);
    this.#queue = result.catch(() => undefined);
    return result;
  }

  createObject(schema: ObjectSchema): Promise<void> {
    return this.#exclusive(async () => {
      if (this.#schemas.has(schema.name)) {
        throw new SchemaConflictError(
          'object-exists',
          `An object named "${schema.name}" exists already.`,
        );
      }
      await this.storeObject(schema);
      this.#schemas.set(schema.name, schema);
    });
  }

  deleteObject(object: string): Promise<boolean> {
    return this.#exclusive(async () => {
      if (!this.#schemas.has(object)) return false;
      await this.removeObject(object);
      this.#schemas.delete(object);
      return true;
    });
  }

  addField(object: string, field: FieldSchema): Promise<ObjectSchema | undefined> {
    return this.#exclusive(async () => {
      const schema = this.#schemas.get(object);
      if (!schema) return undefined;
      if (schema.fields.some((existing) => existing.name === field.name)) {
        throw new SchemaConflictError(
          'field-exists',
          `The ${schema.label} object has a field named "${field.name}" already.`,
        );
      }
      const updated: ObjectSchema = { ...schema, fields: [...schema.fields, field] };
      await this.storeField(updated, field);
      this.#schemas.set(object, updated);
      return updated;
    });
  }

  deleteField(object: string, field: string): Promise<ObjectSchema | undefined> {
    return this.#exclusive(async () => {
      const schema = this.#schemas.get(object);
      if (!schema?.fields.some((existing) => existing.name === field)) return undefined;
      if (schema.fields.length === 1) {
        throw new SchemaConflictError(
          'last-field',
          `"${field}" is the only field of the ${schema.label} object; an object needs at least one field. Delete the object instead.`,
        );
      }
      const updated: ObjectSchema = {
        ...schema,
        fields: schema.fields.filter((existing) => existing.name !== field),
      };
      await this.removeField(updated, field);
      this.#schemas.set(object, updated);
      return updated;
    });
  }
}

/**
 * Keeps schemas in memory, for tests. When given the in-memory record store,
 * keeps its records in line with each change, as the database does.
 */
export class MemorySchemaStore extends BaseSchemaStore {
  constructor(
    schemas: Iterable<ObjectSchema> = [],
    private readonly records?: MemoryRecordStore,
  ) {
    super(schemas);
  }

  protected async storeObject(): Promise<void> {}

  protected async removeObject(object: string): Promise<void> {
    this.records?.dropObject(object);
  }

  protected async storeField(schema: ObjectSchema, field: FieldSchema): Promise<void> {
    this.records?.addField(schema.name, field.name);
  }

  protected async removeField(schema: ObjectSchema, field: string): Promise<void> {
    this.records?.dropField(schema.name, field);
  }
}
