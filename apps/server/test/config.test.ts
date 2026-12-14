import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEMA_DIR, loadConfig, PGLITE_DIR } from '../src/config.js';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('loadConfig', () => {
  it('uses defaults when no variables are set', () => {
    expect(loadConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3000,
      logLevel: 'info',
      schemaDir: DEFAULT_SCHEMA_DIR,
      databaseUrl: undefined,
      pgliteDir: PGLITE_DIR,
      version: 'dev',
    });
    expect(DEFAULT_SCHEMA_DIR).toBe(path.join(repoRoot, 'schemas'));
  });

  it('reads HOST, PORT and LOG_LEVEL from the environment', () => {
    expect(loadConfig({ HOST: '0.0.0.0', PORT: '8080', LOG_LEVEL: 'debug' })).toEqual({
      host: '0.0.0.0',
      port: 8080,
      logLevel: 'debug',
      schemaDir: DEFAULT_SCHEMA_DIR,
      databaseUrl: undefined,
      pgliteDir: PGLITE_DIR,
      version: 'dev',
    });
  });

  it('reads the version from KAASHI_VERSION', () => {
    expect(loadConfig({ KAASHI_VERSION: ' 0895ca6 ' }).version).toBe('0895ca6');
    expect(loadConfig({ KAASHI_VERSION: '' }).version).toBe('dev');
  });

  it.each(['abc', '70000', '-1', '3.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/Invalid PORT/);
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => loadConfig({ LOG_LEVEL: 'loud' })).toThrow(/Invalid LOG_LEVEL/);
  });

  it('resolves a relative SCHEMA_DIR against the repo root', () => {
    expect(loadConfig({ SCHEMA_DIR: 'test/schemas' }).schemaDir).toBe(
      path.join(repoRoot, 'test', 'schemas'),
    );
  });

  it('keeps an absolute SCHEMA_DIR', () => {
    const absolute = path.resolve('/srv/kaashi/schemas');
    expect(loadConfig({ SCHEMA_DIR: absolute }).schemaDir).toBe(absolute);
  });

  it('reads DATABASE_URL', () => {
    const url = 'postgres://kaashi@db.example:5432/kaashi';
    expect(loadConfig({ DATABASE_URL: url }).databaseUrl).toBe(url);
    expect(loadConfig({ DATABASE_URL: '  ' }).databaseUrl).toBeUndefined();
  });

  it('keeps PGlite data in the git-ignored .data folder', () => {
    expect(PGLITE_DIR).toBe(path.join(repoRoot, '.data', 'pglite'));
  });
});
