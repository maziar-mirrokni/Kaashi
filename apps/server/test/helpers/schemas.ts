import { type ObjectSchema, validateObjectSchema } from '@kaashi/shared';

/** Validates a schema written in a test; throws if it is invalid. */
export function schemaOf(data: unknown): ObjectSchema {
  const result = validateObjectSchema(data);
  if (!result.ok) throw new Error(`invalid test schema: ${JSON.stringify(result.issues)}`);
  return result.schema;
}

/** Builds a map of schemas by object name, as the server uses. */
export function schemaMap(...schemas: ObjectSchema[]): Map<string, ObjectSchema> {
  return new Map(schemas.map((schema) => [schema.name, schema]));
}

export const vendor = schemaOf({
  formatVersion: 1,
  name: 'vendor',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'rating', type: 'number' },
  ],
});

export const item = schemaOf({
  formatVersion: 1,
  name: 'item',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'quantity', type: 'number', required: true },
  ],
});
