// Server configuration, read from environment variables.
// Every variable is documented in .env.example at the repo root.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ServerConfig {
  host: string;
  port: number;
  logLevel: string;
  /** Absolute path of the folder holding the object schemas. */
  schemaDir: string;
  /** PostgreSQL connection URL; when missing, PGlite stores data in `pgliteDir`. */
  databaseUrl: string | undefined;
  /** Absolute path of the folder where PGlite keeps its data. */
  pgliteDir: string;
  /** The build being run, such as a commit hash; `dev` when not set. */
  version: string;
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

// The repo root: three levels up from src/ in development and dist/ in production.
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The repo-root schemas/ folder. */
export const DEFAULT_SCHEMA_DIR = path.join(REPO_ROOT, 'schemas');

/** Where PGlite keeps its data when DATABASE_URL is not set. Git-ignored. */
export const PGLITE_DIR = path.join(REPO_ROOT, '.data', 'pglite');

/** The built web app (`npm run build`), served by the server when present. */
export const WEB_DIR = path.join(REPO_ROOT, 'apps', 'web', 'dist');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = env.HOST?.trim() || '127.0.0.1';

  const rawPort = env.PORT?.trim() || '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}": expected an integer from 0 to 65535.`);
  }

  const logLevel = env.LOG_LEVEL?.trim() || 'info';
  if (!LOG_LEVELS.includes(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL "${logLevel}": expected one of ${LOG_LEVELS.join(', ')}.`);
  }

  // A relative SCHEMA_DIR is resolved against the repo root, like the .env file,
  // whichever folder the server is started from.
  const rawSchemaDir = env.SCHEMA_DIR?.trim();
  const schemaDir = rawSchemaDir ? path.resolve(REPO_ROOT, rawSchemaDir) : DEFAULT_SCHEMA_DIR;

  const databaseUrl = env.DATABASE_URL?.trim() || undefined;

  // Set by the Docker image build; deployments use the commit hash.
  const version = env.KAASHI_VERSION?.trim() || 'dev';

  return { host, port, logLevel, schemaDir, databaseUrl, pgliteDir: PGLITE_DIR, version };
}
