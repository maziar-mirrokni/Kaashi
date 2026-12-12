import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { startServer } from './server.js';

// Load the repo-root .env file when present (from src/ in development and
// dist/ in production, the root is three levels up).
const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

let server: Awaited<ReturnType<typeof startServer>>;
try {
  server = await startServer(loadConfig());
} catch (error) {
  // Invalid schemas, an unreachable database or a table that conflicts with
  // its schema: print every problem and refuse to start.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void server.close().then(() => process.exit(0));
  });
}
