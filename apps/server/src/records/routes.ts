// The generated record API: one set of routes serves every object, looking up
// the object's schema on each request. See docs/api.md.

import { type ObjectSchema, type RecordValues, validateRecord } from '@kaashi/shared';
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

  function valuesOf(schema: ObjectSchema, body: unknown): RecordValues {
    const result = validateRecord(schema, body);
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

  app.get<{ Params: ObjectParams }>(`${BASE}/:object`, async (request) => {
    const schema = schemaOf(request.params.object);
    return { items: await store.list(schema.name) };
  });

  app.post<{ Params: ObjectParams }>(`${BASE}/:object`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    const record = await store.create(schema.name, valuesOf(schema, request.body));
    return reply.code(201).header('location', `${BASE}/${schema.name}/${record.id}`).send(record);
  });

  app.get<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request) => {
    const schema = schemaOf(request.params.object);
    const record = await store.get(schema.name, request.params.id);
    if (!record) throw recordNotFound(schema, request.params.id);
    return record;
  });

  app.put<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request) => {
    const schema = schemaOf(request.params.object);
    const { id } = request.params;
    if (!(await store.get(schema.name, id))) throw recordNotFound(schema, id);
    const record = await store.replace(schema.name, id, valuesOf(schema, request.body));
    if (!record) throw recordNotFound(schema, id);
    return record;
  });

  app.delete<{ Params: RecordParams }>(`${BASE}/:object/:id`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    if (!(await store.delete(schema.name, request.params.id))) {
      throw recordNotFound(schema, request.params.id);
    }
    return reply.code(204).send();
  });
}
