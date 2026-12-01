import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SCHEMA_DIR } from '../src/config.js';
import { loadSchemaDirectory, SchemaDirectoryError } from '../src/schema/directory.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'kaashi-schemas-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function schemaJson(name: string): string {
  return JSON.stringify({ formatVersion: 1, name, fields: [{ name: 'name', type: 'text' }] });
}

async function loadError(directory: string): Promise<SchemaDirectoryError> {
  const error = await loadSchemaDirectory(directory).then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(SchemaDirectoryError);
  return error as SchemaDirectoryError;
}

describe('loadSchemaDirectory', () => {
  it('loads the repo schemas', async () => {
    const schemas = await loadSchemaDirectory(DEFAULT_SCHEMA_DIR);

    expect(schemas.get('vendor')?.label).toBe('Vendor');
  });

  it('loads every .json file, keyed by object name, and ignores other files', async () => {
    await writeFile(path.join(dir, 'vendor.json'), schemaJson('vendor'));
    await writeFile(path.join(dir, 'item.json'), schemaJson('item'));
    await writeFile(path.join(dir, 'README.md'), '# not a schema');
    await mkdir(path.join(dir, 'drafts'));

    const schemas = await loadSchemaDirectory(dir);

    expect([...schemas.keys()]).toEqual(['item', 'vendor']);
  });

  it('returns no schemas for an empty folder', async () => {
    expect((await loadSchemaDirectory(dir)).size).toBe(0);
  });

  it('reports every invalid schema file at once', async () => {
    await writeFile(path.join(dir, 'a.json'), '{ not json');
    await writeFile(path.join(dir, 'item.json'), schemaJson('item'));
    await writeFile(path.join(dir, 'b.json'), schemaJson('wrong_name'));

    const error = await loadError(dir);

    expect(error.errors.map((each) => path.basename(each.file))).toEqual(['a.json', 'b.json']);
    expect(error.message).toMatch(/^2 schema files are invalid in /);
    expect(error.message).toContain('Invalid JSON in schema file');
    expect(error.message).toContain('must be in a file named wrong_name.json');
  });

  it('fails when the folder does not exist', async () => {
    const error = await loadError(path.join(dir, 'missing'));

    expect(error.errors).toEqual([]);
    expect(error.message).toMatch(/^Cannot read schema folder .*: folder not found$/);
  });
});
