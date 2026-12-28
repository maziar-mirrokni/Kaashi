// Starts the built server (npm run build) for the end-to-end tests, on a
// database of its own: E2E_DATABASE_URL when set (CI uses a fresh PostgreSQL
// database), otherwise a PGlite folder that is emptied first. Variables set
// here take precedence over the repo-root .env file, so the tests never touch
// development data.

import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const entry = `${repoRoot}apps/server/dist/index.js`;
const pgliteDir = '.data/e2e';

if (!existsSync(entry)) {
  console.error('The server is not built. Run npm run build first.');
  process.exit(1);
}

const databaseUrl = process.env.E2E_DATABASE_URL ?? '';
if (!databaseUrl) {
  rmSync(`${repoRoot}${pgliteDir}`, { recursive: true, force: true });
}

const server = spawn(process.execPath, [entry], {
  cwd: repoRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: process.env.PORT ?? '3100',
    LOG_LEVEL: 'warn',
    DATABASE_URL: databaseUrl,
    PGLITE_DIR: pgliteDir,
  },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.kill(signal));
}
server.on('exit', (code) => process.exit(code ?? 0));
