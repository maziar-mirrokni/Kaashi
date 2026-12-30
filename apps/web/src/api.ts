// Calls to the Kaashi API (docs/api.md). Every error response is an RFC 9457
// problem, turned into an ApiError here so pages can show its details.

import type {
  DataRecord,
  FieldSchema,
  ObjectSchema,
  RecordValues,
  SchemaIssue,
} from '@kaashi/shared';

/** An RFC 9457 problem, as the API returns for every error. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  issues?: SchemaIssue[];
}

/** Problem type URLs the UI reacts to; the API defines more. */
export const PROBLEM_TYPES = {
  validationFailed: 'https://kaashi.dev/problems/validation-failed',
  objectExists: 'https://kaashi.dev/problems/object-exists',
  tableExists: 'https://kaashi.dev/problems/table-exists',
  fieldExists: 'https://kaashi.dev/problems/field-exists',
  unknownObject: 'https://kaashi.dev/problems/unknown-object',
  recordNotFound: 'https://kaashi.dev/problems/record-not-found',
} as const;

export class ApiError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
  }

  get status(): number {
    return this.problem.status;
  }

  get issues(): SchemaIssue[] {
    return this.problem.issues ?? [];
  }

  is(type: string): boolean {
    return this.problem.type === type;
  }
}

function isProblem(body: unknown): body is Problem {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as Problem).type === 'string' &&
    typeof (body as Problem).title === 'string'
  );
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    init.headers = { ...init.headers, 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  const response = await fetch(url, init);
  if (response.status === 204) {
    return undefined as T;
  }

  const json: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(
      isProblem(json)
        ? { ...json, status: response.status }
        : {
            type: 'about:blank',
            title: response.statusText || 'Request failed',
            status: response.status,
          },
    );
  }
  return json as T;
}

const schemaUrl = (object: string) => `/api/schemas/${encodeURIComponent(object)}`;
const dataUrl = (object: string) => `/api/data/${encodeURIComponent(object)}`;

export const api = {
  health: () => request<{ status: string; version: string }>('GET', '/api/health'),

  listObjects: async () => (await request<{ items: ObjectSchema[] }>('GET', '/api/schemas')).items,

  getObject: (object: string) => request<ObjectSchema>('GET', schemaUrl(object)),

  createObject: (schema: unknown) => request<ObjectSchema>('POST', '/api/schemas', schema),

  deleteObject: (object: string) => request<void>('DELETE', schemaUrl(object)),

  addField: (object: string, field: unknown) =>
    request<FieldSchema>('POST', `${schemaUrl(object)}/fields`, field),

  getRecord: (object: string, id: string) =>
    request<DataRecord>('GET', `${dataUrl(object)}/${encodeURIComponent(id)}`),

  createRecord: (object: string, values: RecordValues) =>
    request<DataRecord>('POST', dataUrl(object), values),

  replaceRecord: (object: string, id: string, values: RecordValues) =>
    request<DataRecord>('PUT', `${dataUrl(object)}/${encodeURIComponent(id)}`, values),

  deleteField: (object: string, field: string) =>
    request<void>('DELETE', `${schemaUrl(object)}/fields/${encodeURIComponent(field)}`),
};
