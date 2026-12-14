import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { MemoryRecordStore } from '../src/records/store.js';
import { schemaMap, vendor } from './helpers/schemas.js';

const INDEX_HTML = '<!doctype html><title>Kaashi</title><div id="root"></div>';

let webDir: string;
let app: FastifyInstance;

beforeAll(async () => {
  webDir = await mkdtemp(path.join(tmpdir(), 'kaashi-web-'));
  await writeFile(path.join(webDir, 'index.html'), INDEX_HTML);
  await mkdir(path.join(webDir, 'assets'));
  await writeFile(path.join(webDir, 'assets', 'index-a1b2c3.js'), 'console.log("kaashi");');
  await writeFile(path.join(webDir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
});

afterAll(async () => {
  await rm(webDir, { recursive: true, force: true });
});

afterEach(async () => {
  await app.close();
});

function withWebApp(): FastifyInstance {
  app = buildApp({ schemas: schemaMap(vendor), store: new MemoryRecordStore(), webDir });
  return app;
}

describe('serving the built web app', () => {
  it('serves index.html at the root, revalidated on every visit', async () => {
    const response = await withWebApp().inject({ method: 'GET', url: '/' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/html/);
    expect(response.headers['cache-control']).toBe('no-cache');
    expect(response.body).toBe(INDEX_HTML);
  });

  it.each(['/vendors', '/vendors/01a22fa4-9699-75ef-b410-645009f031a1/edit', '/vendors?page=2'])(
    'serves index.html for the page %s, so the web app can route it',
    async (url) => {
      const response = await withWebApp().inject({ method: 'GET', url });

      expect(response.statusCode).toBe(200);
      expect(response.body).toBe(INDEX_HTML);
    },
  );

  it('serves hashed assets with a long cache lifetime', async () => {
    const response = await withWebApp().inject({ method: 'GET', url: '/assets/index-a1b2c3.js' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/javascript/);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('serves other files, revalidated on every visit', async () => {
    const response = await withWebApp().inject({ method: 'GET', url: '/favicon.svg' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it.each([
    ['GET', '/logo.png'],
    ['GET', '/api/unknown'],
    ['GET', '/api'],
    ['POST', '/vendors'],
  ] as const)('returns a 404 problem for %s %s', async (method, url) => {
    const response = await withWebApp().inject({ method, url });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
  });

  it('keeps serving the API', async () => {
    withWebApp();

    expect((await app.inject({ method: 'GET', url: '/api/health' })).json()).toEqual({
      status: 'ok',
      version: 'dev',
    });
    expect((await app.inject({ method: 'GET', url: '/api/data/vendor' })).json()).toEqual({
      items: [],
    });
  });
});

describe('without a built web app', () => {
  it('serves the API only', async () => {
    app = buildApp({ schemas: schemaMap(vendor), store: new MemoryRecordStore() });

    const response = await app.inject({ method: 'GET', url: '/' });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
  });
});
