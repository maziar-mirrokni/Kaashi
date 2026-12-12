// Databases for tests. Every database test runs against PGlite, and also
// against a real PostgreSQL server when TEST_DATABASE_URL is set (as in CI).
// Each test database is new and empty, and is removed when disposed.

import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { type Database, openDatabase } from '../../src/db/database.js';
import { DATA_SCHEMA } from '../../src/db/sync.js';

/** A new, empty database that is not open yet: the settings a server would use for it. */
export interface DatabaseLocation {
  databaseUrl: string | undefined;
  pgliteDir: string;
  /** Deletes the database. Close every connection to it first. */
  remove(): Promise<void>;
}

export interface TestDatabase {
  /** The open connection. Replaced by `restart()`. */
  readonly db: Database;
  /** Closes the connection and opens the same database again, as a server restart does. */
  restart(): Promise<Database>;
  /** Closes the connection and deletes the database. */
  dispose(): Promise<void>;
}

export interface TestEngine {
  name: string;
  /** Prepares a new, empty database without opening it. */
  createLocation(): Promise<DatabaseLocation>;
  /** Prepares a new, empty database and opens it. */
  create(): Promise<TestDatabase>;
}

function engine(name: string, createLocation: () => Promise<DatabaseLocation>): TestEngine {
  return {
    name,
    createLocation,
    async create() {
      const location = await createLocation();
      const open = () => openDatabase({ url: location.databaseUrl, dataDir: location.pgliteDir });
      let db = await open();
      return {
        get db() {
          return db;
        },
        async restart() {
          await db.close();
          db = await open();
          return db;
        },
        async dispose() {
          await db.close();
          await location.remove();
        },
      };
    },
  };
}

const pglite = engine('PGlite', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kaashi-pglite-'));
  return {
    databaseUrl: undefined,
    pgliteDir: dir,
    remove: () => rm(dir, { recursive: true, force: true }),
  };
});

function postgres(adminUrl: string): TestEngine {
  async function admin(sql: string): Promise<void> {
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    try {
      await client.query(sql);
    } finally {
      await client.end();
    }
  }

  return engine('PostgreSQL', async () => {
    const name = `kaashi_test_${randomUUID().replaceAll('-', '')}`;
    await admin(`CREATE DATABASE ${name}`);
    const url = new URL(adminUrl);
    url.pathname = `/${name}`;
    return {
      databaseUrl: url.toString(),
      pgliteDir: '',
      remove: () => admin(`DROP DATABASE ${name} WITH (FORCE)`),
    };
  });
}

/** PGlite, plus PostgreSQL when TEST_DATABASE_URL is set. */
export const testEngines: TestEngine[] = process.env.TEST_DATABASE_URL
  ? [pglite, postgres(process.env.TEST_DATABASE_URL)]
  : [pglite];

/** Removes every object table, so the next test starts from an empty database. */
export async function resetDatabase(db: Database): Promise<void> {
  await db.query(`DROP SCHEMA IF EXISTS ${DATA_SCHEMA} CASCADE`);
}
