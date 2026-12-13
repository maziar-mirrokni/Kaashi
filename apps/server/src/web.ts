// Serves the built web app (apps/web/dist) from the API server, so the app
// and the API share one origin and one port. Development uses Vite instead.

import path from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sendRouteNotFound } from './problems.js';

/**
 * Pages of the web app: GET requests outside `/api` whose last path segment
 * has no file extension. Unknown pages get `index.html`, so the web app can
 * route them itself; a missing file such as `/logo.png` stays a 404.
 */
export function isPageRequest(request: FastifyRequest): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const pathname = request.url.split('?')[0] ?? '';
  if (pathname === '/api' || pathname.startsWith('/api/')) return false;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  return !lastSegment.includes('.');
}

/**
 * Registers the files of the built web app in `webDir`. Returns the
 * not-found handler to use: pages get `index.html`, anything else a 404 problem.
 */
export function registerWebApp(
  app: FastifyInstance,
  webDir: string,
): (request: FastifyRequest, reply: FastifyReply) => FastifyReply {
  const assetsDir = `${path.sep}assets${path.sep}`;
  app.register(fastifyStatic, {
    root: webDir,
    // Vite puts a content hash in every file name under assets/, so those can
    // be cached for good; everything else is revalidated on each visit.
    setHeaders: (reply, filePath) => {
      reply.header(
        'cache-control',
        filePath.includes(assetsDir) ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
    },
  });

  return (request, reply) =>
    isPageRequest(request) ? reply.sendFile('index.html') : sendRouteNotFound(request, reply);
}
