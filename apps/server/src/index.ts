import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { MemoryRecordStore } from './records/store.js';
import { loadSchemaDirectory } from './schema/directory.js';

// Load the repo-root .env file when present (from src/ in development and
// dist/ in production, the root is three levels up).
const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const config = loadConfig();

// Refuse to start when any schema is invalid, listing every problem.
let schemas: Awaited<ReturnType<typeof loadSchemaDirectory>>;
try {
  schemas = await loadSchemaDirectory(config.schemaDir);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const app = buildApp({
  logger: { level: config.logLevel },
  schemas,
  store: new MemoryRecordStore(),
});

if (schemas.size === 0) {
  app.log.warn(`No object schemas found in ${config.schemaDir}`);
} else {
  app.log.info(`Serving objects: ${[...schemas.keys()].join(', ')}`);
}

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}
