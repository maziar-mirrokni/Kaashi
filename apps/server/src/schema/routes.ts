// The schema API: list, create and delete objects and their fields. Changes
// apply at once: the record API serves a new object as soon as it is created.
// See docs/api.md.

import {
  type FieldSchema,
  type ObjectSchema,
  type SchemaIssue,
  validateNewField,
  validateObjectSchema,
} from '@kaashi/shared';
import type { FastifyInstance } from 'fastify';
import { PROBLEM_TYPES, ProblemError } from '../problems.js';
import { type SchemaConflict, SchemaConflictError, type SchemaStore } from './store.js';

interface ObjectParams {
  object: string;
}

interface FieldParams extends ObjectParams {
  field: string;
}

const BASE = '/api/schemas';

const CONFLICTS: Record<SchemaConflict, { type: string; title: string }> = {
  'object-exists': { type: PROBLEM_TYPES.objectExists, title: 'Object exists' },
  'table-exists': { type: PROBLEM_TYPES.tableExists, title: 'Table exists' },
  'field-exists': { type: PROBLEM_TYPES.fieldExists, title: 'Field exists' },
  'last-field': { type: PROBLEM_TYPES.lastField, title: 'Last field' },
};

function invalid(what: string, issues: SchemaIssue[]): ProblemError {
  const count = issues.length;
  return new ProblemError({
    type: PROBLEM_TYPES.validationFailed,
    title: 'Validation failed',
    status: 400,
    detail: `The ${what} has ${count} ${count === 1 ? 'problem' : 'problems'}.`,
    issues,
  });
}

function conflict(error: SchemaConflictError): ProblemError {
  return new ProblemError({ ...CONFLICTS[error.conflict], status: 409, detail: error.message });
}

/** Runs a schema change, sending a refused change as a 409 problem. */
async function change<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw error instanceof SchemaConflictError ? conflict(error) : error;
  }
}

function unknownObject(object: string): ProblemError {
  return new ProblemError({
    type: PROBLEM_TYPES.unknownObject,
    title: 'Unknown object',
    status: 404,
    detail: `There is no object named "${object}".`,
  });
}

export function registerSchemaRoutes(app: FastifyInstance, store: SchemaStore): void {
  function schemaOf(object: string): ObjectSchema {
    const schema = store.schemas.get(object);
    if (!schema) throw unknownObject(object);
    return schema;
  }

  function unknownField(schema: ObjectSchema, field: string): ProblemError {
    return new ProblemError({
      type: PROBLEM_TYPES.unknownField,
      title: 'Unknown field',
      status: 404,
      detail: `The ${schema.label} object has no field named "${field}".`,
    });
  }

  function fieldOf(schema: ObjectSchema, field: string): FieldSchema {
    const found = schema.fields.find((existing) => existing.name === field);
    if (!found) throw unknownField(schema, field);
    return found;
  }

  app.get(BASE, async () => ({ items: [...store.schemas.values()] }));

  app.post(BASE, async (request, reply) => {
    const result = validateObjectSchema(request.body);
    if (!result.ok) throw invalid('schema', result.issues);
    const { schema } = result;
    await change(() => store.createObject(schema));
    return reply.code(201).header('location', `${BASE}/${schema.name}`).send(schema);
  });

  app.get<{ Params: ObjectParams }>(`${BASE}/:object`, async (request) =>
    schemaOf(request.params.object),
  );

  app.delete<{ Params: ObjectParams }>(`${BASE}/:object`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    // Another request may delete it in between; the result is the same.
    await store.deleteObject(schema.name);
    return reply.code(204).send();
  });

  app.post<{ Params: ObjectParams }>(`${BASE}/:object/fields`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    const body = request.body;
    // A name the object already uses is a conflict, not a validation problem.
    const name =
      typeof body === 'object' && body !== null ? (body as { name?: unknown }).name : undefined;
    if (schema.fields.some((existing) => existing.name === name)) {
      throw conflict(
        new SchemaConflictError(
          'field-exists',
          `The ${schema.label} object has a field named "${String(name)}" already.`,
        ),
      );
    }
    const result = validateNewField(schema, body);
    if (!result.ok) throw invalid('field', result.issues);
    const { field } = result;
    const updated = await change(() => store.addField(schema.name, field));
    if (!updated) throw unknownObject(schema.name);
    return reply
      .code(201)
      .header('location', `${BASE}/${schema.name}/fields/${field.name}`)
      .send(field);
  });

  app.get<{ Params: FieldParams }>(`${BASE}/:object/fields/:field`, async (request) =>
    fieldOf(schemaOf(request.params.object), request.params.field),
  );

  app.delete<{ Params: FieldParams }>(`${BASE}/:object/fields/:field`, async (request, reply) => {
    const schema = schemaOf(request.params.object);
    const field = fieldOf(schema, request.params.field);
    const updated = await change(() => store.deleteField(schema.name, field.name));
    if (!updated) throw unknownField(schema, field.name);
    return reply.code(204).send();
  });
}
