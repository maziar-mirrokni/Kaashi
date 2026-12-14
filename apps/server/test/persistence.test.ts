import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DataRecord } from '@kaashi/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SCHEMA_DIR, PGLITE_DIR, type ServerConfig } from '../src/config.js';
import { SchemaSyncError } from '../src/db/sync.js';
import { type RunningServer, startServer } from '../src/server.js';
import { type DatabaseLocation, testEngines } from './helpers/databases.js';

function configFor(location: DatabaseLocation, schemaDir = DEFAULT_SCHEMA_DIR): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 0,
    logLevel: 'silent',
    schemaDir,
    databaseUrl: location.databaseUrl,
    pgliteDir: location.pgliteDir,
    version: 'test',
  };
}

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

  async function start(schemaDir?: string): Promise<RunningServer> {
    server = await startServer(configFor(location, schemaDir), { listen: false });
    return server;
  }

  async function restart(schemaDir?: string): Promise<RunningServer> {
    await server?.close();
    server = undefined;
    return start(schemaDir);
  }

  it('serves the web app only once it is built', async () => {
    const webDir = await mkdtemp(path.join(tmpdir(), 'kaashi-web-'));
    try {
      server = await startServer(configFor(location), { listen: false, webDir });
      expect((await server.app.inject({ method: 'GET', url: '/' })).statusCode).toBe(404);
      await server.close();
      server = undefined;

      await writeFile(path.join(webDir, 'index.html'), '<!doctype html><title>Kaashi</title>');
      server = await startServer(configFor(location), { listen: false, webDir });
      const page = await server.app.inject({ method: 'GET', url: '/' });
      expect(page.statusCode).toBe(200);
      expect(page.body).toContain('<title>Kaashi</title>');
    } finally {
      await server?.close();
      server = undefined;
      await rm(webDir, { recursive: true, force: true });
    }
  });

  it('creates a table for each object on startup', async () => {
    const { db } = await start();

    const columns = await db.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'data' AND table_name = 'vendor'
        ORDER BY ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual([
      'id',
      'created_at',
      'updated_at',
      'name',
      'contact_email',
      'rating',
      'is_active',
      'since',
    ]);
  });

  it('keeps records created, replaced and deleted through the API across a restart', async () => {
    let { app } = await start();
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

  describe('when a schema file changes between restarts', () => {
    let schemaDir: string;

    beforeEach(async () => {
      schemaDir = await mkdtemp(path.join(tmpdir(), 'kaashi-schemas-'));
    });

    afterEach(async () => {
      await rm(schemaDir, { recursive: true, force: true });
    });

    async function writeVendor(fields: object[]) {
      await writeFile(
        path.join(schemaDir, 'vendor.json'),
        JSON.stringify({ formatVersion: 1, name: 'vendor', fields }),
      );
    }

    const name = { name: 'name', type: 'text', required: true };

    it('adds a new required field to existing records as null, and requires it on the next save', async () => {
      await writeVendor([name]);
      let { app } = await start(schemaDir);
      const created = (
        await app.inject({ method: 'POST', url: '/api/data/vendor', body: { name: 'Acme' } })
      ).json<DataRecord>();

      await writeVendor([name, { name: 'country', type: 'text', required: true }]);
      ({ app } = await restart(schemaDir));

      const one = await app.inject({ method: 'GET', url: `/api/data/vendor/${created.id}` });
      expect(one.json()).toMatchObject({ name: 'Acme', country: null });
      const save = await app.inject({
        method: 'PUT',
        url: `/api/data/vendor/${created.id}`,
        body: one.json(),
      });
      expect(save.statusCode).toBe(400);
      expect(save.json().issues).toEqual([{ path: 'country', message: 'is required' }]);
    });

    it('refuses to start when a field type changed, and keeps the data', async () => {
      await writeVendor([name, { name: 'rating', type: 'number' }]);
      let { app } = await start(schemaDir);
      await app.inject({
        method: 'POST',
        url: '/api/data/vendor',
        body: { name: 'Acme', rating: 4 },
      });
      await server?.close();
      server = undefined;

      await writeVendor([name, { name: 'rating', type: 'text' }]);
      await expect(start(schemaDir)).rejects.toThrow(SchemaSyncError);

      await writeVendor([name, { name: 'rating', type: 'number' }]);
      ({ app } = await start(schemaDir));
      const list = await app.inject({ method: 'GET', url: '/api/data/vendor' });
      expect(list.json().items).toMatchObject([{ name: 'Acme', rating: 4 }]);
    });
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
          schemaDir: DEFAULT_SCHEMA_DIR,
          databaseUrl: 'postgres://kaashi:secret@127.0.0.1:1/kaashi',
          pgliteDir: PGLITE_DIR,
          version: 'test',
        },
        { listen: false },
      ),
    ).rejects.toThrow(/ECONNREFUSED/);
  });
});
