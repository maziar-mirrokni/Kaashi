import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import type { ServerConfig } from './config.js';
import { type Database, openDatabase } from './db/database.js';
import { syncTables } from './db/sync.js';
import { PostgresRecordStore } from './records/postgres-store.js';
import { loadSchemaDirectory } from './schema/directory.js';

export interface RunningServer {
  app: FastifyInstance;
  db: Database;
  /** Stops the server and closes the database. */
  close(): Promise<void>;
}

/**
 * Starts Kaashi: loads the schemas, opens the database, creates or updates the
 * object tables, and builds the app. Listens on the configured address unless
 * `listen` is false (tests call the app with `inject()` instead).
 *
 * @throws when a schema is invalid, the database cannot be opened, or a table
 *   conflicts with its schema. The database is left unchanged and closed then.
 */
export async function startServer(
  config: ServerConfig,
  { listen = true }: { listen?: boolean } = {},
): Promise<RunningServer> {
  const schemas = await loadSchemaDirectory(config.schemaDir);
  const db = await openDatabase({ url: config.databaseUrl, dataDir: config.pgliteDir });

  let app: FastifyInstance | undefined;
  try {
    const sync = await syncTables(db, schemas);

    app = buildApp({
      logger: { level: config.logLevel },
      schemas,
      store: new PostgresRecordStore(db, schemas),
    });

    app.log.info(`Database: ${db.description}`);
    if (schemas.size === 0) {
      app.log.warn(`No object schemas found in ${config.schemaDir}`);
    } else {
      app.log.info(`Serving objects: ${[...schemas.keys()].join(', ')}`);
    }
    for (const table of sync.createdTables) app.log.info(`Created table for ${table}`);
    for (const column of sync.addedColumns) app.log.info(`Added column ${column}`);
    for (const warning of sync.warnings) app.log.warn(warning);

    if (listen) {
      await app.listen({ host: config.host, port: config.port });
    } else {
      await app.ready();
    }
  } catch (error) {
    await app?.close();
    await db.close();
    throw error;
  }

  const running = app;
  return {
    app: running,
    db,
    async close() {
      await running.close();
      await db.close();
    },
  };
}
