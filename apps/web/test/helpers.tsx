// Renders pages with the app's providers and routes, against a fake schema
// API kept in memory by a stubbed fetch.

import { type FieldType, labelFromName, type ObjectSchema } from '@kaashi/shared';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { AppProviders, createQueryClient } from '../src/AppProviders';
import { routes } from '../src/routes';

const PROBLEMS = 'https://kaashi.dev/problems/';

export interface FakeApi {
  schemas: Map<string, ObjectSchema>;
  /** Every request made, as "METHOD /path". */
  calls: string[];
  /** Request bodies, by "METHOD /path". */
  bodies: Map<string, unknown>;
  /** Replaces the answer to one request, such as "POST /api/schemas". */
  respond(call: string, response: () => Response): void;
}

function problem(status: number, type: string, detail: string, issues?: unknown[]) {
  return Response.json(
    { type: `${PROBLEMS}${type}`, title: type, status, detail, ...(issues ? { issues } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

interface Draft {
  formatVersion: 1;
  name: string;
  label?: string;
  fields: { name: string; label?: string; type: FieldType; required?: boolean }[];
}

/** Fills in labels and `required` as the API does. */
function withDefaults(schema: Draft): ObjectSchema {
  return {
    ...schema,
    label: schema.label ?? labelFromName(schema.name),
    fields: schema.fields.map((field) => ({
      ...field,
      label: field.label ?? labelFromName(field.name),
      required: field.required ?? false,
    })),
  };
}

export function fakeApi(initial: ObjectSchema[] = []): FakeApi {
  const schemas = new Map(initial.map((schema) => [schema.name, withDefaults(schema)]));
  const overrides = new Map<string, () => Response>();
  const calls: string[] = [];
  const bodies = new Map<string, unknown>();

  const handle = (method: string, path: string, body: unknown): Response => {
    const [, , , object, , field] = path.split('/').map(decodeURIComponent);
    if (path === '/api/health') return Response.json({ status: 'ok', version: 'test' });
    if (path === '/api/schemas' && method === 'GET')
      return Response.json({ items: [...schemas.values()] });
    if (path === '/api/schemas' && method === 'POST') {
      const schema = withDefaults(body as Draft);
      if (schemas.has(schema.name)) {
        return problem(409, 'object-exists', `An object named "${schema.name}" already exists.`);
      }
      schemas.set(schema.name, schema);
      return Response.json(schema, { status: 201 });
    }

    const schema = object === undefined ? undefined : schemas.get(object);
    if (!schema || object === undefined) {
      return problem(404, 'unknown-object', `There is no object named "${object}".`);
    }
    if (field === undefined && method === 'GET') return Response.json(schema);
    if (field === undefined && method === 'DELETE') {
      schemas.delete(object);
      return new Response(null, { status: 204 });
    }
    if (method === 'POST') {
      const [created] = withDefaults({
        ...schema,
        fields: [body as Draft['fields'][number]],
      }).fields;
      if (!created) throw new Error('no field');
      schemas.set(object, { ...schema, fields: [...schema.fields, created] });
      return Response.json(created, { status: 201 });
    }
    if (method === 'DELETE' && field !== undefined) {
      schemas.set(object, { ...schema, fields: schema.fields.filter((f) => f.name !== field) });
      return new Response(null, { status: 204 });
    }
    return problem(405, 'method-not-allowed', `${method} ${path}`);
  };

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const call = `${method} ${input}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push(call);
      if (body !== undefined) bodies.set(call, body);
      const override = overrides.get(call);
      return override ? override() : handle(method, input, body);
    }),
  );

  return {
    schemas,
    calls,
    bodies,
    respond: (call, response) => overrides.set(call, response),
  };
}

export { problem };

/** Renders the app at `path`, with a fresh API cache. */
export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  const result = render(
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...result, router };
}

export const vendor: ObjectSchema = {
  formatVersion: 1,
  name: 'vendor',
  label: 'Vendor',
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'rating', label: 'Rating', type: 'number', required: false },
  ],
};
