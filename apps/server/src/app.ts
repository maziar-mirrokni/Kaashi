import type { ObjectSchema } from '@kaashi/shared';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerProblemHandlers } from './problems.js';
import { registerRecordRoutes } from './records/routes.js';
import { MemoryRecordStore, type RecordStore } from './records/store.js';
import { registerSchemaRoutes } from './schema/routes.js';
import { MemorySchemaStore, type SchemaStore } from './schema/store.js';
import { registerWebApp } from './web.js';

export interface AppOptions extends FastifyServerOptions {
  /** Where object schemas are kept. Defaults to an in-memory store of `schemas`. */
  schemaStore?: SchemaStore;
  /** The objects the default in-memory schema store starts with. */
  schemas?: ReadonlyMap<string, ObjectSchema>;
  /** Where records are kept. Defaults to an empty in-memory store. */
  store?: RecordStore;
  /** Folder of the built web app to serve; nothing is served when missing. */
  webDir?: string | undefined;
  /** The build being run, reported by the health endpoint. Defaults to `dev`. */
  version?: string;
}

// Builds the Fastify application without starting it, so tests can call it
// with `app.inject()` and no network port.
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const {
    schemas = new Map(),
    store = new MemoryRecordStore(),
    schemaStore = new MemorySchemaStore(
      schemas.values(),
      store instanceof MemoryRecordStore ? store : undefined,
    ),
    webDir,
    version = 'dev',
    ...fastifyOptions
  } = options;
  const app = Fastify(fastifyOptions);

  registerProblemHandlers(app, webDir ? registerWebApp(app, webDir) : undefined);

  app.get(
    '/api/health',
    {
      // Health checks run every few seconds (Docker, hosting); keep them out of the log.
      logLevel: 'warn',
      schema: {
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string', const: 'ok' },
              version: { type: 'string' },
            },
            required: ['status', 'version'],
          },
        },
      },
    },
    async () => ({ status: 'ok' as const, version }),
  );

  registerSchemaRoutes(app, schemaStore);
  registerRecordRoutes(app, { schemas: schemaStore.schemas, store });

  return app;
}
