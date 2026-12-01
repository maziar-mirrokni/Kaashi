import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEMA_DIR, loadConfig } from '../src/config.js';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('loadConfig', () => {
  it('uses defaults when no variables are set', () => {
    expect(loadConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3000,
      logLevel: 'info',
      schemaDir: DEFAULT_SCHEMA_DIR,
    });
    expect(DEFAULT_SCHEMA_DIR).toBe(path.join(repoRoot, 'schemas'));
  });

  it('reads HOST, PORT and LOG_LEVEL from the environment', () => {
    expect(loadConfig({ HOST: '0.0.0.0', PORT: '8080', LOG_LEVEL: 'debug' })).toEqual({
      host: '0.0.0.0',
      port: 8080,
      logLevel: 'debug',
      schemaDir: DEFAULT_SCHEMA_DIR,
    });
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
});
