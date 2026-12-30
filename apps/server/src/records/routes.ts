// The generated record API: one set of routes serves every object, looking up
// the object's schema on each request. See docs/api.md.

import {
  type DataRecord,
  type ObjectSchema,
  type RecordContext,
  type RecordValues,
  readRecord,
  validateRecord,
} from '@kaashi/shared';
import type { FastifyInstance } from 'fastify';
import { PROBLEM_TYPES, ProblemError } from '../problems.js';
import type { RecordStore } from './store.js';

export interface RecordRoutesOptions {
  /** Object schemas by object name. Read on every request. */
  schemas: ReadonlyMap<string, ObjectSchema>;
  store: RecordStore;
}

interface ObjectParams {
  object: string;
}

interface RecordParams extends ObjectParams {
  id: string;
}

const BASE = '/api/data';

export function registerRecordRoutes(app: FastifyInstance, options: RecordRoutesOptions): void {
  const { schemas, store } = options;

  function schemaOf(object: string): ObjectSchema {
    const schema = schemas.get(object);
    if (!schema) {
      throw new ProblemError({
        type: PROBLEM_TYPES.unknownObject,
        title: 'Unknown object',
        status: 404,
        detail: `There is no object named "${object}".`,
      });
    }
    return schema;
  }

  function recordNotFound(schema: ObjectSchema, id: string): ProblemError {
    return new ProblemError({
      type: PROBLEM_TYPES.recordNotFound,
      title: 'Record not found',
      status: 404,
      detail: `There is no ${schema.label} record with id "${id}".`,
    });
  }

  function valuesOf(schema: ObjectSchema, body: unknown, context?: RecordContext): RecordValues {
    const result = validateRecord(schema, body, context);
    if (result.ok) return result.values;
    const count = result.issues.length;
    throw new ProblemError({
      type: PROBLEM_TYPES.validationFailed,
      title: 'Validation failed',
      status: 400,
      detail: `The ${schema.label} record has ${count} ${count === 1 ? 'problem' : 'problems'}.`,
      issues: result.issues,
    });
  }

  /** A stored record's schema field values, as the validator compares them. */
  function storedValues(schema: ObjectSchema, record: DataRecord): RecordValues {
    const read = readRecord(schema, record);
    return Object.fromEntries(schema.fields.map((field) => [field.name, read[field.name] ?? null]));
  }

  app.get<{ Params: ObjectParams }>(`${BASE}/:object`, async (request) => {
    const schema = schemaOf(request.params.object);
    const records = await store.list(schema.name);
    return { items: records.map((record) => readRecord(schema, record)) };
  });

  app.post<{ Params: ObjectParams }>(`${BASE}/:object`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    const record = await store.create(schema.name, valuesOf(schema, request.body));
    return reply
      .code(201)
      .header('location', `${BASE}/${schema.name}/${record.id}`)
      .send(readRecord(schema, record));
  });

  app.get<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request) => {
    const schema = schemaOf(request.params.object);
    const record = await store.get(schema.name, request.params.id);
    if (!record) throw recordNotFound(schema, request.params.id);
    return readRecord(schema, record);
  });

  app.put<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request) => {
    const schema = schemaOf(request.params.object);
    const { id } = request.params;
    const existing = await store.get(schema.name, id);
    if (!existing) throw recordNotFound(schema, id);
    const values = valuesOf(schema, request.body, { existing: storedValues(schema, existing) });
    const record = await store.replace(schema.name, id, values);
    if (!record) throw recordNotFound(schema, id);
    return readRecord(schema, record);
  });

  app.delete<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    if (!(await store.delete(schema.name, request.params.id))) {
      throw recordNotFound(schema, request.params.id);
    }
    return reply.code(204).send();
  });
}
