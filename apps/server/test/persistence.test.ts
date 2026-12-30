import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DataRecord } from '@kaashi/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PGLITE_DIR, type ServerConfig } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { SchemaSyncError } from '../src/db/sync.js';
import { StoredSchemaError } from '../src/schema/postgres-store.js';
import { type RunningServer, startServer } from '../src/server.js';
import { type DatabaseLocation, testEngines } from './helpers/databases.js';

function configFor(location: DatabaseLocation): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 0,
    logLevel: 'silent',
    databaseUrl: location.databaseUrl,
    pgliteDir: location.pgliteDir,
    version: 'test',
  };
}

const vendorSchema = {
  formatVersion: 1,
  name: 'vendor',
  label: 'Vendor',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'contact_email', type: 'text' },
    { name: 'rating', type: 'number' },
    { name: 'is_active', label: 'Active', type: 'boolean', required: false },
    { name: 'since', type: 'date' },
  ],
};

const acme = {
  name: 'Acme Supplies',
  contact_email: 'sales@acme.example',
  rating: 4.5,
  is_active: true,
  since: '2024-02-29',
};

describe.each(testEngines)('the server on $name', (engine) => {
  let location: DatabaseLocation;
  let server: RunningServer | undefined;

  beforeEach(async () => {
    location = await engine.createLocation();
  });

  afterEach(async () => {
    await server?.close();
    server = undefined;
    await location.remove();
  });

  async function start(): Promise<RunningServer> {
    server = await startServer(configFor(location), { listen: false });
    return server;
  }

  async function stop(): Promise<void> {
    await server?.close();
    server = undefined;
  }

  async function restart(): Promise<RunningServer> {
    await stop();
    return start();
  }

  /** Runs SQL on the database while no server is running, as a hand edit would. */
  async function editDatabase(sql: string): Promise<void> {
    const db = await openDatabase({ url: location.databaseUrl, dataDir: location.pgliteDir });
    try {
      await db.query(sql);
    } finally {
      await db.close();
    }
  }

  async function createVendor(app: RunningServer['app']): Promise<void> {
    const response = await app.inject({ method: 'POST', url: '/api/schemas', body: vendorSchema });
    expect(response.statusCode).toBe(201);
  }

  it('starts with no objects in a new database', async () => {
    const { app } = await start();

    expect((await app.inject({ method: 'GET', url: '/api/schemas' })).json()).toEqual({
      items: [],
    });
    expect((await app.inject({ method: 'GET', url: '/api/data/vendor' })).statusCode).toBe(404);
  });

  it('serves the web app only once it is built', async () => {
    const webDir = await mkdtemp(path.join(tmpdir(), 'kaashi-web-'));
    try {
      server = await startServer(configFor(location), { listen: false, webDir });
      expect((await server.app.inject({ method: 'GET', url: '/' })).statusCode).toBe(404);
      await stop();

      await writeFile(path.join(webDir, 'index.html'), '<!doctype html><title>Kaashi</title>');
      server = await startServer(configFor(location), { listen: false, webDir });
      const page = await server.app.inject({ method: 'GET', url: '/' });
      expect(page.statusCode).toBe(200);
      expect(page.body).toContain('<title>Kaashi</title>');
    } finally {
      await stop();
      await rm(webDir, { recursive: true, force: true });
    }
  });

  it('keeps objects and fields created through the schema API across a restart', async () => {
    let { app } = await start();
    await createVendor(app);
    const added = await app.inject({
      method: 'POST',
      url: '/api/schemas/vendor/fields',
      body: { name: 'country', type: 'text' },
    });
    expect(added.statusCode).toBe(201);
    const removed = await app.inject({
      method: 'DELETE',
      url: '/api/schemas/vendor/fields/contact_email',
    });
    expect(removed.statusCode).toBe(204);
    const before = (await app.inject({ method: 'GET', url: '/api/schemas/vendor' })).json();

    const restarted = await restart();
    app = restarted.app;

    expect((await app.inject({ method: 'GET', url: '/api/schemas' })).json()).toEqual({
      items: [before],
    });
    expect(before.fields.map((field: { name: string }) => field.name)).toEqual([
      'name',
      'rating',
      'is_active',
      'since',
      'country',
    ]);
    const columns = await restarted.db.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'data' AND table_name = 'vendor'
        ORDER BY ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual([
      'id',
      'created_at',
      'updated_at',
      'name',
      'rating',
      'is_active',
      'since',
      'country',
    ]);
  });

  it('keeps records created, replaced and deleted through the API across a restart', async () => {
    let { app } = await start();
    await createVendor(app);
    const created = (
      await app.inject({ method: 'POST', url: '/api/data/vendor', body: acme })
    ).json<DataRecord>();
    const other = (
      await app.inject({
        method: 'POST',
        url: '/api/data/vendor',
        body: { name: 'Globex', is_active: false },
      })
    ).json<DataRecord>();
    const replaced = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: { ...acme, rating: 5, contact_email: null },
    });
    expect(replaced.statusCode).toBe(200);
    const deleted = await app.inject({ method: 'DELETE', url: `/api/data/vendor/${other.id}` });
    expect(deleted.statusCode).toBe(204);

    ({ app } = await restart());

    const list = await app.inject({ method: 'GET', url: '/api/data/vendor' });
    expect(list.json()).toEqual({ items: [replaced.json()] });
    expect(replaced.json()).toEqual({
      id: created.id,
      created_at: created.created_at,
      updated_at: expect.any(String),
      ...acme,
      rating: 5,
      contact_email: null,
    });
    const one = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(one.json()).toEqual(replaced.json());
  });

  it('adds a new required field to existing records as null, and requires it on the next save', async () => {
    let { app } = await start();
    await createVendor(app);
    const created = (
      await app.inject({ method: 'POST', url: '/api/data/vendor', body: acme })
    ).json<DataRecord>();

    await app.inject({
      method: 'POST',
      url: '/api/schemas/vendor/fields',
      body: { name: 'country', type: 'text', required: true },
    });
    ({ app } = await restart());

    const one = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(one.json()).toMatchObject({ name: 'Acme Supplies', country: null });
    const save = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: one.json(),
    });
    expect(save.statusCode).toBe(400);
    expect(save.json().issues).toEqual([{ path: 'country', message: 'is required' }]);
  });

  it('reads fields added to existing records as unchecked or empty, and stores choices', async () => {
    let { app } = await start();
    await createVendor(app);
    const created = (
      await app.inject({ method: 'POST', url: '/api/data/vendor', body: acme })
    ).json<DataRecord>();

    for (const field of [
      { name: 'preferred', type: 'boolean' },
      { name: 'tier', type: 'choice', options: [{ value: 'gold' }, { value: 'silver' }] },
      {
        name: 'regions',
        type: 'multi_choice',
        options: [{ value: 'eu' }, { value: 'us' }, { value: 'asia' }],
      },
    ]) {
      const added = await app.inject({
        method: 'POST',
        url: '/api/schemas/vendor/fields',
        body: field,
      });
      expect(added.statusCode).toBe(201);
    }

    ({ app } = await restart());
    const read = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
    expect(read.json()).toMatchObject({ preferred: false, tier: null, regions: [] });

    const replaced = await app.inject({
      method: 'PUT',
      url: `/api/data/vendor/${created.id}`,
      body: { ...acme, tier: 'gold', regions: ['us', 'eu'] },
    });
    expect(replaced.statusCode).toBe(200);

    ({ app } = await restart());
    const list = await app.inject({ method: 'GET', url: '/api/data/vendor' });
    expect(list.json().items).toMatchObject([
      { preferred: false, tier: 'gold', regions: ['eu', 'us'] },
    ]);
    const columns = await server?.db.query<{ data_type: string; udt_name: string }>(
      `SELECT data_type, udt_name FROM information_schema.columns
        WHERE table_schema = 'data' AND table_name = 'vendor' AND column_name = 'regions'`,
    );
    expect(columns).toEqual([{ data_type: 'ARRAY', udt_name: '_text' }]);

    // The startup check accepts the array column: another restart works.
    ({ app } = await restart());
    expect((await app.inject({ method: 'GET', url: '/api/data/vendor' })).statusCode).toBe(200);
  });

  it('refuses to start when a stored field type no longer matches its column, and keeps the data', async () => {
    let { app } = await start();
    await createVendor(app);
    await app.inject({ method: 'POST', url: '/api/data/vendor', body: acme });
    await stop();

    // Only a hand edit of the database can cause this; the API never does.
    const setRatingType = (type: string) =>
      editDatabase(
        `UPDATE kaashi.object_schemas
            SET document = jsonb_set(document, '{fields,2,type}', '"${type}"')
          WHERE name = 'vendor'`,
      );
    await setRatingType('text');
    await expect(start()).rejects.toThrow(SchemaSyncError);

    await setRatingType('number');
    ({ app } = await start());
    const list = await app.inject({ method: 'GET', url: '/api/data/vendor' });
    expect(list.json().items).toMatchObject([{ name: 'Acme Supplies', rating: 4.5 }]);
  });

  it('refuses to start when a stored schema is invalid', async () => {
    const { app } = await start();
    await createVendor(app);
    await stop();
    await editDatabase(
      `UPDATE kaashi.object_schemas SET document = document - 'fields' WHERE name = 'vendor'`,
    );

    const failure = start();
    await expect(failure).rejects.toThrow(StoredSchemaError);
    await expect(failure).rejects.toThrow('vendor: fields: is required');
  });
});

describe('startServer', () => {
  it('fails when the database cannot be reached', async () => {
    await expect(
      startServer(
        {
          host: '127.0.0.1',
          port: 0,
          logLevel: 'silent',
          databaseUrl: 'postgres://kaashi:secret@127.0.0.1:1/kaashi',
          pgliteDir: PGLITE_DIR,
          version: 'test',
        },
        { listen: false },
      ),
    ).rejects.toThrow(/ECONNREFUSED/);
  });
});
