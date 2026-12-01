import { readdir } from 'node:fs/promises';
import path from 'node:path';
import type { ObjectSchema } from '@kaashi/shared';
import { loadObjectSchema, SchemaError } from './loader.js';

/** One or more schema files in the schema folder are invalid, or the folder cannot be read. */
export class SchemaDirectoryError extends Error {
  override readonly name = 'SchemaDirectoryError';

  constructor(
    readonly directory: string,
    /** The invalid schema files; empty when the folder itself cannot be read. */
    readonly errors: readonly SchemaError[],
    message: string,
  ) {
    super(message);
  }
}

/**
 * Loads every `*.json` file in a folder as an object schema (see
 * docs/schema-format.md), keyed by object name in file-name order. Every file
 * is checked before failing, so all invalid schemas are reported at once.
 *
 * @throws {SchemaDirectoryError} when the folder cannot be read or any schema is invalid.
 */
export async function loadSchemaDirectory(directory: string): Promise<Map<string, ObjectSchema>> {
  let entries: string[];
  try {
    entries = await readdir(directory);
  } catch (error) {
    const reason =
      (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'folder not found' : String(error);
    throw new SchemaDirectoryError(
      directory,
      [],
      `Cannot read schema folder ${directory}: ${reason}`,
    );
  }

  const files = entries.filter((entry) => entry.endsWith('.json')).sort();
  const schemas = new Map<string, ObjectSchema>();
  const errors: SchemaError[] = [];

  for (const file of files) {
    try {
      const schema = await loadObjectSchema(path.join(directory, file));
      schemas.set(schema.name, schema);
    } catch (error) {
      if (!(error instanceof SchemaError)) throw error;
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    const noun = errors.length === 1 ? 'schema file is' : 'schema files are';
    const details = errors.map((error) => `\n${error.message}`).join('');
    throw new SchemaDirectoryError(
      directory,
      errors,
      `${errors.length} ${noun} invalid in ${directory}:${details}`,
    );
  }

  return schemas;
}
